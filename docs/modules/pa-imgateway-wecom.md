# pa-imgateway-wecom

## 定位

企业微信智能机器人通道。通过 WebSocket 长连接接收私聊和群里的提及，支持 Markdown、附件、流式输出、主动推送和审批选择。

## 设计思路

长连接消费平台回调，减少对公开回调地址的要求。平台对回复操作与主动推送的能力不同，适配器跟踪当前会话的回复/流式窗口，普通文本与审批分别通过相应渠道表达。模板卡被明确拒绝时使用数字选项，配对和最终审批语义继续交给网关。

## 内部结构

`src/plugin.ts` 加载 `paImGateway`，`src/index.ts` 建适配器。`wire.ts`、`protocol.ts` 管长连接和回执，`inbox.ts`、`outbox.ts`、`store.ts` 管本地队列。`streams.ts`、`cards.ts`、`media.ts` 分别处理流、卡片和附件。

## 关键流程

1. 订阅长连接并落盘入站事件，同会话顺序交宿主，断开重连后可补投本地事件。
2. 发出临时文本时用 `partial` 标明流还在继续，后续用 `edit` 更新，最后省略该字段完成。流结束后可依平台窗口发最终文本或主动推送。
3. 网关返回的审批按钮映射为卡片或数字选择。出站按会话、key 和分片记录回执，未知状态先保持，避免贸然补发。

## 对外接口

`createWeComAdapter(options: WeComAdapterOptions): ChannelAdapter`、`loadConfig(dataDir)`。通道使用 `start(sink)`、`stop()`、`send`、`edit`，能力 `editNeedsPartial` 告诉宿主如何结束流。语音为平台已转写文字。[源码入口](https://github.com/Tobi1chi/pa-imgateway-wecom/blob/main/src/index.ts)

## 配置

插件 `dataDir` 控制数据根；`wecom/config.json` 填 `botId`、`secret`，可选 `botName`、`welcome`、`buttons`、`wsUrl`、`typingText`、`timings`、`limits`、`maxDownloadBytes`。使用前由用户在平台开启长连接。默认发行需额外安装该插件。

## 数据与持久化

`run/data/pa-imgateway/wecom/state.db` 存队列、回执、状态和去重。`media/` 存媒体。已处理来信清正文，媒体与出站记录仍需保留管理。

## 测试

`npm test`、`npm run typecheck`、`npm run build`、`npm run test:integration`。用假企微和假网关覆盖长连接、卡片、媒体、失联与回执。

## 已知限制与计划

同一个 Bot 只用一条连接，另起探测会影响当前实例。主动推送窗口期限由平台决定，普通定稿消息无法就地改写。真实企业微信待验收。[真机清单](https://github.com/Tobi1chi/pa-imgateway-wecom/blob/main/docs/device-test.md)
