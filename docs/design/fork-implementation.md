# OpenPA 通用 Fork 与 CLI 重构执行规格 · P0–P6

> **历史任务书 · P0–P6**。当前行为看[上下文与工具](../context.md)和[委派](../delegation.md)，阶段验证看[交付记录](fork-rollout.md)。以下保留当时的任务约定。

[目标与权限约定](fork-infra.md)定义产品行为，本文给出落地顺序。路径起点为 DSH-OpenPA。新接口名、配置键和初始预算均为本次实现约定。

## 可直接复制的执行指令

> 在 DSH-OpenPA 读取 AGENTS.md、docs/design/fork-infra.md 和 docs/design/fork-implementation.md。连续完成 P0 到 P6 的实现、现有检查、文档和交付报告。每阶段依据验收项自查，修复本阶段引入的问题再继续，无需逐阶段询问。保留已有工作区改动。优先复用当前 DSH 和 Cordis API，遇到版本差异按本规格的行为调整。外部条件不足时继续所有本地工作，保留旧路径并列出未验证项。交付时逐项给出证据，不能用模拟结果代替真模型缓存、质量或实际隔离验证。不要发布、推送、切换线上配置或操作真实用户数据。

单独执行一阶段时，把指令中的范围换为阶段编号，先按依赖检查现有产物，缺失时补足该阶段所需的最小前置接口。每阶段完成后在同一份 `docs/design/fork-rollout.md` 更新实际入口、命令及结果、剩余风险与回退方式。跨阶段只传递接口和结果，不保留临时测试代码。

| 阶段 | 依赖 | 交付后可以观察到的变化 |
| --- | --- | --- |
| P0 | 无 | 有可复查的旧行为、授权矩阵、迁移开关与比较基线 |
| P0.5 | P0 | 分离公共提示与角色任务，活跃会话能收到工具变化说明 |
| P1 | P0.5 | Voice 用公共 Fork，两个分支可交替推理，单独取消 |
| P2 | P1 | 用户指定的 Shell 可调用同一宿主中的授权 CLI |
| P3 | P2 | 同一套记忆命令可浏览、检索、追溯证据 |
| P4 | P1–P3 | 当前轮可收到一次多轮 Recall 的有据结果 |
| P5 | P1–P3 | 夜间整理复用 Fork，能提交、续读和恢复 |
| P6 | P4、P5 | 业务工具通过 CLI 使用，旧入口有明确去留与回退条件 |

## P0 · 冻结现状和迁移边界

1. 在根目录及涉及的子模块记录 `git status --short`、`git submodule status`、Node 与 DSH 版本。以当前工作树为准。尤其保留未提交的 heartbeat、journal、Dreaming 与 profile 变更。以 `modules/pa-mem` 为集成目标，兄弟目录 `../pa-mem` 可能处于不同版本。
2. 读 `bin/pa.mjs` 的 bundles、commands，`profile/cordis.patch.yml` 的各角色工具与提示，`packages/shell/src/{plugin,dream}.ts`，`modules/pa-agentmsg/packages/dsh/src/{plugin,voice,host,tools}.ts`。从实际注册、scope 覆盖和 allowlist 三处整理 Main、Info、Voice、Recall、Dream、Coding、Browser 的有效能力。每项记录旧名称、调用者、审批点、写入对象、CLI 去向。标出直接调用旧 Tool 名的 UI、Daylog、策略和提示词。
3. 在独立临时 profile、工作目录和数据目录中使用合成输入。运行下方现有检查，记录原有失败。记录一次 Voice 打断后继续、一次用户消息触发 recall、一次 Dream 成功与未完成时的输出或现有检查证据。禁止把真实凭据、历史或整份配置写入报告。
4. 在发行配置约定三个独立开关，透传到插件配置。下表给出缺省值。开发环境显式启用新路径，老安装保持可启动。开关按会话或任务开始时取值，运行中不切换。每个功能的代码与开关在对应阶段一起落地。
5. 建立对照记录。固定模型、数据、提示和输入顺序，区分冷启动与预热。缓存记录每步的角色、输入 tokens、实际缓存读取 tokens、首字延迟和总耗时。缺字段记为不可测。质量记录正确出处、错人、过时事实、漏召回和应拒答却作答的次数。

| 拟新增配置 | 值 | 回退 |
| --- | --- | --- |
| PA_TOOL_MODE | legacy / cli | legacy 恢复原工具与对应提示 |
| PA_RECALL_MODE | legacy / fork | legacy 恢复原 planner，保留 autoRecall 总开关 |
| PA_DREAM_MODE | legacy / fork | legacy 恢复原 preset 与 driver，沿用原 checkpoint |

Fork 记忆任务依赖 P2 的分支专用 CLI，主 PA 处于 legacy 时也可用。若父工具集无法安全复用，分支缩小工具集并记录前缀差异。禁止为了缓存复用放开权限。Voice 抽取保留原对外接口，回退时仅撤换该适配层及其依赖。

**完成条件**：报告能定位现有执行入口、旧行为和权限来源。每项原有失败有命令与原因；没有跑过的项目标为未验证。

## P0.5 · 提示词分层与工具变更通知

1. 盘点 profile、pa-agentmsg 的 plugin.ts 和 voice.ts、pa-mem 的 tools.ts 和 prestep.ts、shell 的 plugin.ts 与 dream.ts。为每条规则指定一个来源。保留人格、行为原则、用户定制和必要的授权约束。消除重复的回复渠道指令。把仅限 Main 的 IM 送达、Voice 直读正文、Recall 返回证据、Dream 提交整理等指令移入当前角色任务。分支切换时只应用当前任务，历史角色指令不继续生效。
2. 稳定前缀仅放通用行为与能力发现方式。legacy 保留当前可用工具指引。CLI 就绪后使用 pa --help 和分级帮助，把参数细节下沉到命令帮助与 Skill。工具注入时保留基础环境。统一尾部顺序为本轮输入与工具结果、时间和环境更新、角色与任务、工具变更通知、Permissions。权限始终最后，沿用 P2 的请求视图规则。
3. 宿主维护当前角色可见的工具与 CLI 契约摘要。使用稳定标识和显式变更说明，比较上次已交付的版本和当前生效版本。新增、移除、重命名、参数或默认值变化、输出结构及行为变化都须能通知。实现变更但用法不变时不打扰。重命名和语义变化由模块提供迁移信息，无法推断时只列已确认差异及帮助入口。
4. 在变化生效后的下一次模型请求中追加一段独立纯文本提示，写明具体变化、旧用法如何替换、去哪里查看详情。使用宿主来源标识，避免进入用户原话、记忆暂存和主动召回。禁止将插件自由文本当作高优先级指令。仅通知当前角色有权获知的变化。权限变更由 Permissions 表达。
5. 新会话以当前能力为基线。已有会话按可见范围合并两次推理之间的净变化，成功交付后记录版本，失败或取消则下次补发。重启后恢复已交付状态。分支从实际继承的快照取得基线，父子独立推进，避免漏报或重复。不得为通知改写历史、公共系统提示或稳定 Shell schema。原生工具签名确实变化时同步真实 schema，记录前缀影响。
6. P0.5 先完成组装接口、现有工具接入和去重，P1 接入分支快照，P2 接入 CLI 生命周期，P3–P6 每次迁移同时交付变更说明。示例仅表示已完成迁移时的提示格式：

```text
工具更新
memory_deep_search 已迁移到 pa mem smartgrep。查询词作为第一个参数传入。
新增 --instruct，可说明希望找回哪类信息。
用法见 pa mem smartgrep --help。
```

**完成条件**：对照 Main、Voice、Recall、Dream 最终请求，检查没有冲突的送达规则。演示新增、改参、移除、无变化重载、取消后重试、重启和并发分支。每个受影响会话只收到一次有效变化，未授权分支不泄露能力，公共历史不改写，Permissions 仍在最后。

## P1 · 抽取通用 Fork，先迁移 Voice

**入口**：`modules/pa-agentmsg/packages/dsh/src/voice.ts` 的 openVoiceBranch、同包 plugin.ts 的 openVoice 与 voiceBranches、`modules/pa-voice/packages/dsh/src/{agentmsg-types,plugin}.ts`、`packages/shell/src/plugin.ts`。

1. 在根工作区新增私有包 `packages/fork`（@pa-app/fork）。由 pa-app 通过 Cordis 装配一次并提供 paFork。参照 shell 的 bundle 入口接入启动与构建，检查锁文件和干净安装。跨仓模块通过注入的小接口消费，避免 pa-mem 反向依赖整个 app。保留 pa-voice 当前 openVoice 调用约定。
2. 提取以下语义接口，类型使用当前 DSH Agent、消息和 AbortSignal。只有宿主插件能构造角色、工具授权与执行环境。内部元数据按 Agent 实例存储，释放时清理。

```ts
paFork.create({ parent, role, signal, model?, setup? }) -> Promise<Branch>
paFork.run({ parent, role, task, signal, model?, setup? }) -> Promise<Result>
paFork.info(agent) -> { id, parentId, rootId, role } | undefined
branch.run({ task, signal, onDelta? }) -> Promise<Result>
branch.dispose() -> Promise<void>
```

3. 从直接父会话截到最后一个 turn/end，包含该事件。无完整轮次时用空 seed 和父级有效系统提示。复制 inheritedEventCount、cwd、模型、系统提示及有序工具定义，避免重复装入 persona。当前未提交的消息由调用方随任务传一次。父会话继续写入不改变已创建分支。支持 Main → Voice → Recall，禁止 Recall 再触发自动 Recall。
4. 每次 create 分配独立 DSH Session。注册身份和权限早于第一轮工具解析。一次性 run 在 finally 释放；长连接分支串行接受多轮输入，忙时明确拒绝第二次 run。单轮取消允许下一轮继续，生命周期取消终止该分支及子分支。关闭、初始化失败、超时、宿主退出均释放监听、会话句柄和执行资源。dispose 可重复调用。
5. 把原 voice.ts 的推理请求适配抽出。只处理当前分支自身的模型主请求，排除辅助请求与重复拦截。优先单独传递 provider 支持的缓存标识。复核 openai 与 openai-codex 的请求适配和连接状态，保持流、历史、续接与取消独立。不能分离时保留独立会话并记录原因。禁止全局改写 sessionId。按最终发送的请求检查公共前缀，不能只比 snapshotEvents。
6. Voice 保留 call、topic、流式 delta、pending、打断恢复、挂断、工具改写、转交摘要和消息路由。由公共分支接管创建与清理。把 isVoiceBranch 特判改成按分支职责授权；旧调用方仍依赖时保留薄适配。核对每路通话只 join、交接、done 一次。
7. 预热父会话后并发派生 A、B。分别追加不同合成内容，依次执行 A1/B1/A2/B2/父续推，再取消 A 的下一轮并继续 B。检查每个请求只包含自己的后缀，父会话仅收到显式回传。分开记录首次共享前缀、各分支续推、父续推三组缓存数据。用相同模型的重复父请求作阳性对照；对照也未命中时记录环境限制。

**完成条件**：Voice 原协议、打断和交接正常，兄弟分支互不串流，取消后无残留回调。原先能命中的对照组若出现分支持续零命中，定位首个请求差异再决定是否切换。无真实服务数据时只报告本地隔离与前缀检查。

## P2 · 用户 Shell、环境注入和 CLI 桥接

**入口**：`packages/shell/src/{plugin,login,job-requests}.ts`、`bin/pa.mjs`、profile、`modules/pa-policy/packages/dsh/src`。核对安装版 dsh-shell、dsh-tool-bash、dsh-sandbox-policy。禁止直接改 node_modules。

1. 新增用户配置 shellPath，发行配置从 PA_SHELL 读取。建议优先级为显式用户配置、PA_SHELL、当前有效的 DSH 默认解释器。配置表示可执行文件路径，启动参数单独传递。显式路径不可用时给出路径与原因，禁止静默换壳。沿用非交互执行模式。核对带空格路径、非 Bash 语法、cwd、超时、取消、输出截断和退出码。
2. CLI 模式仅向目标角色注入一个名为 shell 的执行工具，保留原有命令、工作目录、超时与审批语义。复用 DSH 执行服务，确认实际进程使用配置的解释器。检查原来按 bash 名称触发的审批、审计、后台任务和中断逻辑。工具 schema、说明和顺序不随角色改变。
3. 注入工具时一次性从执行端读取以下纯文本。路径及版本来自实际解释器。继承同一环境时不重复插入。工作目录等确有变化时追加差异。禁止直接序列化环境变量。

```text
Environment:
OS: macOS 26.1 (arm64)
Shell: /bin/zsh 5.9
CWD: /Users/example/workspace
Timezone: Asia/Shanghai
```

4. 在最终请求组装阶段，按“历史及本轮消息 → 工具结果及任务补充 → 当前权限”排序。每次推理由宿主独立附加最后一段，例如 `Permissions: memory-readonly`。只修改本次请求视图，不向父子持久历史反复写入权限。保留 provider 的工具调用与结果配对。确认 pre-step 后续插件不能再把时间或召回块放到权限后面。
5. 在 shell 包内接入本地 IPC。命令由业务插件提供帮助、参数解析和 handler，Cordis 生命周期负责挂载与移除。pa-app 只做分发、授权、取消和输出转换。沿用已有管理命令。人类终端和受限分支分开入口，分支只可见绑定自身身份的命令入口。禁止从分支直接使用持有宿主配置的 bin/pa.mjs 管理路径。
6. 宿主为执行环境绑定短期、可撤销的通道，身份取自宿主侧连接绑定。请求只含 requestId、argv 字符串数组和可选 stdin，禁止采信客户端传入的身份、角色、权限或数据库路径。按当前分支和具体动作授权后直接调用 handler，参数不再拼成 Shell 字符串。通道关闭时取消未完成操作，写操作不自动重试。
7. 保留真实 Shell 的管道与重定向语义。受限分支只挂载所需程序、临时目录和自身通道，隔离宿主数据、凭据、其他通道、网络与提权入口。先确认执行后端实际支持所需隔离。无法兑现时拒绝启动该受限 Shell，按 P4/P5 的旧路径处理。禁止仅靠 PATH、提示词或命令文本过滤。普通主会话继续执行原策略与审批。
8. 统一 `pa --help`、`pa <模块> --help`、`pa <模块> <操作> --help`，按有效权限发现可见能力。默认输出短文本，`--json` 时 stdout 只含一个 JSON 对象，诊断进 stderr。成功含 data、meta，失败含 error.code、error.message。退出码 0 成功含空结果，2 参数错误，3 无权限，4 服务不可用，1 其他错误。不得泄露凭据。

**完成条件**：用两个已安装的不同解释器分别验证首轮环境与实际执行一致。同一环境下 Main 与 Recall 只因任务和权限产生尾部差异。用合成资源确认只读分支无法读宿主秘密、改库、越权调用或访问其他分支，取消后旧通道失效。原管理命令、原审批和用户 profile 保持可用。

## P3 · pa-mem 提供可组合的检索命令

**入口**：`modules/pa-mem/packages` 下 core/src/{memory,types,tools}.ts、providers/src/{clients,stack}.ts、dsh/src/plugin.ts。复用插件已有的 PaMemory 实例、SQLite 与模型连接。CLI 不自行打开库，不创建第二个模型栈。

1. 从 deepSearch、searchRawEpisodes、memoryHistory、factEvidence、listStagingNotes 和现有可见性规则提取只读服务。命令自己描述帮助、可用范围和参数。虚拟路径只代表查询范围，不接受本地文件路径。所有命令先按角色、遗忘规则和可见时间过滤，再统计、分页或排序。禁止直接把内部 getFact 的原始返回暴露给调用方。
2. 实现下表最小命令。列表和检索默认 limit=10，允许 1–50，返回 nextCursor，排序相同时以稳定 ID 收尾。时间支持带时区的 ISO 时间及 7d 等相对天数，使用执行端时区。事实默认只查当前有效版本，历史显式查询。摘要和 ref 足够时不返回整段原文。

| 调用示例 | 语义和输出 |
| --- | --- |
| `pa mem ls /` | 列出获准的 facts、episodes、notes、journal、entities 及可见数量；第二次 ls 可指定其中一个范围 |
| `pa mem grep "INMP441" --in episodes --since 90d` | 按字面词法匹配，保留时间、说话者与片段引用，不调用模型 |
| `pa mem smartgrep "麦克风" --in facts --instruct "找被否决的方案" --limit 5 --json` | 默认查 facts；支持 episodes。执行一次检索，禁止内部再调用 Planner 或派生 Agent |
| `pa mem read facts/<id>` | 按带类型的 ref 读取记录、有效期与可见证据。不存在或不可见时统一返回空结果 |
| `pa mem history facts/<id>` | 从已授权记录解析 subject、aspect，按生效时间回溯版本，明确失效时间 |
| `pa mem related facts/<id>` | 只取共享实体或直接证据的一跳邻居，去重，标明关联原因 |

3. 统一检索返回 `data.items[]`，最少包含 ref、kind、excerpt、at 与可用 evidenceRefs。meta 返回 mode、instructApplied、degraded、nextCursor。read 返回 data.item。引用不暴露数据库路径；目录、检索、读取使用同一个 ref 格式。journal、notes 依角色开放，无法可靠过滤的来源暂不列出并报告缺口。
4. 查询级 instruct 仅作用于本次查询向量，显式值覆盖默认 queryInstruct，禁止叠加前缀、修改共享对象或重建文档向量。后端按实际能力选择 lexical、hybrid、hybrid_rerank。区分未配置与调用失败。无法应用 instruct 时返回 false；排序失败保留已有候选，向量失败降为词法并报告原因。调用方取消立即终止。
5. 增加仅 Main 可用的 `pa mem feedback`，复用 applyFeedback 和原有纠正、遗忘约束。读写命令逐操作授权。使用已有接口保留移动端和旧 Tool 的行为。

**完成条件**：相同合成查询在纯词法、向量、支持 instruct 的向量、向量加重排四种配置下结构一致。检查零命中、翻页、过期与遗忘、同名实体、两个并发 instruct 互不污染。检索命令不能触发二次规划。外部模型不可用时逐项标明未测档位。

## P4 · Planner 迁为一次性 Recall Fork

**入口**：pa-mem 的 dsh/src/plugin.ts 中 agent/pre-step、core/src/{memory,planner}.ts，以及 pa-agentmsg 的收件箱注入。保留自动回忆的调用位置与用户原话暂存逻辑。

1. 先等收件箱组装完毕，沿用 autoRecall、recallKinds、消息来源过滤和长度预算。仅处理允许的父角色与真实新增消息。跳过心跳空唤醒、权限说明、召回回调、Dream、Recall 自身和取消中的请求。按父 Session、父轮次及输入消息 ID 批次合并重复触发，重入时复用进行中的任务。
2. 首版在当前 pre-step 等待有界回调，保证单步回答也能使用回忆。在父调用开始前捕获已完成历史，只追加尚未进入快照的本轮输入。禁止在回调里等待父 Agent 进入 idle。Voice 允许显式委派，结果只交付给直接父分支。
3. 以只读角色运行 paFork.run。建议初始预算为最多 6 个模型步骤、15 秒总时限、最多返回现有 config.limit 条。并入父级取消信号。若分支执行有成本，记录总步数、耗时和 token 消耗。模型可以第一步决定无需检索。
4. 将以下任务写入分支末尾，并在它之后注入权限。CLI 的帮助暴露可用范围和参数。

> 判断本轮是否需要旧经历。线索模糊时先浏览实体、时间或便签，具体名称用 grep，语义意图用 smartgrep。按结果调整范围，需要时读原文和历史。区分本人和同名者、当前事实和旧方案、用户陈述和 PA 推断。证据不足就返回空列表。只返回 JSON，格式为 {"refs":["facts/…"],"summary":"…"}。每条结论必须能追溯到本次实际看到的记录。

5. 宿主记录分支实际读取的 ref 集合。回调校验父轮次仍有效、ref 属于该集合且交付时仍可见。去重并按上限截断。用原记录生成可信片段，模型 summary 仅作有出处的辅助信息。沿用 recallSource 与现有注入格式，追加一次，权限仍在最后。禁止把分支工具轨迹写进主消息、原话暂存或 Daylog。
6. 按下表结算并清理分支。已取消的请求不继续重试。无结果和失败分别计数。

| 情况 | 父轮次行为 |
| --- | --- |
| 有可见证据 | 当前请求加入一次回忆 |
| 明确空结果或证据全失效 | 原样继续，不启动旧 Planner |
| 启动前缺少 Fork 或受限执行环境 | 本轮调用原 recall 一次并标记降级 |
| 运行后超时、模型异常、格式无效 | 取消分支，原样继续，不追加第二轮模型等待 |
| 父轮次取消、已替换或回调重复 | 丢弃，禁止写入下一轮 |

7. 对照 `../pa-mem-bench/datasets/dev/memory-dataset-v3-tail40.json` 与 `stress/cases-stress.json`，核对配套事实规模。先用相同输入、相同模型与相同事实比较旧路径和真实 Fork 路径。现有 inproc/run-eval.ts 主要调用 core，核实请求确实经过 DSH 分支，不能把 core 分数计作 Fork 分数。优先复用现有评测入口；未覆盖时通过隔离 profile 回放并记录覆盖范围。不得使用留出集调参。

**完成条件**：能用合成例子演示首次词法查询后追溯旧版本、无关消息零注入、并发两轮无串回、超时正常继续。交付两条路径的证据命中、误召回、P50/P95 延迟、模型调用与 token 数据。相同开发集命中下降、误召回上升或缺少可比数据时保留 legacy 默认值并明确差距。涉及遗忘的泄露必须修复。

## P5 · Dreaming 迁为定时 Fork

**入口**：`packages/shell/src/{daily,dream,plugin}.ts`、pa-mem 的 dsh/src/{dream,daylog,plugin}.ts 和 core/src/{dream-tools,dream-guards,memory}.ts、profile 中 preset-dream。保留原 job 调度、日期语义和 paMemoryDream.run。

1. 在 dreamDriver 边界选择 legacy 或 fork。定时任务与 `pa dream` 复用同一运行锁、日期和事件发布。父级取 Main 的最近完整快照。主会话尚未就绪时选用旧 driver，禁止创建第二个 Main。PA_DREAM_MODEL 显式配置优先，否则 Fork 继承父模型。异模型单列缓存统计。
2. 将 dream preset 的任务规则、日期、昨日日期、previousReflection 和 attentionRules 转为分支尾部任务。保留原文出处、说话者、别记、推测、跟进和收尾说明。历史只作线索。以 run.bind 绑定独立 Session，再开放该次整理的服务。把所有依赖 preset 名的权限判断迁为宿主验证的分支角色和任务绑定，兼容旧 preset。
3. 让下表 CLI 调用原 dreamSession 的带状态处理器。保留来源登记、预算统计、完成标记、负面约束与写入保护。禁止直接调用数据库写函数绕过提案。结构化参数用 stdin JSON 或已定义的参数数组，帮助给出字段说明和一个合成例子。

| CLI | 复用行为 |
| --- | --- |
| `pa daylog overview / turn / result / search` | daylog_overview、daylog_turn、daylog_result、history_search，保留 ref 和 trust |
| `pa mem smartgrep / history`、`pa dream negatives` | 原 memory_search、memory_history 与 negatives 的角色范围，查询保留证据登记 |
| `pa journal read / write`、`pa sense list / search / read` | 受 dreamExtraTools、日期和来源限制 |
| `pa dream propose / note / finish` | memory_propose、dream_note、dream_finish；finish 单独执行且必须确认成功 |
| `pa dream surfacing mark`、`pa dream card close / retitle` | 仅映射当前挂载的整理动作，保留话题权限 |

4. 保留最大步数、时间、token 预算、临近额度提示和请求失败策略。预算估算包含继承历史。检查 Shell 一次命令中连续操作的情况，每次 IPC 调用重新检查任务是否结束。finish 后拒绝进一步写入。保留日记、卡片等已即时生效动作的去重语义。
5. 只有 session.finished、允许的结束原因和 session.complete() 同时成立才进入原 commitToolDream。事实、提案、note 和 checkpoint 按现有事务边界提交，提交后恢复进度镜像再清理日志。发布 dream.done、dream.failed、dream.followups 和晨报时保留原有事件 ID 与去重。回调不能直接再提交一遍。
6. 启动前若能力不足可走旧 driver。已开始整理后，显式区分取消、未提交失败、提交后镜像失败。取消或预算耗尽时不再启动无预算的旧流程；已提交时恢复镜像，禁止重复写入。检查 createNightlyDream 内部的旧两步 fallback，使 fork 模式的失败策略真正生效，保留 legacy 原行为。所有退出路径解绑会话。

**完成条件**：分别验证正常结束、未 finish、证据被拒、预算中止、同日重复、提交后重启、压缩后按 Daylog 续读。检查新增事实、待续位置和事件次数。已有保存结果时直接复用。无模型时报告已覆盖的事务和恢复检查，不宣称夜间真机任务已成功。

## P6 · 迁移业务工具，收敛可见 Schema

**入口**：profile 的 Main、Info、Browser、Coding、Dream 工具清单与 persona，pa-agentmsg 的 tools.ts、host.ts、voice.ts，各业务插件的注册入口，pa-policy 审批，Daylog 的回复和日记识别。先用 P0 清单对照当前工作树，补入期间新增的工具。

1. 先迁只读，再迁内部状态变更，最后迁对外动作。按下表逐组实施。斜线分隔备选子命令。把业务逻辑收敛到服务层，原生 Tool 和 CLI 作为两个适配器。参数、默认值、分页、审批、返回 ID 与原动作对齐。旧的终端 mail、sense、dream 命令仍按原语法工作，区分宿主管理与分支业务入口。

| 现有能力 | CLI 目标 | 需要特别核对 |
| --- | --- | --- |
| memory_deep_search、memory_feedback、journal_read/write | pa mem smartgrep / feedback、pa journal read / write | 用户纠正、遗忘、原有深搜选项和日记去重 |
| source_list/search/read、surfacing_recent、watch | pa sense list / search / read / recent、pa watch | Info 订阅、来源信任与取消 |
| calendar、todo | pa calendar、pa todo | 保留现有 action，Dream 只读 |
| mail_search/read/draft/send | pa mail search / read / draft / send | 草稿、收件人、附件、审批与最终回执 |
| open_topic、read_topic、update_card、send、raise | pa msg open / read / update / send / raise | 主题版本、发送者绑定、跨角色路由与 Voice 特殊操作 |
| node、observe、service、script | pa node list / observe / service / script | 设备授权，保留 commandId，区分排队和完成 |
| pa_read、web_search | pa read、pa web search | 来源审查、引用及原始访问限制 |
| im_send、voice_call | pa im send、pa voice call | 目标、用户可见送达、取消、幂等与通话生命周期 |
| browser、coding、send_message | 保留有 DSH 生命周期依赖的原生入口 | 逐个记录阻碍等价迁移的具体依赖和调用者 |

2. 建立与原业务调用等价的宿主操作记录，最少携带会话、轮次、动作、请求 ID、批准状态、结果引用。复核原来解析 tool name 的审批、Daylog、agentmsg 送达、日记去重、UI 展示。使用服务端结构化事件识别动作，禁止靠解析 shell 命令文本认定发送成功。管道中的多个动作分别审批和记录。失败或未知回执不盲目重发。
3. 对照 P0 角色授权逐项迁移。Main 保留原有审批；Info 仅有原订阅和内部话题职责；Voice 保留通话内委派和挂断约束；Recall 只读检索；Dream 仅获任务范围内的限定读写。Coding、Browser 维持原预设隔离。新增插件不得自动继承 Main 的对外操作权限。
4. 同步改 profile、动态提示、内置 Skill、Voice 和 Dream 角色指令、工具使用示例、帮助、设置页与相关模块文档。CLI 模式从模型可见清单移除已迁移 Tool，legacy 模式保留对应旧提示和适配器。禁止同时提示模型使用两个入口。迁移期间检查用户覆盖配置，保留用户设置，不重写运行中 profile。
5. 用合成服务或已有离线检查逐项比较旧入口与 CLI 的返回、权限和事件。验证新增与卸载一个已有可选模块后，help 跟随变化，公共 Shell Schema 不变。列出迁移前后实际工具数及剩余名称。可见工具以最终模型请求为准，禁止只数 YAML。
6. 回切三个开关并重启隔离 profile，确认旧入口可用，事实、Daylog、日记和整理进度保持可读。回退不回放外部动作，不删除数据库。对缺少等价审批、回执或取消能力的动作保留原入口并明确标记未完成。未取得真实评测数据前保留 legacy 默认值。

**完成条件**：P0 每个条目都有落点、权限检查与执行证据，已迁移业务命令不再增加模型工具数。至少演示一组只读查询、一次受限写入、一次审批拒绝和一次模拟回执。拒绝时副作用为零。旧入口可回退，真实邮件、设备和 IM 均不产生外部动作。

## 检查命令和交付格式

在根目录执行。P0 先跑适用基线，后续每阶段重跑受影响部分，P6 汇总。使用项目支持的 Node 版本和现有依赖。模块脚本依赖未安装时记录具体缺项，避免改动与任务无关的依赖版本。

```sh
node --version
git status --short
git submodule status
npm test
npm run typecheck --prefix modules/pa-agentmsg
npm test --prefix modules/pa-agentmsg
npm run typecheck --prefix modules/pa-voice
npm test --prefix modules/pa-voice
npm run typecheck --prefix modules/pa-policy
npm test --prefix modules/pa-policy
npm run typecheck --prefix modules/pa-mem
npm test --prefix modules/pa-mem
npm run typecheck --prefix modules/pa-sense
npm test --prefix modules/pa-sense
npm run typecheck --prefix modules/pa-agenda
npm test --prefix modules/pa-agenda
npm run typecheck --prefix modules/pa-mail
npm test --prefix modules/pa-mail
npm run build
git diff --check
git -C modules/pa-mem diff --check
git -C modules/pa-voice diff --check
```

- P1 重点检查 agentmsg 的 dsh.test.ts 与 Voice 插件、委派检查。P2 重点检查根目录 shell 的 profile、login、setup 与 pa-policy。P3–P5 重点检查 memory、recall-guards、dream-guards、dream-tools、daylog、prestep、plugin 与根目录 dream。执行前确认检查使用隔离数据。不要新增 CI 或常驻测试程序。
- 新包必须实际进入发行装配并被类型检查覆盖。根目录 build 只构建部分模块，另在临时 profile 验证装配、插件加载与命令发现。涉及架构图时按 AGENTS.md 更新源并执行 `node scripts/arch/build.mjs`，核对生成差异，保留已有修改。
- 人工验收样例统一使用虚构项目“蓝桥录音板”。先写入“六月曾选 A”，再写入“七月因底噪改选 B”，另设同名不同项目和一条已遗忘的来源。问“现在用什么”“为什么放弃旧方案”“另一个项目也改了吗”。预期分别为 B、有时间和出处的底噪原因、证据不足。任何输出均不得恢复已遗忘内容。
- 报告逐阶段写明状态（完成、部分完成、未验证）、实际变更文件、可复现命令、观测结果、失败原因及回退操作。另附四张表：角色与命令授权、分支缓存与延迟、Recall 新旧对照、Dream 提交与恢复。只写聚合值和合成示例。明确哪些功能已实现但未切为默认，哪些仍需真实服务验证。
