# 模块索引

先按**谁拥有这份状态**找模块，再查它怎样经 Cordis 接入 DSH。下面描述当前发行版的实现与加载条件。实际清单看 [`setup`](../../bin/pa.mjs)、[发行 patch](../../profile/cordis.patch.yml) 与用户层覆盖。`PA_OFF` 可以排除已安装的插件。配置了 bundle 后，仍可能需要凭据、配对、模型服务或浏览器进程。

## 默认发行

| 职责与说明 | 输入 → 输出 | 首个源码入口 · 邻近测试 |
| --- | --- | --- |
| [pa-app](pa-app.md) · 发行、Shell、定时 | 配置 → profile、工具视图、每日任务 | [cli.ts](../../packages/shell/src/cli.ts) · [profile.test.ts](../../packages/shell/test/profile.test.ts) |
| [paFork](../context.md) · 分支基础设施 | 父会话、角色和历史策略 → 独立运行句柄或结果 | [plugin.ts](../../packages/fork/src/plugin.ts) · [branches.test.ts](../../packages/shell/test/branches.test.ts) |
| [pa-agentmsg](pa-agentmsg.md) · 消息总线 | 输入和订阅 → 批次、卡、Topic、Watch 与提醒 | [createCore](../../modules/pa-agentmsg/packages/core/src/index.ts) · [core.test.ts](../../modules/pa-agentmsg/packages/core/test/core.test.ts) |
| [pa-mem](pa-mem.md) · 记忆 | 原话、行动与日记 → 召回、证据、周期快照 | [plugin.ts](../../modules/pa-mem/packages/dsh/src/plugin.ts) · [dream.test.ts](../../modules/pa-mem/packages/dsh/test/dream.test.ts) |
| [pa-ui](pa-ui.md) · Web | 读取各服务，渲染看板、事件、对话和设置 | [src](../../modules/pa-ui/src) · [board.test.ts](../../modules/pa-ui/test/board.test.ts) |
| [pa-sense](pa-sense.md) · 来源 | 连接器 → 可回读的引用、查询与可选事件 | [gateway.ts](../../modules/pa-sense/packages/dsh/src/gateway.ts) · [connectors.test.ts](../../modules/pa-sense/packages/connectors/test/connectors.test.ts) |
| [pa-mail](pa-mail.md) · 邮件 | IMAP → 本地归档和事件，草稿 → 受控外发 | [send.ts](../../modules/pa-mail/packages/dsh/src/send.ts) · [sync.test.ts](../../modules/pa-mail/packages/core/test/sync.test.ts) |
| [pa-agenda](pa-agenda.md) · 日程待办 | 用户安排 → 本地事件、待办和查询 | [tools.ts](../../modules/pa-agenda/packages/dsh/src/tools.ts) · [plugin.test.ts](../../modules/pa-agenda/packages/dsh/test/plugin.test.ts) |
| [pa-policy](pa-policy.md) · 检查 | 外部材料 → 风险处置，动作类型 → 审批偏好 | [approval.ts](../../modules/pa-policy/packages/dsh/src/approval.ts) · [plugin.test.ts](../../modules/pa-policy/packages/dsh/test/plugin.test.ts) |
| [Coding Worker](../delegation.md) · DSH 预设 | 任务和 cwd → 修改、验证、结束通知 | [preset-coding](../../profile/cordis.patch.yml) · [依赖与验证范围](../delegation.md#复核入口) |
| [pa-browser](pa-browser.md) · 浏览器预设 | 任务 → Chrome 窗口、动作检查、接管与回报 | [preset.ts](../../modules/pa-browser/packages/dsh/src/preset.ts) · [plugin.test.ts](../../modules/pa-browser/packages/dsh/test/plugin.test.ts) |
| [pa-imgateway](pa-imgateway.md) · 通道网关 | 平台消息 → 主人输入，回复与审批 → 通道队列 | [inbound.ts](../../modules/pa-imgateway/gateway/packages/core/src/inbound.ts) · [host.test.ts](../../modules/pa-imgateway/gateway/packages/core/test/host.test.ts) |

## 设备与可选通道

| 模块 | 何时接入 | 职责与核对入口 |
| --- | --- | --- |
| [pa-remote](../../modules/pa-remote/README.md) | 手机远程连接需另构建 Rust sidecar | 设备配对、加密传输、撤销、[边缘同步](../../modules/pa-remote/src/core/edge.ts) · [plugin.test.ts](../../modules/pa-remote/test/plugin.test.ts) |
| [手机通道](../../modules/pa-imgateway/app/docs/protocol-notes.md) | 有 App 配置或装配了 pa-remote | 聊天、来电与设备绑定 → IM 网关。[适配器](../../modules/pa-imgateway/app/src/dsh/plugin.ts) · [配对联调](../../modules/pa-imgateway/app/test/gateway.test.ts) |
| [pa-voice](pa-voice.md) | 启动时指定 `PA_VOICE_PROVIDER`，按需配置语音后端 | 通话、播放、语音消息与委派。[插件](../../modules/pa-voice/packages/dsh/src/plugin.ts) · [测试](../../modules/pa-voice/packages/dsh/test/plugin.test.ts) |
| [飞书 / Lark](pa-imgateway-feishu.md) · [Telegram](pa-imgateway-telegram.md) | 有各自的 `config.json` 时装配 | 平台协议、收发与回执，绑定和审批共用网关 |
| [企业微信](pa-imgateway-wecom.md) · [微信 ClawBot](pa-imgateway-weixin.md) | 单独加载并配对 | 安装工作区依赖与运行时启用分开 |

源码链接以递归检出为准。四个 Git 子模块为 [pa-mem](https://github.com/Tobi1chi/pa-mem)、[pa-voice](https://github.com/Tobi1chi/pa-voice)、[pa-imgateway](https://github.com/Tobi1chi/pa-imgateway) 和 [pa-remote](https://github.com/Tobi1chi/pa-remote)。在线查阅可从对应仓库进入，精确版本以主仓 gitlink 为准。手机客户端另仓维护，服务端的[移动边缘设计](../design/mobile-edge.md)包含分期目标。

## 独立插件和工具

[pa-mem-bench](pa-mem-bench.md)评估记忆与召回，[pa-policy-eval](pa-policy-eval.md)评估外部内容检查。两者的数据与结果独立于默认运行环境和单元测试。

[系统架构](../architecture.md) · [典型流程](../flows.md) · [开发与测试命令](../contributing.md) · [扩展接口](../extend/README.md)
