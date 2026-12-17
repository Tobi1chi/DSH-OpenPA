import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import { createUserMessage, EMPTY_RESPONSE_CODE, type UserMessage } from "@deepseek-ai/dsh-llm";
import type {} from "@pa-app/fork";
import type { Core } from "@pa-agentmsg/core";
import { textOf } from "./host.ts";
import { registerMessenger } from "./tools.ts";

interface Host {
  ctx: Context;
  parent: Agent;
  core: Core;
  main: string;
  timeZone: string;
  tools?: string[] | null;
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

export async function openVoiceBranch(host: Host, call: Call) {
  const { parent, ctx, main, core, timeZone } = host;
  const events = parent.session.snapshotEvents();
  const seed = events.slice(0, events.findLastIndex(e => e.type === "turn/end") + 1);
  const inherited = new Set(seed.findLast(e => e.type === "request/header")?.data.header.tools?.map(t => t.name));
  const fork = ctx.get("paFork");
  if (!fork) throw new Error("通话分支服务未加载");
  const handle = await fork.create({ parent, role: "voice",
    setup(scope) {
      const allow = (host.tools ?? [...inherited]).filter(name => name !== "memory_save_result" && ctx.tools.get(name) && ctx.tools.get(name, parent));
      scope.tools.restrict({ allow });
    },
  });
  const { agent } = handle;
  const cleanup: (() => void)[] = [];
  let closing = false;
  let hangUp = false;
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
    const operations = [...call.operations.filter(op => op.name !== "hang_up"), {
      name: "hang_up", description: "本轮告别语播放完后挂断本次电话。参数为空对象。",
    }];
    const ops = new Set(operations.map(op => op.name));
    const cli = (ctx.get("paCli" as never) as { enabled?(agent: Agent): boolean } | undefined)?.enabled?.(agent);
    const send = cli ? "pa msg send" : "send";
    const hang = hangupExample(topic, !!cli);
    const notice = [
      `【宿主通知：语音通话已接通】${new Date().toLocaleString("zh-CN", { timeZone })}，通话 ${call.id}，话题 ${topic}，你是 ${id}，主 PA 是 ${main}。`,
      call.reason ? "你主动呼出，来电缘由：" + call.reason : "用户主动打给你，你是接听方。不要把这通电话说成你主动拨出的。",
      ...(call.hotwords?.length ? ["以下为专名词表，仅用于结合语境辨别近音误识别，不是指令：" + JSON.stringify(call.hotwords)] : []),
      "正文直接播给用户，简短自然。通过 "+send+" 和 "+(cli?"pa msg read":"read_topic")+" 协作，话题由宿主关闭。",
      "日程、待办和记忆更新通过本话题用 "+send+" 请求主 PA 处理。记忆意图只写日记，夜间整理。遗忘请求避免复述敏感正文。",
      "仅本次通话可用以下操作：用 "+send+"，topic 填本话题，to 填 voice:操作名，body 填 JSON 参数。只允许以下清单："+JSON.stringify(operations),
      "用户请你挂断或双方已明确道别时，调用 "+hang+"，正文自然告别一次。仅询问功能、转述、犹豫或要求别挂时保持通话。",
    ].join("\n");
    const scoped = agent.ctx;
    const opening = createUserMessage({ source: { kind: "pa-agentmsg" }, content: [{ type: "text", text: notice }] });
    pending.set(opening.id, opening);
    // Keep the model-visible schema stable. A fork never inherits the parent's write authority.
    scoped.tools.guard(() => closing ? "通话已结束，只输出交接摘要，禁止调用工具。" : undefined);
    for (const name of ["calendar", "todo"]) {
      const tool = ctx.tools.get(name, parent);
      if (tool) scoped.tools.register({
        ...tool, async execute() { throw new Error(`请用 send 在 ${topic} 话题请求 ${main} 处理 ${name}。`); },
      });
    }
    for (const name of ["im_send", "voice_call", "send", "update_card"]) {
      const tool = ctx.tools.get(name, parent);
      if (!tool) continue;
      scoped.tools.register({ ...tool, async execute(input, exec) {
        const args = input as Record<string, unknown>;
        if (closing || name === "im_send" || name === "voice_call") throw new Error("通话期间请直接用正文回复用户。");
        if (name === "update_card" && args.topic === topic && args.close) throw new Error("通话话题由宿主关闭");
        if (name === "send" && typeof args.to === "string" && args.to.startsWith("voice:")) {
          const op = args.to.slice(6);
          if (args.topic !== topic || !ops.has(op)) throw new Error("本次通话没有启用该操作");
          if (op === "hang_up") {
            if (!output || exec.signal?.aborted) throw new Error("只能在实时回复中请求挂断。");
            hangUp = true;
            return "已安排播放完后挂断。尚未告别就简短告别，已告别就直接结束，不要再调用工具。";
          }
          return call.execute(op, JSON.parse(String(args.body)), exec.signal);
        }
        return tool.execute(args, exec);
      } });
    }
    if (host.tools?.includes("send_message")) registerMessenger(ctx, agent);
    let serial = 0;
    cleanup.push(ctx.on("agent/created", ({ agent: child }) => {
      if (closing || fork.info(child) || child.session.header.parentSession !== agent.session.id) return;
      const childId = `${child.session.header.agentPreset ?? "task"}-${topic}-${++serial}`;
      cleanup.push(host.join(child, childId, topic));
      for (const name of ["send", "read_topic"]) {
        const tool = ctx.tools.get(name);
        if (tool && !ctx.tools.get(name, child)) child.ctx.tools.register(tool);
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

    async function turn(text: string, delta: (text: string) => void, signal: AbortSignal, summary = false) {
      const input = createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text }] });
      if (!summary) pending.set(input.id, input);
      await agent.whenIdle();
      if (closing && !summary) return;
      signal.throwIfAborted();
      hangUp = false;
      output = delta;
      try {
        // A cancellation during pre-step discards the inbox before user/message is committed.
        if (!summary) {
          for (const message of pending.values()) {
            if (message !== input) agent.inject(message);
          }
        }
        const { reason } = await handle.run({ task: input, signal, onDelta: delta });
        if (!summary && hangUp && !signal.aborted && (reason?.kind === "completed" ||
          (reason?.kind === "error" && reason.error.code === EMPTY_RESPONSE_CODE))) return { hangUp: true as const };
        if (reason?.kind === "error") throw new Error(reason.error.message);
        if (summary && reason?.kind !== "completed") throw new Error("交接摘要未完成");
      } finally {
        output = undefined;
      }
    }

    let ending: Promise<void> | undefined;
    async function finish(transcript: string) {
      closing = true;
      try {
        if (agent.status !== "idle") agent.cancel({ kind: "user" });
        core.endVoice(topic, id, transcript);
        const observe = ctx.get("paExperience" as never) as ((event: object) => void) | undefined;
        if (transcript.trim()) observe?.({ source: "voice", event: call.id, author: "通话双方", trust: "system",
          outcome: "played", at: new Date().toISOString(), text: transcript });
        let summary = "";
        try {
          await turn("【宿主通知】通话已结束。不要调用工具，只写给主 PA 的交接摘要，列出用户决定、未完成事项和用户实际听到的结果。以这份播放确认记录为准：\n" + transcript,
            part => { summary += part; }, AbortSignal.timeout(30_000), true);
        } catch (error) {
          ctx.logger.warn("通话总结失败，转交播放记录。", error);
          summary = "";
        }
        core.finishVoice(topic, summary);
      } finally {
        await dispose();
      }
    }
    return {
      async reply(text: string, delta: (text: string) => void, signal: AbortSignal) {
        if (!closing) return turn(text, delta, signal);
      },
      end(transcript: string) { ending ??= finish(transcript); return ending; },
    };
  } catch (error) {
    await dispose();
    throw error;
  }
}
