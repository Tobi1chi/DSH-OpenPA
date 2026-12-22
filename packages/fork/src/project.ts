import type { Agent } from "@deepseek-ai/dsh-agent";
import { ToolCallId, type UserMessage } from "@deepseek-ai/dsh-llm";
import { deriveEventMessage, foldSurface, SessionSeq, type SessionEvent } from "@deepseek-ai/dsh-session";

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

// DSH records a non-waking injection as a durable splice. Normal disposal
// clears the queue, but a passive result already acknowledged by the host
// remains part of the committed history. Never replay ordinary inbox items.
export function initialReceipts(event: SessionEvent): UserMessage[] {
  return event.type === "agent/inbox/spliced" && event.data.target === "next-step"
    ? event.data.inserted.filter(m => m.source.kind === "pa-fork-result") : [];
}

export function coldResults(events: readonly SessionEvent[], through = events.length) {
  const entries = new Map<string, { seq: number; message: UserMessage }>();
  for (let i = 0; i < through; i++) {
    const event = events[i];
    // After first admission the visible surface is authoritative, including
    // compaction and replacement. Nothing may be resurrected behind it.
    if (event.surfaceOp) return [];
    for (const message of initialReceipts(event))
      entries.set(message.id, { seq: event.seq, message });
  }
  return [...entries.values()];
}

/** Carry speaker provenance across sanitized forks without copying the call route. */
export function isVoiceDelegation(message: Pick<UserMessage, "source" | "id">): boolean {
  if (message.source.kind !== "user") return false;
  const source = message.source as { delegatedVoice?: boolean; paMessage?: { channel?: string; id?: string } };
  const origin = source.paMessage;
  if (origin) return origin.channel === "voice" && !!origin.id?.startsWith("pa-voice:");
  return source.delegatedVoice === true || message.id.startsWith("pa-voice:");
}

function projectedSource(message: UserMessage) {
  if (isVoiceDelegation(message)) return { kind: "user", delegatedVoice: true };
  const { kind } = message.source;
  // A quoted recall block is not a receipt. Keep only the trusted producer
  // role needed to recognize the existing evidence, without its run ID.
  if (kind === "pa-fork-result" && message.source.role === "recall") return { kind, role: "recall" };
  return { kind };
}

// A committed context can extend past the last turn. Use the same immutable
// event cut for the branch seed and for advancing the parent's cycle.
export function committed(agent: Agent) {
  const events = agent.session.snapshotEvents();
  let boundary = events.findLastIndex((e) => e.type === "turn/end") + 1;
  for (let i = boundary; i < events.length; i++) {
    const e = events[i];
    if (e.type === "turn/start") break;
    if (initialReceipts(e).length || e.type === "user/message" && (e.data.source.kind === "pa-fork-result" ||
      String(e.data.source.kind) === "compact-checkpoint")) boundary = i + 1;
  }
  return { events, cut: Object.freeze({ boundary, endTime: events[boundary - 1]?.time ?? 0 }) };
}

export function project(agent: Agent, from: number, history: History, n: number, pool?: string,
  replay?: { provider: string; model: string }, snapshot = committed(agent)) {
  if (history === "snapshot") return [];
  const { events, cut } = snapshot;
  const complete = events.slice(0, cut.boundary);
  // A running turn can already have replaced Main's system prompt or
  // projected attachments. Freeze both the log and the surface at the cut.
  const projections = agent.ctx.sessions.messageProjections;
  const changed = events.slice(cut.boundary).some(e => (e.surfaceOp && e.surfaceOp !== "append") ||
    projections.some(p => p.type === e.type));
  const prior = changed ? foldSurface(complete, projections) : undefined;
  const nodes = prior?.nodes ?? agent.session.surface.nodes;
  const visible = new Map(nodes.map((seq, i) => [seq, i]));
  const turns = complete.filter((e) => e.type === "turn/start" && e.seq >= from);
  const start = history === "recent" ? (turns.at(-Math.max(1, n))?.seq ?? from) : from;
  // A replacement at surface node zero may have a later event sequence. Only
  // that node (or the baseline at a cycle cut) belongs at the front. Preserve
  // subsequent in-history system updates at their original steps.
  const headSeq = nodes[0];
  const head = complete.findLast((e) => e.type === "system/message" && visible.has(e.seq) &&
    (e.seq < start || e.seq === headSeq) && e.data.message.content.length);
  // A checkpoint's log sequence is newer than the retained tail, but its
  // surface position precedes that tail.
  const checkpoints = new Map<SessionSeq, number>();
  for (const [seq, rank] of visible) {
    const e = events[seq];
    if (seq >= start && e.type === "user/message" && String(e.data.source.kind) === "compact-checkpoint")
      checkpoints.set(seq, rank);
  }
  const selected = complete.filter(e => e.seq >= start && !checkpoints.has(e.seq));
  const key = (turn: number, step: number, id: string) => JSON.stringify([turn, step, id]);
  const pairs = new Map<string, ReturnType<typeof ToolCallId>>();
  for (const e of selected)
    if (e.type === "tool/result" && visible.has(e.seq))
      pairs.set(key(e.data.turn, e.data.step, e.data.message.toolCallId), ToolCallId("call_" + e.seq));
  // Tool dispatch events themselves have no surfaceOp; a shadowed tool result
  // must also remove the corresponding dispatch from native replay.
  const source = selected
    .filter(
      (e) =>
        [
          "turn/start",
          "step/start",
          "system/message",
          "user/message",
          "assistant/message",
          "tool/call",
          "tool/result",
          "step/end",
          "turn/end",
        ].includes(e.type) &&
        (!e.surfaceOp || visible.has(e.seq)) &&
        (e.type !== "tool/call" || pairs.has(key(e.data.turn, e.data.step, e.data.callId))) &&
        (e.type !== "system/message" || (e !== head && e.seq !== headSeq && e.data.message.content.length > 0)),
    );
  const first = source.findIndex((e) => e.type === "step/start");
  if (source[0]?.type === "user/message" && source[0].data.source.kind === "pa-fork-result") {
    const initial = head ?? complete[headSeq];
    if (initial?.type === "system/message") source.unshift(initial);
  } else if (first >= 0 && head) source.splice(first + 1, 0, head);
  let cursor = 0;
  for (const [seq, rank] of checkpoints) {
    while (cursor < source.length && (visible.get(source[cursor].seq) ?? -1) < rank) cursor++;
    source.splice(cursor++, 0, events[seq]);
  }
  const cache = mirrors.get(agent) ?? new Map<string, Entry>();
  const old = pool ? cache.get(pool) : undefined;
  // Only an exactly matching committed prefix may be extended. A changed
  // surface (including attachment projections) invalidates that prefix.
  const derived = source.map((e) => !e.surfaceOp ? null : prior
    ? deriveEventMessage(e, prior.projectedMessages) : agent.session.deriveEventMessage(e));
  // A full Fork on the parent's route can replay the visible messages verbatim.
  // Keep the cycle cut, not the raw event log, stream frames or hidden messages.
  // A mixed-model cycle takes the normal sanitized projection as a unit.
  if (replay && derived.every((m, i) => (!source[i].surfaceOp || m) &&
      (m?.role !== "assistant" || (m.source.provider === replay.provider && m.source.model === replay.model)))) {
    return source.map((e, i) => {
      const m = derived[i];
      const data = !m ? e.data : m.role === "user" ? m :
        { ...e.data, message: m, ...(m.role === "assistant" ? { stream: [] } : {}) };
      return { seq: SessionSeq(i), time: e.time, type: e.type, data,
        ...(e.surfaceOp ? { surfaceOp: "append" } : {}) } as SessionEvent;
    });
  }
  const keys = pool ? source.map((e, i) => identity(derived[i] ?? e)) : [];
  const prefix =
    old && old.keys.length <= keys.length && old.keys.every((k, i) => keys[i] === k) ? old : undefined;
  const offset = prefix?.keys.length ?? 0;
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
      const m = derived[index] ?? (e.type === "system/message" && !e.data.message.content.length ? e.data.message : null);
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
            attachment: {
              attachmentId, bytes, name, width, height, mediaType,
              ...(dimensions ? { originalDimensions: dimensions } : {}),
            },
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
      const toolCallId = m.role === "tool" ? pairs.get(key(d.turn, d.step, m.toolCallId)) : undefined;
      const source =
        m.role === "assistant"
          ? { kind: "model", provider: m.source?.provider || "unknown", model: m.source?.model || "unknown" }
          : m.role === "tool"
            ? { kind: "tool", callId: toolCallId }
            : m.role === "user" ? projectedSource(m) : { kind: "system-prompt" };
      data.message = {
        id: m.id,
        role: m.role,
        source,
        content,
        ...(m.role === "tool" ? { toolCallId, isError: !!m.isError } : {}),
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
