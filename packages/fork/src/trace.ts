import { randomUUID } from "node:crypto";
import { channel } from "node:diagnostics_channel";
import {
	appendFileSync,
	chmodSync,
	closeSync,
	constants,
	createReadStream,
	fchmodSync,
	fstatSync,
	mkdirSync,
	openSync,
	readdirSync,
	readSync,
	renameSync,
	statSync,
} from "node:fs";
import { join } from "node:path";
import { createInterface } from "node:readline";
import { prefixTracker } from "./prefix.ts";
import { redactBody, redactText } from "./redact.ts";
import { transportTracker } from "./transport.ts";

export const timeline = channel("pa.trace");
type Fields = Record<string, unknown>;
// diagnostics_channel is process-wide. Use an opaque, non-serializable
// identity to keep dispatches from parallel Cordis hosts in their own logs.
const hosts = new WeakMap<object, symbol>();
export function traceHost(root: object) {
	let token = hosts.get(root);
	if (!token) {
		token = Symbol();
		hosts.set(root, token);
	}
	return token;
}
const lifetime = 72 * 3600000;
const byDate = (name: string) => name.replace("cycle-initial", "cycle-0000");
const files = (dir: string) =>
	readdirSync(dir, { withFileTypes: true })
		.filter(
			(entry) =>
				entry.isFile() &&
				/^(?:\d{10}|cycle-(?:initial|\d{4}-\d\d-\d\d))\.jsonl$/.test(
					entry.name,
				),
		)
		.map((entry) => entry.name)
		.sort((a, b) => byDate(b).localeCompare(byDate(a)));

function append(path: string, row: object, reopen: boolean) {
	const fd = openSync(
		path,
		constants.O_RDWR |
			constants.O_CREAT |
			constants.O_APPEND |
			constants.O_NOFOLLOW,
		0o600,
	);
	try {
		let separator = "";
		if (reopen) {
			fchmodSync(fd, 0o600);
			const { size } = fstatSync(fd);
			const end = Buffer.alloc(1);
			// A crash may leave a final line without LF. Seal it without
			// overwriting a byte, so the next complete event remains readable.
			if (size && readSync(fd, end, 0, 1, size - 1) === 1 && end[0] !== 10)
				separator = "\n";
		}
		appendFileSync(fd, separator + JSON.stringify(row) + "\n");
	} finally {
		closeSync(fd);
	}
}
function rotate(dir: string, active: string) {
	let bytes = 0;
	for (const file of files(dir)) {
		// A long day or a failed Dream must never evict the open log.
		if (file === active) continue;
		const path = join(dir, file);
		const stat = statSync(path);
		if (
			stat.mtimeMs < Date.now() - lifetime ||
			bytes + stat.size > 256 * 1024 * 1024
		) {
			const trash = join(dir, ".trash");
			mkdirSync(trash, { recursive: true, mode: 0o700 });
			const moved = file + "." + randomUUID();
			renameSync(path, join(trash, moved));
			console.warn("[pa.trace] 已移入轨迹回收站 %s → .trash/%s", file, moved);
		} else bytes += stat.size;
	}
}
const keys = new Set(
	"traceId spanId parentSpanId links sessionId turn step attempt callId messageId replyTo topicId topicVersion agent watchId runId cycleId deliveryId provider model reasoningEffort role history from through tools elapsedMs firstDeltaMs firstTextMs inputTokens outputTokens cacheReadTokens cacheWriteTokens cacheTrack cacheRoute status count length error action reasoning blocks commonMessages previousMessages toolsChanged modelChanged tailChars cardsChanged nextAt".split(
		" ",
	),
);
const counters = [
	"inputTokens",
	"outputTokens",
	"totalTokens",
	"reasoningTokens",
	"cacheReadTokens",
	"cacheWriteTokens",
];
for (const key of [
	...counters,
	"bytes",
	"encoding",
	"decodedBytes",
	"usageReported",
	"parentSessionId",
	"senderSessionId",
	"local",
	"omitted",
	"purpose",
	"rootId",
	"boundary",
	"part",
	"sourceKind",
	"sourceRole",
	"toolName",
	"wireModel",
	"wireEffort",
	"sentTools",
	"prefixStage",
	"prefixReason",
])
	keys.add(key);
function usage(fields: Fields) {
	return Object.fromEntries(
		counters.map((key) => [
			key,
			typeof fields[key] === "number" ? fields[key] : null,
		]),
	);
}
for (const key of "reference referenceSpanId previousAgeMs previousItems commonItems firstChangedItem firstChangedField previousKind currentKind firstChangedTool parametersChanged routeChanged headersChanged restored transport reused sentItems delta routeMatches".split(
	" ",
))
	keys.add(key);
const safe = (v: unknown, scrub: (text: string) => string) =>
	typeof v === "number" ||
	typeof v === "boolean" ||
	(typeof v === "string" &&
		/^[\w./:-]{1,150}$/.test(v) &&
		!/\bsk-|bearer|:\/\/|token=|eyJ/i.test(v) &&
		scrub(v) === v);
export function record(
	data: string,
	committedCycle: () => string | undefined = () => undefined,
	hostRoot?: object,
) {
	if (process.env.PA_LOG_LEVEL !== "debug") return;
	const host = hostRoot && traceHost(hostRoot);
	const dir = join(data, "developer-traces");
	const scrub = redactText();
	let current: string | undefined;
	let lastFile: string | undefined;
	function dayFile() {
		// The durable memory transaction is the only day boundary. A branch
		// can still be using a pinned, older cycleId after the commit.
		let date: string | undefined;
		try {
			date = committedCycle();
		} catch {
			/* memory plugin reloading */
		}
		if (date && /^\d{4}-\d\d-\d\d$/.test(date))
			current = "cycle-" + date + ".jsonl";
		// A plugin may still be loading during startup. Resume the latest log.
		current ??=
			files(dir).find((name) => /^cycle-\d/.test(name)) ??
			"cycle-initial.jsonl";
		return current;
	}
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
	const transport = transportTracker(write);
	const prefix = prefixTracker(dir, write, until, transport.socket);
	function write(value: unknown, body?: unknown) {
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
						keys.has(k) &&
						(Array.isArray(v)
							? v.every((item) => safe(item, scrub))
							: safe(v, scrub)),
				),
			);
			transport.event(fields);
			prefix.event(fields);
			const root = String(
				fields.sessionId ??
					fields.runId ??
					fields.deliveryId ??
					fields.messageId ??
					fields.spanId ??
					randomUUID(),
			);
			const links = Array.isArray(fields.links) ? fields.links : [];
			const linked = [
				fields.runId,
				fields.deliveryId,
				fields.agent === "main" ? "pa-main" : fields.agent,
				fields.replyTo,
				fields.parentSessionId,
				fields.senderSessionId,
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
			const file = dayFile();
			const row = {
				...fields,
				logCycle: file.slice("cycle-".length, -".jsonl".length),
				...(fields.action === "usage" ? usage(fields) : {}),
				...(body !== undefined ? { body } : {}),
				...(fields.action === "provider.reasoning" &&
				typeof (value as Fields).providerText === "string" &&
				process.env.PA_TRACE_REASONING === "provider"
					? {
							providerText: scrub(String((value as Fields).providerText)),
							index: Number((value as Fields).index),
							truncated: (value as Fields).truncated === true,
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
			if (fields.runId && !spans.has(String(fields.runId)))
				spans.set(String(fields.runId), { traceId, spanId });
			if (fields.messageId)
				spans.set(String(fields.messageId), { traceId, spanId });
			if (fields.deliveryId)
				spans.set(String(fields.deliveryId), { traceId, spanId });
			if (
				fields.action === "turn/end" ||
				(!fields.sessionId &&
					(fields.action === "finish" || fields.action === "interrupted"))
			)
				spans.delete(root);
			append(join(dir, file), row, file !== lastFile);
			lastFile = file;
			if (Date.now() - last > 60000) {
				rotate(dir, file);
				last = Date.now();
			}
			dropped = 0;
		} catch {
			lastFile = undefined;
			if (++dropped === 1) console.warn("PA trace dropped");
		}
	}
	// Only the private transport callback may supply a redacted body.
	const receive = (value: unknown) => {
		const source = (value as Fields)?.traceHost;
		if (source === undefined || source === host) write(value);
	};
	timeline.subscribe(receive);
	const timer = setInterval(() => {
		try {
			if (current) rotate(dir, dayFile());
			prefix.prune();
		} catch {
			dropped++;
		}
	}, 60000).unref();
	return () => {
		clearInterval(timer);
		prefix.dispose();
		transport.dispose();
		timeline.unsubscribe(receive);
	};
}
export async function inspectTrace(data: string, [op, id]: string[]) {
	if (
		!["list", "show", "export", "prefix"].includes(op) ||
		(!id && (op === "show" || op === "export"))
	)
		throw Error("pa trace list | show ID | export ID | prefix [ID]");
	const dir = join(data, "developer-traces");
	mkdirSync(dir, { recursive: true, mode: 0o700 });
	const scrub = redactText();
	const prefixes = new Map<unknown, Fields>();
	for (const file of files(dir).reverse())
		for await (const line of createInterface({
			input: createReadStream(join(dir, file)),
			crlfDelay: Infinity,
		})) {
			if (!line) continue;
			if (
				op === "prefix" &&
				!line.includes('"action":"provider.prefix"') &&
				!line.includes('"action":"provider.request"') &&
				!line.includes('"action":"usage"')
			)
				continue;
			let row: Fields;
			try {
				row = JSON.parse(line);
			} catch {
				continue;
			}
			if (!row || typeof row !== "object" || Array.isArray(row)) continue;
			if (op === "list" || op === "prefix") {
				delete row.body;
				delete row.providerText;
			}
			if (op === "prefix") {
				// Only the last transport attempt owns the request's usage.
				if (
					(row.action === "provider.prefix" ||
						(row.action === "provider.request" &&
							prefixes.get(row.parentSpanId)?.action !== "provider.prefix")) &&
					(!id ||
						[
							row.sessionId,
							row.role,
							row.spanId,
							row.parentSpanId,
							row.traceId,
							row.model,
							row.provider,
							row.cycleId,
							row.cacheRoute,
						].includes(id))
				)
					prefixes.set(row.parentSpanId, { ...row, ...usage({}) });
				const prefix = prefixes.get(row.parentSpanId);
				if (prefix && row.action === "usage") Object.assign(prefix, usage(row));
				continue;
			}
			if (
				op === "list" ||
				Object.values(row).some(
					(v) => v === id || (Array.isArray(v) && v.includes(id)),
				)
			)
				console.log(JSON.stringify(redactBody(row, scrub)));
		}
	for (const row of prefixes.values())
		console.log(JSON.stringify(redactBody(row, scrub)));
}
