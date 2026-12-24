import { defineTool } from "@deepseek-ai/dsh-tools";
import { createHaClient } from "./src/ha-client.mjs";
import { createHaBridge } from "./src/source.mjs";
import { dataDirectory, loadHaConfig } from "./src/config.mjs";

export const name = "openpa-ha";
export const inject = ["paCli", "paSense"];

export function apply(ctx, options = {}) {
  const ha = ctx.paCli.namespace("ha", "Home Assistant 灯控");
  const dir = dataDirectory(options.dataDir);
  const loaded = loadHaConfig(dir);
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
  const bridge = createHaBridge({ config: loaded.config, client, token: loaded.token, warn });
  let active = true;
  ctx.effect(() => () => {
    active = false;
    return bridge.stop();
  });
  ctx.effect(() => ctx.paSense.register(bridge.source));

  if (loaded.config.control.length) {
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
        output: { schema: { type: "string" }, render: (_, text) => [{ type: "text", text }] },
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
