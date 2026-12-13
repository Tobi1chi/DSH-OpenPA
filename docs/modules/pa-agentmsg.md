# pa-agentmsg

## 定位

pa-agentmsg 管理常驻助理之间的交办、话题和现状卡，同时承接外部事件、主人消息、定时提醒与主动通知记录。由它跟踪消息是否已经领用和完成，由 DSH 运行助理及其工具。注意力中枢与主 PA 是发行版配置出的角色。

## 设计思路

用一张可更新的卡表示同一件「在跟的事」，消息记录经过，卡片留下当前状态。长期事项无需持续占用一个独立对话，复盘时可追到原文。常驻角色各有一个可恢复会话；短时并行任务继续走 DSH 子助理，不由总线运行。自动发现的信息先到注意力中枢。用户主动交办和任务结果保留直达路径，避免用统一预算推迟它们。见[消息和角色决策](../../.arch/ground_truth.md#作用域--pa_agentmsg)与[弃用的统一预算](../../.arch/graveyard.md)。

## 内部结构

- `packages/core/src/index.ts` 的 `createCore(CoreOptions): Core` 维护消息和卡片状态、订阅、定时和投递；`store.ts` 建 SQLite 表，`reaction.ts` 存主动提醒、用户反应和周报统计。主要类型见 [core types](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-agentmsg/packages/core/src/types.ts)。
- `Card` 持有目标、状态、负责人（`owner`）、参与者、已知、下一步、在等什么、截止时间与版本。`commitment` 标记用户自己的承诺、截止或约定，由注意力中枢跟进。`Message` 关联话题、引用、回复与因果；请求另有状态和到期时间。
- DSH 层的 `plugin.ts` 管角色加载、模型和工具清单，`host.ts` 连接 DSH inbox 与核心传输，`tools.ts` 注册各角色工具。`context.ts`、`compaction.ts` 在新上下文中保留需要交接的卡片。`reaction.ts` 记录主 PA 成功的 `im_send`，并注册反应查询与标记工具。`spool.ts` 监视 `spool/` 目录，把外部写入的事件文件交给核心；`bin/pa-agentmsg.ts` 是命令行入口。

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
5. 提醒发出后，总线可记录原因、引用与后续反应。夜间整理可查看并标记反应，注意力中枢可参考近期结果。规则卡记录用户明确交代的筛选规则，夜间整理开场时也会读到。

## 对外接口

- `paAgentmsg.publish(e: ExternalEvent): Promise<Ack>`；`userMessage(m: UserMessage): Promise<Ack>`；`userAction(a: InboundAction): Promise<Ack>`。Ack 包含 `accepted` 和 `duplicate`。
- `paAgentmsg.setUserRecipient(r: UserRecipient): () => void` 注册送达方；`imSend(m: ImSendArgs & { session: string })` 返回稳定 key、按钮与话题，或错误。
- `openCards(): OpenCard[]`、`closedCards(limit?)`、`cardDetail(id): CardDetail | null`、`reminders()`、`activityCounts(range)`、`recentActivity(options?)`、`pendingDigest()`、`surfacingForCall(callId)`、`attentionRules()`、`modelRoles()`、`onChange(cb)` 供网页与其他模块读取。
- 工具 `send({ topic, body, type?, to?, refs?, reply_to?, ... })`、`raise({ reason, request?, refs?, ... })`、`open_topic({ goal, owner?, ... })`、`read_topic({ topic?, after?, limit? })`、`update_card({ topic, version, ... })`。统一入口 `watch` 保留定时、话题、事件模式和 `cause` 参数，另支持[结构化订阅](#结构化订阅)。
- 发行订阅：注意力中枢订阅 `sense.*`、`mail.*`、`dream.followups`，主 PA 订阅 `digest.morning`。夜间整理会话经 `mountDreamSurfacing(scope, date)` 获得 `surfacing_yesterday`、`surfacing_mark`，经 `mountDreamCards(scope)` 获得 `cards_review`、`card_close`、`card_retitle`，都由 shell 挂载。夜间整理可以给办完、过时或被取代的现状卡结案，也可以改写截断的目标；它不处理长期清单（`待看`、`attention-rules`），也不给用户承诺结案。注意力中枢用 `surfacing_recent` 查近期反应。

## 结构化订阅

主 PA 可以在对话、心跳或其他唤醒中决定要等什么。先用 `source_list` 确认来源可用，按它声明的事件名和字段设置条件。例如只关注编辑器接下来两小时内的第一次退出。

```js
watch({
  source: "desktop",
  event: "application_closed",
  filter: { application: "ExampleEditor" },
  note: "看看上次讨论的工程还有没有未完成的事",
  once: true,
  expires: "+2h"
})
```

| 字段 | 语义 |
| --- | --- |
| `source` | 一个来源 ID，或多个 ID 的数组，命中任一来源即可。 |
| `event` | 来源内的事件短名。上例对应总线上的 `sense.desktop.application_closed`。 |
| `filter` | 可选。逐项对照事件 `data` 的一级字段，值和类型都要相等。 |
| `note` | 订阅者写给未来自己的备注。触发时与观测内容分开呈现。 |
| `once` | 设为 `true` 时首次命中后移除，默认持续关注。 |
| `expires` | 可选的失效时间，支持相对时间和带时区的 ISO 时间。过期后停止匹配。 |

调用 `watch()` 查询自己的订阅，用 `watch({ cancel: "w-17" })` 取消返回的编号。旧的 `watch({ at: "+30m", note: "复查进度" })`、`watch({ topic: "T-5" })` 和单独的 `event` 模式继续可用。二期计划沿用同一接口支持自然语言条件，当前只用结构化字段匹配感知事件。

宿主按事件发生时间排除订阅建立前的旧记录，投递时检查是否过期。主 PA 显式订阅的感知事件可直达自己的收件箱。桌面这类观测跳过静态通配订阅，即使多次切换在心跳中合并成一项，订阅仍能命中其中的单次事件。订阅不绑定发消息或执行任务的动作。

## 配置

发行配置在 `pa-agentmsg` 的 `config` 下设置 `heartbeatMinutes: 10`，设为 `0` 可关闭空闲心跳。主 PA 每轮处理结束后重新计时，用户输入优先。心跳附带[感知来源](pa-sense.md)的状态和变化摘要。此配置独立于夜间上下文整理所用的 `context.idleMinutes`。

宿主按上一次实际进入主会话的心跳时间取变化，首次回看一个心跳周期。桌面按事件类型汇总，前台切换次数在 `count`，最近一次切换时间在 `latest.at`，应用名在 `latest.meta.application`。观测作为外部资料附在消息里。没有可用观测时只提供时间。需要更多细节时，由主 PA 查来源记录。

`agents` 定义角色 ID、会话、工具列表、订阅和人设。`kinds`、`statuses`、`fields`、`prompt` 调整消息约定。`limits` 管合并、重试、有效期和话题容量，`context` 管上下文切换时机。`roleModels`、`quietHours` 和 `limits.dailyNotifyCap` 即时生效。免打扰时段默认关闭（启用后为 23:30–07:30），期间非紧急的主动通知改留晨报。每日主动通知上限默认 5，设 0 不限；答复主 PA 交办的消息不计入。

## 数据与持久化

`<dataDir>/agentmsg.db`（pa-app 装配下为 `run/data/pa-agentmsg/agentmsg.db`）存 topics、messages、inbox、requests、watches、去重和投递状态。总线关停并重新连接时，可恢复待处理项。已完成的记录默认保留 30 天（`limits.keepDoneMs`），在跟的话题和未送达的投递继续保留。`spool/` 接收外部写入的事件文件。DSH 会话和模型历史由宿主保存。

## 测试

`npm test` 与 `npm run typecheck`。core 测试覆盖话题、交办、提醒、收件箱、投递重试、重启恢复和主动提醒记录，DSH 测试覆盖 pre-step 领取、上下文切换时机、spool、工具注册、提示词、反应工具、`im_send` 记录和周报。仓库 `test/integration` 和 `reports/` 另有集成与验收记录。[插件源码](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-agentmsg/packages/dsh/src/plugin.ts)

## 已知限制与计划

待跟进卡的关闭取决于用户交代或来源证据，注意力中枢的判断仍可能漏掉相关片段。重试与恢复依赖外部来源和送达方保留稳定 ID，消息「已进入队列」与「用户已收到」是两个状态。运行中插话、重启恢复和夜间压缩的组合有持续验证项。[架构待办](../../.arch/open_items.md#未关闭)
