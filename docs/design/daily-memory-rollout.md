# 忆灵每日记忆生命周期交付记录

## P15 周期边界
packages/shell/src/dream.ts 采用 Dream 分支创建时固定的提交切点，包含最后一个 turn/end 以及其后已追加的分支结果。整理期间的新消息留给下个周期。pa-mem 在同一 SQLite 提交中保存边界。主会话在 turn/start 固定当轮周期，换日不依赖长度、自然日、旧的上下文压缩窗口或事件重发。pa-agentmsg 仍处理原业务卡与任务，版本事件不再触发旧换日压缩。普通压缩按周期过滤输入。packages/fork/src/plugin.ts 截取本周期完成的事件，生成连续 seq。隔离 DSH 脚本适配器观测到主请求 P1、P1+P2、P2+P3，整理前开的 Voice 保留 P1，新 Voice 的 seed 和模型请求均仅含 P2、P3。
## P16 静态快照
schema.ts v9，layers.ts 的 cycles 表按提交顺序保存 batch、boundary、end_time、journal_end 和只读快照，含有序双文档、版本及独立反思。cli.ts 在 system 后放一份当轮快照，通知和权限仍在尾部。Info 无快照，已开的分支绑定创建时的周期。持久化 Session 原日志保留。
## P17 日间日记
pa-memory 不再注册反馈写工具。Main 通过 journal_write 写自由日记。移动端修改只返回 202、pending 与 journalId，requestId 防重。Dreaming 提示给出本地日期，按 cycle 查询，20 条一页，返回 page（如 1/3）和 entries，按页码续读。无日记正文预注入、阅读状态机或分类器。

日记验证用两天 21 条合成记录。首次失败后批次为空、journalEnd=0。重试读到 20+1 条，成功后 journalEnd=21。重复同日调用没有再次执行 driver。开启整理后写入的第 22 条由下一次整理读取，下一次再写入的第 23 条在重启后仍待处理。两晚 L2 版本均为 0，仍各自产生新周期。复核后游标只推进到本周期查询连续返回的页。任务指令仍要求读完，宿主不强制调用或确认模型是否理解正文。

用 DSH 本地 Zsh 执行器和真实 Unix socket 实测，pa journal write 返回“已记入日记，待夜间整理”，随后可读。pa mem feedback 返回 DENIED、退出码 3。pa-remote 的移动端变更只接受 POST，编辑、撤回和遗忘都通过日记排队，宿主设置页同步显示延后生效说明。未验收独立移动客户端的界面。未授权 journal_read 或缺少受限 Shell 时保留进度，不能据此发布整理成功。

## P18 来源排除
在 pa-mem core 的 dream-tools.ts 中，dream_exclude 只暂存目标、范围和用户依据。要求本轮读取了可匹配的引用，提交时复核 authority 是作者 user、信任级别 user 的 L0。event 针对一个 L0 或 L1，origin 仅限有稳定来源的 L0。持续规则按来源 ID 匹配，不做内容指纹或关键词拦截。宿主核对引用和角色，用户原话的语义由整理模型判断。

layers.ts 与 memory.ts 在同一事务优先处理排除，沿 fact_evidence、supports 撤下相关事实、两侧精确条目版本及索引。暂存提案与被排除证据冲突时丢弃。可见性通过 tombstones、关联日志位置和实际移除索引行执行。未 finish、失败和回滚均不会提交新周期。另一次同内容、不同 ID 的事件可独立保留。管理层的按 ID 删除没有暴露为普通模型动作。

| 入口 | 合成检查和限制 |
| --- | --- |
| 当前 Main 与在途分支 | 不再按撤销时间戳清空历史或逐帧中断。新批次在下一轮启用，已运行的 Voice 保持旧周期 |
| L0、L1、L2、移动端导出 | 两个来源支撑共同事实及双文档。撤销其中一条后该 L0 和 L1 均返回 null，两份正文撤下，独立来源仍可查，重放旧 ID 被拒绝 |
| Journal、Daylog | 带被排除 refs 的日记不再返回。原事件的 Daylog 定位及重复投递映射均登记排除。原始文件仍保留 |
| 反思、摘要、检索 | 新笔记剔除带排除引用的关联项，历史快照不加载到新周期。向量缓存与 FTS 同步移除，外部重排未实测 |
| 独立副本 | 未带引用的改写、独立来源、历史档案、旧周期快照、备份及已交付模型的输入无法保证撤回。普通遗忘不等同安全擦除 |

## P19 历史契约和遗留路径
core/src/query.ts 和 layers.ts 按时点取每个逻辑 ID 当时最近一次修订，整篇读取、单条读取、引用、反查共用修订边界。用两个独立事实验证以下序列。

| 读取时点 | 正文与位置 | 正向 refs | f1、f2 反向命中数 |
| --- | --- | --- | --- |
| v1 | 版本1，位置 0 | L1/f1 | 1、0 |
| v2 | 版本2，位置 0 | L1/f2 | 0、1 |
| v3 移动 | 版本2，位置 9 | L1/f2 | 0、1 |
| v4 撤下 | 空 | 空 | 0、0 |
| 排除 f1 的原始依据后再查 v1 | 空 | 不再恢复正文 | 未重新计数 |

记忆路由、帮助及迁移说明在 pa-memory 提供，shell 仅按宿主当前 toolSet 和角色映射调用。旧反馈入口从 Main 和 Voice 清单移除。Voice 挂断示例由 hangupExample 按真实话题序列化。用带单引号、中文和美元符号的话题在 /bin/bash 和 /bin/zsh 中执行，模拟 pa 收到的 JSON 均还原同一 topic 和 voice:hang_up。原生模式仍生成 send(...)。

DSH 不再写 staging_notes，也不使用旧 Planner、两步整理或明文 negatives 表来处理普通日间更新。旧库层接口和表保留给独立评测。兄弟仓 pa-mem-bench/inproc/run-eval.ts 仍直接调用 addStagingNote 和 runDreaming，run-hard-pk.ts 仍组装 planner，run-iteration-eval.ts 使用 createMemoryTools。未改动兄弟仓。

## P20 行动观测和联合验收
一般行动记录包括来源域、事件 ID、时间、作者、动作、结果引用及 failed、queued、confirmed、unknown 状态。结构化结果优先。移除了应用样例专用的输出筛选。原文默认显示 resultStatus=unavailable。Main 可用 memory_save_result 或 pa mem save-result 指定 ref、resultRef 和不超过 1000 字的 quote，经过审批和原工具回执逐字核对后保存选段。没有单独复制整个 Shell 环境。审批仍需人识别敏感内容。

两晚合成排版实验使用 SQLite、真实提案与原子提交、DSH AgentLoop 和脚本模型适配器。保存“标题使用 16 磅后，孤行从三处减少到一处。”后，原文状态从 unavailable 变为 saved。第一晚只改 self，user/self 版本为 0/1，次晚排除后为 0/2。另测两份文档共享同一个 L1，版本从 1/1 到 2/2，独立的页边距记录仍在。此处直接调用受控存储与提案处理器，未实际点击审批界面。

| 请求 | 实际看到的对话标记 | 实验正文 | 前缀和尾部 |
| --- | --- | --- | --- |
| 首晚前 | OLD1 | 无 | system 在首位，快照一份，Permissions 最后 |
| 首晚后 | OLD2 | 有 | 同上 |
| 次晚后首轮 | NEW3 | 无 | 同上 |
| 次晚后第二轮 | NEW3、NEW4 | 无 | 同上 |
| 新 Voice | NEW3、NEW4 | 无 | seed 仅含两条新标记，权限为 voice |

复查发现跨周期 seed 可能将 system 放在对话后，已在新 seed 的首个 step 中恢复有效 system 头。回放同一 Session 日志后仍使用已提交的消息边界。普通压缩按输入消息 ID 限制在周期内，大规模长上下文强制压缩、跨进程并发写入和真实故障停机未进行专项压力验证。

### 命令与检查
使用干净临时目录和合成配置。部署时另设新的 PA_RUN，不能复用旧库。

~~~sh
export PA_RUN="$(mktemp -d)"
export PA_ENV="$PA_RUN/empty.env"
touch "$PA_ENV"
node bin/pa.mjs memory-init
node bin/pa.mjs setup
node bin/pa.mjs dump
npm test
for module in pa-agentmsg pa-voice pa-mem pa-remote pa-sense pa-ui
do
  npm run typecheck --prefix "modules/$module"
  npm test --prefix "modules/$module"
done
npm run build
node scripts/arch/build.mjs
git diff --check
git -C modules/pa-mem diff --check
git -C modules/pa-remote diff --check
~~~

宿主授权通道内的命令示例：

~~~sh
pa journal write '{"content":"用户希望更正排版取舍，待核对原始记录。","refs":["L0/chat:u1:0"]}'
pa journal read '{"cycle":true}'
pa journal read '{"cycle":true,"page":2}'
pa mem read L2/user --at 2026-12-12T09:00:00+08:00
pa mem refs L1/f1 --reverse --at 2026-12-12T09:00:00+08:00
pa dream exclude '{"target":"L0/action:r1:0","authority":"L0/chat:u1:0","quote":"请忘记那次排版实验","scope":"event"}'
pa dream preview
pa dream finish
~~~

cycle 读取和 dream 动作仅在已绑定的整理分支可用。最后一步单独执行。

- 根 19、agentmsg 194、Voice 132、memory 98、remote 3、sense 30、UI 33，共 509 项通过，原 ONNX 与数据集短语检查各跳过 1 项。受影响模块类型检查和构建通过。首次检查发现旧断言依赖即时编辑、反馈、内容指纹和当日便签。保留检查并更新为验证日记排队、幂等、按 ID 排除和实时 L0，未新增常驻测试程序。
- 架构源和生成快照已同步。临时 v9 profile 的 cli、legacy 两种业务工具模式均成功启动在回环端口并已关闭。未启用 Voice 服务的 dump 有旧版可选 patch 提示。
- 未测试真实推理服务、缓存命中、模型自觉读完整本日记的比例、真实语音或 Linux bwrap 隔离。当前 macOS 无该受限执行后端。测试没有使用真实数据、远端或发布操作。

## 独立复核与修正

- 日记续读。原实现中只读 21 条里的前 20 条也会提交 21。改为成功提交时保存连续返回页的末位。用合成日记对四次成功整理依次模拟跳页、只读第一页、不读取、读完余页，进度依次为 0、20、20、21。没有增加强制阅读、意图分类或正文预注入。此处验证工具返回，无法验证模型在截断或管道过滤后看到了全部正文。
- 混合事务。原实现排除一条来源后会先提升文档版本，随后同一文档的无关编辑会报版本冲突。改为本批排除与编辑共同推进一次版本。内存数据库复核中，user 从 v1 到 v2，保留无关修改。另用过期的基准版本提交，事务按预期回滚，原始 L0 仍在。
- 日记引用。只引用 L2 的日记此前在上游被排除后仍可读。两条日记查询路径现在都按写入时间解析 L2 版本；复测按日期和周期读取都只返回无关条目。依赖未标注、独立改写或无法解析的引用仍不能靠数据关系判断。
- 历史查询。回查 v1 时点，单条、整份文档与 refs 均返回 v1 对应内容和 L1/f1。
- 修正后复跑 pa-mem 类型检查及 pa-mem、pa-agentmsg、shell profile 和 dream 相关现有测试，294 通过，1 跳过，0 失败。此为独立复核子集，不与前述 509 项相加。
