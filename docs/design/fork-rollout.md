# OpenPA Fork 交付记录

## P0 基线
Node 25.8.1，DSH 0.2.2-rc.5。git status --short 见下方。四个 gitlink 保持原值。保留 heartbeat、journal、移动端及未跟踪设计稿。使用临时 HOME、PA_RUN、PA_DATA_DIR、PA_WORKSPACE、DSH_HOME 和 PA_ENV=/dev/null。沙箱内 login、Voice 遇 listen EPERM，允许本地监听后根 19、agentmsg 194、Voice 132、memory 98、policy 39、sense 30、agenda 21 项通过。pa-mail 类型检查 TS7016 缺 html-to-text 声明。原检查包括 barge-in flush、DSH pre-step user/inbox、dream_finish 翻页续读和两步整理。
~~~
 M .arch/dashboard.html
 M .arch/events.md
 M .arch/graph.json
 M .arch/ground_truth.md
 M .arch/open_items.md
 M .arch/records.json
 M arch/events.md
 M arch/graph.json
 M arch/manifest.yml
 M docs/architecture.md
 M docs/config.md
 M docs/design/mobile-edge.md
 M docs/modules/pa-agentmsg.md
 M docs/modules/pa-mem.md
 M docs/modules/pa-sense.md
 M modules/pa-agentmsg/packages/core/src/index.ts
 M modules/pa-agentmsg/packages/dsh/src/context.ts
 M modules/pa-agentmsg/packages/dsh/src/host.ts
 M modules/pa-agentmsg/packages/dsh/src/plugin.ts
 M modules/pa-agentmsg/packages/dsh/src/tools.ts
 m modules/pa-mem
 m modules/pa-remote
 M packages/shell/src/dream.ts
 M profile/cordis.patch.yml
 M scripts/arch/build.mjs
?? .arch/journal.md
?? docs/design/cognitive-symbiosis.md
?? docs/design/fork-implementation.md
?? docs/design/fork-infra.md
?? docs/design/fork-rollout.md
?? modules/pa-agentmsg/packages/dsh/src/heartbeat.ts
 ae12c96c7cf234d9aa2d784882858013f6251b65 modules/pa-imgateway (heads/main)
 ae8591bb0ba95d2b58ba152374e107b0e5370e07 modules/pa-mem (heads/main)
 7d9c3320473bbfea4cda765c3fc97b793ed29f12 modules/pa-remote (heads/main)
 829e01d1caafb8bb467c66d7b7b4c89565ff2efd modules/pa-voice (heads/main)
Entering 'modules/pa-imgateway'
Entering 'modules/pa-mem'
 M README.en.md
 M README.md
 M packages/core/src/dream-tools.ts
 M packages/core/src/memory.ts
 M packages/core/src/schema.ts
 M packages/core/src/types.ts
 M packages/dsh/src/dream.ts
 M packages/dsh/src/plugin.ts
Entering 'modules/pa-remote'
 M .arch/dashboard.html
 M .arch/graph.json
 M .arch/ground_truth.md
 M .arch/open_items.md
 M .arch/records.json
 M README.md
 M sidecar/internal/edge/server.go
 M sidecar/internal/relay/client.go
 M src/core/http.ts
 M src/core/pair-store.ts
 M src/core/service.ts
 M src/dsh/plugin.ts
 M worker/src/index.ts
 M worker/src/room.ts
 M worker/wrangler.toml
?? src/core/edge-source.ts
?? src/core/edge.ts
Entering 'modules/pa-voice'
~~~

## P1 部分完成
packages/fork、bin/pa.mjs、pa-agentmsg/dsh 的 voice.ts 和 plugin.ts。tsc -p packages/fork 及 agentmsg typecheck 通过。Voice 保留 pending、播放确认、话题与挂断，由 paFork 负责 turn/end 截断、独立生命周期与流式回调。pi-ai adapter.ts 只透传 sessionId，openai 与 openai-codex 都保留独立 ID。回退须同时还原 Voice 适配和 fork bundle、锁文件。

## P0.5 和 P2 部分完成
shell/src/{contracts,cli,channel,plugin}.ts、shell/cli/pa、pa-policy 的 approval.ts 与 plugin.ts、profile、agentmsg roleTask。临时 PA_RUN 下 node bin/pa.mjs setup 和 dump 识别 pa-fork，未开启 Voice 时有旧 patch 提示。独立 delivery 验证新增、未确认重试、确认后重启无提示、兄弟独立和移除。macOS 15.6.1 arm64，Asia/Shanghai，/bin/bash 3.2.57 与 /bin/zsh 5.9 非交互版本及管道一致。两个 isolation 探测均为 false。CLI Main 通过 DSH bash 启动器 exec 指定路径。Linux 受限执行需要 bwrap，探测失败保留 Info/Voice 原入口，召回与整理用旧路径。PA_TOOL_MODE=legacy 恢复。

## P3 部分完成
pa-mem core/src/query.ts、memory.ts、types.ts、providers/src/clients.ts 和 dsh/src/plugin.ts。npm test --prefix modules/pa-mem 98 通过。内存 SQLite 的蓝桥录音板 grep 命中 B 和底噪，history 返回 B、A 和 A 失效时间，另一项目独立，遗忘 ref 返回 null，limit 1 游标为 1。未配置向量的 smartgrep 返回 lexical/vector_unconfigured。notes、journal 不列入通用浏览。legacy 保留深搜和纠正。

## P4 部分完成
pa-mem/dsh 的 recall.ts、plugin.ts 和 patch。沿用收件箱组装与原话暂存。按父实例、轮次、消息 ID 合并，15 秒、6 步，交付只取本次返回的可见记录，舍弃自由摘要。开发集 tail40 为 573 个 seedFacts、40 题，stress 为 34 题。未运行真实推理比较。PA_RECALL_MODE=legacy 回退。

## P5 部分完成
shell/src/dream.ts、plugin.ts、bin/pa.mjs 和 pa-mem/dsh/src/dream.ts。复用 run.bind、预算、原始证据与 commitToolDream，进入 Fork 后失败不启动第二轮。node --test packages/shell/test/dream.test.ts 通过，使用脚本模型验证旧入口。PA_DREAM_MODE=legacy 回退，保留 checkpoint。

## P6 部分完成

业务分发集中在 packages/shell/src/cli.ts，工具参数、激活条件、审批和回执复用注册的 DSH Tool。shell/cli/pa 只发送 requestId、argv 和 stdin，通道按执行绑定。未将每个插件拆为独立 CLI 注册器。DSH 原生执行与 CLI 共用处理器。保留 bin/pa 的管理入口、Coding、Browser、send_message。后者依赖子会话管理和实时投递。pa-agentmsg 的 host.ts、context.ts、pa-ui 的 say.ts 与 Say.tsx、pa-mem 的 plugin.ts 读取服务端 paActions。保留 IM 排队与未知回执文本。为避免日记再进入整理，Daylog 省略 shell 原始命令和输出，业务动作保留名称、调用编号、成功状态和 IM 文本。普通 shell 输出在 Daylog 中无法全文续读。心跳压缩仍保守保留 shell 轮次。

### 角色与命令授权

实际入口由 profile 中的 agents.tools、agentmsg attach 的 scope.restrict、局部注册、每步 toolSet 和 cli.ts 的角色映射共同确定。原生工具受 DSH pre-execute、模块自己的审批及 post-execute 约束，CLI 逐个调用同一执行器。新增插件没有默认外发映射。

| 角色 | 旧名与 CLI 去向 | 执行与写入边界 | 证据 |
| --- | --- | --- | --- |
| Main | memory_deep_search → mem deep，memory_feedback → mem feedback，journal_read/write → journal read/write | 原纠正和别记，日记按宿主时间写入 | memory 旧检查、合成查询。未逐项比对写入 |
| Main、Info | source_list/search/read → sense list/search/read，surfacing_recent → sense recent，watch → watch | 受激活条件、订阅身份和信任检查约束 | sense、agentmsg 原检查 |
| Main、Info、Voice | open_topic/read_topic/update_card/send/raise → msg open/read/update/send/raise | 宿主绑定发送者和现状卡版本，Voice 限定本通话挂断操作 | 语音适配离线检查。跨角色实际投递未测 |
| Main | calendar、todo 同名，mail_search/read/draft/send → mail search/read/draft/send | 日程与待办存储，草稿，邮件照旧审批 | 合成 todo 成功，calendar 审批拒绝，邮件仅原测试 |
| Main | node/observe/service/script → node list/observe/service/script，pa_read → read，web_search → web search | 设备授权和 commandId，网页经策略检查 | 模拟 node 回执。无设备操作 |
| Main | im_send/voice_call → im send/voice call | 原网关和呼叫生命周期，未知结果不得重发 | 模拟 IM 回执，未实际发送 |
| Voice | 除消息外，保留允许的查询和委派。CLI 禁止 IM、外呼、日程写入、记忆纠正及邮件发送 | 旧 bash 不再复制给 Voice。无隔离后端时使用原生受限工具 | pending、打断恢复、交接验证 |
| Recall | mem ls/grep/smartgrep/read/history/related | 只读，跟踪 refs，拒绝创建下级分支 | SQLite 与控制流分开验证 |
| Dream | daylog_overview/turn/result、history_search → daylog overview/turn/result/search，memory_search/history → mem smartgrep/history，negatives、memory_propose、dream_note/finish → dream negatives/propose/note/finish | 仅本次 run.bind。source_*、journal_* 依 dreamExtraTools。日程只读 | 原整理处理器和事务验证 |
| Dream | surfacing_yesterday/mark、cards_review、card_close/retitle → dream surfacing yesterday/mark、dream card review/close/retitle | 仅限当前挂载的整理动作 | 旧脚本模型检查 |
| Coding、Browser | coding、browser、send_message 仍为原生入口 | preset、子会话和消息路由维持现状 | 构建与原检查，未运行浏览器 |

### 分支缓存与延迟

使用真实 DSH AgentLoop 与离线脚本适配器捕获请求。没有连接真实模型，故表中没有缓存命中率、真实延迟或阳性对照。对照重跑时固定模型、历史、顺序和合成输入，设置 PA_FORK_METRICS=1。缓存统计需分别汇总同模型和异模型。时间取 llm/stream 到首个文本增量和结束帧。

| 请求 | 模型 | 实际请求后缀 | 输入与缓存读取 tokens | 首字与总耗时 |
| --- | --- | --- | --- | --- |
| 冷启动 P1 | fake/demo | P1 | 未测 | 未测 |
| A1、B1 | 同上 | P1+A1、P1+B1 | 未测 | 未测 |
| A2、B2 | 同上 | 各自保留第 1、2 轮 | 未测 | 未测 |
| 父续推 P2 | 同上 | P1+P2 | 未测 | 未测 |
| 释放 A 后 B3 | 同上 | P1+B1+B2+B3 | 未测 | 未测 |

另测空 seed、取消单轮后继续。openVoiceBranch 合成通话打断后 A1 和 A2 各进入一次，收到 delta 与交接摘要，重复 end 只 join、leave、end、finish、done 各一次。未测真实音频与网络中断。DSH 最终请求的动态 todo 新增、改参 title、同定义重载、卸载分别产生 1、1、0、1 次通知，权限一直最后。通用变更检测比较名称、参数、输出和描述，未提供的业务语义变更无法推断。长连接分支独立保存内存基线，Main/Info 写入数据目录的 contracts.json 文件。重启与取消重试为组件验证，未覆盖进程崩溃时点。

### Recall 新旧对照

| 路径 | 证据命中、错人、过时、漏召回、误答 | P50/P95 | 模型调用与 tokens |
| --- | --- | --- | --- |
| 旧 planner | 无真实可比数据 | 未测 | 未测 |
| Fork | 无真实可比数据 | 未测 | 未测 |

本机未具备 Linux 受限后端，未跑 DSH 真模型开发集或 stress。inproc/run-eval.ts 的 core 路径无法证明经过 Fork。离线向量夹具覆盖 lexical、hybrid、有 instruct 的 hybrid 和 hybrid_rerank，重排失败保留候选。两次并发查询分别只带 A、B 前缀，文档无前缀。episodes 使用词法，向量只查已有事实索引。合成回调同批交付次数为 1、0，替换时旧批取消，新批空结果没有回退。能力缺失调用 legacy 一次。未做真实多轮语义检索或超时压力评测。

### Dream 提交与恢复

| 合成场景 | 新事实 | checkpoint | 旧流程调用 | 观察 |
| --- | --- | --- | --- | --- |
| 正常 finish | 1 | 有 | 0 | 错引拒绝，正确原话接受 |
| 同日再次调用及重建 runner | 无重复 | 保留 | 0 | driver 总计 1 次 |
| 未 finish | 0 | 无 | 0 | failed |
| 未 finish 且 blocked | 0 | 无 | 0 | failed，模拟预算中止 |
| 原有翻页及次夜续读 | 依旧测试 | 仅确认已返回页 | 0 | 测试通过 |
| 镜像写失败、主会话压缩后续读、真实夜间运行 | 未测 | 未测 | 未测 | 尚需故障注入与真机 |

前四项用临时 Daylog、SQLite 与 createNightlyDream 的 startFork、record 和真实提案处理器直接核验。未经过受限 Shell。原有 dream 测试核对同一事件重复发布、followups 只交 Info。

## 复查与回退

在根目录按 [执行规格](fork-implementation.md) 末尾依次运行命令。隔离环境用 mktemp -d 新目录作为 HOME，PA_ENV 指向空的临时常规文件，PA_RUN、PA_DATA_DIR、PA_WORKSPACE、DSH_HOME 分别指向其各自子目录。使用合成配置，避免启动生产通道。

- npm test 19，npm test --prefix modules/pa-{模块名} 分别为 agentmsg 194、voice 132、policy 39、mem 98、sense 30、agenda 21、mail 86、ui 33，共 652 项通过。基线 mail 86 也通过。根和 Voice 的套接字测试需本地监听权限。
- 同前缀 npm run typecheck 除 pa-mail 均通过。pa-mail 原命令仍有 TS7016。在临时目录安装模块声明的 @types/html-to-text@9.0.4，以临时 tsconfig 继承原配置并用 paths 指向 index.d.ts 后复核通过。未更改邮件依赖。
- npm run build、node scripts/arch/build.mjs、根及 pa-mem、pa-voice 的 git diff --check 通过。临时复制工作区包清单与锁文件，npm ci --ignore-scripts --offline --no-audit --no-fund 安装 866 包，两项 @pa-app 链接存在。
- 隔离的 node bin/pa.mjs setup、dump 和 dsh --profile pa --no-open 分别启动 cli/fork/fork 与 legacy/legacy/legacy，均观察到回环 Web 监听后终止。未连接外部模型。未经真实跨版本数据升级验证。
- DSH 本地执行器、脚本模型与合成业务工具验证 Zsh 5.9、含空格 Bash 3.2.57 路径、管道、结构化回执、拒绝退出 3 和拒绝零副作用。含 todo、calendar、node、im_send、bash 的合成工具集在 CLI 最终请求只见 shell，原生保留项在该夹具中未安装。未测全量角色的最终工具数，后台任务等待结束后通道会撤销，未验证后台长时间依赖 pa 的情况。未验证 Linux 隔离、跨通道攻击面、真实网络与写入边界，不宜启用生产默认。
- 三个开关分别改回 legacy 并重启即可恢复对应入口。保留数据库、Daylog、日记和进度镜像，无需重放操作。未发布、未推送、没有变更子模块指针。pa-mem 改动在子模块工作树内，交付时须同时保留。
