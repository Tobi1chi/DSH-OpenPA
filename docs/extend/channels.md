# 增加通道

通道只负责翻译平台消息、管理连接和维护平台侧送达状态。网关负责配对、路由、审批、重试和 DSH 会话。实现 `ChannelAdapter` 的 `start(sink)`、`stop()`、`send(message)`，按平台能力选做 `edit` 和 `typing`。当前 `id` 类型列出 `feishu`、`telegram`、`wecom`、`weixin`，增加新平台时同步扩展共享契约和对应显示名。

在 Node 插件声明依赖 `paImGateway`，把注册和清理放在同一个生命周期。下面摘自飞书插件，`dataDir`、`loaded.config` 和 `config.timeouts` 由该插件启动时读取。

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

- Inbound 用稳定的平台 ID，经 `sink.message` 交付，按钮用 `sink.action`。缺配置用 `paImGateway.unavailable`。
- Outbound 用 `key` 保留同一逻辑发送的进度。平台回执不明返回 `unknown`，如实声明幂等与主动发送窗口。只有确定未发出才用 `unsupported` 请求降级。
- 通道凭证留在 `PA_DATA_DIR/pa-imgateway/<通道>/config.json` 或自己的本地登录状态。用户启动后配对。
- 接上 `@pa-imgateway/conformance` 的假平台测试，再用独立 DSH profile 联调。希望随默认发行装配时，在 pa-app 增加 workspace、同步和启动加载项。

[通道契约](https://github.com/Tobi1chi/pa-imgateway/blob/main/packages/core/src/types.ts) · [飞书插件实现](https://github.com/Tobi1chi/pa-imgateway-feishu/blob/main/src/plugin.ts) · [一致性测试](https://github.com/Tobi1chi/pa-imgateway/blob/main/packages/conformance/README.md)
