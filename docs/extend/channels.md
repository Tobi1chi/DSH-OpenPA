# 增加通道

通道只负责翻译平台消息、管理连接和维护平台侧的送达状态。网关负责配对、路由、审批、重试和 DSH 会话。实现 `ChannelAdapter` 的 `capabilities`、`start(sink)`、`stop()`、`send(message)`，平台支持时再实现 `edit` 和 `typing`。`id` 使用小写字母、数字、`-` 或 `_`（正则 `/^[a-z0-9][a-z0-9_-]*$/`），新增平台可直接注册自定义 ID，无需修改 `@pa-imgateway/core`；如需自定义网页中文显示名，可在 pa-ui `src/client/ui/sources.ts` 补上映射。

Node 插件声明依赖 `paImGateway`，注册和清理放在同一个 effect 里。下面摘自飞书插件，`dataDir`、`loaded.config` 和 `config.timeouts` 在 `apply` 开头读出。

```ts
export const inject = ["paImGateway"]

// 位于 apply 内
ctx.effect(() => {
  const adapter = createFeishuAdapter({
    dataDir, config: loaded.config, timeouts: config.timeouts,
    log: (level, message) => ctx.logger?.[level](message),
  });
  const unregister = ctx.paImGateway.register(adapter);
  return async () => {
    try {
      await unregister();
    } finally {
      await adapter.stop();
    }
  };
});
```

- 入站消息带稳定的平台 ID，经 `sink.message` 交付，按钮点击经 `sink.action`。缺配置时在 effect 里调用 `paImGateway.unavailable(id, detail)`，网页「通道」页会显示原因。
- 出站按 `key` 记录同一逻辑发送的进度。平台回执不明时返回 `unknown`。在 `capabilities` 里如实声明是否支持幂等发送（`idempotentSend`）和主动发送窗口（`proactive`）。只有确定正文和附件都没发出时才返回 `unsupported`，让网关降级重发。
- 通道凭证放在 `PA_DATA_DIR/pa-imgateway/<通道>/config.json` 或通道自己的本地登录状态。启动后由用户配对。
- 用 `@pa-imgateway/conformance` 的 `defineConformance` 接上自己的假平台跑一致性测试，再用独立 DSH profile 联调。要随默认发行装配，核对主仓 [workspace](../../package.json)、[启动器](../../bin/pa.mjs) 的候选 bundle 与启用条件，再将检查入口接入 [scripts/check.mjs](../../scripts/check.mjs)。

[通道契约](https://github.com/Tobi1chi/pa-imgateway/blob/main/gateway/packages/core/src/types.ts) · [飞书插件实现](https://github.com/Tobi1chi/pa-imgateway/blob/main/feishu/src/plugin.ts) · [一致性测试](https://github.com/Tobi1chi/pa-imgateway/blob/main/gateway/packages/conformance/README.md)
