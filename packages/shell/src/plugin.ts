import { fail as invariantFailure } from "node:assert/strict";
import { installCli } from "./cli.ts";
import { join } from "node:path";
import type { Context } from "@deepseek-ai/cordis";
import Schema from "@deepseek-ai/schemastery";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type {} from "@deepseek-ai/dsh-tools";
import * as bashTool from "@deepseek-ai/dsh-tool-bash";
import type {} from "@deepseek-ai/dsh-agent-preset-registry";
import type {} from "@deepseek-ai/dsh-agent-default-model";
import { createUserMessage } from "@deepseek-ai/dsh-llm";
import { daily, type Job, type JobResult, type PaJobs } from "./daily.ts";
import { dreamDriver, dreamSourceTools, publishDream } from "./dream.ts";
import { serveJobRequests } from "./job-requests.ts";
import { serveLogins, type LoginHost } from "./login.ts";
import { AuthorizationDeclinedError } from "@deepseek-ai/dsh-authorization";
import type {} from "@deepseek-ai/dsh-credentials";
import type {} from "@deepseek-ai/dsh-settings";
import type {} from "@deepseek-ai/cordis-plugin-loader";
import { installProviderStatus } from "./provider-status.ts";
import type {} from "@pa-agentmsg/dsh";

export type { JobName, JobResult, PaJobs } from "./daily.ts";
export type { PaCli, ShellCommand, ShellNamespace } from "./commands.ts";
declare module "@deepseek-ai/cordis" {
  interface Context { paJobs: PaJobs }
}

export const name = "pa-shell";
export const inject = ["tools", "agents", "llm"];
export interface Config {
  shellPath?: string;
  /** Retired. Saved user layers may still carry it, so the schema accepts both values for one release. */
  toolMode?: string;
  extensionTools?: string[];
  dreamAt?: string;
  digestAt?: LiveValue<string>;
  digestEnabled?: LiveValue<boolean>;
  dreamModel?: LiveValue<string>;
  dreamExtraTools?: string[];
  dreamTokenBudget?: number;
  dreamMaxSteps?: number;
}
type LiveValue<T> = T | { get(): T | undefined };
const read = <T>(value: LiveValue<T> | undefined) =>
  typeof value === "object" && value !== null && "get" in value ? value.get() : value;

export const Config = Schema.object({
  shellPath: Schema.string(), toolMode: Schema.union(["legacy","cli"]).default("cli"),
  extensionTools: Schema.array(Schema.string()).default([]),
  dreamAt: Schema.string().default("00:10"), digestAt: Schema.string().pattern(/^(?:[01]\d|2[0-3]):[0-5]\d$/).default("08:00").volatile(),
  digestEnabled: Schema.boolean().default(true).volatile(),
  dreamModel: Schema.string().volatile(), dreamExtraTools: Schema.array(Schema.string()).default(dreamSourceTools),
  dreamTokenBudget: Schema.number().default(0), dreamMaxSteps: Schema.natural().default(80),
});

// 只给主 PA用的工具，coding agent 看不到。浏览器助理自己限制。
const paOnly = ["memory_deep_search", "im_send", "voice_call", "send", "raise", "open_topic", "read_topic", "update_card", "watch", "browser", "coding", "calendar", "todo",
  "memory_save_result", "mail_search", "mail_read", "mail_draft", "mail_send", ...dreamSourceTools];

export function apply(ctx: Context, config: Config = {}): void {
  ctx.inject(["settings"], child => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber));
  });
  installProviderStatus(ctx);
  const own = (agent: Agent) => agent.session.id==="pa-main";
  const isBrowser = (agent: Agent) => ctx.get("agentPresets")?.composedPreset(agent.ctx) === "browser";
  const pa = (agent: Agent) => own(agent) || isBrowser(agent);
  ctx.on("agent/created", async ({ agent }) => {
    if (String(agent.session.id) === "pa-main" && process.platform !== "win32" && !agent.ctx.tools.get("bash", agent)) {
      await agent.ctx.plugin(bashTool);
    }
    if (pa(agent) || ctx.get("agentPresets")?.composedPreset(agent.ctx) === "dream") return undefined;
    if (ctx.get("paFork")?.info(agent)) return;
    const bus = ctx.get("paAgentmsg") as { isVoiceBranch?(agent: Agent): boolean } | undefined;
    if (bus?.isVoiceBranch?.(agent)) return undefined;
    const deny = [...paOnly, "pa_read"].filter(tool => ctx.tools.get(tool));
    if (deny.length) agent.ctx.tools.restrict({ deny });
    return undefined;
  });

  if (config.toolMode === "legacy")
    ctx.logger.warn("legacy 工具模式已取消，现按 CLI 运行。请从 profile 用户层的 pa-shell 配置中删除 toolMode。");
  installCli(ctx, { ...config, managementPolicy: process.env.PA_MANAGEMENT_POLICY, dataDir: process.env.PA_DATA_DIR });

  // 主 PA 和子助理每轮开头知道现在几点
  const clock = new Intl.DateTimeFormat("zh-CN", { timeZone: "Asia/Shanghai", dateStyle: "full", timeStyle: "short" });
  ctx.on("agent/pre-step", async ({ agent, step }, next) => {
    const decision = await next();
    if (step !== 1 || decision.kind !== "enter" || !decision.messages.length || !pa(agent)) return decision;
    const text = `现在是北京时间 ${clock.format(Date.now())}`;
    return { ...decision, messages: [...decision.messages, createUserMessage({ content: [{ type: "text", text: `<system-reminder>${text}</system-reminder>` }],
      source: { kind: "time-context", form: "snapshot", sections: [{ name: "time-context", text }] } as never })] };
  });

  const data = process.env.PA_DATA_DIR ?? invariantFailure("Expected process.env.PA_DATA_DIR");
  const shutdown = new AbortController();
  const drive = () => dreamDriver(ctx, {
    model: read(config.dreamModel) ?? "", extraTools: config.dreamExtraTools ?? dreamSourceTools, tokenBudget: config.dreamTokenBudget ?? 0,
    maxSteps: config.dreamMaxSteps ?? 80,
  }, shutdown.signal);
  let dreaming: Promise<JobResult> | undefined;
  const unavailable = { status: "unavailable", ok: false } as const;
  const jobs: Job[] = [
    { name: "dream", at: config.dreamAt ?? "00:10", run: async (date: string) => {
      const bus = ctx.get("paAgentmsg");
      const night = ctx.get("paMemoryDream");
      if (!bus || !night) return unavailable;
      if (!config.dreamExtraTools?.includes("journal_read") || !ctx.tools.get("journal_read")) {
        ctx.logger.warn("Dream 未授权 journal_read，保留未处理的日记和主会话");
        return unavailable;
      }
      if (!ctx.get("paFork")) {
        ctx.logger.warn("Dream 不可用，缺少 Fork 服务，保留整理进度");
        return unavailable;
      }
      const pending = (async (): Promise<JobResult> => {
        const result = await night.run(date, drive());
        if (shutdown.signal.aborted) return unavailable;
        const ok = await publishDream(bus, date, result);
        if (ok && result.status === "done") night.published(date);
        const event = ok ? `dream.${result.status}` : undefined;
        return { status: ok ? result.status : "failed", ok: ok && result.status === "done", event,
          ...(result.status === "done" ? { newFacts: result.note.added.map(f => ({ id: f.factId, text: f.text })) } : {}) };
      })();
      dreaming = pending;
      return pending.finally(() => { if (dreaming === pending) dreaming = undefined; });
    } },
    { name: "digest", at: () => read(config.digestEnabled) === false ? undefined : read(config.digestAt) ?? "08:00", run: async (date: string) => {
      const bus = ctx.get("paAgentmsg");
      if (!bus) return unavailable;

      if (shutdown.signal.aborted) return unavailable;
      const r = await bus.publish({ id: `main-digest:${date}`, kind: "digest.morning", source: "pa-shell", occurredAt: new Date().toISOString(),
        asked: false, summary: `请发 ${date} 的晨报，用 morning_brief 查待看和可用备稿，复核日程和已解决项目后发一次，明确指定 morning 和覆盖的 items。`, refs: [], trust: "system" });
      const ok = r.accepted || r.duplicate;
      return { status: ok ? "done" : "failed", ok, event: ok ? "digest.morning" : undefined };
    } },
  ];
  const tick = daily(join(data, "daily.json"), jobs);
  const listeners = new Set<() => void>();
  const changed = () => { for (const listener of listeners) listener(); };
  ctx.on("loader/volatile-update", changed);
  ctx.provide("paJobs", { run: tick.run, nextDigestAt: tick.nextDigestAt, onChange(cb) {
    listeners.add(cb);
    return () => { listeners.delete(cb); };
  } });
  const stopRequests = serveJobRequests(data, tick);
  // pa login：终端经本地套接字发起 DSH 的模型服务商登录，凭据由 DSH 自己存。
  const loginHost = (): LoginHost | undefined => {
    const auth = ctx.get("authorization"), credentials = ctx.get("credentials");
    if (!auth || !credentials) return undefined;
    return {
      flows: () => auth.list(),
      signedIn: async key => (await credentials.describeRecord(key as never)).configured,
      begin: request => auth.begin(request as never),
      logout: key => credentials.deleteRecord(key as never),
      declined: () => new AuthorizationDeclinedError(),
    };
  };
  const stopLogins = serveLogins(data, loginHost);
  async function restoreDeliveries() {
    await ctx.get("loader")?.await();
    if (shutdown.signal.aborted) return;
    const bus = ctx.get("paAgentmsg"), night = ctx.get("paMemoryDream");
    if (!bus || !night) return;
    for (const note of night.pending()) {
      if (shutdown.signal.aborted) break;
      if (await publishDream(bus,note.date,{status:"done",note})) night.published(note.date);
    }
  }
  void restoreDeliveries().catch(() => ctx.logger.warn("未完成的夜间事件将在下次启动时重试"));
  const timer = setInterval(() => void tick(), 30_000).unref();
  ctx.effect(() => () => { clearInterval(timer); stopRequests(); stopLogins(); shutdown.abort(); }, "pa-shell daily");
}
