import type { Context } from "@deepseek-ai/cordis";
import type { Agent, AgentSetup, CreateAgentOptions } from "@deepseek-ai/dsh-agent";
import { createUserMessage, type UserMessage } from "@deepseek-ai/dsh-llm";
import { SessionId, SessionLogOffset } from "@deepseek-ai/dsh-session";
import { renderPrompt } from "@deepseek-ai/dsh-system-prompt";
import type {} from "@deepseek-ai/dsh-tools";
import type {} from "@deepseek-ai/dsh-subagent";
import type {} from "@deepseek-ai/dsh-working-directory";
import { bindScopeParent } from "@deepseek-ai/dsh-scope";
import { createHash, randomUUID } from "node:crypto";
import { clampOpenAIPromptCacheKey } from "@earendil-works/pi-ai/api/openai-prompt-cache";

import { resultWriter } from "./append.ts";
import { record, timeline, traceHost } from "./trace.ts";
import { coldResults, committed, project, type History } from "./project.ts";
export const name = "pa-fork";
export const inject = ["agents", "tools", "systemPrompt", "llm"];
type Role = "fork" | "voice" | "recall" | "dream" | "watch" | "heartbeat";
type Execution = "inherit" | "sandbox" | "restricted";
// Restricted execution never imports command transports, even when named
// in allowTools. Sandbox gets its own isolated shell from the CLI plugin.
const commandTools = new Set(["bash", "shell", "pwsh", "powershell", "cmd", "sh", "zsh", "exec_command", "shell_command"]);
interface Options {
  parent: Agent;
  role?: Role;
  execution?: Execution;
  allowTools?: readonly string[];
  maxSteps?: number;
  routeOverride?: string;
  history?: History;
  runId?: string;
  recent?: number;
  window?: number;
  mirror?: boolean;
  signal?: AbortSignal;
  model?: CreateAgentOptions["agentOptions"];
  setup?: AgentSetup;
}
interface Task {
  task: UserMessage | string;
  signal?: AbortSignal;
  onDelta?(text: string): void;
}
declare module "@deepseek-ai/dsh-llm" {
  interface MessageSourceMap {
    "pa-fork-task": { kind: "pa-fork-task" };
    "pa-fork-result": { kind: "pa-fork-result"; role: Role; runId: string };
  }
}
type Identity = {
  id: string;
  runId?: string;
  rootId: string;
  parentId: SessionId;
  role: Role;
  execution: Execution;
  allowTools?: readonly string[];
  maxSteps?: number;
  history: History;
  sameModel: boolean;
  cut: ReturnType<typeof committed>["cut"];
  track: "foreground" | "background";
  windowSize: number;
};

declare module "@deepseek-ai/cordis" {
  interface Context {
    paFork: ReturnType<typeof service>;
  }
}
export function service(ctx: Context) {
  const owners = new WeakMap<Agent, { info: Identity; signal: AbortSignal; inherited: unknown }>();
  // Shell publishes a new immutable layout for each committed context. Pin
  // that value alongside the event cut before model resolution can yield.
  const contexts = new WeakMap<Agent, unknown>();
  const cognition = () => ctx.get("paCognition" as never) as {
    prepare(agent: Agent): { boundary: number; batch?: string; text?: string } | undefined;
    inherit(parent: Agent): (branch: Agent) => void;
  } | undefined;
  // Pi-AI 1.7 indexes sockets by the full ID, but sends only the first 64
  // characters as both prompt_cache_key and session-id on Codex Responses.
  // Keep this encoding at dispatch only. Never rename a DSH session.
  function cacheRouting(agent: Agent, provider: string, model: string) {
    if (provider !== "openai-codex") return;
    const branch = owners.get(agent)?.info;
    const { id, header } = agent.session;
    const worker = header.parentSession === "pa-main" &&
      (header.agentPreset === "coding" || header.agentPreset === "browser");
    if (!branch && !worker && id !== "pa-main") return;
    const root = branch?.rootId ?? (worker ? header.parentSession : id);
    const track = branch?.track ?? (worker ? "background" : "foreground");
    const scope = [process.env.PA_DATA_DIR ?? process.cwd(), root, track, provider, model];
    const key = createHash("sha256").update(JSON.stringify(scope)).digest("hex");
    const transport = SessionId(key + ":" + id);
    if (clampOpenAIPromptCacheKey(transport) !== key) return;
    return { track, key, transport };
  }
  const shutdown = new AbortController();
  const active = new Set<() => Promise<void>>();
  ctx.effect(() => async () => {
    const pending = [...active].map((close) => close());
    shutdown.abort();
    await Promise.allSettled(pending);
  });
  function route({ parent, model, routeOverride }: Options) {
    const current = parent.model.current() ?? parent.options;
    const base = { ...current, maxTokens: parent.options.maxTokens };
    let selection = model;
    if (routeOverride) {
      const [, provider, id] = /^([^/\s]+)\/(\S+)$/.exec(routeOverride) ?? [];
      if (!id) throw Error("Invalid background provider/model");
      selection = { ...model, provider, model: id };
    }
    if (!selection) return base;
    const result = { ...base, ...selection };
    if (result.provider !== base.provider && !process.env.PA_BACKGROUND_PROVIDERS?.split(",").includes(result.provider ?? ""))
      throw Error("Background provider not authorized");
    if (result.provider !== base.provider || result.model !== base.model) result.reasoningEffort = selection.reasoningEffort;
    return result;
  }
  async function create(options: Options) {
    const {
      parent,
      role = "fork",
      signal,
      setup,
      recent = 4,
      history = "full",
    } = options;
    const model = route(options);
    if (ctx.agents.get(parent.session.id) !== parent) throw new Error("父会话已释放");
    const owner = owners.get(parent);
    // Freeze the parent's working directory and budget with the history cut.
    const cwd = ctx.get("workingDirectory")?.get(parent.session) ?? parent.session.header.cwd ?? process.cwd();
    const outer = owner?.info;
    const execution = outer?.execution === "restricted" ? "restricted" :
      options.execution === "restricted" ? "restricted" :
      outer?.execution === "sandbox" || options.execution === "sandbox" ? "sandbox" : "inherit";
    const requested = options.allowTools ?? (execution === "inherit" || outer?.execution === execution ? outer?.allowTools : []);
    const allowTools = requested && Object.freeze(requested.filter(name =>
      (execution === "inherit" || !commandTools.has(name)) &&
      (!outer?.allowTools || outer.allowTools.includes(name)) && ctx.tools.get(name, parent)));
    const maxSteps = outer?.maxSteps === undefined ? options.maxSteps :
      Math.min(outer.maxSteps, options.maxSteps ?? outer.maxSteps);
    const stop = new AbortController();
    const lifetime = AbortSignal.any([
      shutdown.signal,
      stop.signal,
      ...(owner ? [owner.signal] : []),
      ...(signal ? [signal] : []),
    ]);
    lifetime.throwIfAborted();

    const cycles = cognition();
    const inherit = cycles?.inherit(parent);
    const cycle = cycles?.prepare(parent);
    const from = cycle?.boundary ?? 0;
    const current = parent.model.current() ?? parent.options;
    const background = model.provider !== current.provider || model.model !== current.model;
    const pool =
      options.mirror !== false
        ? JSON.stringify([
            cycle?.batch,
            from,
            model,
            history,
            recent,
            ctx.tools.get("memory_deep_search", parent) !== undefined,
          ])
        : undefined;
    const replay = history === "full" && model.provider && model.model &&
      model.provider === current.provider && model.model === current.model
      ? { provider: model.provider, model: model.model } : undefined;
    const inherited = history === "full" ? contexts.get(parent) : undefined;
    const snapshot = committed(parent);
    const initialResults = history === "full"
      ? coldResults(snapshot.events, snapshot.cut.boundary).filter(r => r.seq >= from).map(r => r.message) : [];
    const seed = project(parent, from, history, recent, pool, replay, snapshot);
    const { cut } = snapshot;
    const track: Identity["track"] = replay ? owner?.info.track ?? "foreground" : "background";
    const capacity =
      background && model.provider && model.model
        ? (await ctx.llm.resolveModelInfo(model.provider, model.model, lifetime)).context?.contextWindow
        : undefined;
    const configured = options.window ?? (background ? Number(process.env.PA_BACKGROUND_WINDOW) : 0);
    const limits = [configured, outer?.windowSize ?? 0, capacity ?? 0].filter(n => n > 0);
    const windowSize = limits.length ? Math.min(...limits) : 0;
    // The CLI checks the rendered request against windowSize before inference.
    // Never shift the seed's head or silently downgrade full history to recent.
    const system = seed.findLast((e) => e.type === "system/message");
    const prompt = system?.data.message.content.length
      ? system.data.message.content.map((b) => (b.type === "text" ? b.text : "")).join("")
      : renderPrompt(await ctx.systemPrompt.assemble({ scope: parent, agent: parent, signal: lifetime }));
    const id = SessionId("pa-" + role + "-" + randomUUID());
    const info = Object.freeze({
      id,
      runId: options.runId,
      parentId: parent.session.id,
      rootId: owner?.info.rootId ?? parent.session.id,
      role,
      execution,
      allowTools,
      maxSteps,
      history,
      sameModel: !!replay,
      cut,
      track,
      windowSize,
    });
    timeline.publish({
      action: "fork",
      traceHost: traceHost(ctx.root),
      runId: options.runId,
      sessionId: id,
      parentSessionId: info.parentId,
      rootId: info.rootId,
      role,
      links: [parent.session.id],
      history,
      from,
      boundary: cut.boundary,
      count: seed.length,
      provider: model.provider,
      model: model.model,
    });
    const handle = await ctx.agents.create({
      sessionId: id,
      signal: lifetime,
      seed,
      inheritedEventCount: SessionLogOffset(seed.length),
      meta: { parentSession: parent.session.id, isSeeded: true, cwd },
      agentOptions: model,
      async setup(scope, agent) {
        // DSH inherits registrations and monotonic guards through the scope
        // chain. Calls still execute with the child's own Agent and tool set.
        bindScopeParent(agent, parent);
        if (allowTools) scope.tools.restrict({ allow: [...allowTools] });
        if (execution !== "inherit") scope.tools.guard(e =>
          commandTools.has(e.name) && !(execution === "sandbox" && e.name === "shell")
            ? "分支没有宿主命令执行权限" : undefined);
        owners.set(agent, { info, signal: lifetime, inherited });
        inherit?.(agent);
        scope.effect(() => () => {
          owners.delete(agent);
        });
        scope.systemPrompt.section({
          name: "pa-fork",
          order: 25,
          complete: true,
          interpolate: false,
          text: prompt,
        });
        if (maxSteps !== undefined)
          scope.on("agent/pre-step", async ({ step }, next) => step > maxSteps ? { kind: "reject" } : next());
        return setup?.(scope, agent);
      },
    });
    const { agent } = handle;
    // Spawn settles back to its direct parent. The heartbeat is a separate
    // DSH tree, so keep that parent alive without joining Main's own workers.
    const tree = role === "heartbeat" ? ctx.get("subagents") : undefined;
    for (const message of initialResults) agent.inject(message);
    let busy = false,
      closing: Promise<void> | undefined;
    function dispose(): Promise<void> {
      lifetime.removeEventListener("abort", cancel);
      stop.abort();
      active.delete(dispose);
      closing ??= tree
        ? tree.drainDescendants([agent]).finally(() => handle.dispose())
        : handle.dispose();
      return closing;
    }
    function cancel() {
      void dispose().catch(() => ctx.logger.warn("分支释放失败"));
    }
    agent.ctx.effect(() =>
      ctx.on("agent/disposed", ({ agent: source }) => {
        if (source === parent) return dispose();
      }),
    );
    active.add(dispose);
    lifetime.addEventListener("abort", cancel, { once: true });
    if (ctx.agents.get(parent.session.id) !== parent) stop.abort();
    if (lifetime.aborted) {
      await dispose();
      lifetime.throwIfAborted();
    }
    async function run({ task, signal, onDelta }: Task) {
      const turn = signal ? AbortSignal.any([lifetime, signal]) : lifetime;
      turn.throwIfAborted();
      if (busy || agent.status !== "idle") throw new Error("分支忙");
      busy = true;
      const start = agent.session.snapshotEvents().length;
      const abort = () => {
        agent.cancel({ kind: "user" });
        if (tree && !lifetime.aborted) cancel();
      };
      turn.addEventListener("abort", abort, { once: true });
      const off = ctx.on("agent/assistant-stream", ({ agent: source, frame }) => {
        if (source === agent && frame.type === "chunk" && frame.chunk.type === "text-delta")
          onDelta?.(frame.chunk.text);
      });
      try {
        agent.steer(
          typeof task === "string"
            ? createUserMessage({ source: { kind: "pa-fork-task" }, content: [{ type: "text", text: task }] })
            : task,
        );
        // Same quiescence check as DSH headless. Settlement can start a new
        // turn (and another delegation) while waitForTreeWork is resolving.
        for (;;) {
          await agent.whenIdle();
          turn.throwIfAborted();
          if (!tree) break;
          const seq = agent.session.seq;
          if (!await tree.waitForTreeWork(agent) && agent.status === "idle" && agent.session.seq === seq) break;
        }
        turn.throwIfAborted();
        const history = agent.session.snapshotEvents().slice(start);
        const replies = history.filter((e) => e.type === "assistant/message");
        const text =
          replies
            .at(-1)
            ?.data.message.content.map((b) => (b.type === "text" ? b.text : ""))
            .join("") ?? "";
        return {
          text,
          steps: replies.length,
          reason: history.findLast((e) => e.type === "turn/end")?.data.reason,
          usage: replies.map((e) => e.data.usage),
        };
      } finally {
        off();
        turn.removeEventListener("abort", abort);
        busy = false;
      }
    }
    return { agent, run, dispose, signal: lifetime, cut };
  }
  return {
    create,
    setContext(agent: Agent, value: unknown) { contexts.set(agent, value); },
    context: (agent: Agent) => contexts.get(agent),
    inheritedContext: (agent: Agent) => owners.get(agent)?.inherited,
    appendResult: resultWriter(ctx, shutdown.signal, agent => owners.get(agent)?.signal,
      (agent): number => cognition()?.prepare(agent)?.boundary ?? 0),
    route,
    cacheRouting,
    info: (agent: Agent) => owners.get(agent)?.info,
    isInherited(agent: Agent) {
      const info = owners.get(agent)?.info;
      return info?.execution === "inherit" && info.rootId === "pa-main";
    },
    canRecall(agent: Agent) {
      const info = owners.get(agent)?.info;
      return !!info && !!ctx.tools.get("memory_deep_search", agent);
    },
    async run(input: Options & Task) {
      const branch = await create(input);
      try {
        return await branch.run(input);
      } finally {
        await branch.dispose();
      }
    },
  };
}
export function apply(ctx: Context) {
  const dataDir = process.env.PA_DATA_DIR;
  const host = traceHost(ctx.root);
  const committedCycle = () =>
    (ctx.get("paCognition" as never) as { committedCycle?(): string } | undefined)?.committedCycle?.();
  if (dataDir) ctx.effect(() => record(dataDir, committedCycle, ctx.root) ?? (() => {}));
  ctx.on("subagent/start", ({ id, parentSessionId, runId, provider, local }) =>
    timeline.publish({ traceHost: host, action: "subagent/start", sessionId: id, parentSessionId, runId, provider, local }));
  ctx.on("subagent/end", ({ id, parentSessionId, runId, provider, local, stopReason }) =>
    timeline.publish({ traceHost: host, action: "subagent/end", sessionId: id, parentSessionId, runId, provider, local, status: stopReason }));
  ctx.on("session/event", (session, e) => {
    if (!timeline.hasSubscribers || e.seq < session.inheritedEventCount) return;
    if (
      [
        "turn/start",
        "turn/end",
        "step/start",
        "assistant/attempt",
        "llm/retry",
        "approval/asked",
        "approval/decided",
        "tool/call",
        "tool/result",
        "user/message",
      ].includes(e.type)
    ) {
      const data = e.data as {
        turn?: number;
        step?: number;
        callId?: string;
        attempt?: number;
        message?: { toolCallId?: string; isError?: boolean };
      };
      const source = e.type === "user/message" ? e.data.source : undefined;
      const handoff = source?.kind === "pa-fork-result" ? source : undefined;
      timeline.publish({
        action: e.type,
        traceHost: host,
        sessionId: session.id,
        parentSessionId: session.header.parentSession,
        role: session.header.agentPreset,
        turn: data.turn,
        step: data.step,
        attempt: data.attempt,
        callId: data.callId ?? data.message?.toolCallId,
        toolName: e.type === "tool/call" ? e.data.name : undefined,
        sourceKind: source?.kind,
        sourceRole: handoff?.role,
        senderSessionId: source?.kind === "subagent-settled" || source?.kind === "agent-message"
          ? source.senderSessionId : undefined,
        messageId: e.type === "user/message" ? e.data.id : undefined,
        runId: handoff?.runId,
        status: e.type === "turn/end" ? e.data.reason.kind : data.message?.isError ? "error" : "observed",
      });
    }
  });
  ctx.provide("paFork", service(ctx));
}
