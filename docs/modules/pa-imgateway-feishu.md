# pa-imgateway-feishu

## 定位

在飞书或 Lark 上通过机器人与 PA 交互。支持文本、媒体、回复引用、输入状态和审批卡。主会话、配对与审批决定由网关管理。

## 设计思路

默认机器人私聊，事项通过引用延续，审批卡显示具体动作，让用户在离桌时仍知道自己在批准什么。平台回调时间短，先写本地队列再返回，下载附件和唤醒助理由 worker 继续。平台 UUID 在受限时间内帮助恢复同一逻辑发送。[飞书交互决策](../../.arch/open_items.md#已解决)

## 内部结构

`src/plugin.ts` 注册 Cordis 适配器，`src/index.ts` 构造 `ChannelAdapter`。`connection.ts`、`inbound.ts`、`worker.ts` 接收并排队；`outbound.ts`、`render.ts` 和 `media.ts` 管分片、卡片与附件；`store.ts` 管 SQLite。类型在 `src/types.ts`。

## 关键流程

1. 长连接收消息或按钮事件，先把稳定 ID 和载荷落盘，再确认回调。worker 按会话顺序下载和交付，可在重启后续投。
2. 将文本、附件或按钮映射成 `sink.message`、`sink.action`。主机成功后清理正文并保留去重记录。
3. 出站按 key 记录各分片、上传进度和消息 ID。普通文本和丰富卡片按配置选择。流式回复用带 `partial` 的消息更新原卡，最后再定稿。

## 对外接口

`createFeishuAdapter(opts: FeishuOptions): ChannelAdapter`，通过 `paImGateway.register(adapter)` 挂载。适配器可 `start(sink)`、`send(message)`、`edit(conversation, id, message)`、`typing(conversation)` 与 `stop()`。[适配器源码](https://github.com/Tobi1chi/pa-imgateway-feishu/blob/main/src/index.ts)

## 配置

`feishu/config.json` 填 `appId`、`appSecret`、`domain`，可调 `account`、`render`、`threads`、`card.style`、`typingEmoji`、`urgent`、`maxDownloadBytes` 和 `rateLimits`。插件另有 `dataDir` 与 `timeouts`。账号权限与配对由用户完成。[设置清单](https://github.com/Tobi1chi/pa-imgateway-feishu/blob/main/docs/setup-checklist.md)

## 数据与持久化

`run/data/pa-imgateway/feishu/feishu.sqlite` 存入站 spool、去重、出站分片和卡片状态。`files/` 暂存媒体，已交付的文件按保留规则清理。

## 测试

`npm run typecheck`、`npm test`，构建适配器和网关后可运行 `npm run test:integration`。现有用例用假平台检查连接、卡片、重试和 DSH 联调。

## 已知限制与计划

不同租户权限、真机移动卡片和话题引用需按清单验证。CardKit 流式更新及独立下载续传尚未实现。平台确认窗口外的未知发送结果由人核对。
