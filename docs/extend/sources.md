# 增加感知来源

需要同时控制设备时，把只读来源和受控动作放进同一插件，按 [Home Assistant 模拟插件](../../.agents/skills/openpa-extend/assets/ha/plugin.mjs)接入。查看[事件与引用](../../.agents/skills/openpa-extend/references/sense.md)、[动作授权和帮助](commands.md)。

在独立 bundle 里实现 `@pa-sense/core` 的 `SourceConnector`（在 `pa-app` 源码工作区内直接引用 `@pa-sense/*` 包即可开发）。来源 ID 用小写字母、数字、`-` 或 `_`，条目引用写成 `来源:编号`。

下面是只支持按引用读一条数据的最小来源，形状仿照内置的日程连接器。日程连接器实现了 `days`、`search` 和 `read`，挂载器在 `paAgenda` 服务出现或退出时重新注册它。

```ts
import type { Context } from "@deepseek-ai/cordis";
import type {} from "@pa-sense/dsh";
import type { SourceConnector } from "@pa-sense/core";

export const name = "pa-example-source";
export const inject = ["paSense"];

export function apply(ctx: Context) {
  const item = { ref: "example:1", at: new Date().toISOString(), kind: "note", text: "示例笔记" };
  const connector: SourceConnector = {
    id: "example", label: "示例笔记", capabilities: { push: false, days: false, search: false, read: true },
    start(sink) { sink.state({ status: "connected" }); },
    stop() {},
    read(ref) { return ref === item.ref ? [item] : []; },
  };
  ctx.effect(() => ctx.paSense.register(connector));
}
```

`import type {} from "@pa-sense/dsh"` 只用来引入 `ctx.paSense` 的类型。`ctx.paSense.register` 和内置挂载器用的是同一个注册函数，返回的清理函数会注销来源并调用它的 `stop`。缺配置时改注册 `ctx.paSense.unavailable(id, detail, label?)`，状态显示为需要配置。来源自己的配置约定放在 `PA_DATA_DIR/pa-sense/<id>/config.json`。

- 只声明实际实现的读取能力。时间范围是 ISO 时刻，含起点、不含终点。按引用读时，请求的条目放在结果第一位。
- 推送来源在 `start(sink)` 之后调用 `sink.event(event)`，返回的 Promise 完成即表示事件已持久入队。重连和重启后同一事件沿用原 ID。如果授权可能在投递前撤销，实现同步方法 `retained(id)`，参数是 `sink.event` 用的事件 ID，返回 `false` 时网关清除未投递的正文。来源原文一律按外部资料进入上下文，只有来源自己生成的状态事件才能标 `trust: "system"`。
- 用 `@pa-sense/conformance` 的 `defineConformance` 验证契约。挂载后用 `source_list`、`source_read` 工具核对状态和原文。推送事件的类型是 `sense.<来源>.<kind>`，要进入注意力筛选，检查目标角色订阅了对应的 `sense.*`。写操作交给单独的工具，走它自己的审批。

## 让主 PA 能主动关注来源

在 `capabilities` 中声明来源能提供的观测和事件，保持事件短名与 `sink.event` 发送的 `kind` 一致。把可筛选值写进 `data` 一级字段，保持字段名和类型稳定。例如桌面应用退出时发送 `kind: "application_closed"` 和 `data: { application: "ExampleEditor" }`。PA 先用 `source_list` 发现来源，再根据需要建立[结构化订阅](../modules/pa-agentmsg.md#结构化订阅)。

连接器要保留能复查的观测依据。心跳可以汇总一段时间内的重复变化，订阅需要对每条原始事件独立判断。请分开记录事件的发生时间、外部文本与助理自己的推断，避免把“窗口切换”直接标成“用户已忙完”。

在 `capabilities.observations` 列出状态字段名，在 `capabilities.events` 列出事件短名。可选的 `observe(since?)` 同步读取本地缓存，无样本时返回 `undefined`。不传时间时返回 `{ at, state }`，供 `source_list` 展示。传入 ISO 时间时还可附 `changes: [{ event, count, latest }]`，其中 `latest` 为带引用的 `SourceItem`。心跳通过 `paSense.observations(since)` 读取。单个连接器读取失败时，其余来源仍可查询。

实现 `observe` 的连接器会将高频状态变更标记为 `observation: true`，默认静默沉淀并供心跳汇总或按需精准订阅，保持主助理专注。需要常规注意力筛选的推送来源可独立注册为一个来源，清晰分工。

[连接器契约](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-sense/packages/core/src/index.ts) · [日程连接器源码](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-sense/packages/connectors/src/calendar.ts) · [DSH 挂载器](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-sense/packages/dsh/src/plugin.ts)
