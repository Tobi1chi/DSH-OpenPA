import { defineTool } from "@deepseek-ai/dsh-tools";
import { createHaClient } from "./src/ha-client.mjs";
import { createHaBridge } from "./src/source.mjs";
import { commandGroups, deviceList } from "./src/services.mjs";
import { configSummary, dataDirectory, loadHaConfig } from "./src/config.mjs";

export const name = "openpa-ha";
export const inject = ["paCli", "paSense"];

const text = { schema: { type: "string" }, render: (_, value) => [{ type: "text", text: value }] };

/**
 * Keep the command tree equal to the services Home Assistant offers. Each
 * domain is a child plugin, because a path word belongs to one instance.
 * Unchanged commands stay registered, so a refresh never breaks a running call.
 */
function serviceCommands(ctx, { client, signal, warn }) {
  const domains = new Map();

  function command(path, spec) {
    return {
      command: path[1], summary: spec.summary,
      tool: defineTool({
        name: `pa_ext_ha_${path.join("_")}`, description: spec.description, parameters: spec.parameters, output: text,
        async execute(args, exec) {
          signal.throwIfAborted();
          const { changed, response } = await client.callService(spec.domain, spec.service, args, {
            signal: AbortSignal.any([signal, ...(exec.signal ? [exec.signal] : [])]), reply: spec.reply,
          }).catch(error => {
            if (error?.timedOut) throw Error(`${error.message}动作可能已经执行，先用 pa ha devices 核对，不要直接重试。`);
            throw error;
          });
          return JSON.stringify({
            service: `${spec.domain}.${spec.service}`,
            changed: changed.map(state => ({ entity_id: state.entity_id, name: state.attributes?.friendly_name, state: state.state })),
            ...(spec.reply ? { response } : {}),
          });
        },
      }),
    };
  }

  async function open(group, summary) {
    const entry = { offs: new Map() };
    entry.fiber = ctx.plugin({ name: `${name}-${group}`, inject: ["paCli"], apply(child) {
      entry.space = child.paCli.namespace(`ha ${group}`, summary);
    } });
    try { await entry.fiber.await(); }
    catch (error) { await entry.fiber.dispose(); throw error; }
    domains.set(group, entry);
    return entry;
  }

  async function sync(services, texts) {
    const groups = commandGroups(services, texts);
    for (const [group, entry] of [...domains]) {
      if (groups.has(group)) continue;
      domains.delete(group);
      await entry.fiber.dispose();
    }
    for (const [group, { summary, commands }] of groups) {
      if (signal.aborted) return;
      try {
        const entry = domains.get(group) ?? await open(group, summary);
        for (const [key, old] of entry.offs) {
          if (JSON.stringify(commands.get(key)) === old.spec) continue;
          old.off();
          entry.offs.delete(key);
        }
        for (const [key, spec] of commands) {
          if (!entry.offs.has(key)) entry.offs.set(key, { spec: JSON.stringify(spec), off: entry.space.register(command([group, key], spec)) });
        }
      } catch (error) { warn(`pa ha ${group} 未能更新：${error.message}`); }
    }
  }

  let queue = Promise.resolve();
  return (services, texts) => {
    const run = queue.then(() => signal.aborted ? undefined : sync(services, texts));
    queue = run.catch(() => {});
    return run;
  };
}

export function apply(ctx, options = {}) {
  const dir = dataDirectory(options.dataDir);
  const loaded = loadHaConfig(dir);
  const dynamic = loaded.ok && loaded.config.control === "all";
  const ha = ctx.paCli.namespace("ha", dynamic ? "Home Assistant 设备控制" : "Home Assistant 灯控");
  ha.register({
    command: "status",
    summary: "查看连接地址、可控制的灯和令牌是否已配置",
    tool: defineTool({
      name: "pa_ext_ha_status",
      description: "查看 Home Assistant 插件本次启动所用的配置：地址、观察实体、可控制的灯和凭据来源。不返回令牌。",
      parameters: {},
      output: text,
      execute: async () => configSummary(loaded),
    }),
  });
  if (!loaded.ok) {
    ctx.effect(() => ctx.paSense.unavailable("ha", loaded.detail, "Home Assistant"));
    return;
  }
  const logger = typeof ctx.logger === "function" ? ctx.logger(name) : undefined;
  const warn = text => logger?.warn?.(text);
  const client = createHaClient({
    url: loaded.config.url,
    token: loaded.token,
    timeoutMs: loaded.config.requestTimeoutMs,
  });
  const lifetime = new AbortController();
  const bridge = createHaBridge({ config: loaded.config, client, token: loaded.token, warn,
    onServices: dynamic ? serviceCommands(ctx, { client, signal: lifetime.signal, warn }) : undefined });
  let active = true;
  ctx.effect(() => () => {
    active = false;
    lifetime.abort(Error("Home Assistant 插件已停止。"));
    return bridge.stop();
  });
  ctx.effect(() => ctx.paSense.register(bridge.source));

  if (dynamic) {
    ha.register({
      command: "devices",
      summary: "列出实体、名称和当前状态",
      tool: defineTool({
        name: "pa_ext_ha_devices",
        description: "从 Home Assistant 实时读取实体的 ID、名称和当前状态。",
        parameters: {
          domain: { type: "string", description: "只看一类，例如 light、climate、sensor" },
          query: { type: "string", description: "按 ID、名称或状态筛选，例如 书房" },
        },
        output: text,
        execute: async (args, exec) => deviceList(await client.getStates({ signal: exec.signal }), args),
      }),
    });
  } else if (loaded.config.control.length) {
    const allowed = loaded.config.control;
    ha.register({
      command: "light",
      summary: "设置指定灯并回读状态",
      when: () => active && loaded.config.enabled,
      tool: defineTool({
        name: "pa_ext_ha_light",
        description: [
          "通过 Home Assistant REST 服务设置指定灯，并轮询回读确认状态。",
          "on 为布尔值 true 开灯、false 关灯。",
          `entity_id 只能是本地配置允许的灯：${allowed.join("、")}。`,
          allowed.length === 1 ? "只有一盏灯时可省略 entity_id。" : "有多盏允许的灯时必须指定 entity_id。",
          "返回 JSON 包含 changed、entity_id、on、state、confirmed 和 Sense 引用 ref；回读超时或服务失败会报错。",
        ].join(""),
        parameters: {
          on: { type: "boolean", required: true, description: "true 开灯，false 关灯" },
          entity_id: {
            type: "string",
            enum: allowed,
            description: allowed.length === 1
              ? `目标灯，仅允许 ${allowed[0]}，可省略`
              : `目标灯，仅允许：${allowed.join("、")}`,
          },
        },
        output: text,
        async execute(args, exec) {
          exec.signal?.throwIfAborted?.();
          if (!active) throw Error("Home Assistant 插件已停止。");
          const entityId = args.entity_id ?? (allowed.length === 1 ? allowed[0] : undefined);
          if (!entityId) throw Error(`请指定 entity_id。可选：${allowed.join("、")}`);
          if (!allowed.includes(entityId)) throw Error("该灯不在允许控制列表中。");
          const result = await bridge.controlLight({ entityId, on: args.on, signal: exec.signal });
          if (!active) throw Error("Home Assistant 插件已停止。");
          return JSON.stringify(result);
        },
      }),
    });
  }
}
