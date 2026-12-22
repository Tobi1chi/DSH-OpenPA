import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import { createUserMessage, EMPTY_RESPONSE_CODE, type UserMessage } from "@deepseek-ai/dsh-llm";
import type {} from "@pa-app/fork";
import type { Core } from "@pa-agentmsg/core";
import { textOf } from "./host.ts";
import { allowHistory, type HistoryAccess } from "./autonomy.ts";

type CallTurn = { role: "user" | "assistant"; text: string };

const summaryTask = `【通话已结束】给主 PA 留一段简短交接。依据下方确认记录，用自己的话概括值得延续的话题、决定、结果和未完事项。保留必要分歧与不确定性，省略要求遗忘的内容。助理发言以播放确认为准。
只返回 JSON {"summary":"摘要正文"}，无事交接就留空。以下是通话资料。`;

interface Host {
  ctx: Context;
  parent: Agent;
  core: Core;
  main: string;
  timeZone: string;
  join(agent: Agent, id: string, topic: string): () => void;
  done(): void;
}

interface Call {
  hotwords?: string[];
  id: string;
  reason?: string;
  operations: { name: string; description: string; parameters?: object }[];
  execute(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<string>;
  background(text: string): void;
}

export function hangupExample(topic:string, cli:boolean) {
  const args = JSON.stringify({topic,to:"voice:hang_up",body:"{}"});
  return cli ? "pa msg send '" + args.replaceAll("'", "'\\''") + "'" : "send(" + args + ")";
}

/** The topic retains the full summary. Keep a late correction visible in Main's excerpt. */
export function voiceHandoff(topic: string, summary: string): string {
  const chars = [...summary], limit = 500, head = 300, gap = " … ";
  if (chars.length <= limit) return `【通话摘要 ${topic}】${summary}`;
  const tail = limit - head - gap.length;
  return `【通话摘要节选 ${topic}】${chars.slice(0, head).join("")}${gap}${chars.slice(-tail).join("")}`;
}

export async function openVoiceBranch(host: Host, call: Call) {
  const { parent, ctx, main, core, timeZone } = host;
  const fork = ctx.get("paFork");
  if (!fork) throw new Error("通话分支服务未加载");
  const handle = await fork.create({ parent, role: "voice", routeOverride: process.env.PA_VOICE_FORK_MODEL });
  const { agent } = handle;
  const cleanup: (() => void)[] = [];
  let closing = false;
  let hangUp = false;
  let spoken = false;
  let output: ((delta: string) => void) | undefined;
  const pending = new Map<string, UserMessage>();
  let disposed = false;
  const dispose = async () => {
    if (disposed) return;
    disposed = closing = true;
    for (const release of cleanup.reverse()) release();
    host.done();
    await handle.dispose();
  };
  handle.signal.addEventListener("abort", () => void dispose(), { once: true });
  try {
    const { topic } = core.openTopic(main, { goal: "语音通话 " + call.id, key: "voice:" + call.id, force: true });
    const id = "voice-" + topic;
    cleanup.push(host.join(agent, id, topic));
    const operations = call.operations.filter(op => op.name !== "hang_up");
    const ops = new Set(["hang_up", ...operations.map(op => op.name)]);
    const cli = (ctx.get("paCli" as never) as { enabled?(agent: Agent): boolean } | undefined)?.enabled?.(agent);
    const send = cli ? "pa msg send" : "send";
    const hang = hangupExample(topic, !!cli);
    const notice = [
      `【语音接通】${new Date().toLocaleString("zh-CN", { timeZone })} · 通话 ${call.id} · 话题 ${topic} · 你是 ${id} · 主 PA ${main}。`,
      call.reason ? "你主动呼出，缘由 " + JSON.stringify(call.reason) : "用户来电。",
      call.hotwords?.length && "识音参考词 " + JSON.stringify(call.hotwords),
      "正文直接播报，简短自然。用 " + send + " 和 " + (cli ? "pa msg read" : "read_topic") + " 协作。委派时概括任务和条件，宿主负责关闭话题。",
      "沿用主会话授权。记忆意图写入日记，遗忘请求只记范围。",
      operations.length && "通话操作用 " + send + "，topic 填本话题，to 填 voice:操作名，body 填 JSON 参数。" + JSON.stringify(operations),
      "用户明确要求挂断或双方道别时调用 " + hang + "，播放完本轮告别语即挂断。意图不明时保持通话。",
    ].filter(Boolean).join("\n");
    const scoped = agent.ctx;
    const opening = createUserMessage({ source: { kind: "pa-agentmsg" }, content: [{ type: "text", text: notice }] });
    pending.set(opening.id, opening);
    // Only call-local operations are special. Ordinary tools keep their original guards.
    scoped.tools.guard(() => closing ? "通话已结束。" : undefined);
    for (const name of ["send", "update_card"]) {
      const tool = ctx.tools.get(name, parent);
      if (!tool) continue;
      scoped.tools.register({ ...tool, async execute(input, exec) {
        const args = input as Record<string, unknown>;
        if (name === "update_card" && args.topic === topic && args.close) throw new Error("通话话题由宿主关闭");
        if (name === "send" && typeof args.to === "string" && args.to.startsWith("voice:")) {
          if (exec.agent !== agent) throw Error("通话控制限当前语音会话。");
          const op = args.to.slice(6);
          if (args.topic !== topic || !ops.has(op)) throw new Error("本次通话没有启用该操作");
          if (op === "hang_up") {
            if (!output || exec.signal?.aborted) throw new Error("只能在实时回复中请求挂断。");
            hangUp = true;
            // Speech emitted with the tool call is already in the playback
            // queue. Only a tool-first hangup needs a final spoken response.
            if (spoken) exec.concludeTurn();
            return spoken ? "播放完毕即挂断。" : "请说一句告别语，播完即挂断。";
          }
          return call.execute(op, JSON.parse(String(args.body)), exec.signal);
        }
        return tool.execute(args, exec);
      } });
    }
    let serial = 0;
    cleanup.push(ctx.on("agent/created", ({ agent: child }) => {
      if (closing || fork.info(child) || child.session.header.parentSession !== agent.session.id) return;
      const childId = `${child.session.header.agentPreset ?? "task"}-${topic}-${++serial}`;
      cleanup.push(host.join(child, childId, topic));
      for (const name of ["send", "read_topic"]) {
        const tool = ctx.tools.get(name);
        if (tool && ctx.tools.get(name, agent) && !ctx.tools.get(name, child)) child.ctx.tools.register(tool);
      }
      child.ctx.systemPrompt.section({ name: "pa-voice-topic", order: 26, interpolate: false,
        text: () => `你是 ${childId}，参与通话话题 ${topic}。用 read_topic 查看进展，用 send 向 ${id} 或 ${main} 发送问题和结果。需要及时处理时填 urgent:true。` });
      core.send(childId, { topic, to: id, body: childId + " 已加入话题。" });
      return undefined;
    }));
    cleanup.push(ctx.on("session/event", (session, event) => {
      if (session !== agent.session) return;
      if (event.type === "user/message") pending.delete(event.data.id);
      if (closing || output || event.type !== "assistant/message") return;
      const text = textOf(event.data.message.content);
      if (text.trim()) call.background(text);
    }));

    async function turn(text: string, delta: (text: string) => void, signal: AbortSignal) {
      const input = createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] });
      pending.set(input.id, input);
      await agent.whenIdle();
      if (closing) return;
      signal.throwIfAborted();
      hangUp = false;
      spoken = false;
      output = delta;
      try {
        // A cancellation during pre-step discards the inbox before user/message is committed.
        for (const message of pending.values()) {
          if (message !== input) agent.inject(message);
        }
        const { reason } = await handle.run({ task: input, signal, onDelta: text => {
          if (text.trim()) spoken = true;
          delta(text);
        } });
        if (hangUp && !signal.aborted && (reason?.kind === "completed" ||
          (reason?.kind === "error" && reason.error.code === EMPTY_RESPONSE_CODE))) return { hangUp: true as const };
        if (reason?.kind === "error") throw new Error(reason.error.message);
      } finally {
        output = undefined;
      }
    }

    let active: ReturnType<typeof turn> | undefined;
    let ending: Promise<void> | undefined;
    async function summarize(turns: readonly CallTurn[]) {
      if (!turns.length) return;
      // Continue on this exact fork. Closing suppresses both speech and tool execution.
      const result = await handle.run({
        task: summaryTask + "\n" + JSON.stringify(turns),
        signal: AbortSignal.timeout(30_000),
      });
      if (result.reason?.kind !== "completed") throw Error("通话摘要未完成");
      const parsed = JSON.parse(result.text.trim().replace(/^```(?:json)?\s*|\s*```$/gi, ""));
      if (typeof parsed?.summary !== "string") throw Error("通话摘要格式错误");
      const text = parsed.summary.trim();
      if (!text) return;
      if (turns.some(t => text === t.text.trim()) || /^(?:user|assistant|用户|助理)\s*[:：]/imu.test(text))
        throw Error("通话摘要包含原文");
      const memory = ctx.get("paCognition" as never) as HistoryAccess | undefined;
      if (!memory || await allowHistory(memory, [text])) return text;
    }
    async function finish(turns: readonly CallTurn[]) {
      closing = true;
      try {
        core.endVoice(topic, call.id);
        if (agent.status !== "idle") agent.cancel({ kind: "user" });
        if (active) await Promise.allSettled([active]);
        await agent.whenIdle();
        const summary = await summarize(turns).catch(() => {
          ctx.logger.warn("通话摘要未生成，原文保留在语音侧。");
          return undefined;
        });
        core.finishVoice(topic, summary);
        if (summary) {
          const observe = ctx.get("paExperience" as never) as ((event: object) => void) | undefined;
          observe?.({ source: "voice", event: call.id, author: "通话助理", trust: "system",
            outcome: "summary", at: new Date().toISOString(), text: summary });
        }
      } finally {
        await dispose();
      }
    }
    return {
      async reply(text: string, delta: (text: string) => void, signal: AbortSignal) {
        if (closing) return;
        active = turn(text, delta, signal);
        return active;
      },
      end(turns: readonly CallTurn[]) { ending ??= finish(turns); return ending; },
    };
  } catch (error) {
    await dispose();
    throw error;
  }
}
