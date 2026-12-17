import type { Context } from "@deepseek-ai/cordis";
import AgentRegistry from "@deepseek-ai/dsh-agent";
import AgentLoop from "@deepseek-ai/dsh-agent-loop";
import LlmRuntime from "@deepseek-ai/dsh-llm";
import SessionStore from "@deepseek-ai/dsh-session";
import SessionProjections from "@deepseek-ai/dsh-session-projection";
import SystemPrompt from "@deepseek-ai/dsh-system-prompt";
import * as nativeExecutor from "@deepseek-ai/dsh-tool-executor-native";
import * as memoryPlugin from "@pa-mem/dsh";
import Tools from "@deepseek-ai/dsh-tools";

export async function installHost(ctx: Context) {
  for (const plugin of [SessionProjections, AgentRegistry, SessionStore, LlmRuntime, SystemPrompt, Tools, nativeExecutor, AgentLoop]) {
    await ctx.plugin(plugin).await();
  }
  await ctx.plugin(await import("@pa-app/fork")).await();
}

export async function installMemory(ctx: Context, dbPath: string, dayLogDir?: string) {
  await ctx.plugin(memoryPlugin, {
    dbPath, dayLogDir, dayLog: { keepDays: 0, maxMB: 0 },
    maxStaticEntities: 400, limit: 5, autoRecall: false, guide: false, persona: false,
    recallKinds: [], mainSessionId: "pa-main", embedUrl: "http://127.0.0.1:1", rerankUrl: "http://127.0.0.1:1",
  }).await();
}
