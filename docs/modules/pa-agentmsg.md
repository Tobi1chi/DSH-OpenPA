# pa-agentmsg

## 定位

pa-agentmsg 管理常驻助理之间的交办、话题和现状卡，同时承接外部事件、主人消息、定时提醒与主动通知记录。由它跟踪消息是否已经领用和完成，由 DSH 运行助理及其工具。注意力中枢与主 PA 是发行版配置出的角色。

## 设计思路

用一张可更新的卡表示同一件「在跟的事」，消息记录经过，卡片留下当前状态。长期事项无需持续占用一个独立对话，复盘时可追到原文。常驻角色各有一个可恢复会话；短时并行任务继续走 DSH 子助理，降低总线的运行职责。自动发现的信息先到注意力中枢。用户主动交办和任务结果保留直达路径，避免用统一预算推迟它们。见[消息和角色决策](../../.arch/ground_truth.md#作用域--pa_agentmsg)与[弃用的统一预算](../../.arch/graveyard.md)。

## 内部结构

- `packages/core/src/index.ts` 的 `createCore(CoreOptions): Core` 维护消息和卡片状态、订阅、时间和投递；`store.ts` 建 SQLite 表。主要类型见 [core types](https://github.com/Tobi1chi/pa-agentmsg/blob/main/packages/core/src/types.ts)。
- `Card` 持有目标、状态、owner、参与者、已知、下一步、等待、期限与版本。卡片的 `commitment` 表示用户承诺由角色负责跟进。`Message` 关联话题、引用、回复与因果；请求另有状态和到期时间。
- DSH 层的 `plugin.ts` 管角色加载和工具限额，`host.ts` 连接 DSH inbox 与核心传输，`tools.ts` 注册各角色工具。`context.ts`、`compaction.ts` 在新上下文中保留需要交接的卡片。`reaction.ts` 关联一次主动出现、其理由和用户反应。

## 关键流程

```mermaid
flowchart LR
  E["外部事件、主人消息或交办"] --> B["持久消息与角色 inbox"]
  B --> W["向 DSH 发唤醒信号"]
  W --> P["pre-step 领取当前批次"]
  P --> T["运行会话工具"]
  T --> S["按轮结算"]
  S -->|可重试或重启恢复| B
  T --> C["更新现状卡，或转发带引用的消息"]
```

1. 核心根据稳定 ID 接收并去重事件。匹配角色与 watch 订阅后写入收件箱。邮件走 pa-sense 或直投时，共用去重逻辑。主人原话从 `userMessage` 走独立入口。外部摘要可经内容检查，并带清晰的外部标记。
2. 核心经 Transport 唤醒空闲角色或向运行中会话插话，适当合并非紧急批次。DSH pre-step 领取消息并注入卡片。核心在会话结束时按完成、错误、取消或丢失结算；恢复时结合历史中已见过的主人消息处理未结算项。
3. 角色用 `send` 发请求、答复和通知。回复关联原消息，现状卡更新带版本。请求到期或执行受阻时可 `raise`，卡点沿调用链转交。主 PA 发给用户的内容按话题关联按钮、消息和起因。
4. `watch` 可以按事件、话题或时间订阅。一次性提醒到期时，核心消费 watch 并在同一处理阶段生成系统消息。注意力中枢的提醒用于复查；用户交办的提醒由主 PA 直接处理。只有送往主 PA 的自动主动通知需要核对打扰预算。
5. 提醒发出后，总线可记录原因、引用与后续反应。夜间整理可查看并标记反应，注意力中枢可参考近期结果。规则卡记录用户明确交代的筛选规则。自动分类按发行角色行为执行。

## 对外接口

- `paAgentmsg.publish(e: ExternalEvent): Promise<Ack>`；`userMessage(m: UserMessage): Promise<Ack>`；`userAction(a: InboundAction): Promise<Ack>`。Ack 包含 `accepted` 和 `duplicate`。
- `paAgentmsg.setUserRecipient(r: UserRecipient): () => void` 注册送达方；`imSend(m: ImSendArgs & { session: string })` 返回稳定 key、按钮与话题，或错误。
- `openCards(): OpenCard[]`、`closedCards(limit?)`、`cardDetail(id): CardDetail | null`、`reminders()`、`activityCounts(range)`、`pendingDigest()`、`surfacingForCall(callId)`、`onChange(cb)` 供网页与其他模块读取。
- 工具 `send({ topic, body, type?, to?, refs?, reply_to?, ... })`、`raise({ reason, request?, refs?, ... })`、`open_topic({ goal, owner?, ... })`、`read_topic({ topic?, after?, limit? })`、`update_card({ topic, version, ... })`、`watch({ at?, event?, topic?, note?, cancel?, cause? })`。
- 发行订阅包括 `sense.*`、`mail.*`、`dream.followups` 和 `digest.morning`。整理角色另外获得反应查询与标记工具，是否挂载由 shell 决定。

## 配置

`agents` 定义角色 ID、会话、工具列表、订阅和人设。`kinds`、`statuses`、`fields`、`prompt` 调整消息约定。`limits` 管合并、重试、有效期和话题容量，`context` 管上下文切换时机。`roleModels`、`quietHours` 和 `limits.dailyNotifyCap` 即时生效。日预算默认 5，设 0 关闭额度限制；用户明确交办路径不从这里扣额度。

## 数据与持久化

默认 `run/data/pa-agentmsg/agentmsg.db` 存 topics、messages、inbox、requests、watches、去重和投递状态。总线关停并重新连接时，可恢复待处理项。完成记录有清理期限，在跟进或未送达的记录按状态继续保留。`spool/` 接收外部写入的事件文件。DSH 会话和模型历史由宿主保存。

## 测试

`npm test` 与 `npm run typecheck`。core 测试覆盖话题、交办、提醒、收件箱和主动预算，DSH 测试覆盖适配层领取、投递及反应记录。仓库另有已记录的冒烟和验收过程。[插件源码](https://github.com/Tobi1chi/pa-agentmsg/blob/main/packages/dsh/src/plugin.ts)

## 已知限制与计划

待跟进卡的关闭取决于用户交代或来源证据，注意力中枢的判断仍可能漏掉相关片段。重试与恢复依赖外部来源和送达方保留稳定 ID，消息「已进入队列」与「用户已收到」是两个状态。运行中插话、重启恢复和夜间压缩的组合有持续验证项。[架构待办](../../.arch/open_items.md#未关闭)
