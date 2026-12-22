import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import { createUserMessage, type UserMessage } from "@deepseek-ai/dsh-llm";
import { coldResults, initialReceipts } from "./project.ts";

type Role = Extract<UserMessage["source"], {kind: "pa-fork-result"}>["role"];
type Pending = {
  message: UserMessage;
  later: Set<string>;
  admitted?: UserMessage[];
  cancel(reason: unknown): void;
  check(): void;
  done: PromiseWithResolvers<string>;
};
type Lane = {
  pending: Map<string, Pending>;
  receipts: Map<string, string>;
};
const keyOf = (role: Role, id: string) => role + ":" + id;

// During a turn, keep passive input outside nextStep: any item there can
// re-open sampling after a final answer. A Session commit is the receipt.
export function resultWriter(ctx: Context, shutdown: AbortSignal, lifetime: (agent: Agent) => AbortSignal | undefined,
  boundary: (agent: Agent) => number) {
  const lanes = new WeakMap<Agent["session"], Lane>();
  function laneFor(agent: Agent) {
    const session = agent.session;
    let lane = lanes.get(session);
    if (!lane) {
      lane = { pending: new Map(), receipts: new Map() };
      for (const event of session.snapshotEvents(session.inheritedEventCount)) {
        for (const message of event.type === "user/message" ? [event.data] : initialReceipts(event)) {
          const source = message.source;
          if (source.kind === "pa-fork-result")
            lane.receipts.set(keyOf(source.role, source.runId), message.id);
        }
      }
      lanes.set(session, lane);
    }
    return lane;
  }
  ctx.on("session/event", (session, event) => {
    const lane = lanes.get(session);
    if (!lane) return;
    if (event.type === "user/message" && event.data.source.kind === "pa-fork-result") {
      const key = keyOf(event.data.source.role, event.data.source.runId);
      lane.receipts.set(key, event.data.id);
      lane.pending.get(key)?.done.resolve(event.data.id);
      lane.pending.delete(key);
    } else if (event.type === "step/start") {
      // The outer pre-step wrappers have settled. Revocation removes only the
      // staged item; DSH has not committed this step's messages yet.
      for (const item of lane.pending.values()) {
        if (!item.admitted) continue;
        try {
          item.check();
        } catch (error) {
          item.cancel(error);
        }
      }
    } else if (event.type === "turn/end") {
      // A cancelled step may have admitted messages but never logged them.
      for (const item of lane.pending.values()) item.admitted = undefined;
    }
  });
  ctx.on("agent/disposed", ({ agent }) => {
    for (const item of lanes.get(agent.session)?.pending.values() ?? [])
      item.cancel(new DOMException("目标会话已释放", "AbortError"));
    lanes.delete(agent.session);
  });
  ctx.on("agent/inbox/inserted", ({agent, message}) => {
    for (const item of lanes.get(agent.session)?.pending.values() ?? []) item.later.add(message.id);
  });
  // Register after the host's policy, recall and inbox listeners. Stage
  // into the outer decision, independent of any arrays they rebuild.
  let off: (() => void) | undefined;
  let stale = true;
  // Cordis snapshots a waterfall's listeners at dispatch. A reloaded plugin
  // may wrap (and clone) the final array, so refresh only future dispatches.
  ctx.on("internal/listener", name => {
    if (name !== "agent/pre-step" || !off || stale) return;
    stale = true;
    queueMicrotask(attach);
  });
  function attach() {
    if (!stale || shutdown.aborted) return;
    off?.();
    off = ctx.on("agent/pre-step", async ({agent, signal, step, messages: claimed}, next) => {
      const hadInput = claimed.length > 0;
      const decision = await next();
      const lane = lanes.get(agent.session);
      if (decision.kind !== "enter" || signal.aborted) return decision;
      // Empty initial/filtered wakes must stay empty. Ordinary tool continuations
      // already have a next step, even with no newly claimed messages.
      if (!decision.messages.length && (step === 1 || hadInput)) return decision;
      const cold = !agent.session.surface.nodes.length ? coldResults(agent.session.snapshotEvents()) : [];
      if (!cold.length && !lane?.pending.size) return decision;
      const queued = [...agent.inbox.nextStep, ...agent.inbox.nextTurn];
      let messages = [...decision.messages];
      if (cold.length) {
        // Keep live claims in their original position. Only missing receipts
        // from this cycle predate the newly claimed input after a restart.
        const from = boundary(agent);
        const existing = new Set([...claimed, ...messages, ...queued].map(m => m.id));
        const expired = new Set(cold.filter(r => r.seq < from).map(r => r.message.id));
        const restored = cold.filter(r => r.seq >= from && !existing.has(r.message.id)).map(r => r.message);
        messages = [...restored, ...messages.filter(m => !expired.has(m.id))];
      }
      if (!lane?.pending.size) return { ...decision, messages };
      for (const item of lane.pending.values()) {
        if (item.admitted) continue;
        if (queued.some(m => !item.later.has(m.id))) break;
        const index = messages.findIndex(m => item.later.has(m.id));
        messages.splice(index < 0 ? messages.length : index, 0, item.message);
        item.admitted = messages;
      }
      return { ...decision, messages };
    }, { prepend: true });
    stale = false;
  }
  // A resumed session may take its first step before a new producer appears.
  attach();

  return async function appendResult(parent: Agent, role: Role, runId: string, text: string,
    options: { signal?: AbortSignal; beforeCommit?(): void } = {}) {
    const owner = lifetime(parent);
    const signal = AbortSignal.any([shutdown, ...(owner ? [owner] : []), ...(options.signal ? [options.signal] : [])]);
    signal.throwIfAborted();
    attach();
    const lane = laneFor(parent);
    const key = keyOf(role, runId);
    const delivered = lane.receipts.get(key);
    if (delivered) return delivered;
    const queued = parent.inbox.nextStep.find(m => m.source.kind === "pa-fork-result" &&
      m.source.role === role && m.source.runId === runId);
    if (queued) return queued.id;
    const pending = lane.pending.get(key);
    if (pending) return pending.done.promise;
    const message = createUserMessage({
      source: { kind: "pa-fork-result", role, runId },
      content: [{ type: "text", text }],
    });
    const done = Promise.withResolvers<string>();
    const item: Pending = {
      message, done, later: new Set(),
      cancel(reason) {
        if (lane.pending.get(key) !== item) return;
        lane.pending.delete(key);
        if (item.admitted) {
          const index = item.admitted.indexOf(message);
          if (index >= 0) item.admitted.splice(index, 1);
        }
        done.reject(reason);
      },
      check() {
        signal.throwIfAborted();
        if (ctx.agents.get(parent.session.id) !== parent) throw Error("目标会话已释放");
        options.beforeCommit?.();
      },
    };
    lane.pending.set(key, item);
    const cancel = () => item.cancel(signal.reason);
    signal.addEventListener("abort", cancel, { once: true });
    // Yield to any existing maintenance or turn. If DSH takes a natural step
    // first, the pre-step handler above will consume this same entry instead.
    const flush = async () => {
      do {
        await parent.whenIdle();
        if (lane.pending.get(key) !== item) return;
      } while (parent.status === "running");
      item.check();
      // Only DSH's first real step can install the protected system head.
      // Persist early results in the non-waking inbox until that step.
      if (!parent.session.surface.nodes.length) {
        parent.inject(message);
        lane.receipts.set(key, message.id);
        done.resolve(message.id);
        return;
      }
      parent.session.append("user/message", message, { surfaceOp: "append" });
    };
    void flush().catch(done.reject);
    try {
      return await done.promise;
    } finally {
      signal.removeEventListener("abort", cancel);
      if (lane.pending.get(key) === item) lane.pending.delete(key);
    }
  };
}
