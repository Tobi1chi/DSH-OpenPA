import type { Context } from "@deepseek-ai/cordis";
import type { Agent, AgentSetup, CreateAgentOptions } from "@deepseek-ai/dsh-agent";
import { createUserMessage, type UserMessage } from "@deepseek-ai/dsh-llm";
import { SessionId, SessionLogOffset } from "@deepseek-ai/dsh-session";
import { renderPrompt } from "@deepseek-ai/dsh-system-prompt";
import type {} from "@deepseek-ai/dsh-tools";
import { randomUUID } from "node:crypto";

import { record, timeline } from "./trace.ts";
import { project, type History } from "./project.ts";
export const name = "pa-fork";
export const inject = ["agents", "tools", "systemPrompt", "llm"];
interface Options {
  parent: Agent;
  role: "voice" | "recall" | "dream" | "watch" | "heartbeat";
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
type Identity = {
  id: string;
  rootId: string;
  parentId: string;
  role: Options["role"];
  history: History;
  windowSize: number;
};
const isBackground = (role: Options["role"]) => role === "recall" || role === "watch" || role === "heartbeat";
declare module "@deepseek-ai/cordis" {
  interface Context {
    paFork: ReturnType<typeof service>;
  }
}
export function service(ctx: Context) {
  const owners = new WeakMap<Agent, { info: Identity; signal: AbortSignal }>();
  const shutdown = new AbortController();
  const active = new Set<() => Promise<void>>();
  ctx.effect(() => async () => {
    const pending = [...active].map((close) => close());
    shutdown.abort();
    await Promise.allSettled(pending);
  });
  function route({ parent, role, model }: Options) {
    const base = parent.model.current() ?? parent.options;
    if (model) {
      if (
        isBackground(role) &&
        model.provider &&
        model.provider !== base.provider &&
        !process.env.PA_BACKGROUND_PROVIDERS?.split(",").includes(model.provider)
      )
        throw Error("Background provider not authorized");
      return model;
    }
    if (role === "dream") return base;
    const settings = ctx.get("paAgentmsg" as never) as
      | { backgroundRoute?(role: string): string | undefined }
      | undefined;
    const key = role === "voice"
      ? process.env.PA_VOICE_FORK_MODEL
      : settings?.backgroundRoute?.(role) ||
        process.env["PA_" + role.toUpperCase() + "_MODEL"] ||
        process.env.PA_BACKGROUND_MODEL;
    if (!key) return base;
    const [, provider, id] = /^([^/\s]+)\/(\S+)$/.exec(key) ?? [];
    if (!id) throw Error("Invalid background provider/model");
    if (provider !== base.provider && !process.env.PA_BACKGROUND_PROVIDERS?.split(",").includes(provider))
      throw Error("Background provider not authorized");
    return role === "voice" ? { provider, model: id } : { provider, model: id, maxTokens: 2048 };
  }
  async function create(options: Options) {
    const {
      parent,
      role,
      signal,
      setup,
      recent = 4,
      history = role === "watch" || role === "heartbeat" || role === "recall" ? "snapshot" : "full",
    } = options;
    const model = route(options);
    if (ctx.agents.get(parent.session.id) !== parent) throw new Error("父会话已释放");
    const owner = owners.get(parent);
    if (owner && !(owner.info.role === "voice" && role === "recall")) throw new Error("禁止递归分支");
    const stop = new AbortController();
    const lifetime = AbortSignal.any([
      shutdown.signal,
      stop.signal,
      ...(owner ? [owner.signal] : []),
      ...(signal ? [signal] : []),
    ]);
    lifetime.throwIfAborted();

    const cycles = ctx.get("paCognition" as never) as
      | {
          prepare(agent: Agent): { boundary: number; batch?: string; text?: string } | undefined;
          inherit(parent: Agent): (branch: Agent) => void;
        }
      | undefined;
    const inherit = cycles?.inherit(parent);
    const cycle = cycles?.prepare(parent);
    const from = cycle?.boundary ?? 0;
    const background = isBackground(role);
    const pool =
      background && options.mirror !== false && parent.session.id === "pa-main"
        ? JSON.stringify([
            cycle?.batch,
            from,
            model,
            history,
            recent,
            ctx.tools.get("memory_deep_search", parent) !== undefined,
          ])
        : undefined;
    const seed = project(parent, from, history, recent, pool);
    const capacity =
      background && model.provider && model.model
        ? (await ctx.llm.resolveModelInfo(model.provider, model.model, lifetime)).context?.contextWindow
        : undefined;
    const configured =
      options.window ?? (background ? Number(process.env.PA_BACKGROUND_WINDOW) || capacity || 0 : 0);
    const windowSize = capacity ? Math.min(capacity, configured) : configured;
    if (windowSize) {
      const fixed = Buffer.byteLength(cycle?.text ?? "") + Buffer.byteLength(JSON.stringify((options as Options & Partial<Task>).task ?? ""));
      const budget = windowSize - ("maxTokens" in model ? (model.maxTokens ?? 2048) : 2048) - 4096 - fixed;
      while (seed.length && Buffer.byteLength(JSON.stringify(seed)) > budget) {
        const next = seed.findIndex((e, i) => i > 0 && e.type === "turn/start");
        seed.splice(0, next < 0 ? seed.length : next);
      }
      seed.forEach((e, i) => {
        seed[i] = { ...e, seq: i as typeof e.seq };
      });
    }
    const system = seed.findLast((e) => e.type === "system/message");
    const prompt = system
      ? system.data.message.content.map((b) => (b.type === "text" ? b.text : "")).join("")
      : renderPrompt(await ctx.systemPrompt.assemble({ scope: parent, signal: lifetime }));
    const id = SessionId("pa-" + role + "-" + randomUUID());
    const info = Object.freeze({
      id,
      parentId: parent.session.id,
      rootId: owner?.info.rootId ?? parent.session.id,
      role,
      history,
      windowSize,
    });
    timeline.publish({
      action: "fork",
      runId: options.runId,
      sessionId: id,
      links: [parent.session.id],
      history,
      from,
      count: seed.length,
      provider: model.provider,
      model: model.model,
    });
    const handle = await ctx.agents.create({
      sessionId: id,
      signal: lifetime,
      seed,
      inheritedEventCount: SessionLogOffset(seed.length),
      meta: { parentSession: parent.session.id, isSeeded: true, cwd: parent.session.header.cwd },
      agentOptions: model,
      async setup(scope, agent) {
        owners.set(agent, { info, signal: lifetime });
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
        if (role === "watch" || role === "heartbeat")
          scope.on("agent/pre-step", async ({ step }, next) => (step > 3 ? { kind: "reject" } : next()));
        if (role === "recall" || role === "watch" || role === "heartbeat" || !setup) scope.tools.restrict({ allow: [] });
        return setup?.(scope, agent);
      },
    });
    const { agent } = handle;
    let busy = false,
      closing: Promise<void> | undefined;
    function dispose(): Promise<void> {
      lifetime.removeEventListener("abort", cancel);
      stop.abort();
      active.delete(dispose);
      closing ??= handle.dispose();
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
      const abort = () => agent.cancel({ kind: "user" });
      turn.addEventListener("abort", abort, { once: true });
      const off = ctx.on("agent/assistant-stream", ({ agent: source, frame }) => {
        if (source === agent && frame.type === "chunk" && frame.chunk.type === "text-delta")
          onDelta?.(frame.chunk.text);
      });
      try {
        agent.steer(
          typeof task === "string"
            ? createUserMessage({ source: { kind: "user" }, content: [{ type: "text", text: task }] })
            : task,
        );
        await agent.whenIdle();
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
    return { agent, run, dispose, signal: lifetime };
  }
  return {
    create,
    route,
    info: (agent: Agent) => owners.get(agent)?.info,
    canRecall(agent: Agent) {
      const info = owners.get(agent)?.info;
      const root = info && ctx.agents.get(SessionId(info.rootId));
      return !!root && !!ctx.tools.get("memory_deep_search", root);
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
  if (process.env.PA_DATA_DIR) ctx.effect(() => record(process.env.PA_DATA_DIR ?? "") ?? (() => {}));
  ctx.on("session/event", (session, e) => {
    if (e.seq < session.inheritedEventCount) return;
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
      timeline.publish({
        action: e.type,
        sessionId: session.id,
        turn: data.turn,
        step: data.step,
        attempt: data.attempt,
        callId: data.callId ?? data.message?.toolCallId,
        status: data.message?.isError ? "error" : "observed",
      });
    }
  });
  ctx.provide("paFork", service(ctx));
}
