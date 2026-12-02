# pa-imgateway-telegram

## 定位

把 Telegram Bot 接入 PA。支持主人私聊、群话题、按钮、文本和媒体。配对和审批由网关负责，适配器只管 Telegram 的拉取和发送。

## 设计思路

Bot API 长轮询可以直接在主机上运行，不需要对外暴露 webhook。只有网关收妥后才推进拉取进度，重启后用相同消息 ID 重投。Telegram 没有通用的发送幂等保证，所以用本地发送账本恢复已知状态，避免重发确定已送达的片段。

## 内部结构

`src/dsh/plugin.ts` 读取配置并注册通道。`src/core/index.ts` 构造适配器；`polling.ts`、`inbound.ts` 处理更新和入站媒体，`transport.ts` 处理直连或代理，`outbound.ts`、`markdown.ts` 处理发送，`store.ts` 保存拉取进度和发送账本。类型有 `TelegramConfig`、`TelegramAdapterOptions` 和网关的通用消息契约。

## 关键流程

1. 启动时清除已设置的 webhook，保留待拉取的更新。长轮询读取消息和按钮，必要时下载附件，并翻译群话题、引用和消息 ID。
2. 网关收妥后才推进拉取进度。进程恰好在处理完成与写入进度之间退出时，同一条消息会以原 ID 重投。
3. 长纯文本按每条 4096 个 UTF-16 码元拆分，遇到标题、表格或任务列表时可按配置发富消息。发送账本识别已确定发出的片段，只续发确定未发的部分。流式状态通过编辑已发消息表达。

## 对外接口

`createTelegramAdapter(options: TelegramAdapterOptions): ChannelAdapter & { id: "telegram" }`，实现 `start(sink)`、`send`、`edit`、`typing`、`stop`，通过 `ChannelSink` 交付来信、按钮和连接状态。`npm run doctor -- --data-dir <数据目录>` 检查 token、webhook、群聊隐私模式和代理。[核心入口](https://github.com/Tobi1chi/pa-imgateway-telegram/blob/main/src/core/index.ts)

## 配置

插件的 `dataDir` 是 PA 数据根，依次取插件配置、`PA_DATA_DIR`、DSH 主目录下的 `pa`。`<数据根>/pa-imgateway/telegram/config.json`（权限 0600）必填 `token`，可选 `proxy`、`apiRoot`、`richMessages`（`auto`、`always`、`off`）、`pollTimeoutSeconds`、`requestTimeoutMs`、`retryBaseMs`、`retryMaxMs`、`maxRateLimitWaitSeconds`、`editIntervalMs`、`mediaGroupDelayMs`。省略 `proxy` 时读 `TELEGRAM_PROXY`、`HTTPS_PROXY`、`ALL_PROXY` 等环境变量，填 `direct` 强制直连。pa-app 只在这个文件存在时加载本插件。

## 数据与持久化

`<数据根>/pa-imgateway/telegram/state.sqlite` 保存拉取进度、按钮映射、发送账本和编辑组。发送账本通常保留 14 天，编辑组保留 30 天。入站附件存在 `files/`，目前不自动清理。

## 测试

`npm test`、`npm run typecheck`。测试使用假 Bot API 和回环代理，覆盖轮询、重投、附件、编辑和发送。相邻目录有网关时，同时运行网关一致性套件。

## 已知限制与计划

同一个 Bot 同时只能有一个长轮询实例。结果不明时要先到聊天里核对；编辑长内容需要续发新消息时，若那次发送结果不明，重试可能多出一条。真实网络、富消息显示和群聊权限尚未实测。[真机检查](https://github.com/Tobi1chi/pa-imgateway-telegram/blob/main/docs/real-device-checklist.md)
