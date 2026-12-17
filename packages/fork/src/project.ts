import type { Agent } from "@deepseek-ai/dsh-agent";
import { ToolCallId } from "@deepseek-ai/dsh-llm";
import { SessionSeq, type SessionEvent } from "@deepseek-ai/dsh-session";

export type History = "full" | "recent" | "snapshot";
type Entry = { keys: number[]; clean: SessionEvent[] };
const ids = new WeakMap<object, number>();
let serial = 0;
function identity(value: object) {
  const existing = ids.get(value);
  if (existing) return existing;
  ids.set(value, ++serial);
  return serial;
}
const mirrors = new WeakMap<Agent, Map<string, Entry>>();

// DSH does not attest the API revision on historical messages. Even a matching
// route is therefore projected. Only new steps in the child keep native replay.
export function project(agent: Agent, from: number, history: History, n: number, pool?: string) {
  if (history === "snapshot") return [];
  const events = agent.session.snapshotEvents();
  const end = events.findLastIndex((e) => e.type === "turn/end") + 1;
  const complete = events.slice(0, end);
  const visible = new Set(agent.session.surface.nodes);
  const turns = complete.filter((e) => e.type === "turn/start" && e.seq >= from);
  const start = history === "recent" ? (turns.at(-Math.max(1, n))?.seq ?? from) : from;
  const head = complete.findLast((e) => e.type === "system/message" && visible.has(e.seq));
  const source = complete
    .slice(start)
    .filter(
      (e) =>
        [
          "turn/start",
          "step/start",
          "user/message",
          "assistant/message",
          "tool/call",
          "tool/result",
          "step/end",
          "turn/end",
        ].includes(e.type) &&
        (!e.surfaceOp || visible.has(e.seq)),
    );
  const first = source.findIndex((e) => e.type === "step/start");
  if (first >= 0 && head) source.splice(first + 1, 0, head);
  const cache = mirrors.get(agent) ?? new Map<string, Entry>();
  const old = pool ? cache.get(pool) : undefined;
  // Only an exactly matching committed prefix may be extended. A changed
  // surface (including attachment projections) invalidates that prefix.
  const derived = source.map((e) => (e.surfaceOp ? agent.session.deriveEventMessage(e) : null));
  const keys = pool ? source.map((e, i) => identity(derived[i] ?? e)) : [];
  const prefix =
    old && old.keys.length <= keys.length && old.keys.every((k, i) => keys[i] === k) ? old : undefined;
  const offset = prefix?.keys.length ?? 0;
  const key = (turn: number, step: number, id: string) => JSON.stringify([turn, step, id]);
  const pairs = new Map<string, ReturnType<typeof ToolCallId>>();
  for (const e of source.slice(offset))
    if (e.type === "tool/result")
      pairs.set(key(e.data.turn, e.data.step, e.data.message.toolCallId), ToolCallId("call_" + e.seq));
  const called = new Set<string>();
  const output: SessionEvent[] = prefix?.clean.slice() ?? [];
  for (let index = offset; index < source.length; index++) {
    const e = source[index];
    const d = e.data as { turn: number; step: number; reason?: { kind: string } };
    const data: Record<string, unknown> = {
      ...(d.turn != null ? { turn: d.turn } : {}),
      ...(d.step != null ? { step: d.step } : {}),
    };
    if (
      e.type === "assistant/message" ||
      e.type === "user/message" ||
      e.type === "system/message" ||
      e.type === "tool/result"
    ) {
      const m = derived[index];
      if (!m) continue;
      const content = [];
      for (const b of m.content) {
        if (b.type === "text") content.push({ type: b.type, text: b.text });
        if (b.type === "file") {
          const { attachmentId, bytes, name } = b.attachment;
          content.push({ type: b.type, attachment: { attachmentId, bytes, name } });
        }
        if (b.type === "image") {
          const { attachmentId, bytes, name, width, height, mediaType, originalDimensions } = b.attachment;
          const dimensions = originalDimensions && {
            width: originalDimensions.width,
            height: originalDimensions.height,
          };
          content.push({
            type: b.type,
            attachment: { attachmentId, bytes, name, width, height, mediaType, originalDimensions: dimensions },
            ...(b.offloaded ? { offloaded: true } : {}),
          });
        }
        if (b.type === "tool-call" && m.role === "assistant" && pairs.has(key(d.turn, d.step, b.id))) {
          called.add(key(d.turn, d.step, b.id));
          content.push({
            type: b.type,
            id: pairs.get(key(d.turn, d.step, b.id)),
            name: b.name,
            arguments: b.arguments,
          });
        }
      }
      if (!content.length && m.role === "assistant") continue;
      if (m.role === "tool" && !called.has(key(d.turn, d.step, m.toolCallId))) continue;
      const source =
        m.role === "assistant"
          ? { kind: "model", provider: m.source?.provider || "unknown", model: m.source?.model || "unknown" }
          : m.role === "tool"
            ? { kind: "tool", callId: pairs.get(key(d.turn, d.step, m.toolCallId)) }
            : { kind: m.role === "system" ? "system-prompt" : (m.source?.kind ?? "user") };
      data.message = {
        id: m.id,
        role: m.role,
        source,
        content,
        ...(m.role === "tool" ? { toolCallId: source.callId, isError: !!m.isError } : {}),
      };
      if (m.role === "user") {
        Object.assign(data, data.message);
        delete data.message;
        delete data.turn;
        delete data.step;
      }
      if (m.role === "assistant") data.stream = [];
    } else if (e.type === "tool/call") {
      if (!called.has(key(d.turn, d.step, e.data.callId))) continue;
      Object.assign(data, {
        callId: pairs.get(key(d.turn, d.step, e.data.callId)),
        name: e.data.name,
        arguments: e.data.arguments,
      });
    } else if (d.reason?.kind) data.reason = { kind: d.reason.kind };
    const i = output.length;
    const clean = {
      seq: SessionSeq(i),
      time: e.time,
      type: e.type,
      data,
      ...(e.surfaceOp ? { surfaceOp: "append" } : {}),
    } as SessionEvent;
    output.push(clean);
  }
  if (pool) {
    if (cache.size >= 4) cache.clear();
    cache.set(pool, { keys, clean: output.slice() });
    mirrors.set(agent, cache);
  }
  return output;
}
