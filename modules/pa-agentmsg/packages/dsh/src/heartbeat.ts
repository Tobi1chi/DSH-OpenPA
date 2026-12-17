import { fail as invariantFailure } from "node:assert/strict";
import { createDeveloperMessage } from "@deepseek-ai/dsh-llm";
import { SessionSeq, type Session, type SessionEvent, type SessionEventInput } from "@deepseek-ai/dsh-session";

const transient = new Set(["time-context", "plugin:pa-memory", "pa-memory-recall"]);
const retained = new Set(["runtime-context", "model-selection"]);

function journalSuccess(event: SessionEvent<"tool/result">) {
  const { isError, content } = event.data.message;
  if (isError || content.length !== 1 || content[0].type !== "text") return false;
  // A truncated or unrecognised result cannot confirm persistence.
  try { return JSON.parse(content[0].text)?.ok === true; }
  catch { return false; }
}

// Only complete, unmixed turns qualify. Match both the request and the tool
// dispatch against each result so a pending call can never lose its handle.
function removable(events: SessionEvent[]) {
  let heartbeat = false;
  let answered = false;
  const requested = new Map<string, string>();
  const pending = new Set<string>();
  const remove = new Set<SessionSeq>();
  for (const event of events) {
    switch (event.type) {
      case "user/message": {
        const source = event.data.source;
        if (retained.has(source.kind)) continue;
        if (source.kind === "pa-agentmsg") {
          if (source.token || source.replyTo || source.messageIds?.length || source.weeklyReports?.length) return;
          if (source.heartbeat && !source.batch && !heartbeat) heartbeat = true;
          // Without an IM gateway, even an empty inbox supplies a delivery hint.
          else if (!source.batch || source.messageIds?.length !== 0) return;
        } else if (!transient.has(source.kind)) return;
        break;
      }
      case "assistant/message":
        if (event.data.interrupted) return;
        answered = true;
        for (const block of event.data.message.content) {
          if (block.type === "reasoning" || (block.type === "text" && !block.text.trim())) continue;
          if (block.type !== "tool-call" || (block.name !== "journal_read" && block.name !== "journal_write")) return;
          requested.set(block.id, block.name);
        }
        break;
      case "tool/call":
        if (requested.get(event.data.callId) !== event.data.name) return;
        requested.delete(event.data.callId);
        pending.add(event.data.callId);
        continue;
      case "tool/result":
        if (!pending.delete(event.data.message.toolCallId) || !journalSuccess(event)) return;
        break;
      case "assistant/attempt":
        return;
      default:
        continue;
    }
    if (event.surfaceOp !== "append") return;
    remove.add(event.seq);
  }
  if (heartbeat && answered && !requested.size && !pending.size) return remove;
}

// DSH retains the original events. Empty developer nodes project to no wire
// message. Split at runtime / system / tool updates and replace atomically.
export function pruneHeartbeat(session: Session, step: SessionEvent<"step/start">) {
  const events: SessionEvent[] = [];
  let expected = step.data.turn - 1;
  let previous: number | undefined;
  for (let i = step.seq - 1; ; i--) {
    if (i < 0) return;
    const event = session.eventAt(SessionSeq(i));
    if (!event || event.type.startsWith("compaction/")) return;
    if (previous === undefined) {
      if (event.type === "turn/end") {
        if (event.data.turn !== expected || event.data.reason.kind !== "completed") return;
        previous = event.data.turn;
      } else if (event.type === "turn/start" && event.data.turn !== step.data.turn) return;
      continue;
    }
    if (event.type === "turn/end") return;
    if (event.type === "turn/start") {
      if (event.data.turn !== previous) return;
      // An empty wake-up can finish after claiming its inbox, before step 1.
      if (events.every(e => e.type === "agent/inbox/spliced")) {
        events.length = 0;
        previous = undefined;
        expected--;
        continue;
      }
      break;
    }
    events.push(event);
  }
  const remove = removable(events.reverse());
  if (!remove) return;
  const ranges: SessionSeq[][] = [];
  let range: SessionSeq[] | undefined;
  for (const seq of session.surface.nodes) {
    if (!remove.delete(seq)) {
      range = undefined;
      continue;
    }
    if (!range) { range = []; ranges.push(range); }
    range.push(seq);
  }
  // A previous compaction or a replayed replacement already owns this turn.
  if (remove.size) return;
  session.append(ranges.map((seqs): SessionEventInput => [
    "developer/message",
    { ...step.data, message: createDeveloperMessage({ source: { kind: "pa-agentmsg" }, content: [] }) },
    { surfaceOp: { op: "replace", startSeq: seqs[0], endSeq: (seqs.at(-1) ?? invariantFailure("Expected seqs.at")) }, sourceEventSeqs: seqs },
  ]));
}
