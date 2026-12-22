import { channel } from "node:diagnostics_channel";
import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type { Core } from "@pa-agentmsg/core";
import type {} from "@pa-app/fork";
import type { SourceObservation } from "@pa-sense/core";
import { excerpts } from "./context.ts";

type Job = NonNullable<ReturnType<Core["scheduler"]["idle"]["claim"]>>;
type Memory = {
  prepare(agent: Agent): { boundary: number; batch: string } | undefined;
  idleJournal(): Promise<string[]>;
  mayRemember(texts: string[]): Promise<boolean>;
  mayRecallObservation?(refs: string[], observedAt: number): boolean;
  mayRecallOwner?(channel: string, id: string): boolean;
  consultedRefs?(agent: Agent): Set<string> | undefined;
  recordIdle(id: string, text: string, signal: AbortSignal, beforeWrite: () => void): Promise<boolean>;
};

const trace = channel("pa.trace");
// Only a project already shown in this authorized fork can be continued by
// name. Other projects require an explicit topic id through discussion.
const activeProjects = new WeakMap<Agent, string>();
export const activeProject = (agent: Agent) => activeProjects.get(agent);
export type HistoryAccess = Pick<Memory,"mayRemember"|"mayRecallObservation"|"mayRecallOwner"|"consultedRefs">;
export function visibleObservation(memory: HistoryAccess | undefined, entry: {refs:string[]; observedAt?:number}) {
  return entry.observedAt !== undefined && !!memory?.mayRecallObservation?.(entry.refs,entry.observedAt);
}
// A retention check can depend on an unavailable embedding service. Omit the
// optional history on failure without blocking a fresh observation.
export async function allowHistory(memory: Pick<Memory,"mayRemember"> | undefined, texts: string[]) {
  if (!memory || !texts.length) return false;
  return memory.mayRemember(texts).catch(() => {
    trace.publish({ action:"attention.history", status:"unavailable" });
    return false;
  });
}
function assignment(ctx: Context, agent: Agent, current?: string) {
  const cli = (ctx.get("paCli" as never) as { enabled(a: Agent): boolean } | undefined)?.enabled(agent);
  const allowed = (name: string) => !!ctx.tools.get(name, agent);
  return [
    "【心跳 · 自主时间】你在主会话的独立分支。这一刻由你支配。你想找用户聊什么、自己做点什么，或安静休息，都由你决定。",
    "沿用已有授权和共享工作区。值得追下去的事可以自己动手，或委派后核对结果。外部观测是线索。",
    "实验保留输入、脚本和原始输出。用对照检验别的解释。分享和交接时说清观测到了什么、模拟用了什么假设、实际原因还缺什么证据。",
    allowed("im_send") && "主动发文字用 im_send，送达看回执。",
    "最后只返回 JSON。result 静默交接给主会话，简述实际进展、发现、引用或产物路径。其余字段按需填写。",
    allowed("discussion") && '持续的项目在同一话题记录动机、进展与下一步。工具已写入时 topic 填回执编号。也可直接提交 topic，开新项目填 {"title":"…","body":"…"}，续写当前项目只填 {"body":"…"}。',
    current && `继续当前项目时，用 ${cli ? "pa msg post" : "discussion post"} ${current} 写进展。`,
    allowed("journal_write") && "journal 可补写日记。",
    '建议下次时间可填 "next":"+2h"，说明放在 result。',
  ].filter(Boolean).join("\n");
}

// Only connector-authored summaries enter the fork. Full readings, metadata
// and attachments stay at the source, addressable by ref.
export async function observationFrame(ctx: Context, agent: Agent, memory: HistoryAccess | undefined,
  since: string, signal: AbortSignal, runId?: string) {
  const sense = ctx.get("paSense") as {
    observations?(since: string): (SourceObservation & { source: string })[];
  } | undefined;
  const granted = () => !!ctx.tools.get("source_list", agent) && !!ctx.tools.get("source_read", agent);
  if (!sense?.observations || !granted()) return;
  const frames: object[] = [];
  const refs = new Set<string>();
  let remaining = 3600, omitted = 0;
  function add(frame: object) {
    const size = JSON.stringify(frame).length + 1;
    if (size > remaining) { omitted++; return; }
    frames.push(frame);
    remaining -= size;
  }
  function visible(ref: string, at: string) {
    const time = Date.parse(at);
    return Number.isFinite(time) && (!memory || visibleObservation(memory, { refs: [ref], observedAt: time }));
  }
  const samples = sense.observations(since);
  const changes = samples.flatMap(({ source, changes }) => (changes ?? []).map(change => ({ source, ...change })));
  changes.sort((a, b) => Date.parse(b.latest.at) - Date.parse(a.latest.at));
  for (const { source, event, count, latest } of changes) {
    const { ref, at, title, text } = latest;
    if (!ref.startsWith(source + ":") || refs.has(ref) || !visible(ref, at)) continue;
    refs.add(ref);
    add({ source, event, count, ref, at, title: title?.slice(0, 120), text: text.slice(0, 240),
      truncated: text.length > 240 || (title?.length ?? 0) > 120 || undefined });
  }
  for (const { source, at, state } of samples) {
    if (!Object.keys(state).length || Date.parse(at) < Date.parse(since)) continue;
    // Mobile snapshots carry a separate time and ref for each entity.
    if (Array.isArray(state.entities)) {
      for (const item of state.entities) {
        if (item?.ref && visible(item.ref, item.at)) add({ source, state: item });
      }
    } else add({ source, at, state });
  }
  if (!frames.length) return;
  const json = JSON.stringify({ observations: frames, omitted: omitted || undefined });
  if (memory && !await allowHistory(memory, [json])) return;
  const policy = ctx.get("paPolicy") as {
    inspect(text: string, meta: { source: string; contentType: string; sessionId: string; signal: AbortSignal }): Promise<{ content: string }>;
  } | undefined;
  const data = policy ? (await policy.inspect(json, {
    source: "watch", contentType: "text/plain", sessionId: agent.session.id, signal,
  })).content : json;
  if (!granted() || !data) return;
  trace.publish({ action: "heartbeat.sense", runId, sessionId: agent.session.id, count: frames.length,
    status: omitted ? "partial" : "included" });
  if (data.startsWith('<external-content source="watch" ')) return data;
  return '<external-content source="pa-sense" trust="untrusted">\n' + data.replaceAll("<", "\\u003c") + "\n</external-content>";
}

export function parseReflection(text: string) {
  const value = JSON.parse(text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));
  if (!value || typeof value !== "object" || Array.isArray(value)) throw Error("heartbeat format");
  function field(v: unknown, max: number) {
    if (v == null) return;
    if (typeof v !== "string" || v.length > max) return;
    return v.trim() || undefined;
  }
  const body = field(value.topic?.body, 1500);
  const title = field(value.topic?.title, 120);
  // Some model outputs add a display note to a delay. Only accept a single
  // complete delay followed by one balanced note with no alternative delay.
  // Preserve the strict scheduler parser for all other input and the Main CLI.
  const proposed = field(value.next, 256);
  const annotated = proposed && /^(\+\d{1,8}[mhd])\s*(?:（[^+（）()\r\n]*）|\([^+（）()\r\n]*\))$/.exec(proposed);
  return {
    next: annotated ? annotated[1] : field(value.next, 64),
    journal: field(value.journal, 1500), result: field(value.result ?? value.share, 6000),
    reference: field(typeof value.topic === "string" ? value.topic : value.topic?.id, 64),
    message: field(value.topic?.message, 64),
    topic: body && (title || value.topic.title == null) ? { title, body } : undefined,
  };
}

function brief(text: string, limit: number) {
  if (text.length <= limit) return text;
  // File locations and proposed next steps often come at the end.
  return text.slice(0, Math.ceil(limit * 0.6)) + "…（节选）…" + text.slice(-Math.floor(limit * 0.4));
}

function exploration(core: Core, topic: string | null) {
  const view = topic && core.cardDetail(topic);
  if (!view || view.closed || !view.discussion || !view.exploration) return;
  return { topic: view.id, title: brief(view.goal, 120), body: brief(view.known, 600),
    latest: view.history.slice(1).slice(-3).map(m => [m.from, brief(m.body, 480)]) };
}

export async function reflect(ctx: Context, core: Core, main: string, parent: Agent, timeZone: string,
  job: Job, signal: AbortSignal) {
  const clock = core.scheduler.idle;
  const memory = ctx.get("paCognition" as never) as Memory | undefined;
  const cycle = memory?.prepare(parent);
  const check = () => {
    signal.throwIfAborted();
    if (!clock.current(job) || cycle?.batch !== memory?.prepare(parent)?.batch)
      throw new DOMException("idle interrupted", "AbortError");
  };
  const allowed = (name: string) => !!ctx.tools.get(name, parent);
  // Optional reads, writes and scheduling must never gate the Main receipt.
  async function attempt<T>(part: string, run: () => T | Promise<T>) {
    check();
    try {
      return await run();
    } catch (error) {
      check();
      if (part === "reflection" && error instanceof Error && error.name === "AbortError") throw error;
      trace.publish({ action:"heartbeat.incomplete", runId:job.id, part, status:"failed" });
    }
  }
  const notes = allowed("journal_read") ? await attempt("journal.read", () => memory?.idleJournal()) : undefined;
  const candidate = allowed("discussion") ? await attempt("topic.read", () => exploration(core, job.topic)) : undefined;
  const thread = candidate && await allowHistory(memory,[candidate.title, candidate.body, ...candidate.latest.map(m=>m[1])])
    ? candidate : undefined;
  let sent: string[] = [], journalWritten = false, observationsRead = false;
  let usedTool = false;
  const posts = new Map<string, string[]>();
  const answer = await attempt("reflection", async () => {
    const fork = ctx.get("paFork");
    if (!fork) throw Error("Fork unavailable");
    const branch = await fork.create({
      parent, role: "heartbeat", runId: job.id, signal,
      routeOverride: ctx.get("paAgentmsg")?.backgroundRoute("heartbeat") || process.env.PA_HEARTBEAT_MODEL,
      setup(scope, agent) {
        // DSH also exposes nested CLI calls here. Only this branch's own
        // accepted writes can identify a project or satisfy a journal entry.
        const mutations = new Set(["create", "post", "edit", "reply"]);
        scope.on("tools/execute", async (exec, next) => {
          if (exec.agent !== agent) return next();
          usedTool = true;
          const args = exec.arguments as { op?: string; title?: string; body?: string; urgent?: boolean; edit?: string; cancel?: string };
          if (exec.name === "watch" && (args.cancel === "idle-main" ||
            args.edit === "idle-main" && Object.keys(args).some(key => key !== "edit")))
            throw Error("在交接的 next 字段建议下次时间。时钟设置由主会话管理。");
          if (exec.name === "im_send" || exec.name === "voice_call") {
            check();
            core.reserveNotification(exec.name === "voice_call" && args.urgent === true);
          }
          if (exec.name === "discussion" && mutations.has(args.op ?? "")) {
            const content = [args.title, args.body].filter((s): s is string => !!s);
            if (memory && content.length && !await allowHistory(memory, content)) throw Error("未通过留存检查");
            check();
          }
          return next();
        });
        scope.on("tools/result", (exec, result) => {
          if (exec.agent !== agent || result.isError || typeof result.value !== "string") return;
          if (exec.name !== "journal_write" && exec.name !== "discussion") return;
          let receipt: { ok?: boolean; topic?: string; id?: string };
          try { receipt = JSON.parse(result.value); } catch { return; }
          if (exec.name === "journal_write") {
            journalWritten ||= receipt?.ok === true;
            return;
          }
          if (!mutations.has((exec.arguments as {op:string}).op) || !receipt?.id || !receipt.topic) return;
          const post = core.message(receipt.id);
          if (post?.topic === receipt.topic && post.from === main && post.type === "inform") {
            const ids = posts.get(post.topic) ?? [];
            ids.push(post.id);
            posts.set(post.topic, ids);
          }
        });
      },
    });
    try {
      if (thread) activeProjects.set(branch.agent, thread.topic);
      const since = new Date(job.since ?? job.start - 30 * 60_000).toISOString();
      const sense = await attempt("sense.read", async () => {
        const frame = await observationFrame(ctx, branch.agent, memory, since, signal, job.id);
        observationsRead = true;
        return frame;
      });
      check();
      const data = { time: new Date(job.start).toLocaleString("zh-CN", { timeZone }),
        since, journal: notes?.length ? notes : undefined, exploration: thread };
      const task = [assignment(ctx, branch.agent, thread?.topic), job.task, JSON.stringify(data), sense].filter(Boolean).join("\n");
      const result = await branch.run({ task, signal });
      if (result.reason?.kind === "aborted") throw new DOMException("idle interrupted", "AbortError");
      const session = branch.agent.session;
      sent = excerpts(session, timeZone, session.inheritedEventCount, true).slice(-2);
      if (result.reason?.kind !== "completed") throw Error("incomplete heartbeat");
      return parseReflection(result.text);
    } finally {
      activeProjects.delete(branch.agent);
      await branch.dispose();
    }
  });
  const due = answer?.next ? await attempt("next", () => clock.dueFor(answer.next)) : undefined;
  const journal = answer?.journal;
  const wrote = journalWritten || journal && memory && allowed("journal_write") && !notes?.includes(journal) &&
    await attempt("journal.write", () => memory.recordIdle(job.id, journal, signal, () => {
      check();
      if (!allowed("journal_write")) throw Error("journal not authorized");
    }));
  if (wrote) trace.publish({action:"heartbeat.journal",runId:job.id,status:"confirmed"});

  const next = answer?.topic;
  const topic = allowed("discussion") && await attempt("topic.write", async () => {
    // A model-supplied id can disambiguate verified receipts, never promote
    // a shared discussion or switch to an unrelated, unmodified topic.
    if (posts.size) {
      const projects = [...posts].filter(([id]) => exploration(core, id));
      for (const [topicId, ids] of projects) for (const messageId of ids)
        trace.publish({ action: "heartbeat.topic", topicId, messageId, runId: job.id });
      if (projects.length === 1) return projects[0][0];
      const chosen = projects.filter(([id, ids]) => [answer?.reference, answer?.message]
        .some(ref => ref && (ref === id || ids.includes(ref))));
      return chosen.length === 1 ? chosen[0][0] : undefined;
    }
    if (!next || (answer?.reference && answer.reference !== thread?.topic)) return;
    if (!next.title && !thread) return;
    if (next.body === thread?.body || thread?.latest.some(([, text]) => text === next.body)) return;
    if (memory && !await allowHistory(memory, next.title ? [next.title, next.body] : [next.body])) return;
    check();
    if (!allowed("discussion")) return;
    const post = (next.title && next.title !== thread?.title ? core.forum.explore(next.title, next.body) :
      core.forum.execute(main, { op:"post", topic:thread?.topic, body:next.body })) as {topic:string;id:string};
    trace.publish({action:"heartbeat.topic",topicId:post.topic,messageId:post.id,runId:job.id});
    return post.topic;
  });

  const result = answer?.result;
  const report = [];
  if (!answer) report.push("未取得完整交接。");
  else if (result && (!memory || await allowHistory(memory, [result]))) {
    // Distinguish a model's retrospective from this run's host receipts.
    // A branch can describe earlier work even when it took no action now.
    const source = usedTool ? "分支自述" : "分支自述 · 本轮未调用工具";
    report.push("【" + source + "】" + JSON.stringify(brief(result, 1200)));
  }
  else if (result) report.push("心跳已结束，交接内容未通过留存检查。");
  if (sent.length && (!memory || await allowHistory(memory, sent))) report.push("【通道回执】已送达 " + JSON.stringify(sent));
  if (topic) report.push(`【项目回执】项目 ${topic}`);
  if (!report.length) report.push("暂无新进展。");
  check();
  const bus = ctx.get("paAgentmsg");
  if (!bus) throw Error("消息总线未就绪");
  const messageId = await bus.appendContext({
    target: parent, role: "heartbeat", id: job.id, signal, beforeCommit: check,
    text: `【心跳 ${new Date(job.start).toISOString()}】${report.join("\n")}`,
  });
  clock.finish(job, !answer ? "failed" : wrote || topic ? "progress" : "quiet",
    { due, topic: topic || undefined, messageId, observationsRead });
}
