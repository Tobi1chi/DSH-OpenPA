# pa-imgateway

## 定位

pa-imgateway 是 DSH 与多个聊天平台之间的宿主。适配器负责平台连接和消息翻译，宿主负责主人配对、群聊策略、投递队列、回复路由和审批应答。主 PA 在同一个主会话里处理网页和 IM 的来信。手机聊天用 [App 适配器](../../modules/pa-imgateway/app/src/dsh/plugin.ts)，设备观测走[独立路径](../flows.md#流程一新邮件如何出现)。下文网关包路径相对 `modules/pa-imgateway/gateway/`。

手机 [Hub v2](../design/hub-rollout.md) 复用同一聊天连接。App 适配器负责落盘、续传与按设备授权下载。`device.inbox` 只存电脑，`pa.chat` 提交后凭附件引用发送聊天。运维细节见[协议与回退](../../modules/pa-remote/docs/hub-v2.md)。

## 设计思路

各平台的账号、按钮、回复窗口和去重能力都不一样。把平台 SDK 放进对话核心，规则就会随通道分叉。现在宿主只依赖 `ChannelAdapter`；主 PA 统一用 `im_send` 对用户发话，正文默认不发给用户。审批沿用 DSH 的轮内工具审批等待，不再另设一套轮外待执行状态。发送结果不明时保留记录，再按平台是否支持幂等发送决定续发方式。[通道决策](../../.arch/ground_truth.md) · [审批取舍](../../.arch/graveyard.md)

## 内部结构

- `packages/core/src/host.ts` 组装 `ChannelHost`。同目录 `inbound.ts` 处理入站、配对和按钮路由，`outbound.ts` 处理发送、重试和换通道，`approval.ts` 管网关一侧的审批等待和审批消息，`store.ts` 管 SQLite。
- `packages/dsh/src/plugin.ts` 提供 Cordis 服务 `paImGateway`。`im-send.ts` 注册主 PA 工具 `im_send`，`main.ts` 在没有 `paAgentmsg` 时唤醒 DSH 主会话，`approval.ts` 让网页和 IM 同时应答审批，`settings.ts` 是配置 schema。`bin/pa-imgateway.ts` 是 CLI。
- `packages/conformance` 含内存假平台和一致性套件，检查新适配器的重投、确认、连接和回执行为。
- 关键对象 `InboundMessage`、`InboundAction`、`OutboundMessage`、`SendResult` 都带通道和会话标识。出站以逻辑 `key` 关联重试，结果不明时沿用原发送计划。

## 关键流程

```mermaid
flowchart TD
  Platform["手机或聊天平台"] --> Adapter["通道适配器"]
  Adapter -->|message 或 action| In["网关入站队列"]
  In --> Binding["主人绑定与群聊策略"]
  Binding -->|来信或业务按钮| Bus["总线转交 Main<br/>无总线时直达主会话"]
  Binding -->|审批应答| Approval["当前工具审批"]
  Bus -->|im_send| Out["网关出站队列"]
  Approval -->|提示与结果| Out
  Out -->|按路由选通道| Adapter
```

1. 适配器 `start(sink)` 后通过 `sink.message`、`sink.action` 提交来信和按钮。陌生人私聊时，网关回一个配对码，主人在本机执行 `pa-imgateway pair <码>`（主仓中为 `bin/pa pair <码>`）确认后，网关接着处理有效期内最后那句话。群聊默认只处理主人 @ PA 的消息。入站先持久化，再按会话和类型排队；能匹配待审批项的纯文字应答优先处理。
2. 装有 `paAgentmsg` 时，来信和按钮经它的 `userMessage`、`userAction` 投递。单独使用网关时，由 `main.ts` 的 `followup` 唤醒主会话（默认 `pa-main`）。带语音时等待可选转写，超时后照常交付。
3. 主 PA 的 `im_send` 在 CLI 模式只收文字和 `progress` 标记。查资料或动手前的一句话、中途进展带 `progress: true`，照常送达，但不算已答复。本轮结束仍没发结果时，网关提醒主 PA 一次。指定通道、话题、附件或语音时查 `pa im send --help`。本轮最后一条来信决定默认回复位置。通话委派不自动转发到最近的私聊。空闲分支需要真实可用的 IM 路由，不能用网页回执代替。指定 `to` 时仅可选已绑定通道或主人发过消息的会话。相同目标和内容在同轮排队期间去重，明确失败后可重试。Coding 或 Browser 还在执行时，网关等待任务回报，再检查是否漏发。
4. 出站按通道、账号、会话分队列，同一队列串行，不同队列并行。支持幂等的通道用同一 key 原路重试。不支持幂等且结果不明时，默认留给人核对；窗口关闭、网络或鉴权失败、附件不支持等明确失败可以重试、换通道或去掉附件。状态和失败原因可通过 `paImGateway.status()` 和 CLI 查看。
5. DSH 发起审批后，网关发出审批卡（不支持按钮的平台用文字），接受按钮、引用回复，以及只有一条待审批时的单发“同意”“不同意”“拒绝”。网页和 IM 同时等待，先提交的有效决定生效。超时按拒绝处理，取消或重启后作废，晚到的应答不改变结果。

## 对外接口

| 接口 | 签名或契约 |
| --- | --- |
| 宿主 | `createChannelHost(opts: ChannelHostOptions): ChannelHost`，含 `requestApproval(r): Promise<ApprovalOutcome>`、`pairing`、`drain(options?)`、`stop()`。 |
| Cordis | `paImGateway.register(a: ChannelAdapter): () => void`、`unavailable(id, detail)`、`status(): ChannelStatus[]`、`deliver(d: UserDelivery)`、`toContentParts(attachments)`。 |
| 平台适配器 | `id`、`capabilities`、`start(sink: ChannelSink)`、`stop()`、`send(message: OutboundMessage): Promise<SendResult>`，可选 `edit`、`typing`。 |
| 主 PA 工具 | `im_send({ text, progress?, options?, files?, to?, topic? })`，只在主会话可用。 |
| CLI | `pa-imgateway [--data-dir <目录>] status`、`pair <码>`、`pairs`、`bindings`、`unbind <通道> <账号> <发送者>`、`queue`、`retry <key>`。 |

见 [core 类型](https://github.com/Tobi1chi/pa-imgateway/blob/main/gateway/packages/core/src/types.ts)和[扩展指南](../extend/channels.md)。

## 配置

`dataDir`、`mainSessionId`（默认 `pa-main`）、`pairing`、`group`、`approval`、`topics`、`delivery`、`voice`、`typing`、`retention`。群聊默认 `mention-only`，话题默认 `quote`。`delivery` 控制通道优先级、重试间隔、发送时限、顺序等待和结果不明时是否换通道（`onUnknown`，默认 `hold`）。`approval.timeoutMs`（默认 30 分钟）、`style`、`showArguments`、`allowRevise` 调整审批卡。是否审批由 [`pa-policy.approval`](../../modules/pa-policy/packages/dsh/src/approval.ts) 保存，发起动作的模块通过 `paPolicy.needsApproval` 查询。网关负责把已发起的审批送到通道并收取应答。[配置 schema](https://github.com/Tobi1chi/pa-imgateway/blob/main/gateway/packages/dsh/src/settings.ts)

## 数据与持久化

`$PA_DATA_DIR/pa-imgateway/gateway/gateway.sqlite`（pa-app 中 `PA_DATA_DIR` 为 `run/data`）以 WAL 模式保存入站、绑定、配对、出站、按钮、消息回执、话题与审批状态，入站附件复制到同目录的 `attachments/`。适配器各有自己的配置和状态库。默认已完成的入站正文与附件保留 30 天，入站去重 ID 180 天，已结束的出站记录 90 天；待发或结果不明的消息继续保留，便于核对和手动重试。一个数据目录只应运行一个宿主，CLI 可以从另一个进程读写同一个库。

## 测试

`npm test`、`npm run typecheck`、`npm run build`、`npm run test:integration`。覆盖配对、附件、重试与崩溃恢复、审批应答和真 DSH 下的 `im_send` 路由。集成测试使用假模型和假平台；沙盒禁止监听端口时可设 `PA_TEST_MODEL_TRANSPORT=ipc`。通用适配器测试见[一致性套件](https://github.com/Tobi1chi/pa-imgateway/blob/main/gateway/packages/conformance/README.md)。

## 演进与扩展空间

[`ChannelId`](../../modules/pa-imgateway/gateway/packages/core/src/types.ts) 原生支持开放扩展字符串，新增消息平台只需注册适配器并在 `pa-ui` 补充显示名即可融入统一路由与审批流。针对不同平台的幂等特性，网关保留完整发送状态以便精准核对；跨端审批的网页同步体验也随 DSH 版本持续演进。[仓库说明](https://github.com/Tobi1chi/pa-imgateway/blob/main/gateway/README.md)
