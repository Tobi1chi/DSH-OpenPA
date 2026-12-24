import { randomUUID } from "node:crypto";
import { defineTool } from "@deepseek-ai/dsh-tools";

export const name = "openpa-ha-mock";
export const inject = ["paCli", "paSense"];

// This device and its readings exist only for the lifetime of this plugin.
export function apply(ctx) {
  const ha = ctx.paCli.namespace("ha", "Home Assistant 模拟灯");
  const entity = "light.study";
  let sink;
  let on = false;
  let at = new Date().toISOString();
  const state = () => ({ at, state: { on } });
  const sample = ref => ({ ref, at, kind: "light", text: on ? "模拟灯已开" : "模拟灯已关", meta: { on, entity_id: entity } });
  const history = new Map();

  /** @type {import("@pa-sense/core").SourceConnector} */
  const source = {
    id: "ha", label: "Home Assistant 模拟灯",
    capabilities: {
      push: true, search: false, days: false, read: true,
      events: ["changed"], observations: ["on"],
    },
    start(receiver) {
      sink = receiver;
      sink.state({ status: "connected" });
    },
    stop() { sink = undefined; },
    observe: state,
    read(ref) {
      const item = ref === "ha:light" ? sample(ref) : history.get(ref);
      return item ? [item] : [];
    },
  };
  ctx.effect(() => ctx.paSense.register(source));

  ha.register({
    command: "light",
    summary: "设置模拟灯并回读状态",
    when: () => !!sink,
    tool: defineTool({
      name: "pa_ext_ha_light",
      description: "设置模拟灯。on 为布尔值。entity_id 仅支持 light.study，省略时使用它。重复设置同一状态不会再发事件。",
      parameters: {
        on: { type: "boolean", required: true },
        entity_id: { type: "string", enum: [entity] },
      },
      output: { schema: { type: "string" }, render: (_, text) => [{ type: "text", text }] },
      async execute(args, exec) {
        exec.signal.throwIfAborted();
        if (!sink) throw Error("模拟灯未连接");
        if ((args.entity_id ?? entity) !== entity) throw Error("未授权的模拟灯");
        const changed = on !== args.on;
        let ref = "ha:light";
        if (changed) {
          on = args.on;
          at = new Date().toISOString();
          const id = randomUUID();
          ref = `ha:${id}`;
          const item = sample(ref);
          history.set(ref, item);
          if (history.size > 64) history.delete(history.keys().next().value);
          await sink.event({ id, kind: "changed", at, summary: item.text, data: { on }, refs: [ref] });
        }
        const [reading] = await source.read("ha:light");
        return JSON.stringify({ changed, entity_id: entity, on: reading.meta.on, ref });
      },
    }),
  });
}
