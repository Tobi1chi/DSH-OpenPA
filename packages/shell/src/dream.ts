import type { AgentSetup } from "@deepseek-ai/dsh-agent";
import type {} from "@pa-app/fork";
import type { Context } from "@deepseek-ai/cordis";
import type {} from "@deepseek-ai/dsh-agent-preset-registry";
import type {} from "@deepseek-ai/dsh-token-meter";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { SessionId } from "@deepseek-ai/dsh-session";
import type { DreamAgentRun } from "@pa-mem/dsh";
import type { DreamNote, MorningMemoryDigest } from "@pa-mem/core";
import type { PaAgentmsg } from "@pa-agentmsg/dsh";
import type {} from "@deepseek-ai/dsh-tools";

export const dreamTools = ["daylog_overview", "daylog_turn", "daylog_result", "history_search", "memory_search", "memory_history", "negatives", "memory_propose", "dream_note", "dream_exclude", "dream_preview", "dream_finish"];
export const dreamSourceTools = ["source_list", "source_search", "source_read"];

type NightResult = { status: "done"; note: DreamNote; digest?: MorningMemoryDigest | null } | { status: "failed" };

export async function publishDream(bus: Pick<PaAgentmsg, "publish" | "publishWeeklyStats">, date: string, result: NightResult) {
  bus.publishWeeklyStats(date);
  const event = { source: "pa-shell", occurredAt: new Date().toISOString(), asked: false, trust: "system" as const };
  if (result.status === "failed") {
    const ack = await bus.publish({ ...event, id: `dream:${date}:failed`, kind: "dream.failed",
      summary: "夜里的记忆整理没跑完。", refs: [] });
    return ack.accepted || ack.duplicate;
  }
  const { followups, ...note } = result.note;
  const digest = result.digest?.items.map(item => `[${item.factId}] ${item.text}`);
  const ack = await bus.publish({ ...event, id: `dream:${date}:done`, kind: "dream.done",
    summary: "夜里的记忆整理好了。", refs: [], data: result.note.versions ? { date, versions: result.note.versions } : { note, ...(digest?.length ? { digest } : {}) } });
  if (!ack.accepted && !ack.duplicate) return false;
  if (followups?.length) {
    const handoff = await bus.publish({ ...event, id: `dream:${date}:followups`, kind: "dream.followups",
      summary: "昨晚整理发现了这些可能需要用户跟进的事。", data: { followups },
      refs: [...new Set(followups.flatMap(item => item.refs))] });
    if (!handoff.accepted && !handoff.duplicate) return false;
  }
  return true;
}
export function dreamDriver(ctx: Context, config: { model: string; extraTools: string[]; tokenBudget: number; maxSteps: number },
  shutdown: AbortSignal) {
  return async (run: DreamAgentRun) => {
    const [provider, ...modelParts] = config.model.split("/");
    const model = modelParts.join("/");
    const signal = AbortSignal.any([run.signal, shutdown]);
    const maxTokens = 4096;
    const fork = ctx.get("paFork");
    const parent = ctx.agents.get(SessionId("pa-main"));
    if (!parent || !fork) throw new Error("Dream 需要主会话和 Fork 服务");
    if (config.model && (!provider || !model)) throw new Error("请将 PA_DREAM_MODEL 设为 provider/model。");
    if (!config.extraTools.includes("journal_read") || !ctx.tools.get("journal_read", parent)) throw new Error("Dream 缺少 journal_read，保留未处理进度");
    const cli = ctx.get("paCli");
    const sandbox = cli?.restricted && cli.enabled(parent);
    const setup: AgentSetup = async (scope, agent) => {
      run.bind(agent.session.id);
      // The transaction grants only this bound agent access to its staging tools.
      for (const name of dreamTools) {
        const tool = ctx.tools.get(name);
        if (tool) scope.tools.register(tool, { when: ({ agent: caller }) => caller === agent && !run.finished });
      }
      ctx.get("paAgentmsg")?.mountDreamSurfacing(scope, run.date, agent);
      ctx.get("paAgentmsg")?.mountDreamCards(scope,run.date,agent);
      let used = 0, reported = 0, priorEstimate = 0;
      let warned = false;
      scope.on("agent/pre-step", async ({ agent: caller, step }, next) => {
        if (caller !== agent) return next();
        if (run.finished) return { kind: "reject" };
        const measured = run.usedTokens - reported;
        used += measured || priorEstimate;
        reported = run.usedTokens;
        const surface = ctx.get("tokenMeter")?.measure(agent.session).surfaceTokens ?? (JSON.stringify(agent.session.snapshotEvents()).length);
        // Reserve prompt/tool overhead and the full output allowance before admitting a request.
        const estimate = surface + 6000 + maxTokens;
        // tokenBudget <= 0 means no token cap; the step and time limits still stop a runaway run.
        const remaining = config.tokenBudget > 0 ? config.tokenBudget - used : Infinity;
        if (step > config.maxSteps || estimate > remaining) return { kind: "reject" };
        priorEstimate = estimate;
        const decision = await next();
        if (decision.kind !== "enter" || warned
          || (step < config.maxSteps - 3 && remaining >= estimate * 3 && run.remainingMs >= 60_000)) return decision;
        warned = true;
        const message = createUserMessage({ content: [{ type: "text",
          text: sandbox ? "额度将尽。先 pa dream note，再单独 pa dream finish。" : "额度将尽。先 dream_note，再单独 dream_finish。",
        }], source: { kind: "pa-fork-task" } });
        return { ...decision, messages: [...decision.messages, message] };
      });
      // A retry would also consume this night's budget.
      scope.on("agent/request-error", async () => undefined, { prepend: true });
    };
    const inherited = parent?.model.current() ?? parent?.options;
    const followMain = !config.model || (process.env.PA_DREAM_EXPLICIT === "0" && config.model === process.env.PA_DREAM_MODEL)
      || (provider === inherited.provider && model === inherited.model);
    const selection = followMain ? { ...inherited, maxTokens } : { provider, model, maxTokens };
    const branch = await fork.create({
      parent, role: "dream", model: selection, signal, setup,
      execution: sandbox ? "sandbox" : "restricted",
      allowTools: ["memory_deep_search", ...config.extraTools],
    });
    try {
      run.startFork?.(branch.cut.boundary, branch.cut.endTime);
      const rules = ctx.get("paAgentmsg")?.attentionRules();
      const { firstDay, lastDay } = run.journal;
      const command = (name: string, route: string) => sandbox ? "pa " + route : name;
      const granted = (name: string) => !!ctx.tools.get(name, branch.agent);
      const since = run.since ? ["--since", run.since] : [];
      const dialogue = ["ls", "L0", "--dialogue", "--limit", "20", ...since];
      const task = [
        "Dreaming " + run.date + "。回顾共同经历和自己的探索。用正向短句写清来源、变化、适用条件和仍拿不准的地方。",
        "先用 " + (sandbox ? `pa journal read '{"cycle":true}'` : 'journal_read {"cycle":true}') + " 按 page 逐页读完日记" +
          (firstDay ? "（" + firstDay + " 至 " + lastDay + "）" : "") + "。日记是线索，优先核对用户的更正、记住和遗忘要求。",
        granted("memory_deep_search") && (sandbox ? "用 pa mem " + dialogue.join(" ") + " --json" :
          '用 memory_deep_search ' + JSON.stringify({ argv: dialogue })) +
          " 查对话，按需翻页核对原文。共同经历按作者、时间分别引用。delivered 只证明 PA 说过什么，保留假设条件和实际结果。",
        "日志从 " + command("daylog_overview", "daylog overview") + " 接续，按需展开。明确要求遗忘时用 " +
          command("dream_exclude", "dream exclude") + " 排除来源，后文省略被排除的内容。",
        granted("source_read") && "外部观测按需用 " + command("source_read", "sense read") +
          " 回查每个来源。consulted 是查阅线索。日程以日程库为准。",
        "用 " + command("memory_propose", "dream propose") + " 逐条提交有长期价值的 L1，引用本轮读到的 ref 和原文。已有事实复用编号。" +
          "按需更新 L2/user 和 L2/self，引用有效 L1。自我判断须有自己的经历或独立观测。用 " + command("dream_preview", "dream preview") + " 核对版本与预算。",
        granted("dream_topic") && "用 " + command("dream_topic", "dream topic") +
          " 按作者核对共享讨论。若有 projects，它是 PA 内部项目索引，进展和产物位置按日记、交接回查。",
        granted("surfacing_yesterday") && "用 " + command("surfacing_yesterday", "dream surfacing yesterday") +
          " 复查主动联系，反应以实际行动或明确回应为准，无回应记 neutral。",
        granted("cards_review") && "用 " + command("cards_review", "dream card review") + " 核对开放卡，存疑保留。",
        granted("dream_brief") && "晨报候选用 " + command("dream_brief", "dream brief") + " 查看待看或保存备稿。",
        rules && "用户筛选规则 " + rules,
        "用 " + command("dream_note", "dream note") + " 留下 reflection、疑问及带 refs 的 followups。最后单独执行 " +
          command("dream_finish", "dream finish") + "，未读部分下次继续。",
      ].filter(Boolean).join("\n");
      const result = await branch.run({ task, signal });
      if (!run.finished || !["completed", "blocked"].includes(result.reason?.kind ?? "")) throw new Error("夜间整理未完成");
    } finally {
      await branch.dispose();
    }
  };
}
