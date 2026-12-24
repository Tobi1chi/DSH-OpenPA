<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="brand/banner-light.svg">
  <img src="brand/banner-light.svg" width="100%" alt="DSH-OpenPA — 开放个人 Agent 平台" />
</picture>

**一个会和你共同演化的开放个人 Agent 平台——一起经历、独立思考、自由创造**

**简体中文** · [English](README.en.md)

![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5-4150D6?style=flat-square)
![Node](https://img.shields.io/badge/Node-%3E%3D24.9-339933?style=flat-square)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[冷启动 Skill](#用冷启动-skill-唤醒你的-pa) · [一起创造](#把你的世界接进同一块认知底座) · [界面预览](#界面预览) · [范式差异](#范式差异从单次任务工具到长期认知共生) · [手动安装](#安装) · [文档地图](#文档)

</div>

## 用冷启动 Skill 唤醒你的 PA

把 [OpenPA 冷启动 Skill](.agents/skills/openpa-cold-start/SKILL.md) 交给能操作目标主机的 Coding Agent（已克隆仓库时可直接让它读取本地文件），然后用一句话说出你想和 PA 一起做什么：

> 帮我用 OpenPA 冷启动 Skill 搭建一个工程与研究搭档：它可以记住我的项目脉络，也敢拿证据质疑我的假设。先从网页聊天开始，把我选定的项目笔记作为它的初始记忆。

或者，从你脑海里已经成型的一位伙伴开始：

> 帮我用 OpenPA 冷启动 Skill 唤醒一个创作搭档，按我给的设定和过往草稿建立人格与初始记忆，先帮我搭好桌面看板和三态头像。

环境部署、模型配置、人格建立、先验记忆导入以及外观与看板定制都串在同一套流程里。你可以从一句灵感起步，在首次启动前就把核心语境交给它，让 PA 从第一天就带着你的世界醒来，随后按自己的节奏持续生长。[手动安装](#安装)

## 把你的世界接进同一块认知底座

想象一下，你花了两个星期，终于让自己做的麦克风安静下来。半年后再打开这个项目，你记得示波器上那条平直的线；PA 翻出当时的实验记录，指出你们最初怀疑的电源，恰好是最后被排除的那个变量。下一块板子送到时，这段共同经历立刻派上了用场。

**在 OpenPA 里，你和 Coding Agent 可以一起给 PA 长出新的感官、独门手艺，甚至全新的交互界面。** 更重要的是，这里的每一次扩展都在产生**认知复利**——你接入的每一份数据源、每一件工具、每一张工作台卡片，天生就连通同一套长期记忆、后台 Watch 感知、夜间 Dream 反思与多 Agent 协作网络。你亲手养大的，是一个只属于你的个人操作系统。

### 从一份串口日志，长出一间个人实验室

1. **让 PA 看见实验**：选一份日志，让 Coding Agent 参照[感知连接器](docs/extend/sources.md)把每次断连变成可回读的结构化事件。马上就能直接问：「上次掉线之前发生了什么？」
2. **让它并行参与排查**：接上实时流，用 [Watch](docs/modules/pa-agentmsg.md#结构化订阅) 持续留意复发信号。Recall 同步翻出历史实验依据，Coding 对照最新固件变更，而你正和 Main 讨论下一组对照实验。
3. **把工作台长成你的样子**：从[可运行的看板示例](modules/pa-ui/assets/pa-ui-extend/example)起步，做一张专属实验卡，把固件版本、波形和复现条件聚合在一屏。跑通的方法再沉淀成[可复用 Skill](docs/extend/skills.md)，下一块板子到来时直接接力。

### 同一块底座，还能长出什么？

| 你可以开启的方向 | 接入入口 | 长期复利会带来什么 |
| --- | --- | --- |
| **创作搭档** | 将分镜、设定与历次草稿接入[只读来源](docs/extend/sources.md) | 保留每次改稿背后的取舍与灵感。几个月后写到结局，让 PA 帮你找回第一稿里埋下的伏笔，并给出对照视角。 |
| **私人研究室** | 用 [Topic](docs/delegation.md#四种编号四种操作) 组织多任务证据与假设 | 一个 Worker 负责复现，另一个专门搜寻反例；分歧与证据沉淀为持续生长的研究笔记，跨天接续推进。 |
| **随身与硬件交互** | 借助[移动边缘接口](docs/design/mobile-edge.md)和[通道扩展](docs/extend/channels.md)连接新设备 | 给眼镜推送下一步提示，给工作台装一颗实体触发按钮，离开桌面后用语音无缝接着讨论。 |
| **长期学习引擎** | 把错题、笔记与自述思路做成[看板与侧栏](docs/extend/slots.md) | 记录你转变解题思路的关键瞬间。下次遇到相似问题，让 PA 先抛出一个能检验理解深度的反例。 |

想接入新设备或服务，可以让主 PA 在 Shell 里读 `pa extend`，或在本仓库让 Codex 使用 `$openpa-extend`。先用[模拟 HA 插件](.agents/skills/openpa-extend/assets/ha)验证 `pa ha` 下的分层帮助、灯控授权、回读和卸载，再接真实平台。

[扩展开发 Skill](.agents/skills/openpa-extend/SKILL.md) · [扩展指南](docs/extend/README.md) · [界面扩展 Skill](modules/pa-ui/assets/pa-ui-extend/SKILL.md) · [模块与源码地图](docs/modules/README.md)

## 界面预览

<table>
  <tr>
    <td width="72%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/design/screenshots/14-%E6%B7%B1%E8%89%B2.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/design/screenshots/01-%E7%9C%8B%E6%9D%BF.png">
        <img src="docs/design/screenshots/01-%E7%9C%8B%E6%9D%BF.png" alt="桌面看板（随 GitHub 主题自动切换亮暗色）" width="100%">
      </picture>
      <p align="center"><sub>桌面看板 · 今日焦点、待你决策、半年活跃与日程（随 GitHub 亮/暗主题自动切换）</sub></p>
    </td>
    <td width="28%" valign="top">
      <img src="docs/design/screenshots/15-%E6%89%8B%E6%9C%BA%E7%9C%8B%E6%9D%BF.png" alt="手机看板" width="100%">
      <p align="center"><sub>手机端看板 · 置顶卡片与快速扫一眼</sub></p>
    </td>
  </tr>
</table>

以上截图展示合成数据下的工作台效果。[浏览对话、事件、审批、设置等完整界面](docs/design/README.md)

## 范式差异：从「单次任务工具」到「长期认知共生」

大多数 Agent 围绕「单次任务」设计：发一条指令、调用几轮工具、合上会话。OpenPA 瞄准的是另一件事——**认知共生**。

当你长期偏爱方案 A，而今天的实测指向 B 时，一个真正有价值的 PA 会记住你的偏好，拿出新的数据与反例，坦诚说明自己为何改变了看法，把最终判断交还给你。它与你共享同一段经历，也拥有独立演化的视角。[设计哲学](docs/philosophy.md)

在 [DeepSeek Harness（DSH）](https://github.com/deepseek-ai/deepseek-harness) 提供的模型循环、工具、会话与审批底座之上，OpenPA 把多入口对话、并行认知、异步执行与跨天记忆编织成同一个持续在线的个人 Agent：

| 范式突破 | 它打开了什么可能 | 架构与实现 |
| --- | --- | --- |
| **唯一主脑 × 并行分支** | 你始终与同一个 Main 顺畅对话；Recall、Watch、Heartbeat 等分支按需投影上下文，在后台独立思考与查证。 | [上下文轨](docs/context.md) · [分支测试](packages/shell/test/branches.test.ts) |
| **流式委派 × 动态改道** | Coding 和 Browser 在独立会话中专注执行。任务进行中你可以随时追加要求，Main 按名称传达变更，并组织多个 Worker 在 Topic 中对照证据、验收交付。 | [完整委派](docs/delegation.md) · [协作验证](docs/design/watch-trace-rollout.md) |
| **持续感知 × 克制开口** | Watch 在后台筛选外界变化，Heartbeat 支持空闲自主探索，Main 统一权衡何时带着证据与理由开口，同时准时兑现每一条明确交办的提醒。 | [事件与分流](docs/flows.md) · [探索实验](docs/design/symbiosis-agent-2026-12-17.md) |
| **共同经历 × 各自演化** | L0 原始经历与 L1 事实全程可溯源；每晚 Dream 分别更新对你的理解与对自身的认知，在换日后带着沉淀下来的洞察开启新一天。 | [记忆与换日](docs/context.md#跨过一次换日) · [整理验证](docs/design/daily-memory-rollout.md) |

### 前台对话、并行查证、独立执行同时发生

你在手机上说：「昨天那个导出问题又出现了，查一下，先别发布。」Main 一边继续陪你讨论影响范围，一边通过分支让 Recall 核对昨天商定的兼容约定，同时委派 Coding 在项目目录里复现问题。三条认知链路并行推进，按需汇流：

- **需要延续前情时用 Fork**：分支基于当天快照、近期轮次或当前周期的完整可见历史展开推理，把中间试探留在独立会话里，向 Main 回传经核实的引用与结论。
- **需要专注执行时用委派**：Coding 和 Browser 从清晰聚焦的任务简报出发独立行动。当你转到网页端补充「还要兼容旧格式」，Main 按名称把新条件直送给对应 Worker，或让多个 Worker 在 Topic 交换复现样本；验收变更与测试后再向你汇报，并在现状卡里留下跨天可查的进展。[跟一次委派走完全程](docs/delegation.md)

### 多模型上下文轨：让持续的后台思考成为常态

好模型很贵，因此传统 Agent 往往只能等你提问时才醒来。OpenPA 用**双轨上下文投影**打开了另一条路：同一段主对话历史，可以按任务所需灵活路由到最合适的模型，让前台算力聚焦于关键判断，让后台查证、监控与反思全天候运转。

- **沿用主模型轨（A）**：需要与主对话同等深度的分支直接承接 Main 已完成的可见历史，复用主对话前缀，单模型部署同样流畅工作。
- **共享后台模型轨（B）**：Main 将选定历史整理并投影到更轻快的后台模型 B。B 完成前缀计算后，Recall、Watch、Heartbeat 等后台分支即可共享这段已整理的历史投影，各自并行完成专项任务。

通过自动格式适配与上下文整理，前台高阶思考与后台高频认知各得其所，同时保持记忆与语境的一致性。[多模型上下文轨](docs/context.md#多模型上下文轨) · [投影源码](packages/fork/src/project.ts) · [路由实现](packages/fork/src/plugin.ts) · [缓存实验](docs/design/cache-recall-2026-12-17.md)

### 站在 DSH 之上，面向长期的个人智能

[DSH 的子助理架构](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/subagent/subagent-fork-in-process/README.md)提供了继承历史的 Fork 与全新启动的 Spawn，[OpenClaw](https://docs.openclaw.ai/tools/subagents) 也探索了多模型与独立子会话。OpenPA 在 DSH 之上向前迈出关键一步：**把这些原语组织成一位能伴随你跨越数月甚至数年的唯一个人代理**——换设备无缝接话、执行途中随时转向、隔天随时回溯原始证据，并且让每一项新接入的设备、知识库与自制工具，都立刻拥有完整的长期记忆与协作能力。

```mermaid
flowchart TD
  S["邮件、设备与自定义来源"] --> B["消息总线<br/>订阅、提醒、进展"]
  B <-->|持续筛选| W["Watch"]
  B <--> M["Main<br/>判断、整合、回复"]
  U["你 · Web / App / IM / 语音"] <--> M
  M <-->|动态委派| C["Coding / Browser"]
  M <-->|经历与并行召回| L["三层记忆<br/>L0 经历 · L1 事实 · L2 认知"]
  L <-->|夜间反思| D["Dream"]
```

[查看完整架构](docs/architecture.md) · [追踪跨模块交接](docs/flows.md) · [数据与审批边界](docs/flows.md#审批与信任边界)

## 安装

推荐直接交给 Coding Agent 按[冷启动 Skill](.agents/skills/openpa-cold-start/SKILL.md)自动完成。如果你想亲手部署，在常驻 Linux 主机上准备好 Git、npm 与 Node.js ≥ 24.9，即可先从 Web 对话启动，再按需接入邮箱、Chrome、手机与语音：

```sh
git clone --recurse-submodules https://github.com/Tobi1chi/DSH-OpenPA.git
cd DSH-OpenPA
npm ci --ignore-scripts
npm run build
test -e .env || cp env.example .env
chmod 600 .env
```

按[安装指南](docs/install.md)在本机配置模型凭据后，运行 `bin/pa doctor` 与 `bin/pa start` 启动服务（启动链接自带个人登录凭据，请妥善保管给自己使用）。需要手机远程连接时可一并构建 Rust sidecar。[服务端指南](SERVER.md) · [配置与模型路由](docs/config.md)

## 模块

- **运行与交互**：DeepSeek Harness（DSH）提供模型循环、工具、会话与审批；`pa-app` 基于 Cordis 装配插件；`pa-ui` 提供 Web 工作台；`pa-remote` 与 `pa-imgateway` 接入手机、设备与 IM。
- **判断与行动**：`pa-agentmsg` 管理消息总线、Topic、提醒与现状卡；`paFork` 驱动多模型上下文分支；Coding 与 `pa-browser` 运行在 DSH 子助理之上；`pa-policy` 提供内容检查与审批策略。
- **信息与记忆**：`pa-mail` 与 `pa-agenda` 维护邮件与日程原始记录；`pa-sense` 提供统一感知接入层；`pa-mem` 负责可溯源的三层记忆与夜间 Dream。

查看[完整模块索引](docs/modules/README.md)了解全部模块、四个 Git 子模块与评测基准，或在[交互架构图](https://raw.githack.com/Tobi1chi/DSH-OpenPA/main/.arch/dashboard.html)中展开探索依赖关系。

## 文档

| 从这里出发 | 深入探索 |
| --- | --- |
| [系统架构](docs/architecture.md) · 状态如何跨轮、跨天延续 | [委派与长输出](docs/delegation.md) · [上下文与多模型](docs/context.md) · [端到端流程](docs/flows.md) |
| [设计哲学](docs/philosophy.md) · 认知共生与核心取舍 | [决策记录](.arch/ground_truth.md) · [演进议题](.arch/open_items.md) |
| [Agent 导航](AGENTS.md) · 按任务直达源码与测试 | [机器索引](llms.txt) · [扩展开发](docs/extend/README.md) · [参与贡献](docs/contributing.md) |

## 许可

本仓库采用 [MIT](LICENSE) 许可。各子模块的许可与第三方声明见对应仓库。
