// Redact before writing, including secrets embedded in tool arguments, JSON
// strings and previously rendered output. Headers are never a trace input.
const hidden = "[redacted]";
const credentials =
	/(?:api[-_]?key|password|passphrase|secret|cookie|authorization|(?:access|refresh|auth|session|id|api)token|private[-_]?key|(?:^|[-_])token$)/i;
// A tool can wrap JSON in stdout or encode it again. Match the same quote
// and escape depth at both ends, leaving neighboring fields intact.
const tokenAssignment =
	/((?:api[_-]?key|(?:(?:access|refresh|auth|session|id|api)[_-]?|[_-]|\b)token)(?:\\*["'])?\s*[:=]\s*)(?:(\\*["'])[^\r\n]*?(?<!\\)\2|\[redacted\]|[^\s,;{}\[\]"'\\]+|[^\r\n]+)/gi;
// Unquoted passwords, cookies and authorization headers can contain spaces.
const privateAssignment =
	/((?:secret|pass(?:word|phrase)|authorization|cookie|signature|encrypted_content|reasoning_content)(?:\\*["'])?\s*[:=]\s*)(?:(\\*["'])[^\r\n]*?(?<!\\)\2|[^\r\n]+)/gi;
const maskAssignment = (_match: string, prefix: string, quote = "") => prefix + quote + hidden + quote;
const privateFields =
	/^(?:headers|signature|encrypted_content|reasoning_content|replay_?state|dsh_session_log|file_id|file_data|image_url|prompt_cache_key|previous_response_id|user_id|metadata)$/i;
const privateBlocks = new Set([
	"reasoning",
	"thinking",
	"redacted_thinking",
	"image",
	"input_image",
	"input_file",
	"file",
	"document",
	"input_audio",
]);

export function redactText() {
	const secrets = Object.entries(process.env)
		.filter(([name, value]) => value && value.length >= 6 && /key|token|secret|pass|cookie|auth/i.test(name))
		.map(([, value]) => String(value))
		.sort((a, b) => b.length - a.length);
	return (input: string) => {
		let text = input;
		for (const value of secrets) text = text.replaceAll(value, hidden);
		return text
			.replace(/-----BEGIN [^\n]*PRIVATE KEY-----[\s\S]*?(?:-----END [^\n]*PRIVATE KEY-----|$)/g, hidden)
			.replace(/\b(?:https?|wss?):\/\/[^\s<>"']+/gi, "[url]")
			.replace(/\bdata:[\w.+/-]+;base64,[\w+/=-]+/gi, hidden)
			.replace(/\b(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-)[\w.-]+/gi, hidden)
			.replace(/\b(?:Bearer|Basic)\s+[^\s,"'\\}\]]+/gi, hidden)
			.replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, hidden)
			.replace(tokenAssignment, maskAssignment)
			.replace(privateAssignment, maskAssignment)
			.replace(
				/(--(?:api[-_]?key|(?:access[-_]?)?token|secret|pass(?:word|phrase)|cookie)\s+)[^\r\n]+/gi,
				"$1[redacted]",
			);
	};
}

export function redactBody(body: unknown, scrub = redactText()) {
	function visit(value: unknown, depth: number): unknown {
		if (depth > 80) return hidden;
		if (typeof value === "string") {
			// DSH tool_result text and OpenAI tool arguments may carry another
			// serialized JSON document. Preserve its whitespace when unchanged.
			if (/^\s*[\[{]/.test(value)) {
				let original: unknown;
				try {
					original = JSON.parse(value);
				} catch {
					return scrub(value);
				}
				try {
					const result = JSON.stringify(visit(original, depth + 1));
					return result === JSON.stringify(original) ? value : result;
				} catch {
					return hidden;
				}
			}
			return scrub(value);
		}
		if (Array.isArray(value)) return value.map((item) => visit(item, depth + 1));
		if (!value || typeof value !== "object") return value;
		const fields = value as Record<string, unknown>;
		// Keep request controls (e.g. thinking.type=enabled) but not replayed
		// reasoning, provider signatures, encoded attachments or file handles.
		const opaque = typeof fields.type === "string" && privateBlocks.has(fields.type);
		return Object.fromEntries(
			Object.entries(fields).map(([key, item]) => [
				scrub(key),
				(opaque && key !== "type") || credentials.test(key) || privateFields.test(key)
					? hidden
					: visit(item, depth + 1),
			]),
		);
	}
	return visit(body, 0);
}
