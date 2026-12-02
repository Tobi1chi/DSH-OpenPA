# pa-imgateway

## 定位

pa-imgateway 是 DSH 与多个聊天平台之间的宿主。适配器处理平台连接和翻译，宿主处理主人配对、群聊策略、投递队列、回复路由和审批应答。主 PA 可以沿用同一会话处理网页和 IM 的来信。

## 设计思路

平台各有账号、按钮、回复窗口和去重能力，把平台 SDK 放进对话核心会使规则随通道分叉。现在宿主只依赖 `ChannelAdapter`，对话使用同一个 `im_send` 显式发话，正文可留作内部步骤。审批沿 DSH 的本轮工具调用等待，避免另一套轮外待执行状态。远端回执不明时保留状态，同平台是否支持幂等一起决定续发方式。[通道决策](../../.arch/ground_truth.md) · [审批取舍](../../.arch/graveyard.md)

## 内部结构

- `packages/core/src/host.ts` 组装 `ChannelHost`。同目录 `inbound.ts` 做入站、配对和按钮路由，`outbound.ts` 做发送、重试和通道切换，`approval.ts` 管网关一侧的等待和审批消息，`store.ts` 管 SQLite。
- `packages/dsh/src/plugin.ts` 提供 `paImGateway`，`im-send.ts` 注册主 PA 工具，`main.ts` 连接 DSH 主会话，`approval.ts` 挂审批应答并识别受配置保护的删除操作。
- `packages/conformance` 含假平台和测试驱动，可检查新适配器的重复投递、连接与回执行为。
- 关键对象 `InboundMessage`、`InboundAction`、`OutboundMessage`、`SendResult` 都显式携带路由或平台标识。对外发送以逻辑 `key` 关联重试，返回仍未知时可保持同一决策。

## 关键流程

```mermaid
flowchart LR
  Platform["聊天平台"] --> Adapter["平台适配器"]
  Adapter -->|message 或 action| In["网关入站队列"]
  In --> Binding["主人绑定与群聊策略"]
  Binding -->|主人来信或业务按钮| Bus["pa-agentmsg 或 DSH 主会话"]
  Binding -->|审批应答| Approval["当前工具审批"]
  Bus -->|im_send| Out["网关出站队列"]
  Approval -->|提示与结果| Out
  Out -->|按路由选通道| Adapter
```

1. 适配器 `start(sink)` 提交来信。陌生私聊先提示本机配对，确认后才把主人来信交给主会话。默认群聊只处理被提及的主人消息。入站持久化并按会话及类型排队；匹配待审批项的文字应答可先处理。
2. 装有 `paAgentmsg` 时用 `userMessage` 和 `userAction` 投递。在单独使用网关的部署里，用 DSH `MainSession.followup`。附带语音时可以等待可选转写，超时后继续原本交付。
3. 主 PA 调用 `im_send`。网页来源默认只在网页显示；IM 来信默认在原对话回应；主动消息可以走最近使用的绑定私聊。显式目的地仍受绑定与会话范围约束。网关记录 key、话题和按钮，按目的地发送或排队。
4. 出站按平台、账号、会话串行安排，其他队列可并行。支持幂等时用同 key 续发。发送结果不明时默认保留给人核对；明确的窗口关闭、网络失败或不支持附件可交给策略重试、换通道或降级。状态与失败原因通过服务及 CLI 查询。
5. DSH 发出审批后，网关生成卡片或文本，接受按钮、引用回复和可消歧的普通文字回应。网页和 IM 的有效回答互相竞争，先完成者生效。超时、取消或重启处理为未获准，晚到回答不改变之前结果。

## 对外接口

| 接口 | 签名或契约 |
| --- | --- |
| 宿主 | `createChannelHost(opts: ChannelHostOptions): ChannelHost`，含 `requestApproval(r): Promise<ApprovalOutcome>`、`pairing`、`drain(options?)`、`stop()`。 |
| Cordis | `paImGateway.register(a: ChannelAdapter): () => void`、`unavailable(id, detail)`、`status(): ChannelStatus[]`、`deliver(d: UserDelivery)`、`toContentParts(attachments)`、`requiresApproval?(action)`。 |
| 平台适配器 | `start(sink: ChannelSink)`、`stop()`、`send(message: OutboundMessage): Promise<SendResult>`，可选 `edit`、`typing`。 |
| 主 PA 工具 | `im_send({ text, options?, files?, to?, topic? })`，明确表示对用户发话。 |
| CLI | `pa-imgateway status`、`pairs`、`bindings`、`pair`、`unbind`、`queue`、`retry` 等。 |

见 [core 类型](https://github.com/Tobi1chi/pa-imgateway/blob/main/packages/core/src/types.ts)和[扩展指南](../extend/channels.md)。

## 配置

`dataDir`、`mainSessionId`、`pairing`、`group`、`topics`、`delivery`、`voice`、`typing`、`retention`。默认群聊是 `mention-only`，话题模式为 `quote`。投递配置控制通道优先次序、时限、重试、顺序阻塞和结果不明时是否改路。`approval.timeoutMs` 等调整轮内审批，`approval.rules` 可实时改邮件外发、浏览器提交/登录和直接删除规则。付款固定交给用户。[配置 schema](https://github.com/Tobi1chi/pa-imgateway/blob/main/packages/dsh/src/settings.ts)

## 数据与持久化

`run/data/pa-imgateway/gateway/gateway.sqlite` 用 WAL 存入站、绑定、去重、配对、出站、按钮、消息回执、话题与审批状态。适配器有各自的凭证和状态库。默认成功入站正文保留 30 天、去重 ID 180 天、出站 90 天。待发或结果不明的项继续保留，便于对账和人工重试。同一个网关目录只起一个宿主。

## 测试

`npm test`、`npm run typecheck`、`npm run build`、`npm run test:integration`。覆盖配对、附件、重试/崩溃、审批操作与 DSH 消息管线。集成测试用假模型和平台，也有 IPC 模型选项。通用适配器测试见[一致性套件](https://github.com/Tobi1chi/pa-imgateway/blob/main/packages/conformance/README.md)。

## 已知限制与计划

平台可靠性随适配器和账号变化。无幂等平台的未知结果需用户先核对才能安全选择下一步。DSH rc.5 的网页审批提示在其他通道答完后可能仍显示一段时间。新增平台 ID 需要扩展共享类型和显示名；仅挂新客户端代码还不能自动获得路由和配对。[仓库说明](https://github.com/Tobi1chi/pa-imgateway/blob/main/README.md)
