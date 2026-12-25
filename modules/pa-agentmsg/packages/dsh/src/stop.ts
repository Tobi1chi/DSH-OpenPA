import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { UserMessage } from "@deepseek-ai/dsh-llm";
import type {} from "@deepseek-ai/dsh-subagent";

export interface StopResult {
  /** Whether anything was running. */
  stopped: boolean;
  /** Workers she had sent out that were interrupted as well. */
  workers: number;
  /** Commands she or those workers had left in the background. They keep running. */
  background: number;
  /** False when something had not wound down yet after the wait. */
  settled: boolean;
}
export interface MobileControl { stop(): Promise<StopResult> }

interface Jobs { list(caller: string): { kind: string; status: string; owner?: string }[] }

/** The owner's stop button: ends the current turn the way the web page does, plus the workers under it. */
export function installStop(ctx: Context, options: {
  agent(): Agent | undefined;
  /** Ends an idle-time exploration, if one is running. */
  interruptExploration(): boolean;
  waitMs?: number;
}): MobileControl {
  // An interrupted worker reports to its parent, which would wake her right
  // after the stop. Those reports wait here for the next real input.
  const halted = new Set<string>();
  const held: UserMessage[] = [];
  const report = (m: UserMessage) =>
    m.source.kind === "subagent-settled" && m.source.stopReason === "aborted" && halted.has(m.source.senderSessionId);

  ctx.on("agent/pre-step", async (payload, next) => {
    if (payload.agent !== options.agent()) return next();
    const reports = payload.messages.filter(report);
    for (const m of reports) if (m.source.kind === "subagent-settled") halted.delete(m.source.senderSessionId);
    if (payload.step === 1 && reports.length && reports.length === payload.messages.length) {
      held.push(...reports);
      return { kind: "enter", messages: [] };
    }
    const decision = await next();
    if (decision.kind !== "enter" || !decision.messages.length || payload.signal.aborted) return decision;
    return { ...decision, messages: [...held.splice(0), ...decision.messages] };
  }, { prepend: true });

  return {
    async stop() {
      const agent = options.agent();
      if (!agent) throw new Error("主 PA 还没连上。");
      const subagents = ctx.get("subagents");
      const under = (worker: Agent) => {
        try { return subagents?.rootOf(worker) === agent; } catch { return false; }
      };
      const workers = ctx.agents.list().filter(a =>
        a !== agent && a.status === "running" && a.session.header.origin === "subagent" && under(a));
      const busy = agent.status === "running";
      // Unread messages stay for the next turn, nothing the owner sent is lost.
      if (busy) agent.cancel({ kind: "user" }, { keepInbox: true });
      for (const worker of workers) {
        halted.add(worker.id);
        subagents?.interrupt(worker.id, { kind: "user" });
      }
      const exploring = options.interruptExploration();
      let timer: NodeJS.Timeout | undefined;
      const settled = await Promise.race([
        Promise.all([agent, ...workers].map(a => a.whenIdle())).then(() => true, () => true),
        new Promise<false>(resolve => { timer = setTimeout(() => resolve(false), options.waitMs ?? 3000); }),
      ]);
      clearTimeout(timer);
      const jobs = ctx.get("jobs" as never) as Jobs | undefined;
      return {
        stopped: busy || workers.length > 0 || exploring, workers: workers.length, settled,
        background: [agent, ...workers].flatMap(a => jobs?.list(a.id).filter(job =>
          job.owner === a.id && job.kind === "bash" && job.status === "running") ?? []).length,
      };
    },
  };
}
