# 上下文、Fork 与记忆

**Implemented** · Main 与后台分支可以在独立会话中并行推理、按任务灵活选用不同模型。OpenPA 精细编排请求内容、工具视图与生命周期，配合模型服务商的前缀缓存能力实现高效运转。排查上下文问题时，可依次对照四个清晰层次：**持久记录、本次投影历史、模型实际收到的请求、服务商缓存统计**。

按需直达：[分支如何取上下文](#分支如何取上下文) · [多模型上下文轨](#多模型上下文轨) · [并行召回节奏](#什么时候等召回) · [跨过一次换日](#跨过一次换日) · [长输出 Inline / Spill](delegation.md#inline--spill)。

## 一次请求怎样装配

以发行版 Main 的一次标准模型循环为例，请求按以下三个阶段依次装配：

| 阶段 | 负责模块与动作 | 排查要点 |
| --- | --- | --- |
| 1. `agent/pre-step` | [总线](../modules/pa-agentmsg/packages/dsh/src/plugin.ts)领取待处理消息，[记忆](../modules/pa-mem/packages/dsh/src/plugin.ts)顺次追加本步可用证据 | 消息在 `pre-step` 领取后正式进入当前步上下文。 |
| 2. 请求分派 | [Shell 中间件](../packages/shell/src/cli.ts)组装提示、筛选工具并记录提示位置 | 本轮发出的提示已占据历史位置。即使输出被截断，下一步也要在原有提示之后追加变化。 |
| 3. 提交历史 | [Fork](../packages/fork/src/plugin.ts) 按已完成的轮次和轮间追加的结果确定切点 | 父会话正在推理时，新分支只继承切点之前的内容。尚未完成的工具调用留在原会话。 |

**所有会话遵守 [GT-72](../.arch/ground_truth.md) 的只追加原则。** 在同一段历史上，上一轮已发送的整组消息必须逐项等于下一轮的开头。Main 首次加入环境、角色、记忆快照和未结卡。之后只在变化时追加目录、未读、卡片、工具或权限提示，旧提示保留在原位。权限由宿主按当前授权执行。

重启时，DSH 可能把中断的轮次补齐工具结果并以 `interrupted` 结束。此时用户输入和已经发生的动作仍属于历史，Fork 与换日都按已写入的 `turn/end` 取切点。中断状态本身不提供任务完成的证据。

回退时放弃切点之后的全部内容。压缩则重建上下文，可以保留近期原文。重建成功后的首个请求建立新基线，从下一步起再比较 `commonMessages` 和 `previousMessages`，并核对提供商返回的缓存用量。

### 排查缓存未命中

用 `PA_LOG_LEVEL=debug` 启动后，运行 `bin/pa trace prefix heartbeat` 查看心跳，或用 `bin/pa trace prefix pa-main` 查看主会话。省略筛选词可查看所有已采集的发送。每行汇总一次逻辑请求的最后一次发送与用量，`bin/pa trace show <parentSpanId>` 可查重试及回退。

按[诊断设置](config.md#后台模型与开发者轨迹)显式开启 `PA_TRACE_CONTENT=redacted` 后，可以查看最终发出的 JSON。依次核对以下记录。

| 轨迹 | 读取方式 |
| --- | --- |
| `request` | 适配前的会话、模型、工具和消息计数。`commonMessages` 与 `previousMessages` 比较这一步的消息前缀。 |
| `provider.request` | 每次可观测的实际发送各一行。`body` 是脱敏后的正文，`wireModel`、`wireEffort` 取自该 JSON 的模型与推理配置。`bytes` 是原始发送字节数，`attempt` 区分重试。`encoding=zstd` 时，`decodedBytes` 是解压后的大小。HTTP 在发送完请求体时记录，不能单凭此行断定服务端受理。 |
| `usage` | 通过 `parentSpanId` 与同一 `request.spanId` 关联。`inputTokens` 是缓存之外的输入，`cacheReadTokens` 和 `cacheWriteTokens` 另列。`outputTokens`、`totalTokens`、`reasoningTokens` 取 DSH 适配器返回值，缺项显示 `null`。 |
| `finish`、`interrupted` | `wireAttempts` 和 `wireStatus` 说明实际捕获情况。`usageReported=false` 表示没有用量事件。 |

沿 `fork` 的 `parentSessionId`、`boundary` 和 `runId` 查看分叉。每次委派按 `runId` 配对 DSH 的 `subagent/start`、`subagent/end`，再按子会话 ID 查看 Coding 或 Browser。父会话收到的 `subagent-settled` 带有 `senderSessionId`。工具执行按 `callId` 配对 `tool/call` 和 `tool/result`。

主会话中 `sourceKind=pa-fork-result` 的 `user/message` 是已写入历史的静默交接，可按 `sourceRole`、`runId` 核对后续是否发生新请求。

[HTTP 发送观测](../packages/fork/src/transport.ts)跟随 DSH 的模型流，覆盖 Node Fetch 的 `/messages`、`/chat/completions` 和 `/responses`。通过本机回环服务可以对照 DeepSeek 适配器合并扩展字段后的实际 JSON。运行 `node --test --test-concurrency=1 packages/shell/test/trace.test.ts` 检查捕获、脱敏、并发请求和换日。回环用量是模拟数据。

Codex 另有 `provider.prefix` 指纹比较。

跨模型回放时，Pi-AI 可能给助手消息和工具调用留下值为 `undefined` 的 `phase` 或 `id`。指纹按 JSON 发送规则省略这些对象字段，保留显式的 `null`，继续使用原有的 v1 基线。

如果 `pa trace prefix` 显示 `unavailable`，这次无法判断前缀是否一致。用 `prefixStage` 定位传输、读取本地密钥、计算指纹、读取基线、比较、保存或写入轨迹的环节，用 `prefixReason` 查看受控的错误类别。诊断不保存异常原文、请求头或消息正文。失败后的重试继续与上一条逻辑请求比较，`attempt` 包含失败的尝试。

1. 先看 `reference` 和 `restored`。主会话与前台 Fork 首步优先对比最近一次 Main 请求，后续步骤对比本会话上一步。后台轨及尚无 Main 基线的前台分支以同轨上一分支首步为参照（`peer`）。分支独有的任务提示往往从这里开始分叉，`peer-difference` 是定位线索。首次采集显示 `baseline`，从磁盘恢复参照时标记 `restored=true`。
2. `commonItems` 与 `previousItems` 相等表示完整保留旧输入。若不等，查看从零开始的 `firstChangedItem`、`firstChangedField` 和前后类型，再对照适配前 `request` 的 `commonMessages`。结合换日、压缩或 Fork 取快照的时机判断变化是否符合预期。
3. 工具、请求参数、路由和部分请求头分别比较。用 `firstChangedTool` 定位工具下标。WebSocket 增量续传时，`count` 记录逻辑输入项数，`sentItems` 记录实际发送项数。缓存命中量看 `cacheReadTokens`，缓外输入看 `inputTokens`。缺少用量事件时不估算。

实现见 [Codex 发送位置](../packages/fork/src/provider-hook.mjs) 和 [指纹比较](../packages/fork/src/prefix.ts)。当前覆盖 Pi-AI 1.7.0 的 OpenAI Codex Responses WebSocket 与 SSE。启动器仅在调试模式且启用该路由时加载该探针。版本或发送位置不匹配时发出告警，保留原始请求流程。WebSocket 续传时，正文只包含这次发送的增量帧。

**两套工具入口**。主机上的 [`bin/pa`](../bin/pa.mjs) 负责服务运维。模型侧统一使用 CLI，工具表保留 `shell` 与获准的 `coding`、`browser`、`send_message`、纯文字 `im_send`（可带 `progress` 标记）。运行 `pa --help` 可以发现可用命令，运行 `pa im send --help` 查看指定通道、附件、语音等参数。Shell 内 [`pa`](../packages/shell/cli/pa) 经 `PA_CHANNEL` 回到当前角色的 `dispatch`。原生命令和 CLI 使用同一审批及结果通道，实际授权由宿主执行。工具契约变更在后续请求中提示。见[配置](config.md#会话分支与命令入口)。

### 工具声明与调用授权

独立插件通过 [PA Shell 私有命令](extend/commands.md)提供操作。Shell 按插件树分层注册，在 Main 下一次自然请求末尾按插件根合并提示可见变化。同一版本在同一周期内只提示一次。`pa ha --help` 列出下一层，`pa ha light --help` 才列详细参数。注册和卸载本身不会调用模型，也不生成分支的工具迁移消息。

[受控管理入口](extend/management.md)同样遵循这个约定。Main 按需用 `pa skill read`、`pa mcp inspect` 或 `pa mcp call`。服务说明和原生工具留在私有作用域。给 Coding 的绑定在新的独立任务里加载，沿用 DSH 的技能目录和 MCP 注册。Fork 不继承管理权。

主会话、通用 Fork、Heartbeat、Voice、Recall、Watch、Dream 共用主会话的模型侧声明。独立派出的 Coding、Browser 保留自己的工具表。系统从主会话实际发送的工具表取名称、参数、顺序和说明。在主会话首次推理前，由 DSH 按当前模型和授权组装一次。分支任务和当次权限放在消息末尾。切换模型、缩短历史或切换周期时，仍须分别检查消息前缀。

| 场景 | 可执行范围 |
| --- | --- |
| 继承工作区的会话 | 保留角色原有工具和审批。父会话撤销的命令不可继续使用 |
| Recall、Dream 的隔离 CLI | 在临时目录调用隔离 Shell。业务操作通过私有通道回到当前分支的 DSH 工具集 |
| 无 Shell 的 Watch、原生 Dream 等 | 共用声明中的 `pa_branch` 只在受限分支绑定。操作名看分支当前清单。只传 `tool` 查参数，另传 `json` 对象字符串执行。Watch 只读已授权资料，Dream 的写入必须绑定当前事务 |

例如 Watch 可用 `pa_branch({"tool":"source_read","json":"{\"ref\":\"desk:1\"}"})` 核对本批引用。若已直接声明同名工具，按原生入口调用。宿主只将分支已获准且主工具表缺少的特定操作绑定到这个入口。它没有命令解释器。Main 不注册该操作，分支不能借此发消息、派工或启动其他命令。插件自定义的额外工具或不同参数结构需要保留各自真实声明，可能导致工具表差异。

同一会话内，工具变更仍在出现变化时追加一次。新分支的首步只建立自己的比较基线。DSH 环境快照只有协作指引消失时，模型看到一条短更新。工作目录、文件策略、审批或自定义内容改变时仍保留完整快照。声明共享不转移工具集，实际调用按当前 Agent、注册关系、步骤授权、上级限制、审批和执行前检查决定。

实现见[声明装配](../packages/shell/src/fork-view.ts)、[分支专用入口](../packages/shell/src/branch-tool.ts)和[权限回归](../packages/shell/test/fork-view.test.ts)。

## 分支如何取上下文

**默认继承父级能力，共享外部世界，隔离内部推理。** [GT-82](../.arch/ground_truth.md) 借鉴 Linux 的 fork 语义。父子会话从同一段历史出发，各自追加消息。分支拿到创建时的工作目录，在同一文件系统里工作。子分支改动目录指向不应改变父会话的目录，写入文件、修改日程等实际效果则对外可见。销毁分支不会撤销这些操作。

例如，心跳可以沿着上午讨论的问题在项目目录里验证一个猜想。用户同时和主 PA 聊别的事。实验命令和失败记录留在分支，主会话可以只收到结论、证据路径和待验证的问题。共享文件需要按普通并发写入处理，涉及审批的操作仍需原来的审批。

| 创建时的选择 | 默认值 | 何时显式覆盖 |
| --- | --- | --- |
| 历史 | `full`，固定已提交内容及提示布局 | 只要最近几轮或不带对话时选 `recent`、`snapshot` |
| 模型 | 沿用直接父级的模型与推理设置 | 调用方指定其他模型时使用相应的上下文投影 |
| 执行环境 | 继承工作区、可用工具和审批策略 | 例如 Watch 核对外部事件时显式收窄能力 |
| 生命周期 | 独立推理，父会话回收时一并取消 | 检索或夜间整理可设置任务预算 |
| 回传 | 不自动合并分支轨迹 | 调用方选择交接、唤醒或结束 |

一次任务可以只传父会话和要做的事。插件通过 Cordis 取服务，任务结束后由调用方决定怎样使用结果。

```ts
const fork = ctx.get("paFork")
const result = await fork.run({ parent, task: "核对当前目录里的实验报告与原始数据，列出无法复现的结论。" })
```

需要多步交互时用 `create` 获取句柄，在 `finally` 中释放。嵌套时传入实际执行任务的直接父级。`role` 标记业务来源，`routeOverride` 选择模型，`allowTools` 和 `execution` 可以收窄能力，`maxSteps` 可限定分支轮次内的步骤数。父级已有的限制和审批仍然生效。

```mermaid
flowchart TD
  A["本周期已提交的会话事件"] -->|recent / full| P["project<br/>选择轮次、清理、配对"]
  E["snapshot"] -->|空历史| H["历史种子"]
  P --> H
  H --> C["独立会话"]
  L["父会话在切点的提示布局"] -->|full| C
  S["系统提示与固定 L2"] --> C
  T["角色任务、模型、工具"] --> C
  C -->|结果或提案| V["调用方决定如何处理"]
  V -->|Append| R["原会话追加结果，保持静默"]
  V -->|Wake| W["启动推理"]
  V -->|投递| B["总线按收件人和策略处理"]
```

- [`paFork.create`](../packages/fork/src/plugin.ts) 核验父会话状态，确定目标模型与历史策略，生成独立会话 ID 并绑定取消信号。调用方通过句柄灵活控制生命周期（如通话内多轮复用的 [Voice](../modules/pa-agentmsg/packages/dsh/src/voice.ts)），`paFork.run` 则在 `finally` 自动释放。嵌套分支支持 Voice → Recall 链路。分支推理过程保持独立，执行结束后将结构化结果交回调用方决定如何整合。发行版 Main 的[允许列表](../profile/cordis.patch.yml)精准配置了启用的宿主工具集合。
- [`project`](../packages/fork/src/project.ts) 从本周期边界读取 DSH 当前可见的已完成轮次，并包含最近一次 `turn/end` 后直接追加的 `pa-fork-result`，跳过尚未完成的轮次。三种策略按需选用：`snapshot` 以纯净快照和固定 L2 启动，`recent` 默认携带最近四轮对话，`full` 携带本周期全部已完成可见轮次。
- `full` 在创建时同时固定父会话的事件和提示布局，继承当时可见的角色说明、任务卡、未读提示及后续更新。父会话随后新增的内容不会追进分支。模型与历史来源一致时，分支沿用消息、工具调用 ID 和原生重放信息。跨模型投影按白名单重建文本、附件引用和配对的工具调用及结果，重编调用 ID，过滤父模型内部推理和重放字段。分支将本次任务和权限变化追加到末尾。历史里的 `Permissions: main` 只描述当时的环境，实际调用始终由分支自己的工具视图、沙箱和审批控制。
- **各角色的默认策略**。并行 Recall、Watch、Heartbeat 和 Voice 使用 `full`。Watch 可按订阅设置 `context`。[Recall](../modules/pa-mem/packages/dsh/src/recall.ts) 可显式选择 `PA_RECALL_HISTORY=recent`，以快照和至多四条近期交流消解指代。串行检索保留近期交流的默认策略。

### 让结果进入上下文

假设 Heartbeat 从 `[A, B]` 出发，查询期间主会话完成了 `C`。心跳通过 `paAgentmsg.appendContext` 交接结果 `R`，上下文层将主会话延长为 `[A, B, C, R]`。下一次完整分叉直接读到 `R`，即使这期间用户没有发消息。分支的查询过程仍留在分支里。每次心跳都有一条 `R`，内容可以是进展、无新发现或失败状态。Topic 和 Journal 另行写入，任一写入失败都不影响这条交接。

**Agent Message 负责投给谁，上下文层负责在什么时候写入。** 生产者只提交目标、来源、稳定编号和内容。每条结果关联原始任务，重复投递同一结果只生效一次。实际提交时仍要满足授权、会话和周期条件。

| 到达时机 | 静默追加 |
| --- | --- |
| 主会话尚无首轮历史 | DSH 将静默交接记为收件箱事件，完整 Fork 立即可读。正常关闭清空队列后，按原编号恢复本周期的交接。首次推理由 DSH 建立系统消息，再按顺序接入一次。Dream 成功只截到分叉时的事件，期间新增的交接继续保留 |
| 已初始化的主会话空闲 | 直接进入会话历史，不等待下一条用户输入 |
| 主会话还有工具结果待处理 | 先完成工具调用与结果配对，在本来就会发生的下一个推理步骤带入 |
| 主会话已决定结束 | 在安全边界写入，不为这条结果追加推理步骤 |
| 用户已经发来新消息 | 保留原消息和任务关联，按到达顺序追加，不回填到历史中间 |

需要立刻处理的任务继续通过总线投递并显式唤醒。DSH 的 `steer` 和 `followup` 都可以启动推理。静默交接独立于这两条路径。见 [静默交接与心跳规则（含 GT-86）](../.arch/ground_truth.md)。

## 多模型上下文轨

| 路径 | 模型选择优先级 | 路由与预算策略 |
| --- | --- | --- |
| Main | [启动器](../bin/pa.mjs)默认路由 + 会话与网页设置 | 承接主对话、高阶判断与最终整合。 |
| Recall、Watch | 网页角色设置 → 对应 `PA_*_MODEL` → 网页后台默认 → `PA_BACKGROUND_MODEL` → 父路由 | 跨提供商路由通过 `PA_BACKGROUND_PROVIDERS` 启用。超出分支窗口预算时报告错误。需要更短历史时，由调用方在创建分支前明确选用 `recent` 或 `snapshot`。 |
| Heartbeat / Voice / Dream | 心跳、通话和夜间整理分别支持 `PA_HEARTBEAT_MODEL`、`PA_VOICE_FORK_MODEL`、`PA_DREAM_MODEL`，默认沿用父路由 | Voice 同样遵循提供商白名单；Dream 由 [dreamDriver](../packages/shell/src/dream.ts) 独立管理模型与预算。 |
| Coding / Browser | `PA_CODING_MODEL`、`PA_BROWSER_MODEL` 绑定各自 DSH 预设 | 启动器提供开箱默认值，调整后台模型时可同步按需配置。[委派路径](delegation.md) |

**前缀复用与缓存观察**：当多个后台分支共用同一轻量模型与历史策略时，`project` 内的 `mirrors` 会在父 Agent 维度按周期、边界、模型、历史策略与记忆权限复用已整理的历史投影（`snapshot` 模式直接快速返回），让同一前缀的多次后台思考更加高效。可用 [`observe.ts`](../packages/shell/src/observe.ts) 对比请求结构，并结合服务商返回的 `cacheReadTokens` 实时验证缓存命中效果。[缓存与召回实验](design/cache-recall-2026-12-17.md)

### Codex 缓存路由

[`paFork.cacheRouting`](../packages/fork/src/plugin.ts) 为 `openai-codex` 分配路由。从 Main 以相同提供商和模型完整分叉时，分支沿用 Main 的前台轨。嵌套的同模型完整分叉沿用直接父级的轨道。跨模型分支与独立委派的 Coding、Browser 走后台轨。路由键按数据目录、根会话、轨道、提供商和实际模型隔离。独立轨道即使使用同一模型也分别路由。

[`dispatchView`](../packages/shell/src/cli.ts) 只在推理分派时把 64 位十六进制路由键和独立会话 ID 拼成传输 ID。当前锁定的 Pi-AI 1.7.0 用完整 ID 索引连接，用前 64 个字符生成 `prompt_cache_key` 和握手头 `session-id`。会话、工具权限、取消信号和 WebSocket 各自独立。升级 SDK 时要重新核对这两处行为。其他提供商维持原来的请求路径。

分支把运行环境、权限说明和任务合成最后一条消息，任务在最后。2026-12-26 用合成内容在 Codex 订阅后端实测，分支之间只差最后一条消息时能复用前面的历史，末尾有两条以上不同则基本读不到缓存。新增随分支变化的内容时，请放进这条消息，不要另起一条。

排查时先看 Trace 的 `cacheTrack`、`cacheRoute` 和 `sessionId`，再看前缀和实际缓存读数。共享路由只提供复用机会，内容不同、前缀已过期或模型不同都可能读到零缓存。

## 什么时候等召回

[`parallelRecall`](../modules/pa-mem/packages/dsh/src/parallel.ts) 按原始问题关联后台工作。主 PA 只在快速路径上短暂等待。

1. **即时线索（本步）**：快速路径在约 350 ms 预算内执行 L1 `smartgrep`，返回至多 5 条高相关候选（配置重排时按分数优选，否则按原短语精确匹配）。
2. **后台深入查证（并行）**：具备经历与记忆权限时，Recall 分支在后台顺着线索查阅 L0/L1（至多 6 步，并行路径时限 45 秒，串行配置 15 秒），只采纳其实际查阅或已核验的来源引用。
3. **跨轮回传**。检索可跨步或跨轮返回。宿主复核引用、权限、周期和有效性，在原会话仅追加新证据。相同引用的正文或来源变化时可以再次交付。没有增量、取消、超时或不可用只记诊断，缺少召回块本身无法说明检索状态。

## 跨过一次换日

| 记忆层 | 归属与写入时机 | 擅长回答的问题 |
| --- | --- | --- |
| L0 经历 | [原始记录](../modules/pa-mem/packages/dsh/src/plugin.ts)按作者、时间与引用完整记录原话、来源观测、动作与交付回执 | 「那天谁说了什么？实际交付了什么？」 |
| L1 事实 | 绑定原始证据引用，保留修订脉络与时效状态 | 「当时的约束是什么？现在依然成立吗？」 |
| L2/user 与 L2/self | [两份独立视角文档](../modules/pa-mem/packages/core/src/layers.ts)共享 L1 依据，在精炼条数（合计上限 100 条）与 token 预算内提炼核心认知 | 「今天开启时，我如何理解你，以及如何理解自己？」 |
| 日记、反思与卡片 | 日记记录当日意图、纠正与想法，反思留作次日参考，现状卡追踪进行中的事项 | 承接日内变化，并与原始领域记录相互印证。 |

当用户提出「以后按新规则记住这件事」时，Main 当天即按新要求执行，并通过 `journal_write` 记下意图与必要引用。夜间 [Dream](flows.md#流程四夜间整理到晨报) 分页审阅当日日记并取证修订，通过 `commitToolDream` 原子提交新版事实、双 L2 快照、检查点与创建 Dream 分支时的提交边界。若最后一轮之后追加过心跳结果，该结果也在本次整理范围内。换日后，可见上下文平滑切换至新周期，同时主会话 ID 与原始日志保持连续。

[`paCognition.prepare / inherit`](../modules/pa-mem/packages/dsh/src/plugin.ts) 让正在进行的轮次与既有分支继续使用开始时的快照。新轮次按已提交的边界加载新快照，接上整理期间收到的新消息。

日内自动压缩和手动 `/compact` 都由 [DSH 压缩引擎](../modules/pa-agentmsg/packages/dsh/src/compaction.ts)选择可以安全摘要的早期历史。重建时把摘要和未结事项放在保留的近期原文之前，保持工具调用与结果配对。版本化 Dreaming 独立切换周期。

主 PA 和持久化的 Coding、Browser 会话在数据目录下用 `<session>.notices.json` 保存已交付的提示及其消息位置。重启后按会话和周期恢复，系统提示通过 DSH 记录的 ID 引用。旧版本没有记录过的位置无法追溯，升级后从首次分派请求开始建立新基线。

## 怎么复核

- [branches.test.ts](../packages/shell/test/branches.test.ts) 验证契约交付、CLI 日记、Main 换日与 Voice 固定周期；[profile.test.ts](../packages/shell/test/profile.test.ts) 验证用户层配置覆盖。
- [dream.test.ts](../modules/pa-mem/packages/dsh/test/dream.test.ts) 验证日记连续分页与事务提交；[daylog.test.ts](../modules/pa-mem/packages/dsh/test/daylog.test.ts) 验证原始日志留存；[dream-guards.test.ts](../modules/pa-mem/packages/core/test/dream-guards.test.ts) 验证核心证据约束。
- [prestep.test.ts](../modules/pa-mem/packages/dsh/test/prestep.test.ts) 验证召回注入路径；并行召回可结合 `parallel.ts` 与[并行召回实验](design/symbiosis-agent-2026-12-17.md)按命中、延迟与回答质量分别评估。
