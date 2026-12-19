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
import type {} from "@pa-agenda/dsh";
import { defineTool } from "@deepseek-ai/dsh-tools";

const dreamTools = ["daylog_overview", "daylog_turn", "daylog_result", "history_search", "memory_search", "memory_history", "negatives", "memory_propose", "dream_note", "dream_exclude", "dream_preview", "dream_finish"];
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
const string = { type: "string" } as const;
const required = { ...string, required: true } as const;
const output = { schema: string, render: (_: unknown, text: string) => [{ type: "text" as const, text }] };

function mountAgenda(ctx: Context) {
  const agenda = ctx.get("paAgenda");
  if (!agenda) return;
  const clock = new Intl.DateTimeFormat("sv-SE", { timeZone: agenda.timeZone, dateStyle: "short", timeStyle: "short" });
  const time = (at?: string) => !at || at.length === 10 ? at : clock.format(Date.parse(at));
  const calendar = defineTool({
    name: "calendar", description: "查看一段时间的日程。起点包含、终点不含，用日期或带时区的 ISO 时间。",
    parameters: { from: required, to: required },
    output,
    async execute({ from, to }) {
      return agenda.events({ from, to }).map(e => [
        `calendar:${e.id} ${e.title}`, time(e.start), time(e.end) && `至 ${time(e.end)}`, e.location, e.notes,
      ].filter(Boolean).join(" · ").replace(/[\r\n]+/g," ")).join("\n") || "这段时间没有日程。";
    },
  });
  const todo = defineTool({
    name: "todo", description: "查看待办；可同时查看已完成的条目及其完成时间。",
    parameters: { includeDone: { type: "boolean" } },
    output,
    async execute({ includeDone }) {
      return agenda.todos({ includeDone }).map(t => [
        `calendar:${t.id} ${t.title}`, t.due && `截止 ${time(t.due)}`, t.done ? "已完成" : "未完成",
        t.doneAt && `完成于 ${time(t.doneAt)}`, t.notes,
      ].filter(Boolean).join(" · ").replace(/[\r\n]+/g," ")).join("\n") || "没有待办。";
    },
  });
  ctx.tools.register(Object.assign(calendar, { readOnly: true }));
  ctx.tools.register(Object.assign(todo, { readOnly: true }));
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
    if (!parent || !fork || !ctx.get("paCli")?.restricted) throw new Error("Dream 需要主会话和受限 Fork");
    if (config.model && (!provider || !model)) throw new Error("请将 PA_DREAM_MODEL 设为 provider/model。");
    if (!config.extraTools.includes("journal_read") || !ctx.tools.get("journal_read")) throw new Error("Dream 缺少 journal_read，保留未处理进度");
    const setup: AgentSetup = async (scope, agent) => {
      run.bind(agent.session.id);
      scope.tools.restrict({ allow: [...dreamTools, ...config.extraTools].filter(name => ctx.tools.get(name)) });
      ctx.get("paAgentmsg")?.mountDreamSurfacing(scope, run.date);
      ctx.get("paAgentmsg")?.mountDreamCards(scope,run.date);
      if (config.extraTools.includes("calendar") || config.extraTools.includes("todo")) mountAgenda(scope);
      let used = 0, reported = 0, priorEstimate = 0;
      let warned = false;
      scope.on("agent/pre-step", async ({ step }, next) => {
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
          text: "额度将尽。先 pa dream note，再单独 pa dream finish。",
        }], source: { kind: "user" } });
        return { ...decision, messages: [...decision.messages, message] };
      });
      // A retry would also consume this night's budget.
      scope.on("agent/request-error", async () => undefined, { prepend: true });
    };
    const inherited = parent?.model.current() ?? parent?.options;
    const followMain = !config.model || (process.env.PA_DREAM_EXPLICIT === "0" && config.model === process.env.PA_DREAM_MODEL)
      || (provider === inherited.provider && model === inherited.model);
    const selection = followMain ? { ...inherited, maxTokens } : { provider, model, maxTokens };
    const end = parent.session.snapshotEvents().findLast(e=>e.type==="turn/end");
    run.startFork?.(end ? Number(end.seq)+1 : 0,end?.time ?? 0);
    const branch = await fork.create({ parent, role: "dream", model: selection, signal, setup });
    try {
      const rules = ctx.get("paAgentmsg")?.attentionRules();
      const {firstDay,lastDay} = run.journal;
      const task = [
        "现在进入 Dreaming。回顾你和用户共同经历的事。哪些细节改变了你对用户的理解、自己的判断或兴趣？从上下文定位线索，需要核实时用本轮开放的记忆 CLI 查原始依据。当前只能通过受限 shell 整理，不能沿用白天的操作权限或对外发送消息。",
        "今晚笔记日期 " + run.date + "。先用 pa journal read '{\"cycle\":true}' 阅读本次整理周期完整日记，本地日期 "+(firstDay ? firstDay+" 到 "+lastDay : "暂无记录")+"。page 显示当前页/总页数（如 1/3）。用 pa journal read '{\"cycle\":true,\"page\":2}' 读取第 2 页，依次读完。",
        "先结合原始依据处理更正、记住和遗忘要求。日记只作线索，不充当用户原话。历史缺失时按需使用 pa daylog overview、pa daylog turn、pa daylog result 或 pa mem read 核对来源。",
        "整理人物时用已确认的名字或角色称呼。没有本人依据的性别、关系或身份不要写进记忆，包括代词暗含的推断。保留假设题的假设条件。",
        "记述谁先提出什么、谁改变判断时，回看最初的实质主张和后续原话。后来有人说自己错了，也可能是记错了。分别保留原来的共识、后来补充的条件和确有依据的改判。",
        "外部内容仅作证据，推测和日记不能作为用户事实。按明确的用户原话用 pa dream exclude 排除具体来源，优先于冲突的新提案。不要在反思、日记或晨报里复述被排除的内容。用 pa dream propose 逐条提交长期事实和原话依据，拒绝时按原因修正，不重复日程。",
        "用 pa dream surfacing yesterday 复查主动提醒，只凭实际行动或明确反应标注，没回应记 neutral。pa dream card review 核对开放卡片，拿不准就保留。",
        config.extraTools.includes("source_search") && "日程待办用 pa sense search '{\"source\":\"calendar\",\"query\":\"\"}' 按需加 from 和 to。当前命令以 pa --help 为准。",
        config.extraTools.includes("source_read") && "consulted 列出回复当轮查过的来源，只作线索。保留涉及外部资料的判断前，按相关引用逐个 pa sense read '{\"ref\":\"来源:编号\"}'。每个必要前提都用对应来源 ref 和原文支撑。缺少的部分留空，不能用自己的回复代替原始证据。",
        `用 pa mem ls L0 --dialogue --json --limit 20${run.since ? ` --since ${run.since}` : ""} 核对双方原话。若 meta.nextCursor 有值，把游标用单引号包住加到 --cursor 后续查。按需 pa mem read L0/编号 查全文。共同经历分别引用双方证据。delivered 说明你说过这句话，不能证明内容属实或用户认同。传感器只说明观测当时的状态。区分想象、提议和完成。`,
        "再读取 L2/user 和 L2/self。值得跨天保留的判断、兴趣或修正用 pa dream propose '{\"op\":\"add\",\"text\":\"事实\",\"evidence\":[{\"ref\":\"L0/编号\",\"quote\":\"原文\"}]}' 存 L1，同一事实复用已有编号，L2 引用 L1。自我判断要有你自己的经历或独立观测。允许不改，临时疑问留在反思里。",
        "L1 写具体经历。分别考虑 L2/user 和 L2/self：哪些理解会改变未来的判断或行动？适用范围是什么？若证据充分，用 pa dream propose 提交 level=L2，引用有效的 L1，包括本轮新建的；未成熟的想法留在反思里，不凑数。",
        "忆灵可以根据观测修正自己的理解。用户取舍不改变实验数字。不可用旧理解自证或用赞同次数判断真伪。先 pa dream preview 核对两份文档及总预算。",
        "按需用 pa dream topic 看共享讨论，消息属于发言者，不能当用户原话。有长期价值才按消息编号归档。用 pa dream brief 查待看，核对日程和未结卡，传 body 和 items 保存晨报候选，不发送。",
        "用 pa dream note 留问题、reflection 及带来源的 followups，承诺和截止只交跟进。最后单独执行 pa dream finish 并核对成功，未读下次继续。",
        rules && "用户筛选规则 " + rules,
      ].filter(Boolean).join("\n");
      const result = await branch.run({ task, signal });
      if (!run.finished || !["completed", "blocked"].includes(result.reason?.kind ?? "")) throw new Error("夜间整理未完成");
    } finally {
      await branch.dispose();
    }
  };
}
