# DSH-OpenPA

A personal agent built on DeepSeek Harness. It runs on an always-on Linux host, keeps track of what matters, and asks for approval before consequential actions. This repository is the documentation entry point. [pa-app](https://github.com/Tobi1chi/pa-app) assembles and runs the plugins.

## 共生系统

PA 在 Linux 主机上常驻。它安静地收信、记住交代和跟进事项，需要时才通过网页或已配对的通道出现。你负责判断和人际往来，PA 负责记住、跟进和整理。原始记录留在本地，云端模型接收任务所需的上下文。

![看板](docs/design/screenshots/01-看板.png)
![事件与邮件来源](docs/design/screenshots/05-事件-邮件.png)
![手机看板](docs/design/screenshots/15-手机看板.png)

截图使用模拟数据。更多界面见[设计](docs/design/README.md)。

## 现在能做什么

- 在网页对话、改日程和待办、看现状卡，或给一件事设提醒。
- 接入邮件后，归档和搜索邮件，筛出值得现在说的事，其余有用的条目放进晨报。可以存草稿，默认在确认后发送。
- 夜间整理原话和跟进事项。次日可回看整理结果、纠正记忆或要求别再记。
- 用独立 Chrome 办网页事务，随时接管。表单提交和浏览器登录默认走审批，付款交给用户。
- 同一主会话可从网页、飞书或 Telegram 使用。微信和企业微信有独立插件，语音提供假厂商演示。眼镜来源仍属计划。

## 安装

从 [pa-app](https://github.com/Tobi1chi/pa-app) 安装 DSH `0.2.2-rc.5` 和模块。先看[安装指南](docs/install.md)里的目录布局和 `pa-sense` 发布状态。

## 模块

| 仓库 | 职责 | 本站文档 |
| --- | --- | --- |
| [pa-app](https://github.com/Tobi1chi/pa-app) | 发行 profile、安装脚本、启动命令和每日任务 | [组装](docs/modules/pa-app.md) |
| [pa-ui](https://github.com/Tobi1chi/pa-ui) | 看板、事件、对话、设置与浏览器视图 | [网页](docs/modules/pa-ui.md) |
| [pa-agentmsg](https://github.com/Tobi1chi/pa-agentmsg) | 助理间消息、现状卡、提醒与主动通知预算 | [消息总线](docs/modules/pa-agentmsg.md) |
| [pa-mail](https://github.com/Tobi1chi/pa-mail) | IMAP 归档、搜索、草稿和经审批的 SMTP 发送 | [邮件](docs/modules/pa-mail.md) |
| [pa-browser](https://github.com/Tobi1chi/pa-browser) | Chrome 子助理、网页操作与人工接管 | [浏览器](docs/modules/pa-browser.md) |
| [pa-agenda](https://github.com/Tobi1chi/pa-agenda) | 本地日程和待办 | [日程](docs/modules/pa-agenda.md) |
| [pa-mem](https://github.com/Tobi1chi/pa-mem) | 长期记忆、召回、夜间整理和纠正 | [记忆](docs/modules/pa-mem.md) |
| [pa-mem-bench](https://github.com/Tobi1chi/pa-mem-bench) | 记忆数据集和评测框架 | [记忆评测](docs/modules/pa-mem-bench.md) |
| [pa-policy](https://github.com/Tobi1chi/pa-policy) | 外部内容入口检查与审计 | [内容策略](docs/modules/pa-policy.md) |
| [pa-policy-eval](https://github.com/Tobi1chi/pa-policy-eval) | 独立的提示注入检测评测集 | [策略评测](docs/modules/pa-policy-eval.md) |
| [pa-sense](https://github.com/Tobi1chi/pa-sense) | 只读来源契约、感知网关和首批连接器，待发布 | [感知](docs/modules/pa-sense.md) |
| [pa-voice](https://github.com/Tobi1chi/pa-voice) | 全双工语音和任务委派原型 | [语音](docs/modules/pa-voice.md) |
| [pa-imgateway](https://github.com/Tobi1chi/pa-imgateway) | IM 配对、路由、队列和审批应答 | [通道网关](docs/modules/pa-imgateway.md) |
| [pa-imgateway-feishu](https://github.com/Tobi1chi/pa-imgateway-feishu) | 飞书与 Lark 机器人适配器 | [飞书](docs/modules/pa-imgateway-feishu.md) |
| [pa-imgateway-telegram](https://github.com/Tobi1chi/pa-imgateway-telegram) | Telegram Bot 适配器 | [Telegram](docs/modules/pa-imgateway-telegram.md) |
| [pa-imgateway-wecom](https://github.com/Tobi1chi/pa-imgateway-wecom) | 企业微信智能机器人适配器 | [企业微信](docs/modules/pa-imgateway-wecom.md) |
| [pa-imgateway-weixin](https://github.com/Tobi1chi/pa-imgateway-weixin) | 微信 ClawBot 适配器 | [微信](docs/modules/pa-imgateway-weixin.md) |

## 文档

- [安装](docs/install.md) · [设置](docs/config.md) · [架构](docs/architecture.md)
- [模块索引](docs/modules/README.md) · [扩展](docs/extend/README.md) · [参与开发](docs/contributing.md)
- [界面设计](docs/design/README.md) · [Agent 指南](AGENTS.md) · [机器可读索引](llms.txt)

## 许可

本仓库采用 [MIT](LICENSE) 许可。各实现仓库的许可和第三方声明见各仓库。
