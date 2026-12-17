<div align="center">

<img src="brand/A-靛蓝底奶白猫.png" width="96" alt="DSH-OpenPA" />

# DSH-OpenPA

**基于 DeepSeek Harness 的常驻个人代理（共生系统 · 文档与生态导航）**

**简体中文** · [English](README.en.md)

![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5-4150D6?style=flat-square)
![Node](https://img.shields.io/badge/Node-%3E%3D24.9-339933?style=flat-square)
![Modules](https://img.shields.io/badge/Modules-17-5B6EE1?style=flat-square)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[共生系统](#共生系统) · [架构图](https://raw.githack.com/Tobi1chi/DSH-OpenPA/main/.arch/dashboard.html) · [界面预览](#界面预览) · [核心能力](#现在能做什么) · [快速上手](#安装) · [模块生态](#模块) · [文档地图](#文档)

</div>

> 主仓包含服务端、Web UI、核心插件和文档。四个 Git 子模块固定记忆、语音、消息网关与远程通信版本。见[服务端指南](SERVER.md)和[手机边缘节点设计](docs/design/mobile-edge.md)。

---

## 共生系统

PA 常驻在一台 Linux 主机上，替你盯着要紧的事，并在重要动作前先征求你的同意。

- **分工边界**：PA 负责记住原话、盯截止、跟进进展、整理信息并执行已交办的操作；你负责判断取舍、人际往来、纠正记忆、登录平台以及批准具有外部后果的操作。
- **按需打扰**：平时安静收信、记录并整理线索，只在值得打扰或需要接管时，带着原因和证据通过网页或已配对 IM 出现。
- **本地留存**：邮件原文、记忆、日程、对话与浏览器资料全部留在本地主机，调用云端模型时仅发送当前任务所需的上下文。

```mermaid
flowchart LR
  Sources["外部来源<br/>pa-sense · pa-mail · pa-agenda"] --> Policy["内容检查<br/>pa-policy"]
  Policy --> Bus["Watch与消息总线<br/>pa-agentmsg"]
  Bus --> PA["主 PA · 长期记忆与整理<br/>DSH · pa-mem"]
  PA --> Browser["独立 Chrome 接管<br/>pa-browser"]
  PA --> Gate["审批边界与日预算控制<br/>DSH 审批 · 静默跟进"]
  Gate --> Surface["Web 看板 / 飞书 / Telegram<br/>pa-ui · pa-imgateway"]
```

---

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

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/design/screenshots/06-%E5%AF%B9%E8%AF%9D.png" alt="对话与浏览器实时接管" width="100%">
      <p align="center"><sub>主对话流 + 右侧现状卡与浏览器实时接管</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/design/screenshots/05-%E4%BA%8B%E4%BB%B6-%E9%82%AE%E4%BB%B6.png" alt="事件时间线与邮件原文溯源" width="100%">
      <p align="center"><sub>事件时间线 + 关联邮件原文抽屉</sub></p>
    </td>
  </tr>
</table>

<details>
<summary>展开更多设置界面截图（身份人设 · 模型分工 · 打扰与审批）</summary>
<br />
<table>
  <tr>
    <td width="33%" valign="top">
      <img src="docs/design/screenshots/08-%E8%AE%BE%E7%BD%AE-%E7%8C%AB%E7%8C%AB.png" alt="身份与形象设置" width="100%">
      <p align="center"><sub>人设、名称、头像与口吻</sub></p>
    </td>
    <td width="33%" valign="top">
      <img src="docs/design/screenshots/11-%E8%AE%BE%E7%BD%AE-%E6%A8%A1%E5%9E%8B%E5%88%86%E5%B7%A5.png" alt="模型分工设置" width="100%">
      <p align="center"><sub>主 PA / 聚合 / 浏览器 / 整理分工</sub></p>
    </td>
    <td width="33%" valign="top">
      <img src="docs/design/screenshots/12-%E8%AE%BE%E7%BD%AE-%E6%89%93%E6%89%B0%E5%92%8C%E5%AE%A1%E6%89%B9.png" alt="打扰和审批设置" width="100%">
      <p align="center"><sub>晨报时间、免打扰与审批策略</sub></p>
    </td>
  </tr>
</table>
</details>

> 截图均使用模拟数据。完整 18 张界面截图与交互约定见 [界面设计](docs/design/README.md)。

---

## 现在能做什么

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>对话、看板与日程跟进</strong><br/>
      在网页中对话、查看今日看板与现状卡、修改本地日程和待办，或给事项设置提醒（<code>pa-ui</code> · <code>pa-agenda</code> · <code>pa-agentmsg</code>）。
    </td>
    <td width="50%" valign="top">
      <strong>邮件收取、筛选与晨报</strong><br/>
      只读归档并搜索邮件，自动筛出需立即告知的事，其余有用条目汇总进晨报；草稿默认经人工确认后发送（<code>pa-mail</code> · <code>pa-sense</code>）。
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>夜间记忆整理与纠偏</strong><br/>
      每晚在空闲窗口执行 Dreaming 整理原话与跟进事项；次日晨报可回看记忆结果、纠正错误或要求不再记录（<code>pa-mem</code>）。
    </td>
    <td width="50%" valign="top">
      <strong>独立浏览器、多端与边界防护</strong><br/>
      用常驻 Chrome + noVNC 办理网页事务并随时接管，登录/提交默认走审批，付款完全交给用户；网页、飞书与 Telegram 共享同一主会话。微信、企业微信为独立插件，语音支持实时通话，眼镜来源仍在计划中。
    </td>
  </tr>
</table>

---

## 安装

需要一台常驻 Linux 主机与 **Node.js >= 24.9**，发行版通过 [pa-app](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md) 安装 DeepSeek Harness `0.2.2-rc.5` 与各功能模块。

```sh
git clone --recurse-submodules https://github.com/Tobi1chi/DSH-OpenPA.git
cd DSH-OpenPA
npm ci --ignore-scripts
npm run build

# 配置环境变量并启动
cp env.example .env && chmod 600 .env   # 填入 DEEPSEEK_API_KEY
bin/pa doctor
bin/pa start
```

> 完整的目录布局、SSH 端口转发、邮箱接入、Chrome/noVNC 浏览器安装与开机自启步骤，见 [安装指南](docs/install.md) 与 [pa-app README](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md)。

---

## 模块

### 核心模块（由 `pa-app` 默认组装）

| 仓库 | 职责 | 状态 | 本站文档 |
| --- | --- | --- | --- |
| [pa-app](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md) | 发行 profile、安装脚本、启动命令与每日任务 | `默认组装` | [组装](docs/modules/pa-app.md) |
| [pa-ui](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-ui) | 看板、事件、对话、设置与浏览器视图 | `默认组装` | [网页](docs/modules/pa-ui.md) |
| [pa-agentmsg](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-agentmsg) | 助理间消息、现状卡、提醒与主动通知预算 | `默认组装` | [消息总线](docs/modules/pa-agentmsg.md) |
| [pa-sense](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-sense) | 只读来源契约、来源接入与首批连接器 | `默认组装` | [感知](docs/modules/pa-sense.md) |
| [pa-mail](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-mail) | IMAP 归档、搜索、草稿与经审批的 SMTP 发送 | `默认组装` | [邮件](docs/modules/pa-mail.md) |
| [pa-agenda](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-agenda) | 本地日程与待办 | `默认组装` | [日程](docs/modules/pa-agenda.md) |
| [pa-mem](https://github.com/Tobi1chi/pa-mem) | 长期记忆、召回、夜间整理与纠正 | `默认组装` | [记忆](docs/modules/pa-mem.md) |
| [pa-policy](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-policy) | 外部内容入口检查与审计 | `默认组装` | [内容策略](docs/modules/pa-policy.md) |
| [pa-browser](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-browser) | Chrome 子助理、网页操作与人工接管 | `默认组装` | [浏览器](docs/modules/pa-browser.md) |
| [pa-imgateway](https://github.com/Tobi1chi/pa-imgateway) | IM 配对、路由、队列与审批应答 | `默认组装` | [通道网关](docs/modules/pa-imgateway.md) |
| [pa-remote](https://github.com/Tobi1chi/pa-remote) | 手机配对与加密传输 | Git 子模块 | [说明](https://github.com/Tobi1chi/pa-remote#readme) |
| [手机通道](https://github.com/Tobi1chi/pa-imgateway/tree/main/app) | 手机消息与通话邀请 | 默认组装 | [协议](https://github.com/Tobi1chi/pa-imgateway/blob/main/app/docs/protocol-notes.md) |

### 通道适配器与多模态扩展

| 仓库 | 职责 | 状态 | 本站文档 |
| --- | --- | --- | --- |
| [pa-imgateway-feishu](https://github.com/Tobi1chi/pa-imgateway/tree/main/feishu) | 飞书与 Lark 机器人适配器 | `默认可选 · 有配置时启用` | [飞书](docs/modules/pa-imgateway-feishu.md) |
| [pa-imgateway-telegram](https://github.com/Tobi1chi/pa-imgateway/tree/main/telegram) | Telegram Bot 适配器 | `默认可选 · 有配置时启用` | [Telegram](docs/modules/pa-imgateway-telegram.md) |
| [pa-imgateway-wecom](https://github.com/Tobi1chi/pa-imgateway/tree/main/wecom) | 企业微信智能机器人适配器 | `独立插件 · 仅假企微验证` | [企业微信](docs/modules/pa-imgateway-wecom.md) |
| [pa-imgateway-weixin](https://github.com/Tobi1chi/pa-imgateway/tree/main/weixin) | 微信 ClawBot 适配器 | `独立插件 · 未真机实测` | [微信](docs/modules/pa-imgateway-weixin.md) |
| [pa-voice](https://github.com/Tobi1chi/pa-voice) | 实时语音通话与委派 | Git 子模块 | [语音](docs/modules/pa-voice.md) |

### 评测与基准

| 仓库 | 职责 | 状态 | 本站文档 |
| --- | --- | --- | --- |
| [pa-mem-bench](https://github.com/Tobi1chi/pa-mem-bench) | 中文个人记忆数据集与对比评测框架 | `评测基准` | [记忆评测](docs/modules/pa-mem-bench.md) |
| [pa-policy-eval](https://github.com/Tobi1chi/pa-policy-eval) | 独立的双语提示注入检测评测集（含保密 test 划分） | `评测数据集` | [策略评测](docs/modules/pa-policy-eval.md) |

---

## 文档

| 类别 | 入口 |
| --- | --- |
| **安装与使用** | [安装指南](docs/install.md) · [设置说明](docs/config.md) · [界面设计](docs/design/README.md) |
| **架构与扩展** | [系统架构](docs/architecture.md) · [模块索引](docs/modules/README.md) · [扩展开发](docs/extend/README.md) · [参与开发](docs/contributing.md) |
| **协作与索引** | [Agent 指南](AGENTS.md) · [机器可读索引](llms.txt) · [架构决策记录](.arch/ground_truth.md) |

## 许可

本仓库采用 [MIT](LICENSE) 许可。各实现仓库的许可与第三方声明见各自仓库。
