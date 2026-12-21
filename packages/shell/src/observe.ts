import { channel } from "node:diagnostics_channel";
import { randomUUID } from "node:crypto";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { GenerateOptions, StreamChunk } from "@deepseek-ai/dsh-llm";

const trace = channel("pa.trace");
// Compare the pre-adapter view. Only counts go to the trace. Model-side
// token reuse comes separately from usage.cacheReadTokens.
const previous = new WeakMap<
	Agent,
	Pick<GenerateOptions, "messages" | "tools" | "model" | "provider">
>();
// Compare a same-model full Fork with its parent, then with the preceding branch step.
export function inheritComparison(parent: Agent, child: Agent) {
	const baseline = previous.get(parent);
	if (baseline) previous.set(child, baseline);
}
function prefixStats(
	agent: Agent,
	{ messages, tools, provider, model }: GenerateOptions,
) {
	const last = previous.get(agent);
	previous.set(agent, { messages, tools, provider, model });
	if (!last) return;
	const toolsChanged = JSON.stringify(tools) !== JSON.stringify(last.tools);
	let commonMessages = 0;
	while (commonMessages < Math.min(last.messages.length, messages.length)) {
		const a = last.messages[commonMessages],
			b = messages[commonMessages];
		if (a !== b && JSON.stringify(a) !== JSON.stringify(b)) break;
		commonMessages++;
	}
	return {
		commonMessages,
		previousMessages: last.messages.length,
		toolsChanged,
		modelChanged: provider !== last.provider || model !== last.model,
	};
}
export function observeStream(
	agent: Agent,
	view: GenerateOptions,
	stream: AsyncIterable<StreamChunk>,
	context: object,
) {
	if (!trace.hasSubscribers) return stream;
	const started = performance.now();
	const step = agent.session
		.snapshotEvents()
		.findLast((e) => e.type === "step/start")?.data;
	const spanId = randomUUID();
	const base = {
		sessionId: agent.session.id,
		spanId,
		...context,
		turn: step?.turn,
		step: step?.step,
		provider: view.provider,
		model: view.model,
		reasoningEffort: view.reasoningEffort,
	};
	const log = (action: string, fields: object) =>
		trace.publish({ ...base, action, ...fields });
	log("request", {
		...prefixStats(agent, view),
		status:
			process.env.PA_TRACE_CONTENT === "redacted"
				? "isolation-unavailable"
				: "metadata",
		tools: view.tools?.map((t) => t.name),
		count: view.messages.length,
	});
	return (async function* () {
		let firstDeltaMs: number | undefined,
			firstTextMs: number | undefined,
			finished = false;
		const capture =
			process.env.PA_LOG_LEVEL === "debug" &&
			process.env.PA_TRACE_REASONING === "provider";
		const fragments = new Map<number, string[]>();
		let remaining = 256 * 1024;
		let truncated = false;
		function flush() {
			for (const [index, parts] of fragments) {
				let text = parts.join("");
				for (const [name, value] of Object.entries(process.env)) {
					if (
						value &&
						value.length >= 6 &&
						/key|token|secret|pass(word)?|cookie|auth/i.test(name)
					)
						text = text.replaceAll(value, "[redacted]");
				}
				const providerText = text
					.replace(/https?:\/\/[^\s<>"']+/gi, "[url]")
					.replace(
						/(?:sk-|gh[pousr]_|github_pat_|xox[baprs]-)[\w.-]+/gi,
						"[redacted]",
					)
					.replace(/\b(?:Bearer|Basic)\s+\S+/gi, "[redacted]")
					.replace(
						/((?:api[_-]?key|token|secret|password|authorization|cookie)["']?\s*[:=]\s*)[^\r\n]+/gi,
						"$1[redacted]",
					)
					.replace(/\beyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[redacted]");
				log("provider.reasoning", { index, providerText, truncated });
			}
			fragments.clear();
		}
		const sizes = new Map<number, number>();
		try {
			for await (const chunk of stream) {
				if (chunk.type === "reasoning-delta") {
					sizes.set(
						chunk.index,
						(sizes.get(chunk.index) ?? 0) + chunk.text.length,
					);
					if (capture && chunk.text) {
						const part = chunk.text.slice(0, remaining);
						if (part) {
							const parts = fragments.get(chunk.index) ?? [];
							parts.push(part);
							fragments.set(chunk.index, parts);
							remaining -= part.length;
						}
						truncated ||= part.length < chunk.text.length;
					}
				}
				if (chunk.type.endsWith("-delta"))
					firstDeltaMs ??= performance.now() - started;
				if (chunk.type === "text-delta")
					firstTextMs ??= performance.now() - started;
				if (chunk.type === "usage") log("usage", chunk.usage);
				if (chunk.type === "finish") {
					flush();
					finished = true;
					log("finish", {
						status: chunk.reason.kind,
						elapsedMs: performance.now() - started,
						firstTextMs,
						firstDeltaMs,
						blocks: sizes.size,
						length: [...sizes.values()].reduce((a, b) => a + b, 0),
						reasoning: capture
							? sizes.size
								? "provider"
								: "unavailable"
							: "off",
					});
				}
				yield chunk;
			}
		} catch (error) {
			log("model.error", {
				error: (error as { code?: string })?.code ?? "unknown",
			});
			throw error;
		} finally {
			flush();
			if (!finished)
				log("interrupted", { elapsedMs: performance.now() - started });
		}
	})();
}
