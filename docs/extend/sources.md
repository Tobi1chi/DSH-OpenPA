# 增加感知来源

在独立 bundle 里实现 `@pa-sense/core` 的 `SourceConnector`。来源 ID 用小写字母、数字、`-` 或 `_`，条目引用写成 `来源:编号`。`@pa-sense/*` 包没有发到 npm，目前只能在 pa-app 源码工作区里引用。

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
- 推送来源在 `start(sink)` 之后调用 `sink.event(event)`，返回的 Promise 完成即表示事件已持久入队。重连和重启后同一事件沿用原 ID。来源原文一律按外部资料进入上下文，只有来源自己生成的状态事件才能标 `trust: "system"`。
- 用 `@pa-sense/conformance` 的 `defineConformance` 验证契约。挂载后用 `source_list`、`source_read` 工具核对状态和原文。推送事件的类型是 `sense.<来源>.<kind>`，要进入注意力筛选，检查目标角色订阅了对应的 `sense.*`。写操作交给单独的工具，走它自己的审批。

[连接器契约](https://github.com/Tobi1chi/pa-sense/blob/main/packages/core/src/index.ts) · [日程连接器源码](https://github.com/Tobi1chi/pa-sense/blob/main/packages/connectors/src/calendar.ts) · [DSH 挂载器](https://github.com/Tobi1chi/pa-sense/blob/main/packages/dsh/src/plugin.ts)
