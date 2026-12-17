# P21–P26 交付记录

2026-12-17 后续实测见 [7800 XT 上的 Main 缓存与记忆召回](cache-recall-2026-12-17.md)，包含提示词布局修复、十分钟间隔测试及同步与异步检索对照。

## 7800 XT Alpha 更新

2026-12-16 已在 7800 XT 部署。按用户要求允许在同 UID 环境显式开启 PA_TRACE_REASONING=provider，保留模型接口提供的文本或摘要。PA_TRACE_CONTENT 维持 off。当前边界和读取方式见[设置](../config.md)。以下本地交付记录描述变更前的初次验收。

## 交付后复核

在 7800 XT 上使用隔离目录、合成消息和内存数据库复核。未切换服务或使用真实模型。以下结果补充并更新后文初次交付记录。

- P22a 的图片和文件只复制已知字段。合成推理、签名和附件元数据标记未进入 full、recent、snapshot 或重复读取的投影。正文、附件引用和工具配对保留，父历史未变。Linux 分支测试 3 项通过，bubblewrap 中的 pa 命令可通过私有通道请求模拟宿主。
- 同一事件命中 Main 和一次性 Fork 时，保留 Fork 任务并复用 Main 唤醒。未完整结束的分支进入失败重试流程。
- Watch 用 cause 核对当前已领取的用户消息编号。漏填或错填按自主关注处理。暂停恢复保留委托，改写任务需重新关联。两个共用引用的委托事件均进入下一轮 Main 收件箱。自主关注仍按主题或引用合并。宿主只能校验来源，任务含义由 Main 核对。
- 复跑全仓 check 通过。最后收紧委托来源后复跑 lint、pa-agentmsg 类型检查和 194 项测试，全部通过。后文集成数字来自初次交付。

2026-12-16 · macOS arm64 · Node 25.8.1 · 当前主仓和子模块工作树。规格见[实施计划](watch-trace-plan.md)。默认发行配置已切换到 Main 和按需 Watch。初次验收时尚未切换。

## 分阶段结果

| 阶段 | 入口与状态 | 验证范围 |
| --- | --- | --- |
| P21 | packages/fork/src/trace.ts、packages/shell/src/observe.ts、cli.ts、pa-agentmsg、IM gateway。结构化元数据已接通，正文与推理保留关闭 | 调用关联、耗时、工具、消息、队列、平台回执分层。未做可读取正文的详细模式 |
| P22a | packages/fork/src/project.ts、plugin.ts、bin/pa.mjs、角色设置。Main 提交历史投影、三种历史策略和后台模型选择已接通 | DSH 合成会话、重建 seed、两种适配器离线转换、DeepSeek 回环请求。真实缓存与质量未知 |
| P22b | pa-agentmsg 的 core/src/forum.ts、dsh/src/tools.ts、plugin.ts、Shell CLI 和 pa-ui 详情 | 五人状态机和原生 Coding 发帖通过。两个真实 Computer Use 任务并行复验未跑 |
| P23 | core/src/watch.ts、index.ts 与 DSH 调度 | 合并、重领、取消、暂停、旧回调失效、引用校验和单批受限执行。心跳保留宿主空闲定时器和通话避让 |
| P24 | 发行 profile、消息库、承诺卡和配额 | 合成事件、承诺复查、主动配额与明确交办分离。无真实语义评测 |
| P25 | shell 的 daily.ts、dream.ts、plugin.ts，dsh/src/review.ts，gateway 的 im-send.ts、outbound.ts | 候选写入、完成事件关联、失败回退、增量合并及分批确认。未跑 Linux 夜间模型 |
| P26 | 发行配置、迁移、命令、UI、架构快照 | 临时 profile 冷启动无 pa-info，合成库交接通过。保留独立插件自定义多角色和历史格式测试，未迁真实库 |

## 复现与观察

在包含四个对应子模块工作树的主仓根目录执行。关掉真实凭据，另设空的 PA_RUN、PA_ENV 和 HOME。不要用现有个人运行目录做实验。

~~~sh
npm ci --ignore-scripts
node scripts/arch/build.mjs
npm run check
npm run test:integration
git diff --check
git submodule foreach 'git diff --check'
~~~

本轮沿用已经安装的锁文件依赖。安装命令供干净副本复现。检查和构建使用既有 CI，未添加常驻测试。集成只用本地模拟端点。一次性合成脚本不进仓库。下列方法与结果用于复做实验。

### 轨迹和实际请求

宿主设置 PA_LOG_LEVEL=debug，按需加 PA_TRACE_SESSION 和 PA_TRACE_MINUTES。后者限制当前进程的单会话采集时间，默认 15 分钟，退出即停。使用 bin/pa trace list、bin/pa trace show ID 或 bin/pa trace export ID，按 traceId、runId、sessionId、messageId 或 links 关联。输出为 JSON Lines。入站合并、模型轮次和异步回执可能分属多个根，按 links 继续查询。工具执行结果、排队、平台确认、阅读和任务结案分别解释。平台没有已读回调时已读状态未知。

轨迹使用 PA_DATA_DIR/developer-traces，目录 0700，文件 0600，分钟分片，按 72 小时和 256 MiB 周期淘汰。写入错误计数并在下一次成功时报告。元数据只接收允许字段。主 Shell 同 UID 可以读取同用户文件，宿主没有可证明的独立正文存储边界。PA_TRACE_CONTENT=redacted 和 PA_TRACE_REASONING=provider 在此实现中仍禁止正文落盘。只统计公开增量块数量、长度及延迟，不保存分片、签名或加密回放。当前没有可供读取的脱敏正文或推理摘要。DSH 的本地 session JSONL、pa.log、记忆库和业务回执各自管理，轨迹轮转不处理它们。发行 profile 关闭 session-log-deepseek 上传。查看轨迹工具不会向模型注册命令。

合成分片含敏感标记，两次 INVALID_CREDENTIAL 中断均记录错误与中断，正文标记零命中。关闭后无新记录，过期分片清理、权限位、show/export 均复核。沙箱内 Shell 回归曾在 listen 报 EPERM，允许本地 socket 后通过。未做真实令牌失效、Linux 私有挂载或全部渠道的端到端故障注入。

用临时 PA_RUN、空环境文件、假凭据、阻断非回环 TCP 的本地进程，PA_DEEPSEEK_BASE 指向仅监听 127.0.0.1 的 Messages API 模拟器。向 pa-agentmsg/spool 写一条 mail.new，返回带 m-1 的 later 或 notify。每次冷启动各观察到一条 Watch 请求，工具仅 source_read，Permissions 在最后。notify 触发 Main，模拟器依次返回 shell 创建讨论、coding 交办和子任务 discussion 发帖，轨迹确认 topic.created、message.created 及不同执行身份。发现 DSH 会从 toolHistory 恢复已隐藏工具，已在 CLI 模式改为只发送本次筛选后的完整声明。复测 Main 在线路上只见 browser、coding、send_message、shell。Coding 有 discussion，未获 Main 的 IM、Journal 或记忆检索工具。此处没有访问真实推理服务或发送真实消息。

### 上下文与缓存

bin/pa routes 查看启动环境的模型映射，运行中的角色覆盖看设置页。后台路由单独检查跨提供商授权。历史没有可靠的 API 协议证明，因此所有继承回复均走保守投影。只重建白名单事件，成对重编调用 ID，避开旧 header、失败尝试、压缩元数据和 stream。父会话与分支自己新产生的原生回放不重写。镜像只保存已投影事件和内存身份序号。快照、模型、历史策略或可见前缀变化后重新取值。超限按整轮裁剪，最后对包含任务和工具的实际请求做字节估算。没有自动摘要或保温请求。

用 DSH LlmAdapter 输入正文、推理、签名、加密字段、旧调用 ID 和真实工具回执标记。full、recent 的 seed、分支事件、JSON 往返重新创建的会话和离线转换中，推理类标记与旧 ID 均为零，正文和配对回执仍在。snapshot 无父历史。额外检查 Voice → Recall、双分支并发、追加轮次、最近一轮、父历史不变、非法提供商与缺失适配器拒绝。pi-ai 检查到 toPiContext，原生 DeepSeek 检查到 serialize 输出和另一次回环 HTTP。未对 pi-ai 供应商端 HTTP、真实磁盘损坏恢复或供应商签名续推作结论。

26 轮合成历史重复组装 1000 次，直接投影 34.9 ms，复用内存镜像 16.0 ms，输出深比较一致。单机单次微基准只计本地组装。没有测显式缓存断点、远端冷暖命中、模型准确率、真实首字、成本与漏报误报。自动路由保持自然请求，不复制 KV。宿主保留工具与审批约束，未做自然语言限制的自动提取。snapshot 任务须明确携带适用限制。

### 讨论、事件、承诺与晨报

用 createCore、临时 SQLite、可控 now 和记录 wake 的空传输复现。以 main 创建两个主题，绑定五个任务身份，关注并读取后发布普通进度。五人各增加 1 条未读，模型工作项 0，唤醒 0。两个参与者互回不自唤醒。主帖 v1 改至 v2，旧版本提交和跨主题回复被拒。只读第一页后关闭核心，时钟推进 24 小时，重绑原身份读到 v2。显式话题 Watch 与 mention 重合时只产生一次唤醒。私下请求、确认、回复、释放未完成任务报告不可达，私信没有进入最近活动摘要。未把五个逻辑身份模拟等同于五个在线模型。真实多端同步、用户最终收到一次和跨设备已读仍需独立联调。

旧实现向内存库投递 100 个唯一 mail.new，Info 收件箱 100 项，合并窗口前约 3.8 ms。新实现另用临时磁盘库，100 件合成事件重启重领后共 7 批，每批最多 16 件，全数进入待看。存储介质不同，耗时不可直接比较。另做相同内存库、相同 100 条事件、交替三轮对照，Info 入队分别 3.70、2.27、2.30 ms，Watch 分别 2.39、2.34、2.23 ms。两者均接收 100 条，Watch 每轮 7 个模拟批次。没有把收件数当作模型调用数。实际高频和短任务的总成本对照仍缺真实服务。

另用相同主题的 mail、sense.feishu、sense.calendar 各一条，模拟三个 notify 判断，Main 只增加一条候选。日额度设为 1，第二个自主候选进入待看，明确交办、定时提醒和承诺复查仍进入 Main。暂停期间旧回调未落地，恢复使用新任务。归并依据是共同主题或引用，缺少共同标识时仍可能重复，24 小时内同一主题的独立变化也可能被合并。用户授权依据为宿主领取中的用户交办，语义及证据真实性仍需 Main 复核。已写入候选与完成用户送达是两个阶段。

晨报实验先保存 100 条的草稿，整理失败时不可读，写入对应 dream.done 后可读。水位后再加 1 条。标记 10 条发送未确认时保留 101 条，另列 held 防止盲发，拒绝第二个发送键。重启后按原键确认，仅清掉 10 条，余 91 条。真实渠道不明结果需核对平台记录。异常退出若发生在平台落盘与总线确认之间，仍需人工对账。共享讨论只有夜间显式按消息编号归档才写 L0 摘录。主帖修订和定向请求原始记录目前保守保留，长期库增长需监测。

## 切换与回退

- 先停止旧进程和外部晨报 timer，备份整个运行目录、用户层配置、消息库及 WAL、gateway.sqlite 和记忆库。保留旧代码和每个子模块的实际工作树。新主仓配旧 gitlink 无法复现本次运行。
- 首次打开存量库时，检测到 topics 且还没有 strategies 才创建 agentmsg.db.pre-watch。用 VACUUM INTO 做一致性副本，权限 0600。已有副本不覆盖。迁移在事务中分别处理参与者、负责人、显式订阅和交接，不由历史参与关系自动建 Watch。旧库模拟中 1 张承诺、1 条显式订阅、1 张规则卡、1 张待看、1 个未结请求、1 条待处理邮件均可追溯。原 Main → Info 请求可沿旧编号回复结案。没有用真实用户库验证历代版本或生产在途回执。
- 回退先停调度和发送，另存切换后的全部库。若期间有发送，先按 deliveries.key、IM outbox 和 receipt、morning.delivery、candidates.receipt 对账，保留确认结果和不明项，处理新增委托后再恢复旧版本。不可直接用旧快照覆盖新回执。当前没有自动逆迁移或生产回滚演练。
- 发布前要先提交并发布各子模块可拉取的版本，再更新主仓 gitlink。此次没有提交、推送、部署或修改真实运行数据。

## 验证汇总

锁定 Biome 2.4.3，扫描 616 个文件，0 error、0 warning，仍有 1445 条 info 建议。npm run check 覆盖 19 个 TypeScript 工程、Go vet、离线测试和构建。Node 1247 通过、13 条条件跳过，Go 14 通过，合计 1261 通过、13 跳过。npm run test:integration 168 通过、1 跳过。没有增加跳过项。最后调整 CLI 工具声明和子任务轨迹后，另跑回环 DSH、完整 check 与主仓及子模块 git diff --check。未触发 GitHub Actions。原有条件跳过详见[测试与 CI 记录](test-ci-rollout.md)。
