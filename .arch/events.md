# 事件目录

<!-- 由 pa-app 的 node scripts/arch/build.mjs 从代码生成，请勿手改。 -->

下表列出发行配置的静态订阅。运行时，助理还可用 watch 订阅具体来源和事件。

桌面等高频观测跳过静态订阅，按原始事件逐条匹配 watch。主 PA 显式订阅命中时可提前醒来，空闲心跳另取当前状态和聚合变化。唤醒后由助理决定是否行动。

| 事件 | 发布方 | 唤醒 | 阶段 |
|---|---|---|---|
| `digest.morning` | pa-shell | 主 PA（订阅 `digest.morning`） | 底座 → 交互 |
| `dream.done` | pa-agentmsg，代夜间整理发布 | 没有助理订阅 | 整理 |
| `dream.done` | pa-shell，代夜间整理发布 | 没有助理订阅 | 整理 |
| `dream.failed` | pa-shell，代夜间整理发布 | 没有助理订阅 | 整理 |
| `dream.followups` | pa-shell，代夜间整理发布 | 没有助理订阅 | 整理 |
| `mail.account` | pa-mail | 没有助理订阅 | 感知 |
| `mail.new` | pa-mail | 没有助理订阅 | 感知 |
| `mobile.sample` | pa-remote | 没有助理订阅 | 交互 |
| `sense.*` | pa-sense | 没有助理订阅 | 感知 |
| `voice.ended` | pa-voice | 没有助理订阅 | 交互 |
| `voice.undelivered` | pa-voice | 没有助理订阅 | 交互 |

## 不走事件的消息

- 用户的话：pa-imgateway 调用总线，直接进主 PA 的收件箱。
- Watch → 主 PA：宿主验证判断后入队
- 自主探索 → 主 PA：仅经免打扰和配额检查的建议，由主 PA 判断是否联系用户
- Recall → 主 PA：仅同一轮下一次推理前交付有效引用
- 夜间整理 → 主 PA：成功事务保存周期边界、静态双文档和反思，dream.done 仅通知批次
- 主 PA → 子助理：用 `browser`、`coding`、`send_message` 委派任务
