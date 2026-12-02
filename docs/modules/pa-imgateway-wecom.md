# pa-imgateway-wecom

## 定位

企业微信智能机器人通道。通过 WebSocket 长连接接收单聊和群里的 @ 消息，支持 Markdown、附件、流式回复、主动推送和审批按钮。

## 设计思路

用长连接接收平台回调，不需要公开的回调地址。企微对“回复回调”和“主动推送”给的能力不同，适配器跟踪每个会话的回复和流式窗口，普通文本与审批各走能用的方式。平台明确拒绝模板卡片时改用数字选项；配对和审批结果仍由网关决定。

## 内部结构

`src/plugin.ts` 注入 `paImGateway` 并注册通道，`src/index.ts` 构造适配器。`wire.ts`、`protocol.ts` 管长连接和回执，`inbox.ts`、`outbox.ts`、`store.ts` 管本地队列，`streams.ts`、`cards.ts`、`media.ts` 分别处理流式回复、卡片和附件。`bin/pa-wecom.ts` 是 CLI。

## 关键流程

1. 订阅长连接，入站事件先写入本地队列，同一会话按顺序交给网关；网关暂时不可用时继续重试，重连或重启后补投。
2. 适配器支持用 `partial: true` 发流式占位和中间编辑，最后一次编辑省略该字段完成；流超时后改用主动推送发完整答案。网关现在经 `im_send` 发完整消息，不用这条路径。
3. 网关的审批按钮映射为模板卡片或数字选择。出站按会话、key 和分片记账，结果不明时保留 `unknown`，不贸然补发。

## 对外接口

`createWeComAdapter(options: WeComAdapterOptions): ChannelAdapter`、`loadConfig(dataDir)`。适配器实现 `start(sink)`、`stop()`、`send`、`edit`，声明 `editNeedsPartial: true`，告诉网关如何结束流。语音只交付企微提供的转写文字。CLI `pa-wecom init|check|try [--data-dir 路径]` 用于生成配置、检查凭证和不接 DSH 的试用。[源码入口](https://github.com/Tobi1chi/pa-imgateway-wecom/blob/main/src/index.ts)

## 配置

通道目录默认是 `$PA_DATA_DIR/pa-imgateway/wecom/`；未设 `PA_DATA_DIR` 时为 `$DSH_HOME/pa-imgateway/wecom/`，再退到 `~/.dsh/pa-imgateway/wecom/`。插件的 `config.dataDir` 直接指定这个通道目录，不是 PA 数据根。目录下的 `config.json`（权限 0600）必填 `botId`、`secret`，可选 `botName`、`welcome`、`buttons`（`card` 或 `text`）、`wsUrl`、`typingText`、`timings`、`limits`、`maxDownloadBytes`。使用前由用户在企微后台开启长连接。pa-app 默认不加载本插件，需要单独装进 DSH profile。

## 数据与持久化

通道目录下的 `state.db`（WAL）保存收件箱、回复窗口、发送记录和限流计数，`media/` 存下载的媒体。处理完成的来信会清掉正文，去重记录至少保留七天；媒体和出站幂等记录暂不自动清理。

## 测试

`npm test`、`npm run typecheck`、`npm run build`，以及在本目录装好 DSH 后运行 `npm run test:integration`。用假企微服务器和假网关覆盖长连接、卡片、媒体、断线和回执。

## 已知限制与计划

同一个 Bot ID 只允许一条连接，运行 `check` 或 `try` 会挤掉正在运行的实例。主动推送要求对方先在该会话发过消息，窗口期限由平台决定。已定稿的普通消息不能就地修改，所以网关一致性套件里“编辑原消息”一项不通过。目前只在假企微上验证过。[真机清单](https://github.com/Tobi1chi/pa-imgateway-wecom/blob/main/docs/device-test.md)
