import { dirname, join } from "node:path";
import type { Context, Fiber } from "@deepseek-ai/cordis";
import type { Agent } from "@deepseek-ai/dsh-agent";
import type {} from "@deepseek-ai/dsh-mcp-manager";
import * as client from "@deepseek-ai/dsh-mcp-client";
import { createScope } from "@deepseek-ai/dsh-scope";
import { isModelInvocable } from "@deepseek-ai/dsh-skill";
import { FileSystemSkillProvider } from "@deepseek-ai/dsh-skill-filesystem";
import { type Installed, ManagementError, type ManagementStore, type Rule } from "./managed-store.ts";

type Mount = { key: object; fiber?: Fiber; dispose: () => Promise<void> };

// Use DSH's parser on the installed copy. Select the exact approved file,
// not a cwd fallback or an arbitrary sibling from the same provider root.
export async function readSkill(ctx: Context, store: ManagementStore, item: Installed, signal: AbortSignal) {
  const path = store.verify(item);
  const provider = new FileSystemSkillProvider(ctx, { signal, invalidate() {} }, {
    providerName: "pa-managed", bundledSkillDir: dirname(path), includeDefaultRoots: false, watch: false,
  });
  try {
    const list = await provider.list({ signal });
    const candidate = (Array.isArray(list) ? list : list.candidates)
      .find(s => s.path === join(path, "SKILL.md") && s.name === item.name && isModelInvocable(s));
    const skill = candidate && await provider.get(candidate, { signal });
    if (!skill || skill.name !== item.name || !isModelInvocable(skill)) throw Error("无效的技能");
    return skill;
  } finally { await provider.dispose(); }
}

export function managedRoles(ctx: Context, store: ManagementStore) {
  const live = new Map<Rule, Set<Mount>>();
  const failures = new Set<Rule>();
  const lifetime = new AbortController();
  const coding = (agent: Agent) => agent.session.id !== "pa-main" && !ctx.get("paFork")?.info(agent)
    && agent.session.header.agentPreset === "coding" && ctx.get("agentPresets")?.composedPreset(agent.ctx) === "coding";
  const prefix = (rule: Rule) => "mcp__" + rule.name + "__";
  function config(rule: Rule, item: Installed) {
    if (ctx.get("mcpManager")?.list().some(s => s.name === rule.name && s.configured)
      || ctx.tools.definitions().some(t => t.name.startsWith(prefix(rule))))
      throw new ManagementError("服务器名称与宿主冲突");
    return client.Config(store.server(rule, item).config);
  }
  function track(rule: Rule, owner: Context, mount: Mount) {
    let entries = live.get(rule);
    if (!entries) {
      entries = new Set();
      live.set(rule, entries);
    }
    entries.add(mount);
    failures.delete(rule);
    owner.effect(() => () => { entries.delete(mount); });
  }
  async function detach(rule: Rule) {
    failures.delete(rule);
    const mounts = [...(live.get(rule) ?? [])];
    live.delete(rule);
    await Promise.all(mounts.map(m => m.dispose()));
  }

  async function attach(rule: Rule, item: Installed, agent?: Agent) {
    if (rule.kind === "skill" && agent) {
      const skill = await readSkill(ctx, store, item, lifetime.signal);
      const registry = agent.ctx.get("skills");
      if (!registry) throw Error("缺少 DSH 技能注册表");
      const catalog = await registry.list({ scope: agent, cwd: agent.session.header.cwd, signal: lifetime.signal });
      if (catalog.some(s => s.name === skill.name)) throw new ManagementError("技能名称与已有技能冲突");
      if (store.active(rule) !== item || !coding(agent)) return;
      const off = registry.register(skill);
      track(rule, agent.ctx, { key: agent, dispose: async () => { off(); } });
      return;
    }
    if (rule.kind !== "mcp") return;
    const options = config(rule, item);
    // Main owns no native MCP definitions or server instruction section.
    // Its CLI looks up a private DSH scope. Coding owns a real Agent scope.
    const key = agent ?? {};
    const scope = agent ? undefined : createScope(ctx, key);
    const owner = agent?.ctx ?? scope?.ctx;
    if (!owner) throw Error("缺少注册作用域");
    const fiber = owner.plugin(client, options);
    const dispose = async () => { if (scope) await scope.dispose(); else await fiber.dispose(); };
    try {
      await fiber.await();
      if (lifetime.signal.aborted || (agent && (!coding(agent) || store.active(rule) !== item))) {
        await dispose();
        return;
      }
      track(rule, fiber.ctx, { key, fiber, dispose });
    } catch (error) {
      await dispose();
      throw error;
    }
  }
  ctx.effect(() => async () => {
    lifetime.abort();
    await Promise.all([...live.keys()].map(detach));
  });
  ctx.on("agent/created", async ({ agent }) => {
    const main = agent.session.id === "pa-main" && !ctx.get("paFork")?.info(agent);
    if (!main && !coding(agent)) return;
    for (const rule of store.rules) {
      if (rule.target !== (main ? "main" : "coding")) continue;
      const item = store.active(rule);
      if (!item || (main && (rule.kind !== "mcp" || live.get(rule)?.size))) continue;
      try { await attach(rule, item, main ? undefined : agent); }
      catch { failures.add(rule); ctx.logger.warn("本地能力加载失败 " + rule.kind + "/" + rule.name); }
    }
  });

  function mainTools(rule: Rule) {
    const mount = live.get(rule)?.values().next().value;
    if (rule.target !== "main" || !store.active(rule) || !mount) return [];
    return ctx.tools.definitions(mount.key).filter(t => t.name.startsWith(prefix(rule))
      && ctx.tools.get(t.name) !== t && ctx.tools.executable(t.name, mount.key) === t);
  }

  return {
    detach,
    async enable(rule: Rule, item: Installed, signal: AbortSignal) {
      if (rule.target === "coding") {
        const probe = await client.probeServer(ctx, config(rule, item), { signal, timeoutMs: 8000 });
        if (!probe.ok || !probe.closeConfirmed || probe.cleanupError) throw new ManagementError("MCP 连接或清理失败，请核对服务后重新启用");
        failures.delete(rule);
      } else {
        await attach(rule, item);
      }
    },
    status(rule: Rule) {
      if (failures.has(rule)) return "failed";
      const entry = live.get(rule)?.values().next().value;
      if (!store.active(rule)) return "disabled";
      if (!entry?.fiber) return rule.target === "coding" ? "on-demand" : "pending";
      return client.connectionStatusOf(entry.fiber)?.current().state ?? "pending";
    },
    inspect(rule: Rule) {
      return mainTools(rule).map(t => ({ name: t.name, description: t.description, parameters: t.parameters }));
    },
    resolve(rule: Rule, name: string) {
      const tool = mainTools(rule).find(t => t.name === name || t.name === prefix(rule) + name);
      if (!tool) return;
      return { tool, active: () => mainTools(rule).includes(tool) };
    },
  };
}
