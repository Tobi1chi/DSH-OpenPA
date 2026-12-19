# 上下文、Fork 与记忆

**Implemented** · Main 与后台分支可以在独立会话中并行推理、按任务灵活选用不同模型。OpenPA 精细编排请求内容、工具视图与生命周期，配合模型服务商的前缀缓存能力实现高效运转。排查上下文问题时，可依次对照四个清晰层次：**持久记录、本次投影历史、模型实际收到的请求、服务商缓存统计**。

按需直达：[分支如何取上下文](#分支如何取上下文) · [多模型上下文轨](#多模型上下文轨) · [并行召回节奏](#什么时候等召回) · [跨过一次换日](#跨过一次换日) · [长输出 Inline / Spill](delegation.md#inline--spill)。

## 一次请求怎样装配

以发行版 Main 的一次标准模型循环为例，请求按以下三个阶段依次装配：

| 阶段 | 负责模块与动作 | 排查要点 |
| --- | --- | --- |
| 1. `agent/pre-step` | [总线](../modules/pa-agentmsg/packages/dsh/src/plugin.ts)领取待处理消息，[记忆](../modules/pa-mem/packages/dsh/src/plugin.ts)顺次追加本步可用证据 | 消息在 `pre-step` 领取后正式进入当前步上下文。 |
| 2. `llm/stream` | [Shell 中间件](../packages/shell/src/cli.ts)按周期与角色组装完整提示，并筛选本步工具声明 | 查看实际请求组装可完整看到动态注入的上下文材料。 |
| 3. 流结束 | [契约跟踪](../packages/shell/src/contracts.ts)在正常完成的 `stop` 或 `tool-calls` 后提交本次契约状态 | 正常提交后，后续步骤即以新契约状态为准。 |

**所有会话遵守 [GT-72](../.arch/ground_truth.md) 的只追加原则。** 在同一段历史上，上一轮已发送的整组消息必须逐项等于下一轮的开头。Main 首次加入环境、角色、记忆快照和未结卡。之后只在变化时追加目录、未读、卡片、工具或权限提示，旧提示保留在原位。权限由宿主按当前授权执行。

回退时放弃切点之后的全部内容。压缩则重建上下文，可以保留近期原文。重建成功后的首个请求建立新基线，从下一步起再比较 `commonMessages` 和 `previousMessages`，并核对提供商返回的缓存用量。

**两套工具入口**。主机上的 [`bin/pa`](../bin/pa.mjs) 负责服务运维；模型侧的 `PA_TOOL_MODE` 发行默认采用原生工具（`legacy`），也可切换为 `cli` 模式——在模型工具表中聚焦保留 `shell` 与获准的 `coding / browser / send_message`，业务动作通过 Shell 内 [`pa`](../packages/shell/cli/pa) 命令（如 `pa im send`）经 `PA_CHANNEL` 路由回当前角色与工具视图的 `dispatch`。命令签名演进时，契约跟踪自动在后续请求中附上变更说明与帮助入口；实际权限由工具筛选、命令分派、沙箱与审批层共同保障。[接口与配置](config.md#会话分支与命令入口)

## 分支如何取上下文

```mermaid
flowchart TD
  A["本周期已完成的可见历史"] -->|recent / full| P["project<br/>选择轮次、清理、配对"]
  E["snapshot"] -->|空历史| H["历史种子"]
  P --> H
  H --> C["独立会话"]
  S["系统提示与固定 L2"] --> C
  T["角色任务、模型、工具"] --> C
  C -->|结果或提案| V["调用方复核、写入或丢弃"]
```

- [`paFork.create`](../packages/fork/src/plugin.ts) 核验父会话状态，确定目标模型与历史策略，生成独立会话 ID 并绑定取消信号。调用方通过句柄灵活控制生命周期（如通话内多轮复用的 [Voice](../modules/pa-agentmsg/packages/dsh/src/voice.ts)），`paFork.run` 则在 `finally` 自动释放。嵌套分支支持 Voice → Recall 链路。分支推理过程保持独立，执行结束后将结构化结果交回调用方决定如何整合。发行版 Main 的[允许列表](../profile/cordis.patch.yml)精准配置了启用的宿主工具集合。
- [`project`](../packages/fork/src/project.ts) 截取至最近一次 `turn/end`，从本周期边界读取 DSH 当前可见历史。三种策略按需选用：`snapshot` 以纯净快照和固定 L2 启动，`recent` 默认携带最近四轮对话，`full` 携带本周期全部已完成可见轮次。
- 分支创建时确定自己的起始上下文。同模型 Dreaming 在本周期来源一致时沿用主会话的可见消息、工具调用 ID 和原生重放信息，追加整理任务和分支权限。跨模型投影按白名单重建文本、附件引用和配对的工具调用及结果，重编调用 ID，过滤父模型内部推理和重放字段。两条路径都从此独立追加，分支操作受自己的权限约束。
- **各角色的默认策略**：发行默认 `PA_RECALL_HISTORY=recent` 由 [`createRecall`](../modules/pa-mem/packages/dsh/src/recall.ts) 以 `snapshot` 为底，附带当前周期最近至多四条主人来信与成功回复片段，帮助精准消解指代；设为 `full` 时则启用完整周期投影。Watch 遵循订阅配置的 `context`（默认 `snapshot`），Heartbeat 同样从快照与精炼材料起步。

## 多模型上下文轨

| 路径 | 模型选择优先级 | 路由与预算策略 |
| --- | --- | --- |
| Main | [启动器](../bin/pa.mjs)默认路由 + 会话与网页设置 | 承接主对话、高阶判断与最终整合。 |
| Recall、Watch、Heartbeat | 网页角色设置 → 对应 `PA_*_MODEL` → 网页后台默认 → `PA_BACKGROUND_MODEL` → 父路由 | 跨提供商路由通过 `PA_BACKGROUND_PROVIDERS` 启用。超出分支窗口预算时报告错误。需要更短历史时，由调用方在创建分支前明确选用 `recent` 或 `snapshot`。 |
| Voice / Dream | 文字分支支持 `PA_VOICE_FORK_MODEL`，Dream 支持 `PA_DREAM_MODEL`，默认沿用父路由 | Voice 同样遵循提供商白名单；Dream 由 [dreamDriver](../packages/shell/src/dream.ts) 独立管理模型与预算。 |
| Coding / Browser | `PA_CODING_MODEL`、`PA_BROWSER_MODEL` 绑定各自 DSH 预设 | 启动器提供开箱默认值，调整后台模型时可同步按需配置。[委派路径](delegation.md) |

**前缀复用与缓存观察**：当多个后台分支共用同一轻量模型与历史策略时，`project` 内的 `mirrors` 会在父 Agent 维度按周期、边界、模型、历史策略与记忆权限复用已整理的历史投影（`snapshot` 模式直接快速返回），让同一前缀的多次后台思考更加高效。可用 [`observe.ts`](../packages/shell/src/observe.ts) 对比请求结构，并结合服务商返回的 `cacheReadTokens` 实时验证缓存命中效果。[缓存与召回实验](design/cache-recall-2026-12-17.md)

### Codex 缓存路由

[`paFork.cacheRouting`](../packages/fork/src/plugin.ts) 为 `openai-codex` 分配路由。Main 与跟随主模型的 Dream、Voice 走前台轨。Recall、Watch、Heartbeat、换模型的分支和主 PA 直接委派的 Coding、Browser 走后台轨。路由键按数据目录、根会话、轨道、提供商和实际模型隔离。即使两轨选择同一模型，路由也分开。

[`dispatchView`](../packages/shell/src/cli.ts) 只在推理分派时把 64 位十六进制路由键和独立会话 ID 拼成传输 ID。当前锁定的 Pi-AI 1.7.0 用完整 ID 索引连接，用前 64 个字符生成 `prompt_cache_key` 和握手头 `session-id`。会话、工具权限、取消信号和 WebSocket 各自独立。升级 SDK 时要重新核对这两处行为。其他提供商维持原来的请求路径。

排查时先看 Trace 的 `cacheTrack`、`cacheRoute` 和 `sessionId`，再看前缀和实际缓存读数。共享路由只提供复用机会，内容不同、前缀已过期或模型不同都可能读到零缓存。

## 什么时候等召回

[`parallelRecall`](../modules/pa-mem/packages/dsh/src/parallel.ts) 按会话、轮次与输入精准界定召回生命周期。启用自动并行召回后，一次对话按三拍流畅衔接：

1. **即时线索（本步）**：快速路径在约 350 ms 预算内执行 L1 `smartgrep`，返回至多 5 条高相关候选（配置重排时按分数优选，否则按原短语精确匹配）。
2. **后台深入查证（并行）**：具备经历与记忆权限时，Recall 分支在后台顺着线索查阅 L0/L1（至多 6 步，并行路径时限 45 秒，串行配置 15 秒），只采纳其实际查阅或已核验的来源引用。
3. **自然汇入（同轮后续步骤）**：Main 推进到本轮下一步时，自动拾取已就绪的召回结果，复核权限、有效性与去重后注入上下文；需要强证据支撑的问题也可由 Main 直接发起主动查询。

## 跨过一次换日

| 记忆层 | 归属与写入时机 | 擅长回答的问题 |
| --- | --- | --- |
| L0 经历 | [原始记录](../modules/pa-mem/packages/dsh/src/plugin.ts)按作者、时间与引用完整记录原话、来源观测、动作与交付回执 | 「那天谁说了什么？实际交付了什么？」 |
| L1 事实 | 绑定原始证据引用，保留修订脉络与时效状态 | 「当时的约束是什么？现在依然成立吗？」 |
| L2/user 与 L2/self | [两份独立视角文档](../modules/pa-mem/packages/core/src/layers.ts)共享 L1 依据，在精炼条数（合计上限 100 条）与 token 预算内提炼核心认知 | 「今天开启时，我如何理解你，以及如何理解自己？」 |
| 日记、反思与卡片 | 日记记录当日意图、纠正与想法，反思留作次日参考，现状卡追踪进行中的事项 | 承接日内变化，并与原始领域记录相互印证。 |

当用户提出「以后按新规则记住这件事」时，Main 当天即按新要求执行，并通过 `journal_write` 记下意图与必要引用。夜间 [Dream](flows.md#流程四夜间整理到晨报) 分页审阅当日日记并取证修订，通过 `commitToolDream` 原子提交新版事实、双 L2 快照、检查点与已完成轮次边界。换日后，可见上下文平滑切换至新周期，同时主会话 ID 与原始日志保持连续。

[`paCognition.prepare / inherit`](../modules/pa-mem/packages/dsh/src/plugin.ts) 让正在进行的轮次与既有分支继续使用开始时的快照。新轮次按已提交的边界加载新快照，接上整理期间收到的新消息。

日内自动压缩和手动 `/compact` 都由 [DSH 压缩引擎](../modules/pa-agentmsg/packages/dsh/src/compaction.ts)选择可以安全摘要的早期历史。重建时把摘要和未结事项放在保留的近期原文之前，保持工具调用与结果配对。版本化 Dreaming 独立切换周期。

主 PA 和持久化的 Coding、Browser 会话在数据目录下用 `<session>.notices.json` 保存已交付的提示及其消息位置。重启后按会话和周期恢复，系统提示通过 DSH 记录的 ID 引用。旧版本没有记录过的位置无法追溯，升级后从首次成功请求开始建立新基线。

## 怎么复核

- [branches.test.ts](../packages/shell/test/branches.test.ts) 验证契约交付、CLI 日记、Main 换日与 Voice 固定周期；[profile.test.ts](../packages/shell/test/profile.test.ts) 验证用户层配置覆盖。
- [dream.test.ts](../modules/pa-mem/packages/dsh/test/dream.test.ts) 验证日记连续分页与事务提交；[daylog.test.ts](../modules/pa-mem/packages/dsh/test/daylog.test.ts) 验证原始日志留存；[dream-guards.test.ts](../modules/pa-mem/packages/core/test/dream-guards.test.ts) 验证核心证据约束。
- [prestep.test.ts](../modules/pa-mem/packages/dsh/test/prestep.test.ts) 验证召回注入路径；并行召回可结合 `parallel.ts` 与[并行召回实验](design/symbiosis-agent-2026-12-17.md)按命中、延迟与回答质量分别评估。
