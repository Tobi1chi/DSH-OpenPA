import { AsyncLocalStorage } from "node:async_hooks";
import { channel } from "node:diagnostics_channel";
import { zstdDecompressSync } from "node:zlib";
import type { StreamChunk } from "@deepseek-ai/dsh-llm";
import { redactBody } from "./redact.ts";

const active = new AsyncLocalStorage<string>();
type Fields = Record<string, unknown>;
type Request = { method: string; path: string };
type Dispatch = { meta: Fields; attempts: number; status: string };
const limit = 8 * 1024 * 1024;

// Lazy adapters may initiate a new HTTP attempt on any next(). Scope only
// their execution, never the caller consuming a yielded chunk or running tools.
export async function* inDispatch(span: string, start: () => AsyncIterable<StreamChunk>) {
	const iterator = active.run(span, () => start()[Symbol.asyncIterator]());
	let done = false;
	try {
		while (true) {
			const result = await active.run(span, () => iterator.next());
			if (result.done) {
				done = true;
				return;
			}
			yield result.value;
		}
	} finally {
		if (!done) await active.run(span, () => iterator.return?.());
	}
}

export function transportTracker(write: (fields: Fields, body?: unknown) => void) {
	const content = process.env.PA_TRACE_CONTENT === "redacted";
	const calls = new Map<string, Dispatch>();
	const pending = new WeakMap<
		Request,
		{
			call: Dispatch;
			transport: string;
			parts: Buffer[];
			bytes: number;
		}
	>();

	function event(fields: Fields) {
		const { action, spanId } = fields;
		if (typeof spanId !== "string") return;
		if (action === "request") {
			const { sessionId, role, model, provider, turn, step, purpose, cycleId, parentSessionId } = fields;
			calls.set(spanId, {
				meta: { spanId, sessionId, role, model, provider, turn, step, purpose, cycleId, parentSessionId },
				attempts: 0,
				status: "unavailable",
			});
		}
		if (action === "finish" || action === "interrupted") {
			const call = calls.get(spanId);
			if (call) {
				fields.wireAttempts = call.attempts;
				fields.wireStatus = call.status;
			}
			calls.delete(spanId);
		}
	}

	function sent(call: Dispatch, transport: string, bytes: number, read: () => Buffer | string) {
		let body: unknown;
		let encoding: string | undefined;
		let decodedBytes: number | undefined;
		let wire: Fields | undefined;
		call.status = !content ? "metadata" : bytes > limit ? "oversize" : "unavailable";
		if (content && bytes && bytes <= limit) {
			try {
				let payload = read();
				// Pi-AI compresses Codex SSE requests. Bound the expanded copy too.
				if (Buffer.isBuffer(payload) && payload.length >= 4 && payload.readUInt32LE(0) === 0xfd2fb528) {
					encoding = "zstd";
					payload = zstdDecompressSync(payload, { maxOutputLength: limit });
					decodedBytes = payload.byteLength;
				}
				const raw = JSON.parse(
					typeof payload === "string" ? payload : new TextDecoder("utf-8", { fatal: true }).decode(payload),
				);
				if (raw && typeof raw === "object" && !Array.isArray(raw)) {
					const clean = redactBody(raw) as Fields;
					body = clean;
					const input = clean.messages ?? clean.input;
					const effort =
						(clean.output_config as Fields | undefined)?.effort ??
						clean.reasoning_effort ??
						(clean.reasoning as Fields | undefined)?.effort;
					wire = {
						wireModel: typeof clean.model === "string" ? clean.model : undefined,
						wireEffort: typeof effort === "string" ? effort : undefined,
						sentItems: Array.isArray(input) ? input.length : undefined,
						sentTools: Array.isArray(clean.tools) ? clean.tools.length : undefined,
					};
					call.status = "redacted";
				}
			} catch (error) {
				// The JSON or its redaction failed. Never fall back to raw bytes.
				if ((error as NodeJS.ErrnoException)?.code === "ERR_BUFFER_TOO_LARGE") call.status = "oversize";
			}
		}
		write(
			{
				...call.meta,
				...wire,
				action: "provider.request",
				transport,
				attempt: ++call.attempts,
				status: call.status,
				bytes,
				encoding,
				decodedBytes,
			},
			body,
		);
	}

	// Use the request object as identity. A pooled connection may dispatch a
	// waiting request from a different async context than the one creating it.
	const listeners = {
		create(request: Request) {
			const call = calls.get(active.getStore() ?? "");
			if (!call || request.method !== "POST") return;
			const transport = /\/(messages|chat\/completions|responses)\/?$/.exec(request.path.split("?", 1)[0])?.[1];
			if (transport) pending.set(request, { call, transport, parts: [], bytes: 0 });
		},
		bodyChunkSent(request: Request, chunk?: Uint8Array) {
			const entry = pending.get(request);
			if (!entry || !chunk) return;
			entry.bytes += chunk.byteLength;
			if (content && entry.bytes <= limit) entry.parts.push(Buffer.from(chunk));
		},
		bodySent(request: Request) {
			const entry = pending.get(request);
			if (!entry) return;
			pending.delete(request);
			if (calls.get(String(entry.call.meta.spanId)) !== entry.call) return;
			sent(entry.call, entry.transport, entry.bytes, () => Buffer.concat(entry.parts));
		},
		error(request: Request) {
			pending.delete(request);
		},
	};
	const off = Object.entries(listeners).map(([name, handler]) => {
		const source = channel("undici:request:" + name);
		const tap = (msg: unknown) => {
			// diagnostics_channel listeners must never throw into inference.
			try {
				const { request, chunk } = msg as { request: Request; chunk?: Uint8Array };
				handler(request, chunk);
			} catch {
				/* unsupported transport layout */
			}
		};
		source.subscribe(tap);
		return () => source.unsubscribe(tap);
	});
	return {
		event,
		socket(spanId: string, frame: string) {
			const call = calls.get(spanId);
			if (call) sent(call, "ws", Buffer.byteLength(frame), () => frame);
		},
		dispose() {
			calls.clear();
			for (const unsubscribe of off) unsubscribe();
		},
	};
}
