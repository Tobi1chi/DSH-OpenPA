import { randomUUID } from "node:crypto";
import { channel } from "node:diagnostics_channel";
import {
	appendFileSync,
	chmodSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	statSync,
	unlinkSync,
} from "node:fs";
import { join } from "node:path";
import { prefixTracker } from "./prefix.ts";

export const timeline = channel("pa.trace");
type Fields = Record<string, unknown>;
const lifetime = 72 * 3600000;
const files = (dir: string) =>
	readdirSync(dir)
		.filter((n) => /^\d{10}\.jsonl$/.test(n))
		.sort()
		.reverse();
function rotate(dir: string) {
	let bytes = 0;
	for (const file of files(dir)) {
		const path = join(dir, file);
		bytes += statSync(path).size;
		if (
			+file.slice(0, 10) * 1000 < Date.now() - lifetime ||
			bytes > 256 * 1024 * 1024
		)
			unlinkSync(path);
	}
}
const keys = new Set(
	"traceId spanId parentSpanId links sessionId turn step attempt callId messageId replyTo topicId topicVersion agent watchId runId cycleId deliveryId provider model reasoningEffort role history from through tools elapsedMs firstDeltaMs firstTextMs inputTokens outputTokens cacheReadTokens cacheWriteTokens cacheTrack cacheRoute status count length error action reasoning blocks commonMessages previousMessages toolsChanged modelChanged tailChars cardsChanged nextAt".split(
		" ",
	),
);
for (const key of "reference referenceSpanId previousAgeMs previousItems commonItems firstChangedItem firstChangedField previousKind currentKind firstChangedTool parametersChanged routeChanged headersChanged restored transport reused sentItems delta routeMatches".split(
	" ",
))
	keys.add(key);
const safe = (v: unknown) =>
	typeof v === "number" ||
	typeof v === "boolean" ||
	(typeof v === "string" &&
		/^[\w./:-]{1,150}$/.test(v) &&
		!/sk-|bearer|:\/\/|token=|eyJ/i.test(v));
export function record(data: string) {
	if (process.env.PA_LOG_LEVEL !== "debug") return;
	const dir = join(data, "developer-traces");
	let dropped = 0;
	const spans = new Map<string, { traceId: string; spanId: string }>();
	let last = 0;
	const session = process.env.PA_TRACE_SESSION;
	const until = session
		? Date.now() +
			Math.min(
				72 * 60,
				Math.max(1, Number(process.env.PA_TRACE_MINUTES) || 15),
			) *
				60000
		: Infinity;
	const prefix = prefixTracker(dir, write, until);
	function write(value: unknown) {
		try {
			if (
				session &&
				(Date.now() > until || (value as Fields).sessionId !== session)
			)
				return;
			mkdirSync(dir, { recursive: true, mode: 0o700 });
			chmodSync(dir, 0o700);
			const fields = Object.fromEntries(
				Object.entries(value as Fields).filter(
					([k, v]) =>
						keys.has(k) && (Array.isArray(v) ? v.every(safe) : safe(v)),
				),
			);
			prefix.event(fields);
			const root = String(
				fields.sessionId ??
					fields.runId ??
					fields.deliveryId ??
					fields.messageId ??
					randomUUID(),
			);
			const links = Array.isArray(fields.links) ? fields.links : [];
			const linked = [
				fields.runId,
				fields.deliveryId,
				fields.agent === "main" ? "pa-main" : fields.agent,
				fields.replyTo,
				...links,
			]
				.flatMap((k) => (typeof k === "string" ? [spans.get(k)] : []))
				.filter(Boolean);
			const parent = spans.get(root) ?? linked[0];
			const spanId =
				fields.action === "request" && typeof fields.spanId === "string"
					? fields.spanId
					: randomUUID();
			const traceId = parent?.traceId ?? randomUUID();
			const row = {
				...fields,
				...(fields.action === "provider.reasoning" &&
				process.env.PA_TRACE_REASONING === "provider"
					? {
							providerText: (value as Fields).providerText,
							index: (value as Fields).index,
							truncated: (value as Fields).truncated,
						}
					: {}),
				at: new Date().toISOString(),
				traceId,
				spanId,
				parentSpanId:
					fields.action === "request"
						? parent?.spanId
						: (fields.spanId ?? parent?.spanId),
				dropped,
			};
			if (spans.size > 4096) spans.clear();
			if (!spans.has(root) || fields.action === "turn/start")
				spans.set(root, { traceId, spanId });
			if (fields.messageId)
				spans.set(String(fields.messageId), { traceId, spanId });
			if (fields.deliveryId)
				spans.set(String(fields.deliveryId), { traceId, spanId });
			if (fields.action === "turn/end") spans.delete(root);
			appendFileSync(
				join(dir, Math.floor(Date.now() / 60000) * 60 + ".jsonl"),
				JSON.stringify(row) + "\n",
				{
					mode: 0o600,
				},
			);
			if (Date.now() - last > 60000) {
				rotate(dir);
				last = Date.now();
			}
			dropped = 0;
		} catch {
			if (++dropped === 1) console.warn("PA trace dropped");
		}
	}
	timeline.subscribe(write);
	const timer = setInterval(() => {
		try {
			rotate(dir);
			prefix.prune();
		} catch {
			dropped++;
		}
	}, 60000).unref();
	return () => {
		clearInterval(timer);
		prefix.dispose();
		timeline.unsubscribe(write);
	};
}
export function inspectTrace(data: string, [op, id]: string[]) {
	if (
		!["list", "show", "export", "prefix"].includes(op) ||
		(!id && (op === "show" || op === "export"))
	)
		throw Error("pa trace list | show ID | export ID | prefix [ID]");
	const dir = join(data, "developer-traces");
	mkdirSync(dir, { recursive: true, mode: 0o700 });
	rotate(dir);
	const prefixes = new Map<unknown, Fields>();
	for (const file of files(dir).reverse())
		for (const line of readFileSync(join(dir, file), "utf8").split("\n")) {
			if (!line) continue;
			if (
				op === "prefix" &&
				!line.includes('"action":"provider.prefix"') &&
				!line.includes('"action":"usage"')
			)
				continue;
			let row: Fields;
			try {
				row = JSON.parse(line);
			} catch {
				continue;
			}
			if (op === "prefix") {
				// Only the last transport attempt owns the request's usage.
				if (
					row.action === "provider.prefix" &&
					(!id || Object.values(row).includes(id))
				)
					prefixes.set(row.parentSpanId, row);
				const prefix = prefixes.get(row.parentSpanId);
				if (prefix && row.action === "usage") {
					prefix.inputTokens = row.inputTokens;
					prefix.cacheReadTokens = row.cacheReadTokens ?? 0;
					prefix.outputTokens = row.outputTokens;
				}
				continue;
			}
			if (op === "list") delete row.providerText;
			if (
				op === "list" ||
				Object.values(row).some(
					(v) => v === id || (Array.isArray(v) && v.includes(id)),
				)
			)
				console.log(JSON.stringify(row));
		}
	for (const row of prefixes.values()) console.log(JSON.stringify(row));
}
