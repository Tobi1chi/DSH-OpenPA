# pa-mem

## 定位

pa-mem 给主 PA 提供可追溯、可纠正的长期记忆。白天保留用户原话和临时便签，对话时按需查；夜间把长期有用的内容整理为带时间和证据的事实。主会话可即时修正，整理会话也能提交受约束的改动。

## 设计思路

关闭会话后仍要记得偏好、限制和持续变化的事实。把最近对话堆得更长会混入大量无关工作，因此用按查询召回的方式补上下文。原始记录保留供复核，长期库保存短事实而非整份原文。日程、邮件和跟进进展由原模块保留，整理通过工具访问。历史事实以有效期表达修改和作废。早期评估的独立图库、全内存索引、原生向量扩展会提高常驻资源、跨平台和维护成本，改用 SQLite、FTS 和可选向量。[存储取舍](../../.arch/graveyard.md)

## 内部结构

| 包与代表文件 | 职责 |
| --- | --- |
| `packages/core/src/memory.ts`、`schema.ts` | `PaMemory`、事实生命周期、向量/词法查询、便签、事务和数据表。 |
| core 的 `planner.ts`、`dream-tools.ts`、`dream-guards.ts`、`dreaming.ts`、`correction.ts` | 查询规划、整理工具、提案的证据与拒绝条件、旧两步整理流程、用户纠正。 |
| `packages/providers/src/stack.ts`、`clients.ts` | 组装嵌入、重排、规划和对话端口，接百炼、OpenAI 兼容或自配端点。 |
| `packages/dsh/src/plugin.ts`、`prestep.ts` | 接入会话、工具和召回提示，限制可写主会话。 |
| dsh 包的 `daylog.ts`、`dream.ts` | 原始日志与读取游标，受管整理会话、证据收集和旧流程兜底。 |

关键类型包括 `RecallHit`、`DreamNote`、`DreamSource` 和 `DreamAgentRun`。整理结果区分新增、修改、作废、待确认问题和跟进线索。

## 关键流程

### 白天记录与召回

1. 配置了 `dayLogDir` 时，主会话事件写入当天的 JSONL，包含用户话语、模型正文和工具调用及结果；自动召回块不写入。用户话语还进入当日便签。便签、原始日志和 `memory_feedback` 默认只对主会话开放（`mainSessionId` 设为空串时对所有会话开放）。
2. `agent/pre-step` 从 `recallKinds` 指定来源（默认用户消息和 pa-agentmsg 收件箱）的消息拼出查询；整理会话不做自动召回。寒暄和简短应答直接跳过，不调用远端。需要查时，查询规划给出多个方向，结合词法、实体、向量和重排合并。规划、向量或重排失败时逐级退到不依赖它的路径，最差只用词法。
3. 有结果才把 `<pa-memory-recall>` 附在当前上下文。用户问到未自动召回时可以 `memory_deep_search`。显式纠正通过 `memory_feedback` 命中目标后作废或修订，用户也可登记「别记」。

### 整理与恢复

1. shell 调用 `paMemoryDream.run`，记忆模块恢复上次检查点；shell 开出整理会话后调用 `bind` 绑定。整理先用 `daylog_overview` 按轮看原始日志目录（列过的轮次计入进度），再用 `daylog_turn` 展开一轮、`daylog_result` 读一条记录的全文，可查历史日志、已有事实、「别记」条目，也可用 pa-sense 的 `source_search`、`source_read` 查外部来源。
2. `memory_propose` 提交一条操作（`add`、`supersede`、`merge`、`invalidate`）及其引用和原话。引用和原话必须出现在本轮工具真正返回过的结果里；再对照目标、来源时间和可信等级决定是否接受，每晚新增和改动各有上限。可信等级低的来源不能改动等级更高的旧事实；日程或待办已有的时间和标题不重复记，截止、约定和承诺写进跟进线索。
3. 先 `dream_note` 再 `dream_finish` 结束本轮。接受的操作、整理记录和日志检查点在同一事务提交，日志游标按已提交的检查点恢复，未读部分下次继续。整理会话出错、超时或没有正常结束时，退回旧的两步整理流程；两条路径都把结果返回给 shell。

## 对外接口

- Core：`PaMemory.recall(query, opts?): Promise<RecallHit[]>`、`deepSearch(opts): Promise<RecallHit[]>`、`addStagingNote(input): StagingNote | null`。
- Cordis：`paMemoryDream.run(date: string, drive: (run: DreamAgentRun) => Promise<void>)`，返回本轮结果（完成时带整理记录）。`DreamAgentRun` 提供 `bind(sessionId)`、`finished`、`usedTokens`、`remainingMs` 和取消信号 `signal`。只在配置了 `dayLogDir` 时提供。
- 对话工具：`memory_deep_search({ query, subQueries?, includeHistory?, limit? })`、`memory_feedback({ action, factId?, targetQuery?, text?, doNotRecord?, replaceFrom? })`，`action` 为 `invalidate`、`amend` 或 `add`。列在 `recentDialogueReaders` 里的会话调用 `memory_deep_search` 时，结果还附带近七天匹配的对话原话；pa-app 默认把注意力中枢（`pa-info`）列入。
- 整理工具：`daylog_overview({ date?, from? })`、`daylog_turn({ ref })`、`daylog_result({ ref, part?, query? })`、`history_search`、`memory_search`、`memory_history`、`negatives`、`memory_propose({ op, evidence, ... })`、`dream_note({ questions?, followups? })`、`dream_finish({})`。

## 配置

DSH 入口 ID 为 `pa-memory`。`dbPath`、`dayLogDir` 选位置，`dayLog.keepDays` 与 `maxMB` 控制留存。`autoRecall`、`recallKinds`、`limit`、`maxStaticEntities` 控制召回；`staging`、`feedback`、`mainSessionId`、`recentDialogueReaders` 控制读写范围。`dreamTimeoutMs` 限制整理时长，默认 30 分钟。嵌入、重排和模型由 `embedUrl`、`rerankUrl`、`chatProvider`、`chatUrl`、`chatModel` 等字段设定；未设 `embedUrl`、`rerankUrl` 时走百炼，需要 `BAILIAN_API_KEY`。凭证只从环境变量读（`BAILIAN_API_KEY`、`PA_CHAT_API_KEY` 或 `OPENAI_API_KEY`）。[完整启动映射](https://github.com/Tobi1chi/pa-mem/blob/main/packages/dsh/cordis.patch.yml)

## 数据与持久化

`dbPath` 没有默认值，pa-app 设为 `run/data/pa-mem/mem.db`。SQLite 表分事实、实体、标签、FTS、向量、证据、便签、「别记」条目、整理运行与摘要、整理记录。作废通过有效期表达，不物理删除。原话落到 `dayLogDir`（pa-app 下为 `run/data/pa-mem/daylog/`）中按日期命名的 JSONL。默认只清理已处理且超过 365 天的日志，超过 200 MB 的容量上限时可连未处理日志一起清理。原话会发给配置的模型端点参与召回和整理，日志文件只留在本机。

## 测试

`npm test`、`npm run typecheck`。core 测检索、降级、拒答、纠正和整理的证据闸门；dsh 包测自动召回、原始日志与保留、整理续读、超时与兜底；providers 测客户端和组合。基于数据集的指标由 [pa-mem-bench](pa-mem-bench.md) 验证。

## 已知限制与计划

近似实体可能误匹配，长尾信息可能漏召回。大日志的整理时间与成本还需验证。额外 provider 的路由是否统一到 DSH 仍待决定。向量或重排不可用时退到词法，召回效果依查询而异。[待办项](../../.arch/open_items.md#未关闭)
