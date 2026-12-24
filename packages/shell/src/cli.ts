import { existsSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { estimateMessage, estimateContent, estimateToolsTokens, ROLE_OVERHEAD } from "@deepseek-ai/dsh-token-meter/estimate";
import {inheritComparison, observeStream} from "./observe.ts";
import { fail as invariantFailure } from "node:assert/strict";
import { channel as diagnostic } from "node:diagnostics_channel";
import { changes, commandChanges, contract, delivery, type CommandContracts, type Contracts } from "./contracts.ts";
import { ShellCommands } from "./commands.ts";
import { installManagement } from "./management.ts";
import { extensionGuide } from "./extension-skill.ts";
import { join } from "node:path";
import type { Context } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import { SessionId } from "@deepseek-ai/dsh-session";
import { ToolCallId, projectToolUpdates, isAgentLoopRequest, markAgentLoopRequest, type GenerateOptions } from "@deepseek-ai/dsh-llm";
import { defineTool, type ToolDefinition, type ToolRunContext } from "@deepseek-ai/dsh-tools";
import type {} from "@pa-app/fork";
import { randomUUID } from "node:crypto";
import { execFile } from "node:child_process";
import { channel, client, environment, failure, isolation, quote, type Request } from "./channel.ts";
import { installPresentation, labelSpeaker } from "./presentation.ts";
import { cliEntries, declarationViews, entrypoints, forkDeclarations, forkReminders } from "./fork-view.ts";
import { mountBranchTool, withBranchSchema } from "./branch-tool.ts";
import { discussionCommand, discussionHelp } from "./topic.ts";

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
interface Action {
  name: string; requestId: string; resultRef: string; outcome?:string; approval: string; success: boolean; text?: string; receipt?: string; options?: string[]; files?: string[]; to?: string; topic?: string;
}
type Role = "fork" | "watch" | "main" | "voice" | "recall" | "dream" | "heartbeat";
type MemoryCommands = {
  nativeChanges: Record<string,string>; routes: Record<string,string>; dreamRoutes: Record<string,string>; changes: Record<string,string>;
  guide?: string;
  help: Record<string, string>;
  observe(agent: Agent, action: string, text: string): void;
  finished(agent: Agent): boolean;
};
const message = (text: string) => ({ role: "user" as const, content: [{ type: "text" as const, text }] });
const ok = (data: unknown, meta = {}) => ({ code: 0, data, meta });
function commands(role: Role, mem?: MemoryCommands) {
  return { ...routes, ...mem?.routes, ...(role === "dream" ? { ...dream, ...mem?.dreamRoutes } : {}) };
}

type Messages = GenerateOptions["messages"];
type Presentation = {
  initial: Messages;
  system?: Messages[number];
  updates: Map<string, Messages>;
};

// Some DSH routes replace the leading system node on refresh. Keep the original
// head and replay later instructions at the step where they first took effect.
function present(messages: Messages, intro: string[], tail: string[], prior?: Presentation, rewind = false) {
  const first = messages.findIndex(m => m.role !== "system");
  const at = first < 0 ? messages.length : first;
  const system = messages.findLast(m => m.role === "system" && m.content.length);

  const initial = prior?.initial ?? [...messages.slice(0, at), ...intro.filter(Boolean).map(message)];
  const projected: Messages = [...initial];
  const updates = new Map<string, Messages>();
  let anchor = "";
  const leading = prior?.updates.get(anchor);
  if (leading) { updates.set(anchor, leading); projected.push(...leading); }
  for (const item of messages.slice(at)) {
    if (item.role === "system") {
      if (!prior) {
        projected.push(item);
        updates.set(anchor, [...(updates.get(anchor) ?? []), item]);
      }
      continue;
    }
    projected.push(item);
    if (!item.id) continue;
    // Registry updates are adapter metadata. They are absent from a full
    // Fork's committed dialogue. Keep our notices on a surviving anchor.
    if (item.role !== "developer") anchor = item.id;
    const additions = prior?.updates.get(item.id);
    if (additions) {
      updates.set(item.id, additions);
      projected.push(...additions);
    }
  }
  const additions: Messages = tail.map(message);
  if (prior && (rewind || JSON.stringify(system?.content) !== JSON.stringify(prior.system?.content))) {
    additions.unshift(system ?? message("此前的系统提示已清空。"));
  }
  if (additions.length) {
    projected.push(...additions);
    updates.set(anchor, [...(updates.get(anchor) ?? []), ...additions]);
  }
  return { projected, presentation: { initial, system, updates } };
}

// Store only PA's inserted notices. System text already lives in DSH, so
// reference it by id. Never serialize the request, model replay or tool results.
type PromptState = {
  presentation: Presentation;
  cycle?: string | number;
  instructions?: string;
  env?: string;
  contracts?: Contracts;
  commands?: CommandContracts;
  lastToolUpdate?: string;
  cwd?: string;
  unread?: string;
  cards?: string;
  permissions?: string;
};
function promptState(agent: Agent, file?: string) {
  const session = agent.session;
  const created = session.header.createdAt;
  let state: PromptState | undefined;
  let completed: PromptState | undefined;
  if (file && existsSync(file)) {
    const events = session.snapshotEvents();
    const systems = new Map(events.flatMap(e =>
      e.type === "system/message" ? [[e.data.message.id as string, e.data.message] as const] : []));
    let missing = false;
    const saved = JSON.parse(readFileSync(file, "utf8"), (key, value) => {
      if (value?.systemRef) {
        const system = systems.get(value.systemRef);
        if (!system) missing = true;
        return system;
      }
      // "updates" may also be an extension command with an object contract.
      return key === "updates" && Array.isArray(value) ? new Map(value) : value;
    });
    if (!missing && saved.created === created) {
      state = saved.state;
      // Older Main layouts stored their tool baseline separately.
      if (state && !state.contracts && session.id === "pa-main")
        state.contracts = delivery(file.replace(/\.notices\.json$/, ".contracts.json")).snapshot();
      // The last dispatched request may belong to an unfinished turn.
      // Fork readers can only use notices from the committed session prefix.
      const end = events.findLast(e => e.type === "turn/end");
      completed = end && end.seq >= (saved.at ?? 0) ? state : saved.completed;
    }
  }
  function save(next?: PromptState) {
    state = next;
    if (!file) return;
    const payload = JSON.stringify({ created, at: session.seq, state, completed }, (_, v) => v instanceof Map ? [...v] :
      v?.role === "system" ? { systemRef: v.id } : v);
    writeFileSync(file + ".tmp", payload, {mode: 0o600});
    renameSync(file + ".tmp", file);
  }
  return {
    get: () => state, save,
    completed: () => completed,
    finish() { completed = state; },
    reset() { completed = undefined; save(); },
  };
}

export function installCli(ctx: Context, config: { toolMode?: string; shellPath?: string; extensionTools?: string[];
  managementPolicy?: string; dataDir?: string }) {
  if (process.env.PA_LOG_LEVEL === "debug") {
    ctx.on("llm/stream", (request, next) =>
      request.purpose || !isAgentLoopRequest(request)
        ? observeStream(undefined, request, next, { role: "auxiliary" }, ctx.root)
        : next());
  }
  const shell = config.shellPath ?? process.env.PA_SHELL ?? "/bin/bash";
  const sandbox = isolation(shell);
  const enabled = new WeakSet<Agent>();
  const declarations = declarationViews(ctx);
  const admitted = new Map<string, Agent>();
  const shellCalls = new WeakSet<object>();
  const memory = () => ctx.get("paMemoryCommands" as never) as MemoryCommands | undefined;
  const management = config.toolMode === "cli" ? installManagement(ctx, config.managementPolicy, config.dataDir) : undefined;
  const extensions = new ShellCommands(ctx, {
    restricted: !!sandbox, enabled: agent => enabled.has(agent), grants: config.extensionTools,
    reserved: [...Object.values(routes), ...Object.values(dream), "heartbeat", "mem", "journal", "daylog", "dream"],
    guide: extensionGuide(ctx),
    management: management?.groups,
  });
  installPresentation(ctx);

  ctx.on("tools/pre-execute", async (e, next) => {
    // A shared schema is an interface, not admission. Refuse unavailable
    // names before approval or execution, including nested CLI dispatch.
    // DSH still checks its live toolSet and guards again at dispatch.
    if (e.agent && ctx.get("paFork")?.info(e.agent) && !ctx.tools.executable(e.name,e.agent,e.toolSet)) {
      diagnostic("pa.trace").publish({sessionId:e.agent.session.id,action:"policy",callId:e.callId,status:"deny"});
      return {kind:"deny",reason:"当前分支未获此操作的执行权限。",info:{name:"PolicyDenied",code:"DENIED"}};
    }
    const gate = await next();
    if(e.agent)diagnostic("pa.trace").publish({sessionId:e.agent.session.id,action:"policy",callId:e.callId,status:gate.kind});
    if (e.agent && admitted.get(e.callId) === e.agent && gate.kind === "deny" && !gate.info)
      return { ...gate, info: { name: "PolicyDenied", code: "DENIED" } };
    return gate;
  }, { prepend: true });
  async function dispatch(actions: Action[], agent: Agent, role: Role, exec: ToolRunContext, req: Request, signal: AbortSignal) {
    const {requestId}=req;
    const discussion = discussionCommand(req.argv, req.stdin);
    let argv = discussion ?? req.argv;
    const stdin = discussion ? undefined : req.stdin;
    const tools = exec.toolSet?.view(agent);
    const clockHelp = role === "heartbeat"
      ? 'pa heartbeat status 查询时钟。交接 JSON 的 next 字段可建议下次时间，例如 "+2h"。'
      : "pa heartbeat status | next --after 30m | next --at ISO | pause | resume";
    if (argv[0] === "heartbeat") {
      const [,op,flag,value] = argv;
      if (!tools?.has("watch")) return failure(3, "命令不可见");
      if (argv.includes("--help")) return ok(clockHelp);
      if (role === "heartbeat" && op !== "status") return failure(3, clockHelp);
      const edit = {edit: "idle-main"};
      if (op === "next" && value && argv.length === 4 && (flag === "--after" || flag === "--at"))
        argv = ["watch",JSON.stringify({...edit,at: flag === "--after" ? "+" + value : value})];
      else if ((op === "pause" || op === "resume") && argv.length === 2)
        argv = ["watch", JSON.stringify({...edit,paused: op === "pause"})];
      else if (op === "status" && argv.length === 2) argv = ["watch",JSON.stringify(edit)];
      else return failure(2,"请查 pa heartbeat --help");
    }
    const mem = memory();
    if (role === "dream" && mem?.finished(agent)) return failure(3, "整理已结束");
    const visible = Object.entries(commands(role,mem)).filter(([name]) => tools?.has(name));
    const privateCli = role === "main" && tools?.has("shell");
    const search = tools?.has("memory_deep_search") ? mem : undefined;
    if (!argv.length || argv.includes("--help")) {
      // Only render a schema for an explicit, exact help request.
      const help = new Map<string, () => string>();
      const describe = (cmd: string, tool: ToolDefinition) => () => {
        const usage = tool.name === "discussion" ? discussionHelp : "JSON 参数或 stdin，例如 pa " + cmd + " '{}'";
        return tool.description + "\n" + usage + "\n" + JSON.stringify(tool.parameters);
      };
      for (const [name, cmd] of visible) {
        const tool = tools?.get(name) ?? invariantFailure("Missing tool definition for " + name);
        help.set(cmd, describe(cmd, tool));
      }
      for (const [op, text] of Object.entries(search?.help ?? {})) help.set("mem " + op, () => text);
      if (tools?.has("watch")) help.set("heartbeat", () => clockHelp);
      const words = argv.filter(a => a !== "--help");
      const prefix = help.has("topic")&&(argv[0]==="topic"||argv[0]==="msg"&&["post","reply","inbox","request","answer"].includes(argv[1]))?"topic":words.join(" ");
      const lines = [...help].filter(([cmd]) => !prefix || cmd === prefix || cmd.startsWith(prefix + " "))
        .map(([cmd, desc]) => "pa " + cmd + (cmd === prefix ? "\n" + desc() : ""));
      if (privateCli) for (const { command, summary, tool } of extensions.help(agent, words)) {
        if (tool && management?.handles(command)) { lines.push(tool.description); continue; }
        const detail = tool ? "\n" + describe(command, tool)() : prefix ? "  " + summary : "";
        lines.push("pa " + command + detail);
      }
      return lines.length ? ok(lines.join("\n")) : failure(3, "命令不可见");
    }
    const memoryQuery = search && argv[0] === "mem" && Object.hasOwn(search.help, argv[1]);
    if (memoryQuery) argv = ["mem", "deep", JSON.stringify({ argv: argv.slice(1) })];
    const matches = (cmd: string) => cmd.split(" ").every((word, i) => argv[i] === word);
    const extension = privateCli ? extensions.match(agent, argv) : undefined;
    const route = extension ? [extension.tool.name, extension.command] : visible.find(([, cmd]) => matches(cmd));
    if (!route) return failure(3, "操作未获授权");
    const [routeName, cmd] = route;
    const rest = argv.slice(cmd.split(" ").length);
    const managed = !!extension && management?.handles(cmd);
    let prepared: ReturnType<NonNullable<typeof management>["prepare"]>;
    try { prepared = managed ? management?.prepare(cmd, rest, stdin) : undefined; }
    catch (error) {
      if (error instanceof SyntaxError) return failure(2, "用法 " + management?.usage(cmd));
      throw error;
    }
    if (managed && !prepared) return failure(3, "来源、目标或操作未获授权，或服务尚未启用");
    const name = prepared?.target?.tool.name ?? routeName;
    if (role === "dream" && name === "dream_finish" && actions.length) return failure(2, "请在新的一次 shell 调用中单独执行 pa dream finish");
    if (!managed && (rest.length > 1 || (rest.length && stdin?.trim()))) return failure(2, "只接受一个 JSON 对象");
    const args = prepared ? prepared.args : JSON.parse(rest[0] ?? (stdin?.trim() || "{}"));
    if (!args || Array.isArray(args) || typeof args !== "object") return failure(2, "需要 JSON 对象");
    const id = ToolCallId(randomUUID());
    const turn = agent.session.snapshotEvents().findLast(e => e.type === "turn/start")?.data.turn;
    admitted.set(id, agent);
    try {
      const batchInput = { agent, signal, toolSet: exec.toolSet,
        calls: [{ type: "tool-call" as const, id, name, arguments: JSON.stringify(args) }] };
      const batch = extension ? await extensions.execute(extension, batchInput, prepared?.target) : await ctx.tools.execute(batchInput);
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
      if (result.isError) return failure(/DENI|APPROV/.test(result.error.info?.code ?? "")
        || (extension && result.error.info?.code === "UNKNOWN_TOOL") ? 3 : 1, text);
      if (memoryQuery) return { code: 0, ...JSON.parse(text) };
      if (role === "dream" && mem) mem.observe(agent, name, text);
      return ok(text, { resultRef: id });
    } finally { admitted.delete(id); }
  }

  ctx.on("agent/created", async ({ agent }) => {
    const id = agent.session.id;
    const fork = ctx.get("paFork");
    const branch = fork?.info(agent);
    let pinned = fork?.inheritedContext(agent) as PromptState | undefined;
    if (branch?.sameModel) {
      const source = ctx.agents.get(branch.parentId);
      if (source) inheritComparison(source, agent);
    }
    const role = branch?.role ?? (id === "pa-main" ? "main" : undefined);
    const processed = new WeakSet<GenerateOptions>();
    function dispatchView(view: GenerateOptions, fields: object) {
      const routing = ctx.get("paFork")?.cacheRouting(agent, view.provider, view.model);
      const wire = routing ? markAgentLoopRequest({ ...view, sessionId: routing.transport }) : view;
      processed.add(wire);
      return observeStream(agent, view, () => ctx.llm.stream(wire), {
        ...fields, cacheTrack: routing?.track, cacheRoute: routing?.key,
      });
    }
    const durable = role === "main" || (!branch && ["browser", "coding"].includes(agent.session.header.agentPreset ?? ""));
    const prompts = promptState(agent, durable && process.env.PA_DATA_DIR
      ? join(process.env.PA_DATA_DIR, encodeURIComponent(id) + ".notices.json") : undefined);
    // Each dispatch commits this session's presentation, regardless of its
    // eventual outcome. Forks take the last completed turn, never in-flight data.
    fork?.setContext(agent, prompts.completed() ?? pinned);
    agent.ctx.on("session/event", (session, event) => {
      if (session !== agent.session) return;
      if (event.type === "compaction/end" && !event.data.error) {
        prompts.reset();
        pinned = undefined;
        fork?.setContext(agent, undefined);
      }
      if (event.type === "turn/end" && prompts.get()) {
        prompts.finish();
        fork?.setContext(agent, prompts.completed());
      }
    });
    if (!role) {
      agent.ctx.effect(()=>ctx.on("llm/stream",(request,next)=>{
        if (request.sessionId !== id || request.purpose || !isAgentLoopRequest(request) || processed.has(request)) return next();
        return (async function* () {
          const prior = prompts.get();
          const contracts = Object.fromEntries((request.tools ?? []).map(t =>
            [t.name, contract(t, t.name, null, t.description)]));
          const lastToolUpdate = request.toolHistory?.updates.at(-1)?.messageId;
          let notice = changes(prior?.contracts, contracts);
          if (notice && lastToolUpdate && lastToolUpdate !== prior?.lastToolUpdate) {
            const route = await ctx.llm.resolveModelInfo(request.provider, request.model, request.signal);
            const wire = projectToolUpdates(request.messages, request.tools, route.toolUpdate, request.toolHistory);
            if (wire.messages.some(m => m.role === "developer" && m.id === lastToolUpdate)) notice = "";
          }
          const { projected, presentation } = present(request.messages, [], notice ? [notice] : [], prior?.presentation);
          const view = markAgentLoopRequest({ ...request, messages: projected });
          prompts.save({ presentation, contracts, lastToolUpdate });
          yield* dispatchView(view, {role:agent.session.header.agentPreset});
        })();
      }));
      return;
    }
    const execution = branch?.execution ?? "inherit";
    const isolated = execution === "sandbox";
    if (isolated && !sandbox) throw new Error("受限 Shell 不可用");
    const parent = branch && ctx.agents.get(branch.parentId);
    const scope = agent.ctx;
    const cli = isolated || (execution === "inherit" && (parent ? enabled.has(parent) : config.toolMode === "cli") &&
      (!branch?.allowTools || branch.allowTools.includes("shell")));
    // Register standing instructions once, above history. A cold or post-Dream
    // fork also sees these via the parent prompt, before Main's first turn.
    if (role === "main") scope.systemPrompt.section({
      name: "pa:main", order: 26, interpolate: false,
      text: () => {
        // Translate only built-in tool hints. Deployments may use words
        // such as "watch" or "send" in their persona and custom prompt.
        const format = (text: string) => cli ? cliPrompt(text, role, memory()) : text;
        const task = ctx.get("paAgentmsg")?.roleTask?.(agent, format) || "主 PA";
        const guide = ctx.tools.get("memory_deep_search", agent) ? memory()?.guide : undefined;
        return [task, guide && format(guide)].filter(Boolean).join("\n");
      },
    });
    const cwd = isolated ? "/tmp" : agent.session.header.cwd ?? process.cwd();
    const env = cli ? environment(shell, cwd) : "";
    const permitted: Record<string, string> = commands(role,memory());
    const native = cliEntries;
    const root = branch?.rootId === "pa-main" ? ctx.agents.get(SessionId(branch.rootId)) : undefined;
    const header = root ? await declarations.forFork(root, enabled.has(root)) : undefined;
    const specialist = execution === "restricted" && header?.length
      ? mountBranchTool(ctx,agent,role,header,()=>memory()?.finished(agent)??false,
        (name,text)=>memory()?.observe(agent,name,text))
      : undefined;
    // A Main-local bash can be hidden behind the parent's global-tool allowlist.
    // Reuse the same implementation with the calling branch's actual identity.
    if (parent && execution === "inherit" && (!branch?.allowTools || cli || branch.allowTools.includes("bash")) && !ctx.tools.get("bash", agent)) {
      const bash = ctx.tools.executable("bash", parent);
      if (bash && bash !== ctx.tools.get("bash")) {
        // Only rebind a Main-local implementation hidden by its own global
        // allowlist. Never undo a client's denial of a global registration.
        scope.tools.register(bash);
        scope.tools.guard(e => e.name === "bash" && ctx.tools.executable("bash",parent) !== bash
          ? "父会话已撤销命令权限。" : undefined);
      }
    }
    if (cli) {
      enabled.add(agent);
      scope.tools.guard(e => {
        if (!e.agent || !enabled.has(e.agent) || shellCalls.has(e) || admitted.get(e.callId) === e.agent) return;
        // The small, direct IM entry is just for text on the existing route.
        // All richer options still go through the full CLI and DSH tool pipeline.
        if (e.name === "im_send" && Object.keys(e.arguments ?? {}).some(key => key !== "text"))
          return "指定通道、附件等选项用 pa im send，详见 pa im send --help。";
        if (!native.has(e.name)) return "请用 shell 调用 pa";
      });
      scope.tools.register(defineTool({
        name: "shell", description: "执行非交互命令并核对退出码。pa --help 列出入口，pa 模块 操作 --help 查参数。JSON 用单个参数或 stdin。",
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
            if (exec.agent !== agent) throw new Error("Shell 必须绑定当前会话");
            if (!isolated) {
              const bash = ctx.tools.get("bash", agent, exec.toolSet);
              if (!bash) throw new Error("DSH shell 未加载");
              // The outer shell has passed the policy pipeline. Preserve any
              // additional bash-specific guards inherited from the parent.
              const call = { ...exec, name: "bash" };
              shellCalls.add(call);
              const denial = ctx.tools.checkGuards(call);
              if (denial) throw new Error(denial.reason);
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
    scope.effect(() => ctx.on("llm/stream", (request, next) => {
      if (request.sessionId !== id || request.purpose || !isAgentLoopRequest(request) || processed.has(request)) return next();
      const local = entrypoints(request.tools, cli);
      if (role === "main") declarations.publish(agent,local);
      const scoped = specialist?.(local);
      const surface = scoped?.local ?? local;
      const tools = role === "main" ? withBranchSchema(local)
        : forkDeclarations(withBranchSchema(header),surface);
      const current: Contracts = Object.create(null);
      for (const t of request.tools ?? []) {
        if (!/^[\w.-]+$/.test(t.name)) continue;
        const path = cli && Object.hasOwn(permitted, t.name) ? "pa " + permitted[t.name] : undefined;
        if (!path && cli && !native.has(t.name)) continue;
        const def = ctx.tools.get(t.name, agent);
        current[t.name === "bash" ? "shell" : t.name] = contract(t, path ?? t.name, def?.output.schema, t.description);
      }
      if (cli && current.memory_deep_search) {
        for (const [op, desc] of Object.entries(memory()?.help ?? {})) {
          current["mem/" + op] = { entry: "pa mem " + op, params: "{}", output: "items-v1", behavior: desc };
        }
      }
      const bus = ctx.get("paAgentmsg");
      const task = branch ? bus?.roleTask?.(agent) ?? "" : "";
      const currentCwd = execution === "inherit" ? ctx.get("workingDirectory")?.get(agent.session) ?? cwd : cwd;
      const instructions = cli ? cliPrompt(task, role, memory()) : task;
      const live = role === "main" ? bus?.roleState?.(agent) : undefined;
      const unread = (live?.unread && cli ? cliPrompt(live.unread, role, memory()) : live?.unread) ?? "";
      const limited = branch && (branch.allowTools || execution !== "inherit" ||
        header?.some(t=>!surface?.some(a=>a.name===t.name)));
      const allowed = surface?.map(t=>t.name) ?? [];
      if (scoped?.operations.length) allowed.push("pa_branch("+scoped.operations.join(", ")+")");
      const permissions = "Permissions: " + role + (branch ? " (" + execution + ")" : "") +
        (limited ? " · " + (allowed.length ? "本分支仅用 " + allowed.join(", ") : "本分支无可用工具") +
          (isolated ? " · 隔离目录 /tmp，授权命令见 pa --help。" : "") : "") +
        (role === "recall" ? ' 只交引用 JSON。无增量时交 {"refs":[]}。' : "");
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
      const intro = snapshot?.text ? ["【记忆快照·资料】\n" + snapshot.text] : [];
      if (role === "main") intro.push(env, instructions);
      const cycle = snapshot?.batch ?? snapshot?.boundary;
      const shared = pinned?.cycle === cycle ? pinned : undefined;
      const history = prompts.get();
      const base = history?.cycle === cycle ? history : undefined;
      // The parent's completed presentation is a replay prefix, never this
      // agent's contract history. Only compare deliveries in this session.
      const notice = changes(base?.contracts, current, role === "main" ? {
        ...cli ? memory()?.changes : memory()?.nativeChanges,
        discussion:cli?"原跨助理进展转发可改用 pa topic 和 pa msg post/reply。详见 pa topic --help。":"用 discussion 直接发布和回复共享进展，详见当前工具定义。",
        morning_brief:cli?"晨报不再向 info 索取，用 pa brief 查备稿和待看。详见 pa brief --help。":"原向 info 索取晨报改用 morning_brief，详见当前工具定义。",
      } : undefined);
      // A session rewind may discard a suffix that contained the last notice.
      // Keep notices on surviving anchors and re-admit current state at the cut.
      const anchors = base && new Set<string | undefined>(messages.map(item => item.id));
      const prior = base && [...base.presentation.updates.keys()].every(key => !key || anchors?.has(key))
        ? base : undefined;
      const rewind = !!base && !prior;
      const extra = role === "main" && cli
        ? local?.some(t => t.name === "shell") ? extensions.snapshot(agent) : {}
        : undefined;
      const commandNotice = extra && commandChanges(prior?.commands, extra);
      if (live?.cards) intro.push("【未结事项】\n" + live.cards);
      const tail: string[] = [];
      const cards = live?.cards ?? "";
      const changedCards = !!live && (rewind || (!!prior && cards !== prior.cards));
      if (changedCards) tail.push("【未结事项更新】\n" + (cards || "暂无"));
      if (!isolated && env && (rewind || (prior ? env !== prior.env : role !== "main" && env !== shared?.env))) tail.push(env);
      if (!isolated && (rewind || currentCwd !== (prior?.cwd ?? shared?.cwd ?? cwd))) tail.push("Current CWD: " + currentCwd);
      if (instructions && (rewind || (instructions !== prior?.instructions && (prior || role !== "main")))) tail.push(instructions);
      if ((rewind && live) || unread !== (prior?.unread ?? "")) tail.push(unread || "此前的未读提示已清空。");
      if (rewind) tail.push("上下文已回退。当前可用工具以此清单为准：" +
        Object.values(current).map(tool => tool.entry).join("、") + (cli ? "。参数请查 pa --help。" : ""));
      if (notice) tail.push(notice);
      if (commandNotice) tail.push(commandNotice);
      if (permissions !== prior?.permissions) tail.push(permissions);
      if (role === "recall" && branch?.maxSteps &&
        agent.session.snapshotEvents().findLast(e=>e.type==="step/start")?.data.step === branch.maxSteps)
        tail.push('检索预算已到最后一步。现在提交已核实的引用 JSON，无增量时交 {"refs":[]}。');
      const { projected, presentation } = present(messages, intro, tail, base?.presentation ?? shared?.presentation, rewind);
      const shown = (branch ? forkReminders(projected) : projected).map(labelSpeaker);
      // DSH's addition-only/in-history adapters rebuild tools from the session
      // header. That header describes execution, not the shared declaration
      // list. Keep activation events only for explicitly deferred native tools.
      const nativeHistory = !cli && !branch && request.toolHistory;
      const toolHistory = nativeHistory && request.tools?.some(tool => tool.deferLoading)
        ? { ...nativeHistory, tools: withBranchSchema(nativeHistory.tools) ?? [] } : undefined;
      const view = markAgentLoopRequest({ ...request, toolHistory, tools, messages: shown });
      if (branch?.windowSize) {
        const input = shown.reduce((n, item) => n + (item.id !== undefined
          ? estimateMessage(item) : estimateContent(item.content) + ROLE_OVERHEAD), 0);
        const schema = estimateToolsTokens({config: {provider: view.provider, model: view.model}, tools});
        if (input + schema + (view.maxTokens ?? 2048) + 1024 > branch.windowSize)
          throw Error("Fork context exceeds configured window");
      }
      prompts.save({ cycle, presentation, env, instructions, cwd: currentCwd, unread, cards, permissions, contracts: current, commands: extra });
      const started = performance.now();
      let first: number | undefined;
      const stream = dispatchView(view,{role,history:branch?.history,cycleId:snapshot?.batch??snapshot?.boundary,
        tailChars: tail.reduce((n, text) => n + text.length, 0), cardsChanged: !!changedCards});
      return (async function* () {
        for await (const chunk of stream) {
          if (chunk.type === "text-delta" && first === undefined) first = performance.now() - started;
          if (chunk.type === "finish" && process.env.PA_FORK_METRICS === "1") {
            ctx.logger.info(JSON.stringify({ role, session: id, provider: view.provider, model: view.model, tools: view.tools?.map(t => t.name),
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
  delete map.im_send;
  return text.replace(/\b[a-z_]+\b/g, token => Object.hasOwn(map, token) ? token === "bash" ? "shell" : "pa " + map[token] : token);
}
