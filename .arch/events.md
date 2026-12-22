# 事件目录

<!-- 由 pa-app 的 node scripts/arch/build.mjs 从代码生成，请勿手改。 -->

下表从源码中的外部事件封装静态提取，订阅来自发行配置。经 pa-sense 转发时，来源事件会带上来源名，例如 `mail.new` 变为 `sense.mail.new`。

| 事件 | 发布方 | 静态订阅 | 阶段 |
|---|---|---|---|
| `digest.morning` | pa-shell | 主 PA（订阅 `digest.morning`） | 底座 → 交互 |
| `dream.done` | pa-shell，代夜间整理发布 | 无静态订阅 | 整理 |
| `dream.failed` | pa-shell，代夜间整理发布 | 无静态订阅 | 整理 |
| `dream.followups` | pa-shell，代夜间整理发布 | 无静态订阅 | 整理 |
| `mail.account` | pa-mail | 无静态订阅 | 感知 |
| `mail.new` | pa-mail | 无静态订阅 | 感知 |
| `mobile.sample` | pa-remote | 无静态订阅 | 交互 |
| `sense.*` | pa-sense | 无静态订阅 | 感知 |
| `voice.ended` | pa-voice | 无静态订阅 | 交互 |
| `voice.undelivered` | pa-voice | 无静态订阅 | 交互 |

## 运行时 Watch

无静态订阅的事件也可能触发判断。默认 `w-0` 兜底处理符合条件的来源事件和 `dream.followups`。桌面等高频观测跳过静态订阅，按原始事件逐条匹配，空闲心跳另取状态和变化摘要。

明确订阅可直达主 PA，或在结构化匹配后用 `target=fork` 和 `task` 交给 Watch 做语义判断。是否联系用户由主 PA 决定。[订阅与示例](../docs/modules/pa-agentmsg.md#结构化订阅)

共享 Topic 另走[总线内部通知](../modules/pa-agentmsg/packages/core/src/index.ts)。`topic.created`、`topic.updated` 和 `message.created` 可触发匹配的订阅。`topic.closed` 取消绑定该话题的订阅。

## 会话交接与委派

主 PA 调用 `browser` 或 `coding` 时，DSH 通过 `spawn` 启动独立会话，先返回名字。
主 PA 用 DSH `send_message` 按名字补充条件。任务结束看父会话通知，对用户交付看通道回执。[委派流程](../docs/delegation.md)

| 路径 | 交接内容 |
|---|---|
| pa-imgateway · IM 网关 → pa-agentmsg · 消息总线 | 绑定用户来信经 userMessage 进入主人收件箱 |
| Voice · 通话文字分支 → 主 PA | 挂断后经总线静默追加一份通话摘要，显式委派独立送达 |
| 主 PA → Coding Worker | 交代目标、工作目录和验证要求，可用 DSH send_message 按名补充条件 |
| 主 PA → Browser Worker | 交代页面目标和操作边界，用户交还控制权后可按名续叫 |
| Coding Worker ↔ Browser Worker | 双方可用 discussion 在同一 Topic 交换复现步骤和验证结果 |
| Coding Worker → 主 PA | DSH 向仍在线的父会话通知结束状态，主 PA 核查改动和测试 |
| Browser Worker → 主 PA | DSH 向仍在线的父会话通知结束状态，主 PA 核查页面证据或接管请求 |
| Watch → 主 PA | context 静默追加。notify 经宿主审核再唤醒，由主 PA 决定是否联系用户 |
| 空闲心跳 → 主 PA | 每次心跳静默追加一条结果供后续 Fork 继承，独立于话题与日记 |
| Recall → 主 PA | 按原请求交回新增证据，复核当前授权与周期，重复或失效项只记诊断 |
| 夜间整理 → 主 PA | pa-mem 成功提交后，下一周期从新边界读取固定双 L2 与可选回顾 |
