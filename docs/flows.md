# 事件与交互流程

从[架构](architecture.md)挑选一条真实链路深入追踪。以下流程以默认发行版与已配置对应通道为基础，通过典型场景展示事件如何在感知、总线、记忆与 Main 之间流转，并配合工作区、账号与审批机制稳健执行。

## 流程一：新邮件如何出现

一封面试改期邮件和一条手机亮屏上报同时抵达：前者值得立即核实并提醒你，后者则安静沉淀为设备状态观测。OpenPA 将 **消息抵达、模型研判、主动打扰** 拆成三道清晰关卡，让感知常开而打扰克制。

```mermaid
flowchart TD
  M["新邮件"] --> S["pa-sense"]
  M -->|直投| B["pa-agentmsg<br/>去重、匹配订阅"]
  R["手机观测"] --> S
  S --> B
  B -->|静默观测| X["保留观测"]
  B -->|需判断| W["Watch 核对"]
  B -->|直达或显式唤醒| P["Main 复核"]
  W -->|context| C["静默追加到 Main"]
  W -->|later| D["留待晨报"]
  W -->|notify 通过检查| P
  P -->|决定提醒| U["im_send"]
```

1. **来源归档**：初次邮件回填建立本地归档与 UID 基线，随后每封新邮件由 [pa-mail](../modules/pa-mail/packages/core/src/sync.ts) 排入待发表队列。接入[邮件连接器](../modules/pa-sense/packages/connectors/src/mail.ts) 后，事件全程保留可回读引用，总线自动识别跨路由重复投递。测试见 [sync.test.ts](../modules/pa-mail/packages/core/test/sync.test.ts)。
2. **精准分流**：在 [`createCore` 的 `publish`](../modules/pa-agentmsg/packages/core/src/index.ts) 中，事件依次经过稳定 ID、`asked`、订阅过滤与静默状态核验。合格的非观测来源事件与 `dream.followups` 默认进入 `w-0` 研判；普通设备观测默认静默沉淀，需要关注特定通知时可通过订阅精准匹配（例如 `phone.notifications` 的新增与更新）。另见[手机上报](../modules/pa-remote/src/core/edge.ts)与[来源转换](../modules/pa-remote/src/core/edge-source.ts)。
3. **语义研判**：[Watch 分支](../modules/pa-agentmsg/packages/dsh/src/plugin.ts)结合任务说明、打扰规则、当前时间与本批授权资料，逐条输出 `ignore / context / later / notify / retry` 与判断依据。[宿主](../modules/pa-agentmsg/packages/core/src/watch.ts)核对引用、执行去重与重试，并将普通主动通知与免打扰及日预算协同管理；你明确交办的委托则走独立直达通道。
4. **Main 复核**：`notify` 将建议连同证据交给 Main。Main 可按线程回读后续邮件、核对日历后再决定是否联系你，需要持续跟进时建立现状卡或定时提醒。详见[订阅语法](modules/pa-agentmsg.md#结构化订阅)。

## 流程二：用户说「明早提醒我」

以下展示来自已绑定 IM 的一次提醒交办（总线在当轮生成用户消息编号 `m-N`）：

```mermaid
sequenceDiagram
  participant U as 用户
  participant P as 主 PA
  participant B as pa-agentmsg
  participant H as DSH 会话
  U->>P: 明早提醒我确认这件事
  opt 已有话题或需要持续跟进
    P->>B: 复用话题，或 open_topic 创建现状卡
  end
  P->>B: watch(at, note, cause)，可关联 topic
  B-->>P: 返回提醒编号
  P-->>U: 确认时间
  Note over B,H: 到点后事务中消费提醒并写系统消息
  B->>H: 唤醒或插话
  H->>P: pre-step 领取提醒和相关卡片
  P-->>U: im_send 转告
```

- **一次性提醒**：`watch` 登记目标时间与内容，并在具备当轮消息编号时用 `cause` 关联 `m-N`（Web 端普通定时提醒可直接登记）。到点后由总线在事务中消费提醒、写入系统消息并准时唤醒 Main；明确提醒拥有独立通道，准时触达。
- **持续跟进**：结合 `open_topic` 创建或复用现状卡并关联 `topic`。绑定承诺卡的判断订阅需配合当轮委托、匹配的 `commitmentId` 与 `target=fork`（见[授权检查](../modules/pa-agentmsg/packages/core/src/watch.ts)），到复查时间由 Main 核对最新证据。
- **同步日程**：需要安排进日历时调用 `calendar` 写入，轻量提醒则直接由总线独立完成。

参考 [watch 注册、定时与结算](../modules/pa-agentmsg/packages/core/src/index.ts) 与 [总线用例](../modules/pa-agentmsg/packages/core/test/core.test.ts)（搜索 `watch`、`reminder`）。

## 流程三：浏览器事务、接管与审批

```mermaid
sequenceDiagram
  actor U as 用户
  participant M as Main
  participant C as Browser
  participant H as 浏览器与审批
  U->>M: 请代办网页事务
  M->>C: browser 派工
  C->>H: 打开并读取页面
  opt 需要人工接管
    C-->>M: browser_handoff
    M-->>U: 转告原因和链接
    U->>H: 接管，操作后交还
    M->>C: send_message 续叫
    C->>H: 重新读取页面
  end
  opt 需要 DSH 审批
    C->>H: 请求执行目标动作
    H-->>U: 展示本次操作
    U-->>H: 批准或拒绝
    H-->>C: 返回决定或中断
  end
  C-->>M: 结果或卡点
  M-->>U: im_send
```

每个浏览器任务拥有独立窗口，并共享同一部署的 Chrome 登录态（多任务并行时保持各自操作页面互不干扰）。遇到登录、验证码或需要你亲自确认的环节时，Browser 通过 `browser_handoff` 清晰说明原因并提供查看入口；Web 预览默认只读，点击接管后在当前步骤边界平稳移交输入控制，交还后由子助理重新读取最新页面继续推进。

审批与接管各司其职：**审批**决定是否执行特定工具动作，**接管**将实时输入控制交给你，支付等敏感环节始终由你亲自完成。若在审批等待期间直接接管页面，原待批步骤自动结束，交还后基于最新状态重新评估。

对照 [浏览器插件](../modules/pa-browser/packages/dsh/src/plugin.ts)、[动作规则](../modules/pa-browser/packages/core/src/policy.ts)与[插件测试](../modules/pa-browser/packages/dsh/test/plugin.test.ts)。续叫时通过原任务名寻址并确认最新页面状态即可。

## 流程四：夜间整理到晨报

```mermaid
sequenceDiagram
  participant S as Shell
  participant D as Dream
  participant M as pa-mem
  participant B as 总线
  S->>M: 固定本轮范围
  S->>D: paFork.create
  D->>M: 按页读日记、查证
  D->>M: 提案与 dream_note
  D->>M: 单独 dream_finish
  alt 提交成功
    M->>M: 保存修订和新边界
    M-->>S: 已提交批次
    S->>B: dream.done
    opt 有后续事项
      S->>B: dream.followups
    end
  else 提交前失败
    M-->>S: 保留原边界
    S->>B: dream.failed
  end
  Note over S,B: 晨报按自己的时间表触发
  S->>B: digest.morning
  B->>B: 准备批次并唤醒 Main
```

- [每日调度](../packages/shell/src/daily.ts)默认在北京时间 00:10 执行 Dream、08:00 触发晨报，同时支持随时手动触发（补跑与重试机制见 [pa-app](modules/pa-app.md)）。[`dreamDriver`](../packages/shell/src/dream.ts) 通过 `paFork` 启动隔离整理会话，依赖 `journal_read` 与受限 Shell 稳健推进进度。
- [整理会话](../modules/pa-mem/packages/dsh/src/dream.ts)使用 `pa journal read '{"cycle":true}'` 按页完整读取全周期日记（依 `1/3` 等页码连续推进，保障每页完整处理）。Dream 审阅卡片、标注提醒反馈、在 `reflection` 记下次日参考的思考，并在证据充分时提交修订。测试见 [dream.test.ts](../modules/pa-mem/packages/dsh/test/dream.test.ts)。
- 事务提交成功后平滑[换日](context.md#跨过一次换日)，同时保持 Main 会话 ID 连续并完整保留整理期间的新消息。`dream.followups` 交由 Watch 分流；Dream 通过 `dream_brief` 准备晨报备稿，早晨由独立时钟唤醒 Main，通过 `morning_brief` / `pa brief` 综合整理并经 `im_send`（携带 `morning=true` 与 `items`）统一发送与核对[网关回执](../modules/pa-imgateway/gateway/packages/dsh/src/im-send.ts)。

## 状态存在哪里

| 记录类别 | 权威存储位置 | 核心职责 |
| --- | --- | --- |
| 现状卡与话题（things） | `run/data/pa-agentmsg/agentmsg.db` | 以结构化卡片追踪每件在办事项（目标、负责人、状态、已知、下一步、等待、期限与版本），关联讨论历史与证据复查。 |
| 收件箱、请求与提醒 | 同库 `owner_inbox`、`inbox`、`requests`、`assignments`、`watches` 表 | 清晰管理待领、当前轮交付、结算与重试；定时提醒独立落盘并在到点时准时唤醒归属角色。 |
| 通道入站、出站与绑定 | `run/data/pa-imgateway/gateway/gateway.sqlite` 及各平台适配器库 | 维护主人身份绑定、待交付内容、发送幂等 key、审批按钮与重试状态。 |
| 来源、原文与引用 | `run/data/pa-sense/sense.sqlite` 及邮件、日程各自 SQLite | 通过 `mail:…`、`calendar:…` 等统一引用跨模块直达原文，支持推送与按需查询两种模式。 |
| 对话、日记与长期记忆 | `run/home`（DSH 会话）、`run/data/pa-mem/daylog/`（原始日志）、`run/data/pa-mem/mem.db`（三层记忆） | 兼顾原话可追溯、按需召回、历史修订留痕与按指令纠正。 |
| 主动出现与用户规则 | 消息库 surfacing 记录 + 主 PA「信息筛选规则」卡（`attention-rules`） | 关联发话理由、话题引用与用户反馈，让 Watch 越用越懂你的节奏。 |
| 内容审计与隔离 | `run/data/pa-policy/audit.jsonl` 与可选隔离目录 | 记录来源检查结果与高风险原文隔离，与 DSH 审批流和网关回执协同工作。 |
| 界面与运行偏好 | DSH profile 配置、`run/data/avatars/`、`run/data/pa-browser/` | 各插件配置归位存储，独立维护头像素材与浏览器用户目录。 |

上述路径以默认 `PA_RUN` 为基准。发行 profile 默认关闭 DeepSeek 会话日志上报；调用云端模型、向量、重排或审查服务时仅发送当前任务所需数据，本地出处标记负责内部证据溯源，云端数据留存遵循对应服务商策略。

## 审批与信任边界

OpenPA 清晰区分用户输入、系统状态与外部资料：IM 入站经网关验证主人绑定后作为真实用户交互送入 DSH；来自感知、网页、搜索与邮件的内容统一作为外部资料并携带来源标记。接入 `pa-policy` 的路由提供清洗、打标、遮盖与隔离能力，感知读工具自动完成外部内容包装，各模块按约定优雅处理检查结果，同时将原文安全归档在各自领域库中。

关键写操作的许可由宿主工具链与领域模块共同守护：默认发行版中，普通邮件外发、识别出的网页表单提交与网页登录均可在设置页配置审批开关（由 `pa-policy` 统一保存）。邮件确认精准绑定草稿与版本号，发送前再次核验；浏览器校验页面、窗口与目标并在接管后刷新状态。同一笔 DSH 审批支持在网页或已绑定 IM 便捷应答，以首个有效决定为准；开发者扩展新写操作时，可顺着同一套审批原语接入所需的授权确认。

## 界面模型

看板按天聚合今日焦点、日程、待办与提醒，重要卡片可一键置顶到手机端；事件页以开放或已结现状卡组织进展、历史与关联邮件；对话页沿用 DSH 工具流并将 `im_send` 渲染为清晰气泡，随时可展开内部思考与调用细节；设置页统一收敛人设、看板、模型分工、打扰策略、审批与通道状态。此外，系统还保留独立的编程视图（默认名为 Work，支持自定义名称）。

Web 扩展通过 `pa.board.widget` 与 `pa.chat.rail` 开放看板与侧栏插槽，经 Cordis 客户端注册即可自动获得统一的标题、布局与尺寸包装；配置扩展复用 DSH 的 `settings.section` 与 `configForms`（实时字段声明 `.volatile()`）。开发者可自由扩展数据服务与前端视图，同时复用意图清晰的现有授权路径。详见[界面设计](design/README.md)与[扩展指南](extend/README.md)。

[返回架构](architecture.md) · [委派与回执](delegation.md) · [上下文与记忆](context.md)
