# pa-imgateway-telegram

## 定位

将 Telegram Bot 接入 PA。支持主人私聊、群话题、按钮、文本和媒体。统一网关负责配对和审批，适配器专注 Telegram 的拉取及发送。

## 设计思路

Bot API 长轮询可直接运行在主机，无需对外接收 webhook。确认进度跟宿主收妥关联，重启后用相同消息 ID 交付。发送没有通用的远端幂等保证，本地账本用来恢复已知状态、避免重发确定已成功的片段。

## 内部结构

`src/dsh/plugin.ts` 加载设置并注册通道。`src/core/index.ts` 构造适配器，`polling.ts`、`inbound.ts` 管更新和媒体入站，`transport.ts` 管直连或代理，`outbound.ts`、`markdown.ts` 管发送，`store.ts` 管偏移和账本。类型包括 `TelegramConfig`、`TelegramAdapterOptions` 和通用消息契约。

## 关键流程

1. 启动时整理 webhook 设置，保留待拉取更新。长轮询读取消息/按钮，必要时下载附件，翻译群话题、引用和消息 ID。
2. 宿主成功收妥后推进偏移。崩溃恰好发生在处理和写偏移之间时，允许以原 ID 重投。
3. 普通长消息拆段，也可按配置用富消息。发送账本识别已确定发出的片段，继续已确定未发的部分。编辑通过修改平台消息表达流式状态。

## 对外接口

`createTelegramAdapter(options: TelegramAdapterOptions): ChannelAdapter & { id: "telegram" }`。提供 `start(sink)`、`send`、`edit`、`typing`、`stop`，向 `ChannelSink` 交付来信、按钮和状态。CLI 可用 `npm run doctor` 检查配置。[核心入口](https://github.com/Tobi1chi/pa-imgateway-telegram/blob/main/src/core/index.ts)

## 配置

`dataDir` 选数据根。通道文件支持 `token`、`proxy`、`apiRoot`、`richMessages`，以及 `pollTimeoutSeconds`、`requestTimeoutMs`、`retryBaseMs`、`retryMaxMs`、`maxRateLimitWaitSeconds`、`editIntervalMs`、`mediaGroupDelayMs`。可显式设代理或 `direct`。

## 数据与持久化

`run/data/pa-imgateway/telegram/state.sqlite` 保存拉取偏移、按钮映射、发信账本和编辑分组。`files/` 保存媒体，当前由使用方管理保留期限。

## 测试

`npm test`、`npm run typecheck`。使用假 Bot API 与本地代理，覆盖轮询、重投、附件、编辑和发送。相邻网关提供一致性测试。

## 已知限制与计划

同一个 Bot 只起一个长轮询。结果未知要去聊天核对；长内容编辑中续发的部分仍可能重复。真实网络、富消息显示和群聊权限需另验。[真机检查](https://github.com/Tobi1chi/pa-imgateway-telegram/blob/main/docs/real-device-checklist.md)
