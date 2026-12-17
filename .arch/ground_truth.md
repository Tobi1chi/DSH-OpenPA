<!-- arch-grower：本文件由 .arch/records.json 生成，请勿手改；用 arch verify / open / rescope / legacy 等命令维护 -->
# 已验证现实事实与硬约束 (Ground Truth)

## 作用域 · global

- [GT-02] 每项 PA 能力做成独立仓库：通用 core（无厂商、无 DSH 代码）+ 可替换 providers + 薄 DSH 适配插件 + 验收/评测；插件之间零直接耦合，只经 DSH 扩展点接入，最后由发行 profile（cordis.patch.yml）组装。样板是 pa-mem；旧 packages/（@pa/* v1）只作参考实现 -> 架构约束：新能力不得写进单体包或硬编码进其他插件；一次只点亮一个最小闭环，模块在 DSH 下通过验收才算已实现；任何插件不得绕过 effect_policy 审批
  - 来源：~/Workspace/AI/pa-mem · 日期：2026-11-28
- [GT-03] 部署以 24 小时 Linux 主机为中心（可无 GUI，用 Xvfb + noVNC 提供虚拟屏幕与人工接管）；Mac 端与手机端只做轻入口，后期经 A2A 或 App 接入 -> 架构约束：核心运行时、记忆库与浏览器都优先面向无 GUI Linux 设计；不得把记忆库或主调度拆到端侧
  - 来源：docs/research/headless-browser-linux.md · 日期：2026-11-28
- [GT-06] 数据本地、推理上云：记忆库、当日日志、浏览器 user-data-dir、插件配置与审计都在单一可挂载数据卷里；LLM 推理用云端 API，只发送检索后裁剪的最小上下文 -> 架构约束：原始文件与记忆库不得整库上传；持久状态不得散落到宿主机其他路径，整套状态可原子备份与迁移
  - 来源：docs/architecture-overview.md · 日期：2026-11-28
- [GT-21] 设计优先级：产品令人惊艳、好用排第一，安全后续持续优化 -> 架构约束：方案从用户体验出发，给 agent 足够的上下文、工具和判断权；安全措施不得以削弱体验为默认
  - 来源：用户决定 2026-11-29 · 日期：2026-11-29
- [GT-22] 最后做一个总入口仓库：介绍、文档、INSTALL.md 和薄 dsh-bundle（只有依赖版本与 cordis.patch.yml），用户复制内容给自己的 agent 就能安装；测试期所有仓库保持 private，公开、发 npm、编译成 JS 后续处理 -> 架构约束：dsh-bundle 不放业务代码；各能力仍按 GT-02 独立成仓库
  - 来源：用户决定 2026-11-29 · 日期：2026-11-29
- [GT-29] v1 做三个场景加晨间记忆，并加入邮件收取薄版（后台客户端收信、唤醒、存草稿、确认后发送）：盯梢（web_watch 变化主动通知）、记得并跟进（到点带上下文主动来问）、网页代办与人工接管（验证码/登录失效交给用户，对外提交先审批） -> 架构约束：桌面伴侣、public 委托、文件/剪贴板 Connector 等推迟项不进 v1 实现，只保留接口位
  - 来源：用户决定 2026-11-29；docs/mvp.md · 日期：2026-11-29 · 取代：GT-05
- [GT-31] 第一步并行开发 8 条线：pa-agentmsg、pa-mail（用户现有邮箱 + 用户配置好的 PA 邮箱）、通道总线+飞书、微信 ClawBot、Telegram、企业微信、pa-voice（统一语音接口，全双工+委派）、pa-browser（先研究 agent 原生浏览器）；各由一个 session 负责，代码由 Codex 写，session 审查验收 -> 架构约束：放宽 GT-02 的“一次只点亮一个最小闭环”：开发可并行，但模块仍须在 DSH 下通过验收才算已实现；接口和规则见 docs/parallel-build.md；pa-watch 等浏览器研究结果再定；pa-agentmsg 是架构 session 按依赖加的，其余为用户点名
  - 来源：用户决定 2026-11-29 · 日期：2026-11-29 · 取代：GT-30
- [GT-51] 定位是和用户共生的系统，不是听吩咐的助理：核心是一个循环——感知（各来源静默收集）→ 理解用户当前状态 → 判断要不要出现、何时、用什么方式 → 看用户反应 → 调整；分工上记住、跟进、盯着、消化归系统，判断、品味、人际归用户；仍保留活人感：自然口吻、连续人格、情感温度 -> 架构约束：大部分时间安静，出现必须有理由且时机和方式合适；主交互不得退化为客服腔或八股汇报；成功看两者合起来的效果（漏掉的承诺数、出现时有用还是添乱、用户主观负担），不只看单项准确率；可逆、非高危范围允许小错，不可逆动作与宿主机边界零容错
  - 来源：用户决定 2026-12-02 · 日期：2026-12-02 · 取代：GT-04
- [GT-53] 直接基于 DeepSeek Harness（@deepseek-ai/dsh，Node≥24.9 ESM + Cordis）扩展；DSH 已有的一律复用：agent loop、提示组装与缓存、会话历史、时间注入、压缩、重试、人设、LLM providers、子 agent、dsh-schedule、bash 与沙箱、dsh-tool-web、dsh-user-approval、输出截断、token 统计、DSH Web App -> 架构约束：不得修改 DSH 上游源码，也不得自建上述能力；PA 只做 DSH 没有的部分（长期记忆与 Dreaming、晨间记忆与纠正、非 LLM 的 web_watch、效果分级策略、agent-browser 工具、飞书通道与审批应答；注意力筛选后期再做，见 GT-20），全部以插件挂载并遵守 ctx.effect 资源清理
  - 来源：docs/research/dsh-architecture.md；docs/research/dsh-plugin-api.md；用户决定 2026-12-02 · 日期：2026-12-02 · 取代：GT-01
- [GT-54] 口吻不写死：主 PA 的人设由 profile 里的 persona 提示词决定，用户可自定义；系统只提供默认人设 -> 架构约束：代码和其他节点不得假设固定口吻；语气、称呼、主动出现时的说法都放在 persona 提示词里
  - 来源：待办项 OI-19 · 日期：2026-12-02
- [GT-59] 用户 2026-12-02 把开发全部交给代理，按建议默认：MVP 范围是共生闭环——感知（聊天、邮件、日程，眼镜不等）→ 你的状态（现状卡）→ 注意力中枢 → 出现（IM、晨报）→ 反应回路（先只记录）→ 夜间消化；网页代办、盯梢作为已有能力保留 -> 架构约束：MVP 验收是用户自用一周；不为 MVP 新做眼镜、语音通道
  - 来源：待办项 OI-20 · 日期：2026-12-02
- [GT-62] 2026-12-02 共生系统新版部署到 live（<host> 上的 live 目录），开始一周自用验收（OI-18）。主 PA、注意力中枢、夜间整理都用 deepseek-flash（主 PA 用户选默认，不用 terra）；猫娘口吻放在 run/persona.md；部署前数据备份在 bak/live-run-20261202.tgz；当时邮箱未配置、无 IM 通道，只走网页 -> 架构约束：自用期间不改 live .env；主 PA 换模型要用户点头；接入邮箱等账号由用户自己完成
  - 来源：2026-12-02 部署记录 · 日期：2026-12-02

## 作用域 · dsh_core

- [GT-07] LLM 通道分 privacy 与 public 两套 endpoint + api_key，经 llm-pi-ai providers 配置；主调用只走 privacy 端点（可是官方 API，也可换成零留存/私有端点），public 只给脱敏后的子任务用（public_worker，v1 关闭） -> 架构约束：不得把未脱敏的用户上下文发往 public 端点；privacy 端点保持标准 API 协议，不绑定特定推理框架
  - 来源：docs/research/dsh-architecture.md · 日期：2026-11-28

## 作用域 · dsh_core, pa_imgateway, 注意力

- [GT-08] DSH profile 可无 UI 常驻，插件用 ctx.agents.resume/create + agent.followup 主动发起 turn，会话跨重启恢复 -> 架构约束：DSH agent loop 是唯一主循环；固定启动 cwd；用 tools.restrict 只暴露需要的工具
  - 来源：docs/research/dsh-plugin-api.md（spike 实测） · 日期：2026-11-28

## 作用域 · 注意力

- [GT-09] 提醒与跟进交给 dsh-schedule（宿主级持久化、跨会话投递、at/every/cron/rrule、自带管理页）；web_watch 由 PA 自有的非 LLM 轮询器执行 -> 架构约束：不自建提醒存储；web_watch 每次检查不得调用 LLM，降噪在唤醒会话之前完成
  - 来源：docs/mvp.md · 日期：2026-11-28

## 作用域 · effect_policy, pa_browser

- [GT-10] 安全边界按沙箱内外划分：沙箱内操作免审；PA 工具都声明 effect，external_write 与 bash 中的网络写入由 pre-execute 返回 ask，经 dsh-user-approval 审批（Web UI 与飞书应答，轮内等 30 分钟，超时拒绝）；事件与记忆带 provenance；浏览器用独立 profile -> 架构约束：触及宿主机或外部不可逆动作必须审批，fail-closed；不得绕过 dsh-sandbox-local；审批等待期间会话被占用是已知取舍
  - 来源：docs/mvp.md · 日期：2026-11-28

## 作用域 · 交互, pa_imgateway

- [GT-11] 交互面：桌面用 DSH Web App（会话、审批、定时任务）；离桌用飞书通道，负责主动推送、入站消息转会话 followup、作为审批应答方；首次启动有 Day-0 引导（配置端点、绑定飞书、选人设、浏览器登录态）；后台事件办完即发自然短消息，高危动作附审批卡片 -> 架构约束：通知与审批走统一事件接口，不耦合特定 IM SDK；飞书只做通道，消息与审批语义落在 DSH 会话与审批钩子上；不自建聊天页与 CLI
  - 来源：docs/user-journeys.md · 日期：2026-11-28

## 作用域 · pa_browser

- [GT-13] 浏览器底座：Xvfb + fluxbox + 常驻 Headed Chrome（CDP，持久 user-data-dir，启动前清 Singleton 锁）+ x11vnc/noVNC；上层用 vercel-labs/agent-browser（CLI/MCP，无内置 LLM 循环） -> 架构约束：不得采用自带 LLM 循环、会绕过 privacy 通道的浏览器框架作主控；常规 API 收敛到 bash/CLI，不单独造轮子
  - 来源：docs/research/headless-browser-linux.md · 日期：2026-11-28
- [GT-35] 浏览器第一版：Linux 上常驻普通官方 Chrome，登录凭证由用户手动登录，PA 办除付款以外的一切事；普通 Chrome 行不通再修改（包括考虑指纹浏览器） -> 架构约束：任何会花钱的一步都停下交给用户；第一版不改指纹、不自动过验证码，不做逐步确认；登录哪些账号由用户决定，取代 GT-10 中浏览器部分的限制；不用自带 LLM 循环的框架作主控仍有效；范围见 docs/pa-browser.md
  - 来源：用户决定 2026-11-29 · 日期：2026-11-29 · 取代：GT-32
- [GT-38] 浏览器不做常驻助理，包装成工具给主PA：每调一次开一个浏览器子 agent，可并行 -> 架构约束：用 DSH 自带子 agent，固定浏览器预设只给 browser 工具；GT-24 的每个 agent 一个会话只对常驻助理成立；做法见 docs/pa-browser.md §3
  - 来源：用户决定 2026-11-30 · 日期：2026-11-30

## 作用域 · pa_memory

- [GT-15] 上下文四层：Harness 环境提示 → Agent 人设 → DSH 运行时上下文 → 用户输入；pa-mem 在 agent/pre-step 同步检索，只有命中才在尾部追加带 <pa-memory-recall> 标记的 user-role 块，未命中零追加 -> 架构约束：不得把动态记忆或当前时间写进 system；不得强迫每轮 tool_call 或破坏 tool_call/tool_result 配对；写日志与 Dreaming 时必须滤掉召回块，防止回声
  - 来源：~/Workspace/AI/pa-mem/packages/dsh/src/prestep.ts · 日期：2026-11-28
- [GT-16] 检索四段式：短句/闲聊 0ms 门控 → 2 层实体目录（≤400 静态核心按字典序固定在 system 末尾吃前缀缓存，长尾只放 user 侧）喂 qwen3.8-flash（关思考）规划多方向或拒答 → text-embedding-v4 + FTS5 + 1 跳实体并行召回 → 分方向 qwen3-rerank 融合；拒答时确定性锚点兜底。模型经 providers 可换 -> 架构约束：提示词只写抽象规则，不得点名评测数据的实体或原句（leak-guard 全绿）；不做多层动态树下钻；默认召回 0 工具调用，memory_deep_search 只在漏召回时用；远端调用带超时与降级；external 来源不得覆盖 user/system 事实
  - 来源：~/Workspace/AI/pa-mem/packages/core/src/memory.ts；packages/providers/src/clients.ts · 日期：2026-11-28
- [GT-18] 评测独立为 pa-mem-bench。2026-11-28：H1/H2 agent 级 100 题 pa 90 / prime 87 / mnemon 81；S2 写入链路 10/10、9/9 且 0 条错误入库；工作噪声 K=0→239 时 22→19（dsh-world 200 轮窗口 23→13）；不经 agent 时 v3 547/600、H1 133/138、H2 74/90。短板：MemBench 90 vs mnemon 120（修复前代码）、planner 拒答过多、单轮 p50 9.0s vs prime 6.2s -> 架构约束：v3 只作开发集；不得按 H1–H4、S2、H3、MemBench 的失败用例改 src，这些集合公开后只作验证集，新盲测须重新生成人设；agent 级评测必须走 bench/sandbox.mjs
  - 来源：~/Workspace/AI/pa-mem-bench/reports/runs；docs/eval-notes.zh.md · 日期：2026-11-28
- [GT-57] 当天日志记主会话的全量原始上下文；原始日志默认保留 365 天（maxMB 200 兜底），原文是真相，记忆只存一句话事实和出处 -> 架构约束：Dreaming 用进度位置避免重复处理；不得把原文抄进记忆。当前 live 版本不再保留，也不赶上线期限，等共生系统大改后再上线
  - 来源：用户决定 2026-12-02 · 日期：2026-12-02 · 取代：GT-45

## 作用域 · pa_policy, effect_policy

- [GT-19] 外部内容（网页、搜索、盯梢、浏览器正文、他人发来的 IM 消息）经受审查的读工具 pa_read 与共用校验库进入上下文；防注入校验各项（隐藏内容清洗、检测强度、命中处理、网址限制、读后收紧）全部由配置文件控制，提供 off / relaxed / standard / strict 预设并允许逐项覆盖，默认 relaxed -> 架构约束：安全强度由用户在 cordis.patch.yml 中选择，代码里不得写死最严档；各档位行为须有测试覆盖；审计在任何档位都保留
  - 来源：用户决定 2026-11-28 · 日期：2026-11-28

## 作用域 · pa_agentmsg, dsh_core

- [GT-23] PA 是多 agent 配合的框架，交互机制 pa-agentmsg 支持三种方式：A to B 会话（指定发信/收信 agent）、发布 topic 并在相关内容下互动、事件唤醒 agent -> 架构约束：独立仓库 pa-agentmsg；其他模块只经 Cordis 服务使用它，没装时仍能单独工作；临时委派继续用 DSH subagent
  - 来源：用户决定 2026-11-29；docs/pa-agentmsg.md · 日期：2026-11-29
- [GT-24] 每个 agent 只有一个会话，所有 topic 共用，飞书和网页是同一个主 PA；每晚 Dreaming 之后换新的上下文 -> 架构约束：没结束的现状卡必须带入新上下文；Dreaming 没成功当晚不换；长活交后台 subagent，不占住会话
  - 来源：用户决定 2026-11-29；docs/pa-agentmsg.md · 日期：2026-11-29

## 作用域 · dsh_core, pa_memory

- [GT-25] 没自动召回不等于没有：用户模糊提到以前的事而 PA 想不起来时，带候选或问一句“昨天说的哪个来着”，拿到线索再 recall -> 架构约束：不得直接说不知道就停住；找过仍没有才如实说没找到，不编造
  - 来源：用户决定 2026-11-29 · 日期：2026-11-29

## 作用域 · agent_info

- [GT-26] 通知聚合由单独的信息聚合 agent 负责，信息的重要程度判断和归类由它决定，不由代码规则决定 -> 架构约束：代码只守边界（用户规则、打扰上限、原文不丢、出错兜底）
  - 来源：用户决定 2026-11-29 · 日期：2026-11-29
- [GT-27] 邮件以后台无界面邮件客户端接入：PA 登录用户的多个邮箱收信并唤醒信息聚合 agent，首批 Gmail、QQ 邮箱、163 邮箱；不自建邮箱服务器 -> 架构约束：收信、存草稿、确认后发送，不改用户邮件的已读状态、不删用户邮件；密码和授权码由用户填在 PA 机器本地；登录细节未实测，见 docs/pa-mail.md
  - 来源：用户决定 2026-11-29 · 日期：2026-11-29
- [GT-61] 用户决定：注意力中枢只按一条标准判断——信息对用户有用就告诉用户（急的现在说，不急的进晨报），没用就略过；不按广告、通知等类型一刀切 -> 架构约束：不写死按类型的过滤规则；用户自己定的规则优先
  - 来源：2026-12-02 用户回复：直接改成觉得信息对我有用就告诉我 · 日期：2026-12-02 · 取代：GT-60

## 作用域 · pa_imgateway

- [GT-28] 邮件不作为和 PA 聊天的入口；聊天入口候选前三为飞书、微信 ClawBot、Telegram，PA 独立邮箱只作为 PA 自有账号 -> 架构约束：平台分数是 Codex 判断，见 docs/research/connectors/report.md；第一批接哪些聊天平台除飞书外未定
  - 来源：用户决定 2026-11-29 · 日期：2026-11-29

## 作用域 · voice_gateway

- [GT-33] 语音做统一接口，目标是全双工交互的委派式系统：实时语音模型负责听说和打断，任务交给后面的 PA，做的同时能继续聊 -> 架构约束：语音厂商、音频来源、后端委派都可换；先接口和假厂商，不花钱调真模型
  - 来源：用户决定 2026-11-29 · 日期：2026-11-29

## 作用域 · 交互, pa_imgateway, pa_agentmsg

- [GT-34] 用户 2026-11-29 真机看过后定：机器人单聊送达；同一件事引用该事的首条消息；审批卡用详细样式（收件人、主题、正文 + 同意/不同意按钮）。入站：装了 pa-agentmsg 走 userMessage，没装转主会话 followup（已按共用说明 §6 实现，用户未单独表态）。引用首条待联调时真机复看。 -> 架构约束：飞书默认机器人单聊、引用首条、详细审批卡，三项都保留为配置；入站有 pa-agentmsg 时走它，GT-11 的 followup 只作没装时的退路
  - 来源：待办项 OI-10 · 日期：2026-11-29
- [GT-42] 往 IM 发消息包装为工具，主PA 运行不等于往 IM 频道发内容 -> 架构约束：正文不自动转发到 IM；工具只给主PA；审批卡、正在输入、出错提示仍由代码发；参数与细节为默认，见 docs/pa-im.md
  - 来源：用户决定 2026-11-30 · 日期：2026-11-30

## 作用域 · pa_agentmsg

- [GT-37] pa-agentmsg 的消息格式不固定，用户可以自己改，不加硬门限；助理卡住时 raise，语义等同异常 throw：抛给派活的调用者，没接住就沿调用链往上冒 -> 架构约束：消息类型、状态、字段由配置决定，格式对不上时照送并提醒；raise 抛出即结束那条 request，不挂起等待；冒到链顶要送到用户，不能无声消失；具体做法见 docs/pa-agentmsg.md §10，待用户复核
  - 来源：用户决定 2026-11-30 · 日期：2026-11-30 · 取代：GT-36

## 作用域 · pa_memory, agent_dream

- [GT-46] 存储仍是单文件 node:sqlite（facts + 实体 + 标签 + FTS5 + 向量）；夜间整理改为每晚新开的 dream 预设子助理，用工具读日志、记忆、日程和外部来源，模型只提交操作，由代码闸门决定落库；新增 fact_evidence（多出处）、negatives（别记）、dream_notes 三张表 -> 架构约束：整理只在夜里跑，对话路径上不重建长期库；不引原生扩展；冲突与纠正闭合 invalid_at，不物理删除；出处必须是本次会话工具真正返回过的内容；失败退回旧两步流程，保证不比现在差
  - 来源：用户决定 2026-12-02 · 日期：2026-12-02 · 取代：GT-14

## 作用域 · agent_dream, pa_memory

- [GT-47] 记忆默认对用户隐藏，主 PA 必须知道自己昨晚记住了什么（上下文里的【昨晚记住的】段，带编号和日期）；晨报 08:00 由主 PA 用自己口吻写，合并日程、待看和一两件昨晚想到的，最多问一件；纠正走主 PA 的 memory_feedback，“别记”另存否定记录 -> 架构约束：不得给用户平铺记忆清单或管理界面；dream.done 不进主 PA 收件箱；不得把纠正变成测试用例
  - 来源：用户决定 2026-12-02 · 日期：2026-12-02 · 取代：GT-17

## 作用域 · agent_dream

- [GT-49] 其他来源（如 OpenRayneo 全天智记、邮件）由各自项目暴露成工具，整理助理调用即可；pa-mem 只在 dream 预设里列出开放哪些工具 -> 架构约束：pa-mem 不为外部来源设计同步、说话人换算等内部机制；加新来源只改开放工具清单，不改 pa-mem
  - 来源：用户决定 2026-12-02 · 日期：2026-12-02
- [GT-50] 日程库是安排时间和标题的真相：过去的日程不自动清理，calendar list 可按任意起止时间查；待办勾完保留并带完成时间；只有删除日程是硬删 -> 架构约束：整理不重复记日程已有的时间标题，只记日程放不下的原因和结果；回看历史安排去日程库查。删除日程不留取消痕迹是已知缺口，等真有需要再改成标记取消
  - 来源：~/Workspace/AI/pa-agenda/packages/core/src/index.ts；~/Workspace/AI/pa-agenda/packages/dsh/src/tools.ts · 日期：2026-12-02
- [GT-56] 夜间整理不设花费预算（用户：不限或单次 10 美元以内都可以）：token 上限默认 0 即不限，只留 30 分钟超时和 80 步作为防失控；旧两步兜底也不设花费上限 -> 架构约束：不得为省钱再加紧预算；超时和步数可用 PA_DREAM_TIMEOUT_MS / PA_DREAM_MAX_STEPS 调整，真要设上限时单次按约 10 美元折算 PA_DREAM_TOKEN_BUDGET
  - 来源：用户决定 2026-12-02；pa-app/packages/shell/src/dream.ts；pa-mem/packages/dsh/src/dream.ts · 日期：2026-12-02

## 作用域 · 交互, 注意力, agent_info

- [GT-52] 主动出现分两条路：用户交代过的（提醒、盯梢命中、代办结果、人工接管、审批）直接送达；系统自己收集到的（承诺、截止、约定、可能相关的事）一律经注意力中枢决定是否、何时、以什么方式出现。注意力中枢是核心，不再移出 MVP。系统自己留意的事用 PA 自有的提醒挂着，不写进用户日程，用户一句“加进日程”才转成真日程 -> 架构约束：不得对交代过的消息做重要性判断、限流、延后或丢弃；系统收集的事不得静默写入用户日程；外部内容自称紧急不算依据；每天主动打扰有上限，超出并入晨报
  - 来源：用户决定 2026-12-02 · 日期：2026-12-02 · 取代：GT-20

## 作用域 · pa_agentmsg, agent_info

- [GT-55] 你在跟的事复用 pa-agentmsg 现状卡，不新建近况层；容量不是问题（每卡约一两百 token，100 件也只占 500k 上下文的约 6%，且每天刷新），所有在跟的卡都带进主 PA -> 架构约束：卡的负责人只能是 agent，你的承诺由注意力中枢负责；你的承诺到期复查时，没有完成或取消的证据不得关卡；“已知道什么”和“此刻在干嘛”不另存，用时现查
  - 来源：~/Workspace/AI/pa-agentmsg/packages/core/src/index.ts（updateCard、limitTopic、topicMaxAgeMs=7 天）；用户决定 2026-12-02 · 日期：2026-12-02

## 作用域 · pa_sense, agent_info, agent_dream

- [GT-58] MVP 先不等眼镜，但感知来源要像 pa-imgateway 一样先做好连接器接口：通用契约 + 网关 + 契约测试，以后加来源只需写一个连接器 -> 架构约束：整理助理和注意力中枢只用 source_list / source_search / source_read 这套通用工具和 sense.* 事件，不为单个来源写专用逻辑；连接器不得提供写操作；来源的内部机制（如眼镜的说话人、同步）留在连接器里
  - 来源：用户决定 2026-12-02；参照 ~/Workspace/AI/pa-imgateway/gateway（ChannelAdapter、conformance） · 日期：2026-12-02

## 作用域 · mobile_app

- [GT-63] pa-mobile 已有 Android 21 屏基线，2026-12-10 产品设计扩至 26 屏。App 的能力、UX 和实现合同在 pa-mobile 自有架构中维护。 -> 架构约束：主机数据分别由主 PA、手机 adapter 和所属插件持有。移动端浏览器接管、记忆管理及采集按配对身份接入，具体流程和验收见手机端架构。
  - 来源：pa-mobile/docs/ux/mobile-contracts.md · 日期：2026-12-10

## 作用域 · pa_sense, pa_agentmsg, agent_main

- [GT-64] 心跳展示已启用感知来源的当前状态和变化摘要，重复切换聚合，主 PA 自主查明细。 -> 架构约束：用只读连接器报告观测，沿用 source_list、source_search、source_read。原始观测和订阅备注各自标明来源，避免把模型推断写成用户事实。
  - 来源：docs/architecture.md#空闲心跳与事件订阅 · 日期：2026-12-13

## 作用域 · pa_agentmsg, agent_main, agent_info

- [GT-65] 注意力中枢负责常规外部消息筛选。主 PA 可以通过统一 watch 显式订阅感知事件，先实现结构化匹配，语义条件留作二期。 -> 架构约束：结构化条件在心跳聚合前逐条匹配，命中只唤醒订阅者，延续定时、话题、列举和取消能力。主 PA 决定是否联系用户。注意力中枢仍按 GT-26 判断常规信息的重要性，不直接发消息给用户或对外写入。
  - 来源：docs/modules/pa-agentmsg.md#结构化订阅 · 日期：2026-12-13 · 取代：GT-41

## 作用域 · pa_remote, pa_sense, pa_agentmsg, mobile_app

- [GT-66] PA-Mobile 是交互终端、感知执行节点和设备网关。一期 Android 原生模块支持 PA 编写和管理持久化 JS，允许授权联网及专属空间内的文件、目录和 SQLite。 -> 架构约束：watch 统一事件、定时与动作，原有提醒兼容。手机本地执行、上报状态和唤醒分开。复用 pa-remote 配对通道，pa-sense 为心跳提供带时间的状态与摘要，实体推断注明来源。
  - 来源：docs/design/mobile-edge.md · 日期：2026-12-13

## 作用域 · pa_journal, agent_main, pa_memory, agent_dream, pa_agentmsg

- [GT-67] 主 PA 与 Dreaming 共享同一身份，均可读写自己的当日日记。其他子会话对 pa-mem 保持只读。 -> 架构约束：在 pa-mem 的 SQLite 库里单列 journal_entries，按日期读取、按条追加。staging_notes 仍只接收主会话中的用户原话。memory_feedback 仅供主 PA 即时纠正。Dreaming 对长期事实的写入仍须通过 memory_propose 和原始证据检查，日记里的推测不能直接成为用户事实。
  - 来源：.arch/journal.md#当日日记 · 日期：2026-12-14 · 取代：GT-48

## 作用域 · pa_journal, pa_agentmsg, agent_main

- [GT-68] 主 PA 随时可写日记，空闲心跳提供回顾机会。没有值得记录的变化时允许静默。 -> 架构约束：在后续模型回放中整轮移出正常结束的纯静默心跳或仅成功读写日记的心跳，保留原始日志。混入用户或订阅事件、有其他动作、失败或待取结果时保留上下文。保持稳定前缀、感知摘要、记忆检索和正常心跳频率。
  - 来源：.arch/journal.md#心跳与活跃上下文 · 日期：2026-12-14

## 作用域 · pa_journal, pa_memory, agent_dream, pa_shell, pa_agentmsg, agent_main

- [GT-69] 夜间回顾延续 PA 自己的思考，次日结合新观测重新判断。 -> 架构约束：Dreaming 对照日记、原始日志和前次回顾，在 DreamNote.reflection 中按需记录第一人称思考。沿用 dream.done，在主会话重建时单列「昨天的思考」。兼容缺少该字段的记录。回顾不产生用户事实、授权或提醒，跟进仍走 dream.followups。无需新增 Agent 或定时任务。
  - 来源：.arch/journal.md#跨天回顾 · 日期：2026-12-14

## 已被取代（focus / export-task 默认不展示）

- [GT-01] 直接基于 DeepSeek Harness（@deepseek-ai/dsh，Node≥24.9 ESM + Cordis）扩展；DSH 已有的一律复用：agent loop、提示组装与缓存、会话历史、时间注入、压缩、重试、人设、LLM providers、子 agent、dsh-schedule、bash 与沙箱、dsh-tool-web、dsh-user-approval、输出截断、token 统计、DSH Web App -> 架构约束：不得修改 DSH 上游源码，也不得自建上述能力；PA 只做 DSH 没有的部分（长期记忆与 Dreaming、晨间记忆与纠正、非 LLM 的 web_watch、效果分级策略、agent-browser 工具、飞书通道与审批应答；注意力筛选后期再做，见 GT-20），全部以插件挂载并遵守 ctx.effect 资源清理
  - 作用域：global · 由 GT-53 取代
- [GT-04] 产品核心是“活人感”：自然口吻、连续人格、适度主动与情感温度；可逆、非高危范围内允许小错 -> 架构约束：主交互不得退化为客服腔或八股汇报；表达与沙箱试错从宽，不可逆动作与宿主机边界零容错
  - 作用域：global · 由 GT-51 取代
- [GT-05] v1 只做三个场景加晨间记忆：盯梢（web_watch 变化主动通知）、记得并跟进（到点带上下文主动来问）、网页代办与人工接管（验证码/登录失效交给用户，对外提交先审批） -> 架构约束：桌面伴侣、public 委托、邮件/文件/剪贴板 Connector 等推迟项不进 v1 实现，只保留接口位
  - 作用域：global · 由 GT-29 取代
- [GT-12] 注意力预算：同类主动消息 10 分钟内合并，每小时默认最多 6 条，23:00–08:00 只积压不推送（审批卡片可例外），记录用户对主动消息的回复/采纳/忽略 -> 架构约束：所有主动消息都先过注意力预算；超预算合并而不是丢弃
  - 作用域：交互 · 由 GT-20 取代
- [GT-14] 存储与生命周期：单文件 node:sqlite（facts + fact_entities + fact_tags + FTS5 trigram + float32 BLOB 向量），召回做 1 跳实体扩展；短期层是 staging 便签加当日 JSONL 日志；夜间由 pa-mem-dream 按 store 跑两段式 Dreaming（局部 Top-K 对齐，不全库喂 prompt），完成后清空 staging -> 架构约束：对话路径上不重建长期库，Dreaming 由外部定时器触发；不引原生扩展；高频泛化属性只作 tag，不参与实体扩展；冲突与纠正闭合 invalid_at，不物理删除
  - 作用域：pa_memory, agent_dream · 由 GT-46 取代
- [GT-17] 晨间记忆：每晚 Dreaming 后生成 ≤5 条编号的新记忆摘要，起床时间（默认 08:30）推送；用户回复纠正即闭合 invalid_at 或写入 trust=user 的更正；当晚无新记忆不推送 -> 架构约束：摘要必须保留 fact_id 映射以支持按编号纠正；纠正不物理删除
  - 作用域：agent_dream, pa_memory · 由 GT-47 取代
- [GT-20] 主动消息按“用户是否交代过”分两条路：交代过的（提醒、盯梢命中、代办结果、人工接管、审批）直接送达，不经过注意力筛选；未交代的（猜你感兴趣、被动通知、PA 推测的待办）才经过 pa_attention，默认只进摘要。pa_attention 移出 MVP；MVP 中 PA 推测的待办先在晨间摘要里询问，用户同意后按交代过的处理。用户说“以后这类直接告诉我”即转为交代过的，说“别再给我看”即屏蔽该类 -> 架构约束：不得再对用户交代过的消息做重要性判断、限流、延后或丢弃；夜间是否送达由任务创建时的设置决定，重复变动由 pa-watch 自行去重。未交代的信息要立即推送，只限于直接影响用户已有安排且来得及处理；外部内容自称紧急不算依据
  - 作用域：交互, 注意力, agent_info · 由 GT-52 取代
- [GT-30] 模块可并行开发：pa-agentmsg、pa-mail、pa-watch、pa-browser 各由一个 session 负责，代码由 Codex 写，session 审查和验收；模块间只经 paAgentmsg 服务 -> 架构约束：放宽 GT-02 的“一次只点亮一个最小闭环”：开发可并行，但模块仍须在 DSH 下通过验收才算已实现；接口和规则见 docs/parallel-build.md
  - 作用域：global · 由 GT-31 取代
- [GT-32] 不能接入的平台用浏览器自动化：希望用上用户自己的 cookie 和登录态，CLI 低频抓取，或委派子 agent 在浏览器里盯内容、办事；先研究现有 agent 原生浏览器再开发 -> 架构约束：GT-10、GT-13 的独立 profile 改为待研究后由用户选择；访问频率要低；不用自带 LLM 循环的框架作主控仍有效
  - 作用域：pa_browser · 由 GT-35 取代
- [GT-36] pa-agentmsg 的消息格式不固定，用户可以自己改，不加硬门限；助理接活后卡住了，可以把事 raise 回另一个助理 -> 架构约束：消息类型、状态、字段由配置决定，默认值可改可删可加；格式对不上时照送并提醒，只有没法执行的才退回；具体做法见 docs/pa-agentmsg.md §10，待用户复核
  - 作用域：pa_agentmsg · 由 GT-37 取代
- [GT-39] 信息聚合不做常驻助理，包装成工具；常驻的只剩主PA -> 架构约束：重要程度仍由信息聚合子 agent 判断（GT-26）；事件触发的不叫醒主PA，除非有话要说；做法见 docs/pa-agentmsg.md §11，待用户复核
  - 作用域：pa_agentmsg · 由 GT-40 取代
- [GT-40] 信息聚合的形态待定：用户提过包装成工具，随即表示没想充分，收回 GT-39 -> 架构约束：在用户定下之前不按任何一种形态开发；GT-26（重要程度不由代码规则判断）仍有效
  - 作用域：pa_agentmsg · 由 GT-41 取代
- [GT-41] 信息聚合当作主PA 前面的缓冲 agent：外部事件先进它，只有要说的才进主PA 上下文 -> 架构约束：它不能直接对用户说话，也不能对外写；重要程度仍由它判断（GT-26）；具体做法（常驻、待看卡、订阅例外）为默认，见 docs/pa-agentmsg.md §11
  - 作用域：pa_agentmsg, agent_info · 由 GT-65 取代
- [GT-43] 子 agent（含信息聚合、浏览器）用 pa-mem 只读：查向量库和当日缓存区；向量库由 Dreaming 每日更新 -> 架构约束：当日缓存区只由主会话里用户的原话写入；子 agent 不写、没有 memory_feedback；memory_feedback 是主PA 专用的即时改动例外
  - 作用域：pa_memory, pa_agentmsg · 由 GT-48 取代
- [GT-44] 当天日志记主会话的全量原始上下文，Dreaming 每天读取、处理、写入；日志默认保留三天，按 ring buffer 方式可配 -> 架构约束：Dreaming 用进度位置避免重复处理；喂给模型时再挑选（你的话和 PA 对你说的话为主，外部内容标明来源）；提取规则不变，PA 的话只当上下文；细节为默认
  - 作用域：pa_memory · 由 GT-45 取代
- [GT-45] 当天日志记主会话的全量原始上下文；原始日志默认保留 365 天（maxMB 200 兜底），原文是真相，记忆只存一句话事实和出处 -> 架构约束：Dreaming 用进度位置避免重复处理；不得把原文抄进记忆；live 上线须在旧 3 天保留删掉 12-01 日志前（12-04 零点）完成
  - 作用域：pa_memory · 由 GT-57 取代
- [GT-48] 子 agent（信息聚合、浏览器等）用 pa-mem 只读；唯一例外是 dream 整理子助理，它只能经 memory_propose 过代码闸门写入 -> 架构约束：当日缓存区只由主会话里用户的原话写入；其他子 agent 不写、没有 memory_feedback；memory_feedback 仍是主 PA 专用的即时改动
  - 作用域：pa_memory, pa_agentmsg · 由 GT-67 取代
- [GT-60] 用户决定：广告和促销不一刀切挡掉，注意力中枢判断内容对用户有帮助就可以说（进晨报或直接说），否则略过 -> 架构约束：不写死广告过滤规则；仍由注意力中枢按内容价值判断，用户自己定的规则优先
  - 作用域：agent_info · 由 GT-61 取代
