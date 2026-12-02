# 增加感知来源

在独立 bundle 实现 `@pa-sense/core` 的 `SourceConnector`，用自己的来源 ID 和 `来源:编号` 引用。下面用内置日程连接器的只读实现形状展示最小注册方式。实际日历会挂载 `days`、`search`、`read`，挂载器会在 `paAgenda` 服务出现或退出时更新连接。这里用新 ID 演示仅查询一条数据的来源。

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

当前内置挂载器实际通过 `gateway.register(factory(service))` 注册，`ctx.paSense.register` 暴露的是同一个函数。返回的清理函数会注销并调用来源的 `stop`。缺配置时可注册 `ctx.paSense.unavailable(id, detail)`。连接器自有配置约定为 `PA_DATA_DIR/pa-sense/<id>/config.json`。

- 读取能力按实现声明，时间范围为带时区 ISO，含起点和不含终点。按引用读时，目标条目放在结果首位。
- 推送在 `start(sink)` 后调用 `sink.event(event)`。完成时事件已落盘，重连和重启沿用原事件 ID。原文只以外部资料进入上下文，来源自身生成的状态事件才可标为 `trust: "system"`。
- 用 `@pa-sense/conformance` 的 `defineConformance` 验证契约。挂载后用 `source_list`、`source_read` 核对状态和原文。需要主动进入注意力筛选时检查目标角色的 `sense.*` 订阅。写操作留给独立工具及其审批。

[连接器契约（仓库待发布）](https://github.com/Tobi1chi/pa-sense/blob/main/packages/core/src/index.ts) · [日程连接器源码](https://github.com/Tobi1chi/pa-sense/blob/main/packages/connectors/src/calendar.ts) · [DSH 挂载器](https://github.com/Tobi1chi/pa-sense/blob/main/packages/dsh/src/plugin.ts)
