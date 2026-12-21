# pa-mem

## 定位

pa-mem 把可核对的经历、有效事实和每天带入模型的理解分开。主 PA 在当天按新的用户要求行动，先把记住、更新或排除的意图写进日记，夜间由 Dream 核对并提交。工作进度仍查任务卡和来源。[请求、召回与换日](../context.md)

## 忆灵记忆 v9

- **L0** 留下原话、行动、送达与观测的出处。**L1** 保存有证据、可修订的事实。**L2/user** 与 **L2/self** 独立修订，可共享 L1 证据。两份合计最多 100 条，不设下限，正文另有 token 预算。
- `pa mem read L2/self` 查看当前文档，`pa mem refs L1/编号 --reverse` 查看依赖。Dream 用 `pa dream preview` 检查暂存版本与预算。旧库兼容范围见[交付记录](../design/daily-memory-rollout.md)。

## 设计思路

关闭会话后仍要记得偏好、限制和持续变化的事实。把最近对话堆得更长会混入大量无关工作，因此用按查询召回的方式补上下文。原始记录保留供复核，长期库保存短事实而非整份原文。日程、邮件和跟进进展由原模块保留，整理通过工具访问。历史事实以有效期表达修改和作废。早期评估的独立图库、全内存索引、原生向量扩展会提高常驻资源、跨平台和维护成本，改用 SQLite、FTS 和可选向量。[存储取舍](../../.arch/graveyard.md)

## 内部结构

| 包与代表文件 | 职责 |
| --- | --- |
| `packages/core/src/memory.ts`、[`layers.ts`](../../modules/pa-mem/packages/core/src/layers.ts)、`schema.ts`、`query.ts` | `PaMemory`、分层证据、事实生命周期、词法和向量查询、排除、快照与事务。 |
| core 的 `planner.ts`、`dream-tools.ts`、`dream-guards.ts`、`dreaming.ts`、`correction.ts` | 整理工具、提案的证据与拒绝条件和用户纠正。旧规划器仅供独立 core 评测。 |
| `packages/providers/src/stack.ts`、`clients.ts` | 组装嵌入、重排、规划和对话端口，接百炼、OpenAI 兼容或自配端点。 |
| `packages/dsh/src/plugin.ts`、[`parallel.ts`](../../modules/pa-mem/packages/dsh/src/parallel.ts)、[`recall.ts`](../../modules/pa-mem/packages/dsh/src/recall.ts) | 接入会话、工具与 `paCognition`，并行快速筛选和独立 Recall。 |
| dsh 包的 `daylog.ts`、`dream.ts` | 原始日志与读取游标，受管整理会话、证据收集和故障恢复。 |

关键类型包括 `RecallHit`、`DreamNote`、`DreamSource` 和 `DreamAgentRun`。整理结果区分新增、修改、作废、待确认问题和跟进线索。

## 关键流程

### 白天记录与召回

1. 宿主自动记录 L0，保留来源、事件 ID、时间、作者和行动状态。按结果引用保存必要原文片段需要审批。Daylog 保留可回放记录，过滤召回、日记、Shell 和受限来源的原始输出。
2. [发行 patch](../../modules/pa-mem/packages/dsh/cordis.patch.yml) 默认并行召回，单看插件 schema 会看到 `parallelRecall=false`。收件时先请求输入状态，本步最多花约 350 毫秒读取 5 条 L1 候选并筛选。并行 Recall 默认继承本周期已提交的可见上下文，结合原始问题和已读候选继续查证，最多 6 步或 45 秒。新用户输入与上一轮的后台检索可以同时进行。提交时复核权限、有效性和撤回状态，按引用去重。结果经 Agent Message 静默追加，包含原请求关联，未发现增量也会给出状态。
3. 用户的记住、修订、遗忘要求通过 journal_write 写入自然语言日记，可附稳定 refs。当天可以按新信息行动。长期理解在夜间成功时更新。

### PA 的日记

主 PA 与继承其日记权限的分支可用 `journal_write` 追加自由文本，用 `journal_read` 按本地日期回看。自主探索由宿主在成功时追加带 `heartbeat:` 来源的日记，下一次探索可读今天最近两条。夜间整理读取整个未处理周期，逐页确认进度。其他会话沿用原有权限。

日记存在同一 SQLite 库的 `journal_entries` 表中，按天读取。当日用户原话直接从 L0 查询。日记里的感受和猜测属于 PA 自己。涉及用户的长期事实仍须查阅原始出处，日记或反复转述都不能替代证据。

夜间整理可以在 `dream_note` 里写一段最多 2,000 字的第一人称回顾 `reflection`，说明还有什么值得关注、为什么以及哪里尚不确定。次日主 PA 在「昨天的思考」中看到这段话，可以根据新观测改变判断。用户需要跟进的事项继续交给 `followups`。当过滤「别记」内容所需的向量服务不可用时，跳过可选回顾，继续完成夜间整理。详见[日记与跨天回顾](../../.arch/journal.md)。

### 核对共同经历

`pa mem ls L0 --dialogue --json` 列出双方原话。返回的 `meta.nextCursor` 可原样作为 `--cursor` 的值，使用单引号保护里面的双引号。用 `pa mem grep '关键词' --in L0 --source delivered` 可单独找 PA 自己发给用户的回复。用 `pa mem read L0/编号` 核对原文，摘录里的省略号不能充当证据。

一次发送可以留下两种记录。`action` 记录动作和回执，`delivered` 保存默认收件人已确认收到的文字。后者能支持“我曾提出某个想法”。判断其内容是否属实、用户是否认可，还需要独立证据。多人讨论里的意见也按发言者保留。已审批保存的实测结果可以按逐字引文更正原有实验记录。

当用户补充条件或质疑之前的判断时，先核对当时说过的内容。分清已经达成的共识、后来增加的条件和需要更正的旧结论。若要把一次改判写成共同经历，引述改判前后的原话，保留各自的作者和顺序。转述时保留观察者与材料类型。只有文字描述时，写明谁提供了观察，避免把转述记成 PA 直接看过原文件。

主 PA 发送回复时，宿主记下本轮此前查过的至多八条来源引用，优先保留逐条读取的记录。只有确认送达的本人回复才关联这些编号。开放式回顾缺少检索词时，召回分支可以先列近期 L1 或已送达的回复，选定一件事再核实。当用户只要一个例子，已有足够依据就结束检索。夜间分支有来源读取权限时，`delivered` 的 `consulted` 会列出可供核对的线索。回复能证明 PA 当时怎么说。要保存涉及外界的事实，仍需回读每个必要来源并分别引用原话。

同一份 L1 可以引用双方原话，分别保留作者和时间。若本晚已有提案覆盖全部引文，先复用已有 L1。确实有另一项独立事实时，用 `why` 解释区别。撤回单次观测时按来源引用和观测时间关联同一事件的摘要与各段正文。日程等可变对象以后独立的新版本仍可入库，持续排除整个来源引用需要指定 `origin`。邮件归档编号唯一标识单封邮件，收件时间和信头时间可能不同，撤回时按同一个邮件编号处理。

### 整理与恢复

1. [`paMemoryDream.run`](../../modules/pa-mem/packages/dsh/src/dream.ts) 把本次整理交给继承主工作区的 Dream 分支。整理工具只绑定本次事务。使用 CLI 时先执行 `pa journal read '{"cycle":true}'`，根据 `page` 显示的当前页和总页数，逐页读完整个周期。日记正文无额外注入，历史材料按需查询。
2. `memory_propose` 提交一条操作（`add`、`supersede`、`merge`、`invalidate`）及其引用和原话。引用和原话必须出现在本轮工具真正返回过的结果里；再对照目标、来源时间和可信等级决定是否接受，每晚新增和改动各有上限。可信等级低的来源不能改动等级更高的旧事实；日程或待办已有的时间和标题不重复记，截止、约定和承诺写进跟进线索。
3. 先 `dream_note` 再 `dream_finish` 结束本轮。接受的操作、整理记录、周期边界、两份 L2 快照和游标在同一事务提交。日记游标只推进至连续返回的页，漏页时后面的页也要重读。任务提示要求读完整个周期，宿主能核对实际返回的页面，无法判断模型是否理解正文。整理会话出错、超时或没有正常结束时保留未读进度，并向 shell 返回失败。

## 对外接口

- 独立 Core 接口（发行 Main 的写入路径见下文）包括 `PaMemory.recall(query, opts?): Promise<RecallHit[]>`、`deepSearch(opts): Promise<RecallHit[]>`、`addStagingNote(input): StagingNote | null`。
- Cordis：`paMemoryDream.run(date: string, drive: (run: DreamAgentRun) => Promise<void>)`，返回本轮结果（完成时带整理记录）。`DreamAgentRun` 提供 `bind(sessionId)`、`finished`、`usedTokens`、`remainingMs` 和取消信号 `signal`。只在配置了 `dayLogDir` 时提供。
- Main 可用 memory_deep_search、journal_read、journal_write 和经审批的 memory_save_result。移动端修改使用 POST，返回 HTTP 202、pending 与 journalId。
- 日记工具有 `journal_read({ date? })` 和 `journal_write({ content, refs? })`。
- 整理工具包括 `daylog_overview({ date?, from? })`、`daylog_turn({ ref })`、`daylog_result({ ref, part?, query? })`、`history_search`、`dream_exclude`、`dream_preview`、`memory_propose({ op, evidence, ... })`、`dream_note({ questions?, followups?, reflection? })`、`dream_finish({})`。

## 配置

DSH 入口 ID 为 `pa-memory`。`dbPath`、`dayLogDir` 选位置，`dayLog.keepDays` 与 `maxMB` 控制留存。`autoRecall`、`parallelRecall`、`recallKinds`、`limit`、`maxStaticEntities` 控制召回；`mainSessionId` 控制读写范围。`dreamTimeoutMs` 限制整理时长，默认 30 分钟。可选的嵌入与重排分别用 `embedUrl` 和 `rerankUrl`，缺少向量服务时仍可词法检索。

## 数据与持久化

`dbPath` 没有默认值，pa-app 设为 `run/data/pa-mem/mem.db`。SQLite 表分事实、实体、标签、FTS、向量、证据、便签、「别记」条目、整理运行与摘要、整理记录。普通作废保留历史。发行版按来源和证据关系排除，既有的会话、日志和外部请求可能仍含原文。原话落到 `dayLogDir`（pa-app 下为 `run/data/pa-mem/daylog/`）中按日期命名的 JSONL。默认只清理已处理且超过 365 天的日志，超过 200 MB 的容量上限时可连未处理日志一起清理。原话会发给配置的模型端点参与召回和整理，日志文件只留在本机。

## 测试

`npm test`、`npm run typecheck`。core 测检索、降级、拒答、纠正和整理的证据闸门；dsh 包测自动召回、原始日志与保留、整理续读、超时与未提交保护；providers 测客户端和组合。基于数据集的指标由 [pa-mem-bench](pa-mem-bench.md) 验证。

## 演进与扩展空间

系统支持向量、重排与词法检索自适应协同（轻量环境可直接以词法检索流畅运行）。持续演进方向包括提升近似实体区分度、优化大日志夜间整理效率以及探索与 DSH 模型路由的更深度统一。[演进议题](../../.arch/open_items.md#未关闭)
