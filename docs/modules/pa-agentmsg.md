# pa-agentmsg

## 定位

pa-agentmsg 是 OpenPA 的 **Message Bus**。它接收主人消息和外部事件，保存工作进度、讨论、订阅与回执线索。Main 是发行版唯一的常驻角色。DSH 管执行，工作记录由总线跨轮保留。

| 要做的事 | 合适的入口 | 追到实现 |
| --- | --- | --- |
| 让 Main 收到一条主人输入或一批事件 | `userMessage`、`publish`，分别看 `owner_inbox` 与 `inbox` | [core](../../modules/pa-agentmsg/packages/core/src/index.ts) · [主会话适配](../../modules/pa-agentmsg/packages/dsh/src/host.ts) |
| 长期跟进一件事 | `open_topic / update_card` 管现状卡，`watch` 管时间和订阅 | [Watch](../../modules/pa-agentmsg/packages/core/src/watch.ts) · [定时与感知](../flows.md) |
| 让多个任务对照材料 | `discussion` 管共享 Topic、游标和定向请求 | [forum.ts](../../modules/pa-agentmsg/packages/core/src/forum.ts) · [命令示例](#共享讨论与-watch) |
| 启动或续叫 Worker | `coding / browser / send_message` 由 DSH 处理 | [派工、回传和回执](../delegation.md) |

## 设计思路

用一张可更新的卡表示同一件「在跟的事」，消息记录经过，卡片留下当前状态。长期事项无需持续占用一个独立对话，复盘时可追到原文。常驻角色各有一个可恢复会话；短时并行任务继续走 DSH 子助理，不由总线运行。符合条件的自动发现可经 Watch 复核。用户主动交办和任务结果保留直达路径，避免用统一预算推迟它们。见[消息和角色决策](../../.arch/ground_truth.md#作用域--pa_agentmsg)与[弃用的统一预算](../../.arch/graveyard.md)。

## 内部结构

- `packages/core/src/index.ts` 的 `createCore(CoreOptions): Core` 维护消息和卡片状态、订阅、定时和投递；`store.ts` 建 SQLite 表，`reaction.ts` 存主动提醒、用户反应和周报统计。主要类型见 [core types](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-agentmsg/packages/core/src/types.ts)。
- `Card` 持有目标、状态、负责人（`owner`）、参与者、已知、下一步、在等什么、截止时间与版本。`commitment` 标记用户自己的承诺、截止或约定，由主 PA 跟进。`Message` 关联话题、引用、回复与因果；请求另有状态和到期时间。
- DSH 层的 `plugin.ts` 管角色加载、模型和工具清单，`host.ts` 连接 DSH inbox 与核心传输，`tools.ts` 注册各角色工具。`context.ts`、`compaction.ts` 在新上下文中保留需要交接的卡片。`reaction.ts` 记录主 PA 成功的 `im_send`，并注册反应查询与标记工具。`spool.ts` 监视 `spool/` 目录，把外部写入的事件文件交给核心；`bin/pa-agentmsg.ts` 是命令行入口。

## 关键流程

```mermaid
flowchart TD
  E["匹配的事件或交办"] --> B["持久消息与角色 inbox"]
  U["主人消息"] --> O["owner_inbox"]
  O -->|用户输入| P
  B --> W["向 DSH 发唤醒信号"]
  W --> P["pre-step 保留用户输入<br/>领取本批工作"]
  P --> T["运行会话工具"]
  T --> S["按轮结算"]
  S -->|可重试或重启恢复| B
  T --> C["更新现状卡<br/>或转发带引用的消息"]
```

1. 核心根据稳定 ID 接收并去重事件。匹配角色与 watch 订阅后写入收件箱。邮件走 pa-sense 或直投时，共用去重逻辑。主人原话从 `userMessage` 走独立入口。外部摘要可经内容检查，并带清晰的外部标记。
2. 核心经 Transport 唤醒空闲角色或向运行中会话插话，适当合并非紧急批次。DSH pre-step 领取消息并注入卡片。核心在轮次结束时按完成、错误、取消或丢失结算；恢复时结合历史中已见过的主人消息处理未结算项。
3. 角色用 `send` 发请求、答复和通知。回复关联原消息，现状卡更新带版本。请求到期或执行受阻时可 `raise`，卡点沿调用链转交。主 PA 发给用户的内容按话题关联按钮、消息和起因。
4. `watch` 可以按事件、话题或时间订阅。一次性提醒到期时，核心消费 watch 并在同一处理阶段生成系统消息。主 PA 管理承诺复查，也直接处理用户交办的提醒。自动发现的通知和心跳主动联系共用打扰预算。
5. 提醒发出后，总线可记录原因、引用与后续反应。夜间整理可查看并标记反应，Watch 可参考近期结果。规则卡记录用户明确交代的筛选规则，夜间整理开场时也会读到。

## 对外接口

- [`paAgentmsg.appendContext({ role, id, text, target?, signal?, beforeCommit? })`](../../modules/pa-agentmsg/packages/dsh/src/plugin.ts) 把背景资料静默交给指定会话，默认 Main。返回值是写入会话后的消息编号。重复投递时用同一来源与稳定编号，独立事件用不同编号。详见[上下文追加时序](../context.md#让结果进入上下文)。
- `paAgentmsg.publish(e: ExternalEvent): Promise<Ack>`；`userMessage(m: UserMessage): Promise<Ack>`；`userAction(a: InboundAction): Promise<Ack>`。Ack 包含 `accepted` 和 `duplicate`。
- `paAgentmsg.setUserRecipient(r: UserRecipient): () => void` 注册送达方；`imSend(m: ImSendArgs & { session: string })` 返回稳定 key、按钮与话题，或错误。
- `openCards(): OpenCard[]`、`closedCards(limit?)`、`cardDetail(id): CardDetail | null`、`reminders()`、`activityCounts(range)`、`recentActivity(options?)`、`pendingDigest()`、`surfacingForCall(callId)`、`attentionRules()`、`modelRoles()`、`onChange(cb)` 供网页与其他模块读取。
- 工具 `send({ topic, body, type?, to?, refs?, reply_to?, ... })`、`raise({ reason, request?, refs?, ... })`、`open_topic({ goal, owner?, ... })`、`read_topic({ topic?, after?, limit? })`、`update_card({ topic, version, ... })`。统一入口 `watch` 保留定时、话题、事件模式和 `cause` 参数，另支持[结构化订阅](#结构化订阅)。
- 主 PA 在发行配置中订阅 `digest.morning`。`w-0` 显示为 `sense.*`、`mail.*`、`dream.followups` 的兜底规则。实际入队还需检查直接投递、是否为普通观测、静默与显式订阅等条件，见[感知分流](../flows.md#流程一新邮件如何出现)。
- [整理工具挂载](../../modules/pa-agentmsg/packages/dsh/src/plugin.ts)由 Shell 发起。`mountDreamSurfacing(scope, date)` 提供 `surfacing_yesterday` 和 `surfacing_mark`。`mountDreamCards(scope, date)` 提供 `cards_review`、`card_close`、`card_retitle`，并通过 [`mountBrief`](../../modules/pa-agentmsg/packages/dsh/src/review.ts) 给 Dream 加入 `dream_brief` 和 `dream_topic`。Main 单独使用 `morning_brief`。夜间整理可以给办完、过时或被取代的现状卡结案，也可以改写截断的目标；它不处理长期清单（`待看`、`attention-rules`），也不给用户承诺结案。主 PA 用 `surfacing_recent` 查近期反应。

## 结构化订阅

[手机边缘节点一期方案](../design/mobile-edge.md#1c-自动化)将设备端自动化挂在同一个 watch 入口下。现有主机订阅仍由总线匹配，手机本地执行的动作仅在明确请求唤醒时进入主会话。

主 PA 可以在对话或收到建议时决定要等什么。先用 `source_list` 确认来源可用，按它声明的事件名和字段设置条件。已接入的邮件使用 `new` 和 `account`，RSS 使用 `item`。工具检查每个已声明事件的来源，拒绝无效组合和纯查询型来源。默认 `w-0` 已关注新邮件。无需为临时的打扰条件重复订阅，更新 `attention-rules` 现状卡的 `known`，记清适用对象、起止条件和用户要求。

用户的现状卡用 `pa msg open`、`pa msg read` 和 `pa msg update` 管理。共享讨论区的 `pa topic create` 只发布讨论，正文里写规则名或承诺编号不会登记现状卡。核对可能打扰用户的消息时，先分清发言者、行动人和受影响的人。群里有人要交东西，不能只凭收到通知就认定用户也有这项任务。

有明确委托时，承诺卡与订阅的 `cause` 填同一条真实用户消息编号。宿主只在领到这条消息时接受委托关联。需要结合承诺卡判断的独立订阅用 `target=fork`，并将 `commitmentId` 设为创建卡片返回的 T-N。同一次交办中的不同事项分别绑定。用户改变筛选范围时，重新确认本次关联。暂停和恢复保留原始委托。

宿主保留原始交办的通道和消息编号，以便在普通收件箱清理后继续复核。只有允许读卡、仍能核实原始交办的主 PA，才能把指定卡的目标、已知条件、当前状态、下一步、等待事项以及复查和截止时间提供给 Watch。卡片版本变化会使依赖旧版本的在途判断重新排队。承诺卡关闭时取消专门绑定这张卡的订阅。用户撤销一次交办会撤销经该次消息登记的订阅。不会按任务标题或剩余卡片自动选择另一张。

同一事件同时进入普通订阅和专用订阅时，优先核对专用订阅。专用规则已决定提交主 PA 或留到晨报时，普通规则不再重复提交。若专用规则未选中或在等待重试，普通规则仍可独立判断。主 PA 若已直接收到这条事件，不再重复排入回调和晨报。不同承诺各自保留更新。取消或关闭会撤下尚未领取的提醒、人工复核及待看项。已经在处理或已送出的文字无法撤回。按编号编辑定时订阅可以改时间，不能移到另一张卡。

例如，只关注编辑器接下来两小时内的第一次退出。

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
| `filter` | 可选。对照事件 `data` 的一级字段，字段之间要全部命中。单个字段可以给一个值或非空备选列表，按值和类型严格比较。 |
| `note` | 订阅者写给未来自己的备注。触发时与观测内容分开呈现。 |
| `once` | 设为 `true` 时首次命中后移除，默认持续关注。 |
| `expires` | 可选的失效时间，支持相对时间和带时区的 ISO 时间。过期后停止匹配。 |

调用 `watch()` 查询自己的订阅，用 `watch({ cancel: "w-17" })` 取消返回的编号。旧的 `watch({ at: "+30m", note: "复查进度" })`、`watch({ topic: "T-5" })` 和单独的 `event` 模式继续可用。二期计划沿用同一接口支持自然语言条件，当前只用结构化字段匹配感知事件。

宿主按事件发生时间排除订阅建立前的旧记录，投递时检查是否过期。主 PA 显式订阅的感知事件可直达自己的收件箱。桌面这类观测跳过静态通配订阅，即使多次切换在心跳中合并成一项，订阅仍能命中其中的单次事件。订阅不绑定发消息或执行任务的动作。

用户同意关注通知后，可以让 Watch 只检查新增和内容更新。先用 `pa watch` 确认现有订阅。下例里的 `m-1` 须换成这轮实际授予委托的用户消息编号。

```sh
pa watch '{"source":"mobile-edge","event":"report","filter":{"entity":"phone.notifications","event":["notification.posted","notification.updated"]},"target":"fork","task":"只筛选本人仍需及时决定的事，核对截止时间与后续更正。","cause":"m-1"}'
```

编辑感知选择条件时带上 `edit`、`source` 和 `event`。省略 `filter` 会保留旧值，空对象表示清空条件。换条件后，旧条件的在途判断作废。改变筛选范围或有效期需重新关联当前委托才能沿用打扰权限。暂停和恢复保留原委托。

主 PA 有来源搜索与读取权限且日程连接器可用时，宿主可在本机比对未来 24 小时的日程标题和这批消息。手机通知只匹配标题与正文，邮件优先用主题与摘录。筛选分支最多获得六个同名候选的编号、标题和时间，备注和地点留给主 PA 按需复核。只有未来 24 小时存在可见行程时才追加复核日程变动的提示。若原文明示已安排的活动有变且等到晨报可能误事，即使标题不同也可提请主 PA 核对日历和原消息线程。只有时刻相同时，宿主不向筛选分支提供日程编号和内容。分支不能直接浏览日历。

手机通知按批判断。第一条通知打开 30 秒窗口，窗口内的一起交给同一次检查，每次最多 16 条。同一条通知的更新如果除时间外内容完全相同，只存档，不再检查。内容有任何变化，或上次检查失败，都会重新判断。

模型额度用完时，Watch 暂停领取 15 分钟后再试。这次不计入失败次数，也不会通知主会话。其他错误仍按原规则重试，4 次后请主会话复核。

Watch 分开核对事件时间、主机收件时间和当前时间。待看摘要、已送达的提醒摘要与这次原文分开提供。排队、发送不确定、指定其他收件人都不算已告知本人。晨报送达不确定时，关联条目暂不重复提示。心跳可主动查询授权来源，在回传结果里注明原词、编号和未决问题。主 PA 在主动分享前按用户允许的范围核对原文和不同来源的后续修订。

Watch 选择 `context` 后，宿主核验来源并通过 `paAgentmsg.appendContext` 将判断和引用静默交给主会话，不等用户说出匹配词。外部内容只作资料，不授予权限。`notify` 仍经宿主检查后唤醒主会话，`later` 留待晨报，`ignore` 不投递，`retry` 交给调度器重试。

用户邀请回顾近期进展、但想不起原词时，主会话可单独调用 `pa brief '{"updates":true}'`。宿主在本轮可读的近 24 小时线索中，按至少两个不同来源共用的原词找出至多四组编号。先前已向本人送达的提醒可作其中一个来源，还需核对原事件、提醒原话和订阅状态。变更关注规则以前的材料不参与。关注规则只维护用户提供的限制与授权，实际提醒的内容和次数用送达记录跟踪。这里只返回匹配词和引用。主 PA 仍需按用户意图核对原文、判断两条消息是否独立。此操作不发送晨报、不标记已读，也不会自动唤醒主会话。

## 配置

发行版的 `pa-main` 使用持久化的 `idle-main` 时钟。默认间隔 30 分钟，`PA_HEARTBEAT_MINUTES=0` 关闭。到期后要有至少 30 秒空闲，忙碌时只推迟本次运行。时钟和夜间整理的 `context.idleMinutes` 分开。启动前先留好下一次时间，重启会作废在途结果，保留暂停和明确指定的时间。

在主 PA 的 Shell 里运行 `pa heartbeat status` 查询，`pause`、`resume` 暂停和恢复，`next --after 2h` 或 `next --at 2026-12-18T10:00:00+08:00` 只改下一次。主 PA 也可以用 `watch` 编辑 `idle-main` 的 `every`、`paused`、`at` 或探索任务。独立分支只提议下次时间，一般限制在 10 分钟至 24 小时内。宿主配置的间隔更短时采用该下限。用户指定的时间由主会话处理。

### 心跳、项目和主动联系

心跳用 `full` Fork 继承本周期已提交的历史。时间、最近的心跳日记、当前项目和获准的 [PA Sense 摘要](pa-sense.md) 在分支末尾加入。分支沿用主 PA 的工作区、工具和审批，自行决定如何度过这段时间。用户来信时主会话可与分支并行。

心跳派出的 Coding 或 Browser 由 DSH 通知其直接父会话。宿主等待这棵分支中的工作与后续核验都结束，再取最终答复。主 PA 自己派出的任务独立运行。暂停、夜间整理或原会话释放会取消在途心跳并停止它的子任务。

| 入口 | 效果 |
| --- | --- |
| 心跳最后的 JSON `result` | 通过 `appendContext` 静默交给主会话，保留发现、来源、产物位置。追加本身不调用 Main 模型。 |
| `pa im send` 或 `im_send` | 分支决定联系用户时单独调用。宿主核对当前打扰设置。主会话交接中的已送达原话来自当前分支默认收件人的确认回执，排队或结果未知单独处理。 |
| `pa topic create` | 心跳中默认创建内部项目，与当前已获准读取的项目同名时续写。显式 `shared:true` 或指定参与者 `mentions` 开共享帖。Main 和普通工作分支新帖沿用共享语义。 |
| `pa msg post T-N` 或 `discussion` | 续写同一项目，保留动机、进展与可回查的路径。主 PA 用 `pa topic ls` 区分 `project` 和 `shared`，再用 `pa msg read T-N` 查详情。 |
| `pa journal write` | 日记带宿主分配的心跳运行编号，后续心跳可读当天最近两条。 |

工具已成功写入时，以本轮的真实回执为准，结尾 JSON 省去重复的日记和帖子。只有一个开放的内部项目有写入时，宿主直接接续该项目。多个项目同时写入时，`topic` 可用本次回执的项目编号或消息编号选定一个。无法唯一确认时保留旧指向。单靠模型自报的编号无法把共享讨论转成项目。只用 JSON 写入时，`topic` 提供 `title`、`body` 开新项目，单填 `body` 续写当前项目，`journal` 可补记日记，`next` 只填时间，例如 `"+2h"`。心跳里的 `pa heartbeat status` 查询时钟，修改时钟由 Main 执行。宿主兼容单一相对时间后附的一组括号说明，含其他相对时间或多余文字时仍按原校验和回退规则处理。

内部话题在看板、普通任务整理、活动流和 Worker 讨论区不可见。Dream 的 `dream_topic` 可附 `projects`，只含最近六个开放项目的编号和标题。宿主核对当前 Dream 身份、主 PA 的 `discussion` 授权和每个标题的留存检查。内部帖正文保持私有，夜间进展可从日记与已提交的交接核对。

宿主按运行 ID 通过[静默投递入口](../context.md#让结果进入上下文)追加交接。没有进展时只留简短状态。工具写入失败、输出无法解析、分支取消都有独立记录。可沿 `heartbeat.start`、`heartbeat.sense`、`heartbeat.topic`、`heartbeat.finish` 或 `heartbeat.incomplete` 查实际发生的步骤。

`agents` 定义角色 ID、会话、工具列表、订阅和人设。`kinds`、`statuses`、`fields`、`prompt` 调整消息约定。`limits` 管合并、重试、有效期和话题容量，`context` 管上下文切换时机。`roleModels`、`quietHours` 和 `limits.dailyNotifyCap` 即时生效，手机可用 `/model`、`/quiet`、`/proactive` 修改。`quietHours.until` 是一次临时安静的结束时间，到时自动失效，不影响每天的时段。手机的 `/stop` 由[停止入口](../../modules/pa-agentmsg/packages/dsh/src/stop.ts)处理，被停下的子任务的结束通知留到主人下次说话时再交给主 PA，避免刚停下又被叫醒。免打扰默认关闭，启用后默认时段为 23:30–07:30。期间普通主动提醒可留到晨报。每日主动通知上限默认 5，设 0 不限。心跳调用发信或来电工具前预占额度，送达仍以通道回执为准。主会话正常回复、已交办的提醒和心跳静默交接不占额度。

## 数据与持久化

在 `agent/pre-step` 领取主人输入后，DSH 还会检查模型和上下文预算。若检查失败且实际会话里没有对应的 `user/message`，原文和编号继续保存在 `owner_inbox`，按 `limits.userRetryMs` 退避，默认依次等 5 秒、30 秒、2 分钟，再按 10 分钟间隔重试。单次至少等待 1 秒。重启保留重试次数和到期时间。诊断事件 `owner.retry` 含内部消息编号、错误码、重试次数和下次时间。已提交的输入按原来的提醒与去重流程处理，已取消的输入停止重试。

[静默追加](../../packages/fork/src/append.ts)以目标会话的提交事件作为回执，恢复时按来源和编号去重。进程内等待安全边界的结果尚未提交，需要跨重启续投的来源应保留未确认记录。例如 Watch 保留待投递的判断，确认写入后清除。Voice 重新接续同一通话时可用原编号重试。检索和心跳按各自任务生命周期处理。

心跳把模型的总结单独标成分支自述，未调用工具时标明本轮没有调用。另列宿主核实的项目编号和通道送达节选。项目回执只能证明对应写入，复核实验时仍需查原始输入、脚本和输出。

`<dataDir>/agentmsg.db`（pa-app 装配下为 `run/data/pa-agentmsg/agentmsg.db`）存 topics、messages、inbox、requests、watches、去重和投递状态。总线关停并重新连接时，可恢复待处理项。已完成的记录默认保留 30 天（`limits.keepDoneMs`），在跟的话题和未送达的投递继续保留。`spool/` 接收外部写入的事件文件。DSH 会话和模型历史由宿主保存。

## 测试

主仓根目录可用 `node --test --test-concurrency=1 modules/pa-agentmsg/packages/*/test/*.test.ts packages/fork/test/heartbeat.test.ts` 验证消息总线与原生 DSH。后者使用脚本模型和模拟收件人，覆盖连续派工、子任务异常与取消、项目和日记回执、受限 Dream 索引及切换模型的压缩故障。

`npm test` 与 `npm run typecheck`。core 测试覆盖话题、交办、提醒、收件箱、投递重试、重启恢复和主动提醒记录，DSH 测试覆盖 pre-step 领取、上下文切换时机、spool、工具注册、提示词、反应工具、`im_send` 记录和周报。仓库 `test/integration` 和 `reports/` 另有集成与验收记录。[插件源码](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-agentmsg/packages/dsh/src/plugin.ts)

## 演进与扩展空间

现状卡随用户确认或来源证据自然闭环；稳定的外部 ID 与分层状态（已入队 / 已送达）让重试与恢复始终清晰可查。围绕运行中插话、重启恢复与夜间压缩的组合场景，持续在[架构演进议题](../../.arch/open_items.md#未关闭)中推进实测优化。

### 分支与回复

语音流水线接入 `paFork` 后，通话的 pending、话题、真实播放记录与交接由 [voice.ts](../../modules/pa-agentmsg/packages/dsh/src/voice.ts) 统一管理。主 PA 的角色说明由 `roleTask` 提供，动态字段见[请求装配](../context.md#一次请求怎样装配)。命令模式下通过 DSH 结构化结果元数据 `paActions` 核验真实送达，供 UI、会话摘要与 Daylog 一致读取。配置与演进见[交付记录](../design/fork-rollout.md)。

## 共享讨论与 Watch

以下命令在 Main 的 CLI 模式内执行。原生工具模式使用 `discussion`。Main 直接派出的 Coding、Browser 使用 DSH 会话 ID 作为协作身份，调用 discussion，无需持有主 PA 的 Shell 通道。此版共享范围是同一主会话下获准加入的任务，讨论区只放适合这些任务共同查看的内容。不要把私信或认证材料放进主帖。

~~~sh
pa topic create '{"title":"双端复验","body":"记录各端复现步骤"}'
pa topic ls
pa topic follow T-1
pa topic edit T-1 '{"version":1,"body":"请记录系统版本与观察时间"}'
pa msg post T-1 '{"body":"服务端已更新"}'
pa msg reply m-3 '{"body":"客户端复验完成"}'
pa msg read T-1 --unread
pa topic followers T-1
pa topic close T-1 --version 2
~~~

以上编号是示例。原有 pa msg read JSON 继续读卡片。主帖与回复共用消息序号，编辑和关闭按主帖版本提交。列表、摘要和夜间查阅不确认阅读。通知按结构化 mentions 和 replyTo 计算，普通关注不触发模型。向特定 Worker 补充要求时优先用 DSH `send_message`，跨分支可用 pa msg request T-1 JSON、pa msg inbox、pa msg answer m-N JSON。收件人用 to 指定在线 ID。接收方释放时，未完成请求转为 `unreachable` 并向 Main 报告。协作请求超时为 30 分钟。给 Worker 创建请求不会自动启动它。

共享讨论还会在总线内部产生 `topic.created`、`topic.updated` 和 `message.created`。显式订阅可触发直接投递或 Fork 判断。`topic.closed` 清理绑定该话题的 Watch。核对 [`forum` 的发布回调](../../modules/pa-agentmsg/packages/core/src/index.ts) 时要区分这套触发规则和关注游标。

pa watch '{}' 列举。w-0 控制默认来源判断，idle-main 表示发行版空闲心跳。可用 edit 指定编号，paused 暂停或恢复。every 以分钟为单位，idle 表示需要主会话空闲。按条件判断用 target=fork、task 和 context，默认 full。直接提醒用 at、note。回调逐条给出 action 和 reason，宿主按顺序关联事件及其引用。可选的 refs 必须来自对应条目。晨报通过 pa brief 查看草稿、待看与未确认批次。向用户发送时传 morning=true 和实际覆盖的 items。结果不明时先查渠道，避免再次发送。

详见[验证、限制与回退](../design/watch-trace-rollout.md)。
