import {observeStream} from "./observe.ts";
import { fail as invariantFailure } from "node:assert/strict";
import { channel as diagnostic } from "node:diagnostics_channel";
import { contract, delivery, type Contracts } from "./contracts.ts";
import { join } from "node:path";
import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import { ToolCallId, isAgentLoopRequest, markAgentLoopRequest, type GenerateOptions } from "@deepseek-ai/dsh-llm";
import { defineTool, type ToolRunContext } from "@deepseek-ai/dsh-tools";
import type {} from "@pa-app/fork";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { channel, client, environment, failure, isolation, quote, type Request } from "./channel.ts";

const routes: Record<string, string> = {
  discussion:"topic", morning_brief:"brief", im_send: "im send", source_list: "sense list", source_search: "sense search", source_read: "sense read", surfacing_recent: "sense recent",
  read_topic: "msg read", mail_search: "mail search", mail_read: "mail read", node: "node list", observe: "node observe",
  pa_read: "read", web_search: "web search",
  watch: "watch", calendar: "calendar", todo: "todo", mail_draft: "mail draft",
  open_topic: "msg open", update_card: "msg update", send: "msg send", raise: "msg raise",
  service: "node service", script: "node script", mail_send: "mail send", voice_call: "voice call",
};
const dream: Record<string, string> = {
  dream_topic:"dream topic", dream_brief:"dream brief", surfacing_yesterday: "dream surfacing yesterday",
  surfacing_mark: "dream surfacing mark", cards_review: "dream card review", card_close: "dream card close",
  card_retitle: "dream card retitle",
  source_list: "sense list", source_search: "sense search", source_read: "sense read", calendar: "calendar", todo: "todo",
};
const voiceDenied = new Set(["discussion","morning_brief","memory_save_result","voice_call", "im_send", "journal_write", "calendar", "todo", "mail_send", "mail_draft", "service", "script"]);
interface Action {
  name: string; requestId: string; resultRef: string; outcome?:string; approval: string; success: boolean; text?: string; receipt?: string; options?: string[]; files?: string[]; to?: string; topic?: string;
}
type Role = "watch" | "main" | "voice" | "recall" | "dream" | "heartbeat";
type MemoryCommands = {
  nativeChanges: Record<string,string>; routes: Record<string,string>; dreamRoutes: Record<string,string>; changes: Record<string,string>;
  guide?: string;
  help: Record<string, string>;
  query(argv: string[], signal: AbortSignal, agent: Agent): Promise<unknown>;
  observe(agent: Agent, action: string, text: string): void;
  finished(agent: Agent): boolean;
};
declare module "@deepseek-ai/cordis" {
  interface Context {
    paCli: { restricted: boolean; enabled(agent: Agent): boolean; track(agent: Agent, refs: Set<string>): void };
  }
}
const message = (text: string) => ({ role: "user" as const, content: [{ type: "text" as const, text }] });
const ok = (data: unknown, meta = {}) => ({ code: 0, data, meta });
function commands(role: Role, mem?: MemoryCommands) {
  if (role === "dream") return {...dream,...mem?.dreamRoutes};
  if (role === "recall" || role === "watch" || role === "heartbeat") return {};
  return Object.fromEntries(Object.entries({...routes,...mem?.routes}).filter(([name]) =>
    role === "main" || !voiceDenied.has(name)));
}

export function installCli(ctx: Context, config: { toolMode?: string; shellPath?: string }) {
  const shell = config.shellPath ?? process.env.PA_SHELL ?? "/bin/bash";
  const sandbox = isolation(shell);
  const enabled = new WeakSet<Agent>();
  const seen = new WeakMap<Agent, Set<string>>();
  const completed = new Map<string, Contracts>();
  const admitted = new Map<string, Agent>();
  const memory = () => ctx.get("paMemoryCommands" as never) as MemoryCommands | undefined;
  ctx.provide("paCli", { restricted: !!sandbox, enabled: agent => enabled.has(agent), track(agent, refs) { seen.set(agent, refs); } });

  ctx.on("tools/pre-execute", async (e, next) => {
    const gate = await next();
    if(e.agent)diagnostic("pa.trace").publish({sessionId:e.agent.session.id,action:"policy",callId:e.callId,status:gate.kind});
    if (e.agent && admitted.get(e.callId) === e.agent && gate.kind === "deny" && !gate.info)
      return { ...gate, info: { name: "PolicyDenied", code: "DENIED" } };
    return gate;
  }, { prepend: true });
  async function dispatch(actions: Action[], agent: Agent, role: Role, exec: ToolRunContext, req: Request, signal: AbortSignal) {
    const {stdin,requestId}=req;
    let argv=req.argv;
    if (role === "main" && argv[0] === "heartbeat") {
      const [,op,flag,value] = argv;
      if (argv.includes("--help")) return ok("pa heartbeat status | next --after 30m | next --at ISO | pause | resume");
      const edit = {edit: "idle-main"};
      if (op === "next" && value && argv.length === 4 && (flag === "--after" || flag === "--at"))
        argv = ["watch",JSON.stringify({...edit,at: flag === "--after" ? "+" + value : value})];
      else if ((op === "pause" || op === "resume") && argv.length === 2)
        argv = ["watch", JSON.stringify({...edit,paused: op === "pause"})];
      else if (op === "status" && argv.length === 2) argv = ["watch",JSON.stringify(edit)];
      else return failure(2,"请查 pa heartbeat --help");
    }
    if(role==="main"&&argv.length>1&&!argv.includes("--help")&&(argv[0]==="topic"||argv[0]==="msg"&&(["post","reply","request","inbox","answer"].includes(argv[1])||argv[1]==="read"&&argv[2]?.startsWith("T-")))){
      const [,op,...tail]=argv;
      const ref=tail[0]?.match(/^(T|m)-[0-9]+$/)?tail.shift():undefined;
      const opts=tail[0]==="--version"?{version:Number(tail[1])}:JSON.parse(tail[0]==="--unread"?"{}":tail[0]??"{}");
      argv=["topic",JSON.stringify({...opts,op,...ref?{[op==="reply"||op==="answer"?"replyTo":"topic"]:ref}:{}})];
    }
    const mem = memory();
    if (role === "dream" && (!mem || mem.finished(agent))) return failure(3, "整理已结束");
    const tools = exec.toolSet?.view(agent);
    const visible = Object.entries(commands(role,mem)).filter(([name]) => tools?.has(name));
    const readOnly = role === "heartbeat" || role === "recall";
    const search = (readOnly ? ctx.get("paFork")?.canRecall(agent) : role === "dream" || tools?.has("memory_deep_search")) ? mem : undefined;
    const help = new Map(visible.map(([name, cmd]) => {
      const tool = tools?.get(name) ?? invariantFailure("Missing tool definition for " + name);
      return [cmd, (name==="discussion"?"pa topic ls | create JSON | read T-N | edit T-N JSON | follow T-N | followers T-N | unfollow T-N | close T-N --version N | pa msg post T-N JSON | reply m-N JSON | read T-N --unread\n":"")+tool.description + "\nJSON 参数或 stdin，例如 pa " + cmd + " '{}'\n" + JSON.stringify(tool.parameters)];
    }));
    for (const [op, text] of Object.entries(search?.help ?? {})) help.set("mem " + op, text);
    if (role === "main" && tools?.has("watch")) help.set("heartbeat","空闲自主探索。status | next --after 30m | next --at ISO | pause | resume");
    if (!argv.length || argv.includes("--help")) {
      const prefix = help.has("topic")&&(argv[0]==="topic"||argv[0]==="msg"&&["post","reply","inbox","request","answer"].includes(argv[1]))?"topic":argv.filter(a => a !== "--help").join(" ");
      const lines = [...help].filter(([cmd]) => !prefix || cmd === prefix || cmd.startsWith(prefix + " "))
        .map(([cmd, desc]) => "pa " + cmd + (cmd === prefix ? "\n" + desc : ""));
      return lines.length ? ok(lines.join("\n")) : failure(3, "命令不可见");
    }
    if (search && argv[0] === "mem" && Object.hasOwn(search.help, argv[1])) {
      const result = await search.query(argv.slice(1), signal, agent) as { data: { items?: { ref: string }[]; item?: { ref: string } } };
      for (const item of result.data.items ?? (result.data.item ? [result.data.item] : [])) seen.get(agent)?.add(item.ref);
      return { code: 0, ...result };
    }
    const route = visible.find(([, cmd]) => cmd.split(" ").every((word, i) => argv[i] === word));
    if (!route) return failure(3, "操作未获授权");
    const [name, cmd] = route;
    if (role === "dream" && name === "dream_finish" && actions.length) return failure(2, "请在新的一次 shell 调用中单独执行 pa dream finish");
    const rest = argv.slice(cmd.split(" ").length);
    if (rest.length > 1 || (rest.length && stdin?.trim())) return failure(2, "只接受一个 JSON 对象");
    const args = JSON.parse(rest[0] ?? (stdin?.trim() || "{}"));
    if (!args || Array.isArray(args) || typeof args !== "object") return failure(2, "需要 JSON 对象");
    const id = ToolCallId(randomUUID());
    const turn = agent.session.snapshotEvents().findLast(e => e.type === "turn/start")?.data.turn;
    admitted.set(id, agent);
    try {
      const batch = await ctx.tools.execute({ agent, signal, toolSet: exec.toolSet,
        calls: [{ type: "tool-call", id, name, arguments: JSON.stringify(args) }] });
      for (const additional of batch.additionalContexts) exec.deferContext(additional);
      if (batch.concluded) exec.concludeTurn();
      const result = batch.results[0].result;
      const text = result.content.map(b => b.type === "text" ? b.text : "").join("\n");
      const status = !result.isError && result.value && typeof result.value === "object" && !Array.isArray(result.value)
        ? String(result.value.status ?? "") : "";
      const outcome = result.isError || status==="failed" ? "failed"
        : ["pending","queued"].includes(status) || (name==="im_send" && text.startsWith("排队中")) ? "queued"
        : ["done","completed","delivered"].includes(status) || (name==="im_send" && /^已送达|^已显示在网页/.test(text)) ? "confirmed" : "unknown";
      const action = { name, requestId, resultRef:id, outcome, success: !result.isError,
        approval: result.isError ? result.error.info?.code ?? "failed" : "allowed" };
      ctx.logger.info(JSON.stringify({ session: agent.session.id, turn, ...action }));
      diagnostic("pa.trace").publish({sessionId:agent.session.id,turn,action:name,callId:id,status:outcome,error:action.approval});
      actions.push(name === "im_send" ? { ...action, text: args.text, receipt: text,
        options: args.options, files: args.files, to: args.to, topic: args.topic } : action);
      if (result.isError) return failure(/DENI|APPROV/.test(result.error.info?.code ?? "") ? 3 : 1, text);
      if (role === "dream" && mem) mem.observe(agent, name, text);
      return ok(text, { resultRef: id });
    } finally { admitted.delete(id); }
  }

  ctx.on("agent/created", async ({ agent }) => {
    const id = agent.session.id;
    const branch = ctx.get("paFork")?.info(agent);
    const role = branch?.role ?? (id === "pa-main" ? "main" : undefined);
    if(!role){
      agent.ctx.effect(()=>ctx.on("llm/stream",(request,next)=>{
        if(request.sessionId!==id||request.purpose||!isAgentLoopRequest(request)||!diagnostic("pa.trace").hasSubscribers)return next();
        return observeStream(agent,request,next(),{role:agent.session.header.agentPreset});
      }));
      return;
    }
    const restricted = role === "dream" || role === "recall";
    if (restricted && !sandbox) throw new Error("受限 Shell 不可用");
    const cli = role === "heartbeat" ? !!sandbox && !!ctx.get("paFork")?.canRecall(agent) : role!=="watch" && (restricted || (config.toolMode === "cli" && (role === "main" || !!sandbox)));
    const scope = agent.ctx;
    const cwd = role === "main" ? agent.session.header.cwd ?? process.cwd() : "/tmp";
    const env = cli ? environment(shell, cwd) : "";
    const parent = branch?.parentId;
    const permitted: Record<string, string> = commands(role,memory());
    const baseline = parent && completed.get(parent);
    const inherited = baseline ? Object.fromEntries(Object.entries(baseline).filter(([key]) => Object.hasOwn(permitted, key)
      || (cli && ((role !== "dream" && key.startsWith("mem/")) || key === "shell")))) : undefined;
    const state = delivery(!parent && process.env.PA_DATA_DIR ? join(process.env.PA_DATA_DIR, id + ".contracts.json") : undefined, inherited);
    const rememberContracts = () => {
      const snapshot = state.snapshot();
      if (snapshot) completed.set(id, snapshot);
    };
    rememberContracts();
    scope.effect(() => () => { completed.delete(id); });
    scope.on("session/event", (session, event) => {
      if (session === agent.session && event.type === "turn/end") rememberContracts();
    });
    const native = new Set(["shell",
      ...role === "main" || role === "voice" ? ["coding", "browser", "send_message"] : []]);
    if (cli) {
      enabled.add(agent);
      scope.tools.guard(e => native.has(e.name) || admitted.get(e.callId) === agent ? undefined : "请用 shell 调用 pa");
      scope.tools.register(defineTool({
        name: "shell", description: role === "heartbeat" || role === "recall"
          ? "Optional, read-only: pa mem smartgrep 'words' --in L1 --limit 5; pa mem grep 'literal' --in L0; pa mem read L1/id. No other commands needed."
          : "Run a non-interactive command. For unknown syntax use pa --help or pa MODULE ACTION --help. Pass JSON as one argument or stdin.",
        parameters: { description: { type: "string", required: true }, command: { type: "string", required: true },
          workdir: { type: "string" }, timeoutMs: { type: "number" }, run_in_background: { type: "boolean" },
          sandbox_permissions: { type: "string" }, justification: { type: "string" } },
        output: {
          schema: { type: "string" },
          render: (_, value: string) => [{ type: "text", text: JSON.parse(value).text }],
          presentationMeta: (_, value) => ({ paActions: JSON.parse(value).actions }),
        },
        async execute(input, exec) {
          const actions: Action[] = [];
          const output = (text: string) => JSON.stringify({ text, actions });
          const bridge = await channel(exec.signal, (req, signal) => dispatch(actions, agent, role, exec, req, signal));
          try {
            if (role === "main") {
              const bash = ctx.tools.get("bash", agent);
              if (!bash) throw new Error("DSH shell 未加载");
              const command = "export PATH=" + quote(client) + ":$PATH PA_CHANNEL=" + quote(bridge.path) +
                "; exec " + quote(shell) + " -c " + quote(input.command);
              const value = await bash.execute({ ...input, command }, exec);
              if (!actions.length) {
                const result = value as {kind?:string;exitCode?:number|null;aborted?:boolean;timedOut?:boolean};
                const outcome = result.kind==="promoted" || result.kind==="background" ? "queued"
                  : result.aborted || result.timedOut ? "failed" : result.exitCode===0 ? "confirmed"
                  : typeof result.exitCode==="number" ? "failed" : "unknown";
                actions.push({name:"shell",requestId:exec.callId,resultRef:exec.callId,success:outcome!=="failed",approval:"allowed",outcome});
              }
              const rendered=bash.output.render(input,value as never).map(b=>b.type==="text"?b.text:"").join("\n");
              if(!actions.some(a=>a.name!=="shell")&&rendered.includes("通道不可用"))diagnostic("pa.trace").publish({sessionId:id,callId:exec.callId,action:"shell.ipc",status:"client-unavailable"});
              return output(rendered);
            }
            if (input.run_in_background || input.sandbox_permissions || (input.workdir && input.workdir !== "/tmp")) throw new Error("受限分支仅支持临时目录前台命令");
            if (!sandbox) throw new Error("受限 Shell 不可用");
            const args = [...sandbox, "--ro-bind", bridge.path, "/channel", shell, "-c", input.command];
            return await new Promise<string>((done, reject) => {
              const proc = execFile("/usr/bin/bwrap", args, { signal: exec.signal, timeout: Math.min(input.timeoutMs || 30000, 120000),
                maxBuffer: 256000, killSignal: "SIGKILL" }, (error, stdout, stderr) => {
                if (error && typeof error.code !== "number") reject(error);
                else done(output(stdout + stderr + "\n[exit code: " + (error?.code ?? 0) + "]"));
              });
              proc.stdin?.end();
            });
          } finally { await bridge.close(); }
        },
      }));
    }
    // Presentation only: snapshots must not leak into a Fork or the session log.
    let cardsAtStart: { cycle?: string | number; text: string } | undefined;
    let cardUpdates = new WeakMap<object, string>();
    const processed = new WeakSet<GenerateOptions>();
    scope.effect(() => ctx.on("llm/stream", (request, next) => {
      if (request.sessionId !== id || request.purpose || !isAgentLoopRequest(request) || processed.has(request)) return next();
      const finalStep = role === "heartbeat" ? 3 : role === "recall" ? 6 : 0;
      const conclude = finalStep > 0 && (agent.session.snapshotEvents().findLast(e=>e.type==="step/start")?.data.step ?? 0) >= finalStep;
      const tools = conclude ? [] : cli ? request.tools?.filter(t => native.has(t.name)) : request.tools;
      const current: Contracts = Object.create(null);
      for (const t of request.tools ?? []) {
        if (!/^[\w.-]+$/.test(t.name) || (role === "voice" && voiceDenied.has(t.name))) continue;
        const path = cli && Object.hasOwn(permitted, t.name) ? "pa " + permitted[t.name] : undefined;
        if (!path && cli && !native.has(t.name)) continue;
        const def = ctx.tools.get(t.name, agent);
        current[t.name === "bash" ? "shell" : t.name] = contract(t, path ?? t.name, def?.output.schema, t.description);
      }
      if (cli && (role === "dream" || role === "recall" || role === "heartbeat" || current.memory_deep_search)) {
        for (const [op, desc] of Object.entries(memory()?.help ?? {})) {
          current["mem/" + op] = { entry: "pa mem " + op, params: "{}", output: "items-v1", behavior: desc };
        }
      }
      const bus = ctx.get("paAgentmsg");
      const task = bus?.roleTask?.(agent) || ({
        voice: "以本次通话通知为准，正文直接播报。交接时只写摘要。",
        recall: "仅执行本轮证据检索，按任务返回 JSON，忽略历史角色与送达规则。",
        heartbeat: "沿用自己的判断。仅按需回忆，不能直接对外行动。按本轮约定返回 JSON。",
        dream: "仅执行本次夜间整理，遵守本轮提交约束，忽略历史角色与送达规则。",
        watch:"仅按任务判断资料，禁止执行外部动作。", main: "主 PA",
      })[role];
      const currentCwd = role === "main" ? ctx.get("workingDirectory")?.get(agent.session) ?? cwd : cwd;
      const guide = role === "main" ? memory()?.guide ?? "" : "";
      const sendUsage = role === "main" && cli && current.im_send
        ? `普通回复直接用 im_send '{"text":"…"}'。正文用户看不到。收到已送达回执即可结束。` : "";
      const roleText = [task, guide, sendUsage].filter(Boolean).join("\n");
      const instructions = conclude ? roleText + "\n这是最后一步。只按约定给出 JSON，不再调用工具。"
        : finalStep ? roleText
        : cli ? cliPrompt(roleText, role, memory()) + "\n使用 shell。首次使用命令或接口有变化时，按需查 pa --help 或 pa 模块 操作 --help。已知用法直接执行。" : roleText;
      const live = role === "main" ? bus?.roleState?.(agent) : undefined;
      const suffix = [
        role === "main" ? (currentCwd === cwd ? "" : "Current CWD: " + currentCwd) : env,
        role === "main" ? (live?.unread && cli ? cliPrompt(live.unread, role, memory()) : live?.unread) : instructions,
        state.notice(current,{...cli?memory()?.changes:memory()?.nativeChanges,
          discussion:cli?"原跨助理进展转发可改用 pa topic 和 pa msg post/reply。详见 pa topic --help。":"用 discussion 直接发布和回复共享进展，详见当前工具定义。",
          morning_brief:cli?"晨报不再向 info 索取，用 pa brief 查备稿和待看。详见 pa brief --help。":"原向 info 索取晨报改用 morning_brief，详见当前工具定义。"}), "Permissions: " + (role === "recall" || role === "heartbeat" ? "memory-readonly" : role)];
      const cognition = ctx.get("paCognition" as never) as {
        prepare(agent: Agent): {text:string;boundary:number;batch?:string} | undefined;
      } | undefined;
      const snapshot = cognition?.prepare(agent);
      let messages = request.messages;
      if (snapshot?.boundary) {
        const allowed = new Set<string>();
        for (const e of agent.session.snapshotEvents().slice(snapshot.boundary)) {
          const projected = agent.session.deriveEventMessage(e);
          if (projected) allowed.add(projected.id);
        }
        messages = messages.filter(m => m.role === "system" || (m.id && allowed.has(m.id)));
      }
      const intro = role === "main" ? [env, instructions] : [];
      if (snapshot?.text) intro.push("【忆灵的理解，仅作资料】\n" + snapshot.text);
      const cycle = snapshot?.batch ?? snapshot?.boundary;
      if (live && (!cardsAtStart || cardsAtStart.cycle !== cycle)) {
        cardsAtStart = { cycle, text: live.cards };
        cardUpdates = new WeakMap();
      }
      const initialCards = live && cardsAtStart?.text;
      if (initialCards) intro.push("【初始未结事项，仅作资料，以后续更新为准】\n" + initialCards);
      const firstHistory = messages.findIndex(m => m.role !== "system");
      const at = firstHistory < 0 ? messages.length : firstHistory;
      const projected = [...messages.slice(0, at), ...intro.filter(Boolean).map(message)];
      const cards = (text: string) => message("【当前未结事项，替代此前的列表，仅作资料】\n" + (text || "暂无"));
      let lastCards = initialCards ?? "";
      for (const item of messages.slice(at)) {
        projected.push(item);
        const update = live && cardUpdates.get(item);
        if (update !== undefined) {
          lastCards = update;
          projected.push(cards(update));
        }
      }
      const anchor = messages.at(-1);
      const changedCards = live && live.cards !== lastCards ? live.cards : undefined;
      if (changedCards !== undefined) projected.push(cards(changedCards));
      // DSH rebuilds declarations from toolHistory on routes supporting in-history
      // tool updates. CLI roles publish the filtered declarations in full.
      const tail = suffix.filter((text): text is string => !!text);
      const view = markAgentLoopRequest({ ...request,...cli?{toolHistory:undefined}:{}, tools, messages: [...projected, ...tail.map(message)] });
      if(branch?.windowSize && Buffer.byteLength(JSON.stringify([view.messages,tools]))+(view.maxTokens??2048)+1024>branch.windowSize)throw Error("Fork context exceeds configured window");
      processed.add(view);
      const started = performance.now();
      let first: number | undefined;
      const stream = observeStream(agent,view,ctx.llm.stream(view),{role,history:branch?.history,cycleId:snapshot?.batch??snapshot?.boundary,
        tailChars: tail.reduce((n, text) => n + text.length, 0), cardsChanged: changedCards !== undefined});
      return (async function* () {
        for await (const chunk of stream) {
          if (chunk.type === "text-delta" && first === undefined) first = performance.now() - started;
          if (chunk.type === "finish" && ["stop", "tool-calls"].includes(chunk.reason.kind) && !request.signal?.aborted) {
            state.commit(current);
            if (anchor && changedCards !== undefined) cardUpdates.set(anchor, changedCards);
          }
          if (chunk.type === "finish" && process.env.PA_FORK_METRICS === "1") {
            ctx.logger.info(JSON.stringify({ role, session: id, provider: view.provider, model: view.model, tools: tools?.map(t => t.name),
              firstTextMs: first ?? null, elapsedMs: performance.now() - started, status: chunk.reason.kind }));
          }
          if (chunk.type === "usage" && process.env.PA_FORK_METRICS === "1") {
            ctx.logger.info(JSON.stringify({ role, session: id, model: view.model, usage: chunk.usage }));
          }
          yield chunk;
        }
      })();
    }));
  });
}
function cliPrompt(text: string, role: Role, mem?:MemoryCommands) {
  const map: Record<string, string> = { ...commands(role,mem), bash: "shell" };
  return text.replace(/\b[a-z_]+\b/g, token => Object.hasOwn(map, token) ? token === "bash" ? "shell" : "pa " + map[token] : token);
}
