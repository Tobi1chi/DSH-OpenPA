import { createHmac, randomBytes } from "node:crypto";
import {
	existsSync,
	mkdirSync,
	readFileSync,
	renameSync,
	statSync,
	unlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";

type Fields = Record<string, unknown>;
type Body = Fields & { input: Fields[]; tools?: Fields[] };
type Send = (
	body: Body,
	sent: Body,
	headers: Headers,
	transport: string,
	reused?: boolean,
	frame?: string,
) => void;
const pending = new Map<string, Send>();

// Never publish the body, route headers, or provider output on a debug channel.
export function providerSend(id: string, ...args: Parameters<Send>) {
	pending.get(id)?.(...args);
}

const ttl = 72 * 3600000;
const baselines = ["main", "foreground", "background"] as const;
type Slot = (typeof baselines)[number];
const kinds = new Set([
	"developer",
	"system",
	"user",
	"assistant",
	"message",
	"function_call",
	"function_call_output",
	"custom_tool_call",
	"custom_tool_call_output",
	"reasoning",
	"configuration_update",
]);
function kind(item: Fields) {
	const name = String(item.role ?? item.type);
	return kinds.has(name) ? name : "other";
}

function sign(body: Body, headers: Headers, spanId: string, secret: Buffer) {
	const mac = (v: unknown) =>
		createHmac("sha256", secret).update(JSON.stringify(v)).digest("hex");
	const { input, tools = [], prompt_cache_key, ...params } = body;
	// Only these fixed field names may appear in the saved diff index.
	const parts = [
		"role",
		"type",
		"content",
		"id",
		"name",
		"call_id",
		"arguments",
		"output",
		"encrypted_content",
		"phase",
	];
	return {
		keyId: mac("OpenPA prefix v1"),
		at: Date.now(),
		spanId,
		items: input.map((x) => ({
			kind: kind(x),
			digest: mac(x),
			fields: Object.fromEntries(
				parts.filter((k) => Object.hasOwn(x, k)).map((k) => [k, mac(x[k])]),
			),
		})),
		tools: tools.map(mac),
		parameters: mac(params),
		route: mac([
			prompt_cache_key,
			headers.get("session-id"),
			headers.get("x-client-request-id"),
		]),
		headers: mac(
			["openai-beta", "originator", "user-agent"].map((k) => headers.get(k)),
		),
	};
}
type Snapshot = ReturnType<typeof sign>;

function compare(last: Snapshot, now: Snapshot, peer: boolean) {
	let n = 0;
	while (n < last.items.length && last.items[n].digest === now.items[n]?.digest)
		n++;
	const changed = n < last.items.length;
	const before = last.items[n]?.fields,
		after = now.items[n]?.fields;
	const field =
		changed && after
			? ([...Object.keys(before), ...Object.keys(after)].find(
					(k) => before[k] !== after[k],
				) ?? "other")
			: undefined;
	let t = 0;
	while (t < last.tools.length && last.tools[t] === now.tools[t]) t++;
	const toolsChanged = t !== last.tools.length || t !== now.tools.length;
	const parametersChanged = last.parameters !== now.parameters;
	const routeChanged = last.route !== now.route;
	const headersChanged = last.headers !== now.headers;
	return {
		status: changed
			? peer
				? "peer-difference"
				: "diverged"
			: toolsChanged || parametersChanged || routeChanged || headersChanged
				? "metadata-changed"
				: "intact",
		referenceSpanId: last.spanId,
		previousAgeMs: now.at - last.at,
		previousItems: last.items.length,
		commonItems: n,
		toolsChanged,
		parametersChanged,
		routeChanged,
		headersChanged,
		...(toolsChanged ? { firstChangedTool: t } : {}),
		...(changed
			? {
					firstChangedItem: n,
					firstChangedField: field,
					previousKind: last.items[n].kind,
					currentKind: now.items[n]?.kind ?? "end",
				}
			: {}),
	};
}

export function prefixTracker(
	dir: string,
	write: (row: Fields) => void,
	until: number,
	socket?: (spanId: string, frame: string) => void,
) {
	const base = join(dir, "prefix");
	const path = (slot: Slot) => join(base, slot + ".json");
	const secretFile = join(dir, "..", ".pa-prefix-key");
	let secret: Buffer | undefined;
	const saved = new Map<Slot, Snapshot>();
	const sessions = new Map<string, Snapshot>();
	const requests = new Map<string, string>();
	function key() {
		if (!secret) {
			mkdirSync(base, { recursive: true, mode: 0o700 });
			if (!existsSync(secretFile))
				writeFileSync(secretFile, randomBytes(32), { mode: 0o600, flag: "wx" });
			secret = readFileSync(secretFile);
		}
		return secret;
	}
	function prior(slot: Slot) {
		const current = saved.get(slot);
		if (current && current.at >= Date.now() - ttl) return current;
		if (!existsSync(path(slot))) return;
		try {
			const old: Snapshot = JSON.parse(readFileSync(path(slot), "utf8"));
			if (old.at >= Date.now() - ttl) return old;
		} catch {
			// A missing or damaged baseline is replaced on this slot's next dispatch.
			return;
		}
	}
	function save(slot: Slot, snapshot: Snapshot) {
		const tmp = path(slot) + ".tmp";
		writeFileSync(tmp, JSON.stringify(snapshot), { mode: 0o600 });
		renameSync(tmp, path(slot));
		saved.set(slot, snapshot);
	}
	function release(sid: string) {
		const id = requests.get(sid);
		if (id) pending.delete(id);
		requests.delete(sid);
	}
	function event(fields: Fields) {
		const {
			action,
			sessionId: sid,
			cacheTrack: track,
			cacheRoute,
			spanId,
		} = fields;
		if (typeof sid !== "string") return;
		if (action === "turn/end") {
			sessions.delete(sid);
			release(sid);
			return;
		}
		if (action === "finish" || action === "interrupted") {
			release(sid);
			return;
		}
		if (
			action !== "request" ||
			typeof spanId !== "string" ||
			typeof cacheRoute !== "string" ||
			(track !== "foreground" && track !== "background")
		)
			return;
		release(sid);
		const id = cacheRoute + ":" + sid;
		requests.set(sid, id);
		const meta = {
			action: "provider.prefix",
			sessionId: sid,
			spanId,
			cacheTrack: track,
			role: fields.role,
			model: fields.model,
			provider: fields.provider,
			history: fields.history,
			cycleId: fields.cycleId,
			step: fields.step,
			turn: fields.turn,
		};
		// Retry/SSE fallback must still compare with the preceding logical request.
		const previous = sessions.get(sid);
		let baseline: Snapshot | undefined,
			reference = "session",
			restored = false,
			attempt = 0;
		pending.set(id, (body, sent, headers, transport, reused, frame) => {
			if (Date.now() > until) return;
			try {
				if (transport === "ws" && frame) socket?.(spanId, frame);
				const snapshot = sign(body, headers, spanId, key());
				if (!attempt++) {
					baseline = previous;
					if (!baseline) {
						const parent = track === "foreground" ? prior("main") : undefined;
						const slot = parent || sid === "pa-main" ? "main" : track;
						baseline = parent ?? prior(slot);
						if (baseline?.keyId !== snapshot.keyId) baseline = undefined;
						reference = slot === "main" ? "main" : "peer";
						restored = !!baseline && !saved.has(slot);
					}
				}
				const stats = baseline
					? compare(baseline, snapshot, reference === "peer")
					: { status: "baseline" };
				sessions.set(sid, snapshot);
				// A branch's private tool loop must never replace Main's reference.
				if (sid === "pa-main") save("main", snapshot);
				else if (!previous) save(track, snapshot);
				write({
					...meta,
					...stats,
					reference: baseline ? reference : "none",
					restored,
					transport,
					reused,
					attempt,
					count: snapshot.items.length,
					sentItems: sent.input.length,
					delta: !!sent.previous_response_id,
					routeMatches:
						headers.get("session-id") === cacheRoute &&
						body.prompt_cache_key === cacheRoute,
				});
			} catch {
				write({ ...meta, status: "unavailable" });
			}
		});
	}
	return {
		event,
		prune() {
			for (const slot of baselines) {
				const file = path(slot);
				if (existsSync(file) && statSync(file).mtimeMs < Date.now() - ttl) {
					unlinkSync(file);
					saved.delete(slot);
				}
			}
		},
		dispose() {
			for (const sid of requests.keys()) release(sid);
			sessions.clear();
			saved.clear();
		},
	};
}
