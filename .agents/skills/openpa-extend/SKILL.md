---
name: openpa-extend
description: 为 OpenPA 开发或接入新能力。适用于给 Coding 或 Main 安装技能、配置 MCP 服务、管理本地插件、添加感知来源和 PA Shell 命令、接入消息平台或界面。
---

# 给 OpenPA 增加能力

先明确用户希望 PA 看见什么、可以做什么、哪些动作要本人确认，以及怎样回读结果。用一条具体的用户需求和验收动作贯穿开发。主 PA 负责定范围、派工和验收，较大的实现交给 Coding，带上项目目录、约束和这个技能名。

| 需求 | 先看哪里 |
| --- | --- |
| 给 Coding 或 Main 配置已有技能、MCP，或启停本地插件 | [按目标安装、验证与撤销](references/management.md) |
| 查询状态、接收变化、按引用回查 | [Sense 来源与事件](references/sense.md) |
| 添加能执行的操作、设置权限、查询帮助 | [PA Shell 私有命令](references/commands.md) |
| 收发平台消息、送达和配对 | 仓库 `docs/extend/channels.md` 中的 IM Gateway |
| 看板、手机视图、设置 | 技能 `pa-ui-extend` 和 `docs/extend/slots.md` |
| 复用已有工具的工作流程 | `docs/extend/skills.md` |

1. 在目标仓库先读 `AGENTS.md`，找现有能力，按表组合最少的接口。Sense 负责状态和事件。动作命令按插件树归属。
2. 参照 [Home Assistant 模拟插件](assets/ha/plugin.mjs)，先在插件中绑定命名空间 `ha`，再注册相对命令 `light`。同一插件的操作统一从 `pa ha` 进入，真实子插件在父路径下再加一级。把房间和实体作为目标参数。用 `pa ha --help` 查下一层，用 `pa ha light --help` 查参数。
3. 按[安装、验证和回滚](references/install.md)跑通样例。接入其他插件时一起换包名、条目 ID、来源、插件路径和叶子授权名。
4. 在隔离环境先验证发现、帮助、无权拒绝、授权操作、状态回读和卸载。保留原有审批与作用域，命令详情按需查。真实账号、凭据、设备操作和部署遵循用户授权。
5. 交付可运行命令、实际回执、涉及的权限、撤销方式和未验证边界。

Main 在 CLI 中用 `pa extend --help` 查看资源，按需运行 `pa extend '{"file":"references/commands.md"}'`。Coding 和 Codex 从本技能目录按相对路径读。
