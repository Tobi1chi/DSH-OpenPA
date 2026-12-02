# pa-mem

## 定位

pa-mem 给主 PA 提供可追溯、可纠正的长期记忆。白天保留用户原话和临时便签，对话时按需查；夜间把长期有用的内容整理为带时间和证据的事实。主会话可即时修正，整理会话也能提交受约束的改动。

## 设计思路

关闭会话后仍要记得偏好、限制和持续变化的事实。把最近对话堆得更长会混入大量无关工作，因此用按查询召回的方式补上下文。原始记录保留供复核，长期库保存短事实而非整份原文。日程、邮件和跟进进展由原模块保留，整理通过工具访问。历史事实以有效期表达修改和作废。早期评估的独立图库、全内存索引、原生向量扩展会提高常驻资源、跨平台和维护成本，改用 SQLite、FTS 和可选向量。[存储取舍](../../.arch/graveyard.md)

## 内部结构

| 包与代表文件 | 职责 |
| --- | --- |
| `packages/core/src/memory.ts`、`schema.ts` | `PaMemory`、事实生命周期、向量/词法查询、便签、事务和数据表。 |
| core 的 `planner.ts`、`dream-tools.ts`、`dream-guards.ts`、`correction.ts` | 查询规划、整理工具、提案证据和拒绝条件、用户纠正。 |
| `packages/providers/src/stack.ts`、`clients.ts` | 组装嵌入、重排、规划和对话端口，接百炼、OpenAI 兼容或自配端点。 |
| `packages/dsh/src/plugin.ts`、`prestep.ts` | 接入会话、工具和召回提示，限制可写主会话。 |
| DSH 的 `daylog.ts`、`dream.ts` | 原始日志与推进游标，受管整理会话、证据收集和旧流程兜底。 |

关键类型包括 `RecallHit`、`DreamNote`、`DreamSource` 和 `DreamAgentRun`。整理结果区分新增、修改、作废、待确认问题和跟进线索。

## 关键流程

### 白天记录与召回

1. 主会话事件按配置写入当天 JSONL，包含用户话语、模型正文及相应工具事件。用户话语还进入当日便签；写原始日志时过滤自动召回回声。其他常驻角色默认没有记忆写权限。
2. `agent/pre-step` 按触发来源识别查询。对不用查的短句及闲聊可直接跳过。需要查时，查询规划可给出多个方向，结合词法、实体、可选向量和重排合并。远端不可用时使用可用路径。
3. 有结果才把 `<pa-memory-recall>` 附在当前上下文。用户问到未自动召回时可以 `memory_deep_search`。显式纠正通过 `memory_feedback` 命中目标后作废或修订，用户也可登记「别记」。

### 整理与恢复

1. shell 调用 `paMemoryDream.run`，记忆模块恢复上次检查点并为本轮绑定受管会话。整理通过 `daylog_read` 续读原始记录，可查历史、已有事实、排除条目和外部来源。
2. `memory_propose` 给出操作及引用、引语。工具记录本轮已经看过的证据，对照目标、证据来源和可信等级，再决定是否接收。外部资料不能任意覆盖用户事实；实际截止、约定或承诺交给跟进线索。
3. `dream_note` 和 `dream_finish` 结束本轮。接受的操作及恢复检查点在同一事务提交，日志游标可按已提交值恢复。未读部分下次继续。模型请求失败或超限时，按旧两步流程尝试兜底；两条路径都由模块返回结果给 shell。

## 对外接口

- Core：`PaMemory.recall(query, opts?): Promise<RecallHit[]>`、`deepSearch(opts): Promise<RecallHit[]>`、`addStagingNote(input): StagingNote | null`。
- Cordis：`paMemoryDream.run(date: string, drive: (run: DreamAgentRun) => Promise<void>)`，提供会话绑定、结束状态和取消信号。
- 对话工具：`memory_deep_search({ query, subQueries?, includeHistory?, limit? })`、`memory_feedback({ action, factId?, targetQuery?, text?, doNotRecord?, replaceFrom? })`。发行允许注意力中枢从检索附带匹配的近期原话。
- 整理工具：`daylog_read`、`history_search`、`memory_search`、`memory_history`、`negatives`、`memory_propose({ op, evidence, ... })`、`dream_note({ questions?, followups? })`、`dream_finish({})`。

## 配置

DSH 入口 ID 为 `pa-memory`。`dbPath`、`dayLogDir` 选位置，`dayLog.keepDays` 与 `maxMB` 控制留存。`autoRecall`、`recallKinds`、`limit`、`maxStaticEntities` 控制召回；`staging`、`feedback`、`mainSessionId`、`recentDialogueReaders` 控制读写范围。`dreamTimeoutMs` 限制整理时长。嵌入、重排和模型由 `embedUrl`、`rerankUrl`、`chatProvider`、`chatUrl`、`chatModel` 等字段设定，凭证从环境读。[完整启动映射](https://github.com/Tobi1chi/pa-mem/blob/main/packages/dsh/cordis.patch.yml)

## 数据与持久化

默认 `run/data/pa-mem/mem.db`。SQLite 表区分事实、标签/实体、FTS、向量、证据、便签、排除项、整理运行和晨间笔记。作废通过有效期表达。原话落到 `daylog/` 下按日期命名的 JSONL。默认只清理已处理且超过 365 天的日志，超过 200 MB 的容量上限时可连未处理日志一起清理。原文会随配置的调用范围和端点参与模型推理，归档文件留在主机。

## 测试

`npm test`、`npm run typecheck`。core 测检索、拒答方向、纠正和证据闸门；DSH 测自动召回、原始日志、整理竞争与恢复；provider 测试覆盖客户端和组合。基于数据集的指标由 [pa-mem-bench](pa-mem-bench.md) 验证。

## 已知限制与计划

近似实体可能误匹配，长尾信息可能漏召回。大日志的整理时间与成本还需验证。额外 provider 的路由是否统一到 DSH 仍待决定。无向量或重排可以退到词法，但召回效果依查询而异。[待办项](../../.arch/open_items.md#未关闭)
