# 委派、协作与长输出

**Implemented** · DSH 驱动 Coding / Browser Worker 的启动、续叫与结果回报；OpenPA 在此之上统筹预设选择、共享讨论权限、工作状态持久化与对外交付。**Emergent Capability** · 模型能够灵活组合这些原语实现临时分工、跨任务交换假设与交叉复验，并由 Main 显式把控顺序与最终验收。

**源码捷径** · 主仓预设从 [`tool-coding`](../profile/cordis.patch.yml) 入手；`spawn`、`send_message` 与两层输出预算位于 DSH npm 依赖包中。根目录安装依赖后，可用以下只读命令快速定位核心符号（或直接查阅文末[复核入口](#复核入口)）：

```sh
d=node_modules/@deepseek-ai
rg -n 'startActivation\(|inheritsParentContext =|private notifySettlement\(' \
  "$d/dsh-tool-subagent/src/index.ts" "$d/dsh-subagent-spawn-in-process/src/index.ts" \
  "$d/dsh-subagent/src/manager.ts"
rg -n '64_000|DEFAULT_MAX_SPILL_BYTES =|maxInlineTokens: |async function bound\(' \
  "$d/dsh-bash-local/src/index.ts" "$d/dsh-base/cordis.patch.yml" \
  "$d/dsh-spill-policy/src/index.ts"
```

## 跟一次任务走完全程

下面以一个典型跨设备协作场景为例（图中将网关与总线合为一列，前者负责通道校验与投递，后者负责将工作交付给 Main）：你在已配对手机上发来「导出报错，修好后先别发布」，Main 派 Coding 修复工程、派 Browser 在测试页复现；执行中途你在网页补充「还得兼容旧格式」。留意图中标出的三个关键回执节点：

```mermaid
sequenceDiagram
  participant G as 网关与总线
  participant M as Main
  participant H as DSH
  participant C as Coding
  G->>M: 手机请求修复导出
  opt 需要共享材料
    M->>G: 创建讨论 T-7
  end
  M->>H: coding，指定任务与目录
  H->>C: spawn 新会话
  H-->>M: ① 启动，返回名字
  C->>C: 定位错误，按需回读
  G->>M: 用户追加旧格式要求
  M->>H: send_message
  H->>C: 按名字转交新约束
  opt 需要跨任务复验
    C->>G: discussion 回复 T-7
  end
  C-->>H: 结束状态与最后输出
  H-->>M: ② 通知在线父会话
  M->>M: 核对约束和测试结果
  M->>G: im_send 明确回复
  G-->>M: ③ 返回通道状态
```

### 入口和派工

- **从手机到 Main**：远程设备通过 [pa-remote](../modules/pa-remote/src/core/service.ts) 建立加密连接，经 [App 适配器](../modules/pa-imgateway/app/src/dsh/plugin.ts) 接入网关。[inbound.ts](../modules/pa-imgateway/gateway/packages/core/src/inbound.ts) 核验主人身份与群聊策略并去重后，交付给 `paAgentmsg.userMessage`；总线写入 `owner_inbox`，由 [host.ts](../modules/pa-agentmsg/packages/dsh/src/host.ts) 的 `steerOwner` 及时送达主会话。Web 端与主会话天然互通，设备传感数据则沿[感知分流](flows.md#流程一新邮件如何出现)进入系统。
- **选择最合适的执行者**：轻量命令可由 Main 直接完成；工程修改、构建测试交给 `coding`，真实页面操作交给 `browser`（详见[发行预设](../profile/cordis.patch.yml) 中的 `preset-coding`、`tool-coding` 与 `tool-browser`）。DSH `spawn` 为每个 Worker 启动纯净的独立会话，与继承可见历史的 [`paFork`](context.md#分支如何取上下文) 互补协作，两者可在同一进程内高效并行。
- **清晰交代上下文**：调用时提供 `description` 与 `prompt`，按需指定 `cwd`（默认沿用父工作目录，相对路径基于父目录解析）。写入权限由宿主沙箱与审批策略统一保障，多任务并行修改代码时预先约定各自负责的文件范围。

以下为调用 `coding` 的参数示例（实际使用时替换为当前工作区与 Topic 编号；`name` 省略时由系统自动生成并在启动回执中返回）：

```json
{
  "name": "export-fix",
  "description": "检查导出失败",
  "cwd": "/workspace/exporter",
  "prompt": "读取共享讨论 T-7 的复现步骤。仅改导出模块并跑相关测试，暂不发布。回复改动文件、复现与验证命令、结果和待补充验证项。"
}
```

任务进行中，Main 可通过 `send_message({"agent":"export-fix","message":"补测旧格式，保留已有字段。先报告兼容风险。"})` 精准向对应 Worker 传递新要求。送达回执确认新条件已交给子助理，随后由 Worker 结合当前进展执行复验并回报。

## Inline / Spill

**Implemented · DSH 依赖层。** Inline 让精炼结果直接进入模型视野，Spill 则把大体积输出持久化到文件并给出预览与路径，便于模型按需精准读取。它专职管理单次工具输出体积，与[历史压缩、Fork 投影及长期记忆](context.md)各司其职。以下以锁定版本 `0.2.2-rc.5` 的默认配置为例：

| 层级 | 执行组件 | 超出内联预算时的处理 | 精准回读方式 |
| --- | --- | --- | --- |
| 1. 本地前台 Bash | `dsh-bash-sandbox`（复用 `dsh-bash-local`，stdout / stderr 默认**各 64,000 字节**） | 保留输出尾部，同时将单流 64 MiB 以内的完整内容落盘保存 | 查看 `output truncated` 后的 `full output` 路径，按需定向读取 |
| 2. 工具展示内容 | `dsh-spill-policy`（`tools/post-execute` 估算 token，Base 默认 `maxInlineTokens: 12,500`） | 将完整文本与图片路径有序写入 spill 文件，向模型提供首尾预览与路径提示 | 按返回路径定位读取关键片段，保持主上下文清爽 |

**使用示例**：测试生成了 2 MiB 日志，首条异常位于第 40 行。模型通过预览拿到 spill 路径（或经第二层预览找到第一层 `full output` 路径），用获准的读取工具直接定位第 40 行附近即可拿到精准证据，同时保持 Main 上下文轻盈。

- `read`、显式结果替换与嵌套纯文本调用按自身规则展示；受限 Recall / Dream Shell 与后台命令同样各自配有独立的执行与输出读取路径。
- 本地 `dsh-spill-local` 按会话保存文件，并定期自动清理超过 30 天的历史文件；需要长期保留的产物可直接保存到项目目录中。

## 四种编号，四种操作

| 协作目标 | 使用的标识 | 协作机制 |
| --- | --- | --- |
| 给运行中的 Worker 补充新条件 | DSH 名字（如 `export-fix`） | `send_message` 精准寻址当前子任务树内成员。 |
| 向在线协作者发起定向请求 | `discussion` 参与者 ID（Worker 为会话 ID） | 通过 `request.to` 发出，受邀者查 `inbox` 并用 `answer` 回复。 |
| 共享复现记录或跨天追踪一件事 | `T-N` | `discussion` 共享 Topic 存放主帖与讨论；`open_topic / update_card` 现状卡记录目标、负责人、下一步与复查时间。 |
| 回应具体消息或追溯用户委托 | `m-N` | `replyTo` 精准指向原消息，Watch 委托可通过 `cause` 关联主人来信。 |

**共享范围**：在 [`agent/created`](../modules/pa-agentmsg/packages/dsh/src/plugin.ts) 的 `core.forum.bind` 中，Main 派生的 `coding` 与 `browser` 按会话 ID 自动接入共享讨论，释放时自动解绑。两者通过原生 `discussion` 交换材料，Main 在 CLI 模式下可使用 [`pa topic`、`pa msg`](modules/pa-agentmsg.md#共享讨论与-watch) 协同管理，各角色保持清晰独立的权限边界。

**状态推进**：[forum.ts](../modules/pa-agentmsg/packages/core/src/forum.ts) 持久化主帖修订与回复，通过版本校验保障并发编辑一致。关注功能维护阅读游标，由连续 `read` 推进；点名、回复与配套 Watch 规则共同驱动精准通知。

**定向请求**：`pending` 在对方查收后转为 `received`，回复后转为 `answered`，30 分钟超时或成员释放时通知 Main 及时处理。需要立即唤醒并向运行中 Worker 传入新要求时，优先使用 `send_message`。

## 回传、验收、交付

1. **自动结算回报**：DSH 以 `delivery: parent` 追踪任务完成，在父会话在线时自动送达终止状态与最终结果（空闲时排队、忙时插话；若子任务已直接回报则自动去重）。父会话重启恢复后，可结合工作区、共享讨论与未结现状卡随时续叫或推进。
2. **基于最新条件验收**：Main 对照全部最新要求核查改动、测试结果与关键证据，如实向你汇报已完成项与待补测项，并在现状卡上清晰记录后续动作，由 Main 与你共同把控合并与对外发布节奏。
3. **核对真实投递回执**：[`im_send`](../modules/pa-imgateway/gateway/packages/dsh/src/im-send.ts)（以及 CLI 模式的 `pa im send` 经 [`dispatch`](../packages/shell/src/cli.ts)）负责向 Web 或已绑定通道发送回复。通过 `paActions` 中的 `outcome` 清晰区分 `confirmed / queued / unknown / failed`，确保交付状态可核验；操作审批与[浏览器接管](flows.md#流程三浏览器事务接管与审批)分别守护动作许可与人工输入控制。
4. **跨天回溯**：次日跟进进展时，结合现状卡、真实仓库状态以及带出处的[行动与记忆](modules/pa-mem.md#核对共同经历)，即可一目了然。

## 复核入口

本地可从[架构看板中的 Coding Worker](../.arch/dashboard.html#agent_coding) 展开查看完整依赖图。DSH Base 还提供更丰富的团队与工作流原语；查看发行版 Main 当前启用的能力组合，可对照 [Main 工具配置](../profile/cordis.patch.yml)与[插件挂载逻辑](../modules/pa-agentmsg/packages/dsh/src/plugin.ts)。

测试套件分层覆盖关键链路：[App 与网关联调](../modules/pa-imgateway/app/test/gateway.test.ts)、[队列与重试](../modules/pa-imgateway/gateway/packages/core/test/host.test.ts)、[owner 插话与 send_message 包装](../modules/pa-agentmsg/packages/dsh/test/dsh.test.ts)、[批次与恢复](../modules/pa-agentmsg/packages/core/test/core.test.ts)，以及 [P22b 交付记录](design/watch-trace-rollout.md)中原生 Coding 参与共享讨论的联调验证。

在根目录执行 `npm ci --ignore-scripts` 后，以下路径位于 `node_modules/@deepseek-ai/` 下，便于直接深入核对宿主实现：

| 查阅主题 | 路径与核心符号 |
| --- | --- |
| 预设与默认值 | `dsh-base/cordis.patch.yml` → `subagent-spawn-in-process`、`spill-policy` |
| 启动与上下文隔离 | `dsh-tool-subagent/src/index.ts` → `startActivation`，`dsh-subagent-spawn-in-process/src/index.ts` → `inheritsParentContext` |
| 续叫与结算通知 | `dsh-tool-subagent-control/src/index.ts` → `send_message`，`dsh-subagent/src/manager.ts` → `sendMessage / notifySettlement`，同目录 `continuation-messages.ts` → `createSettlementMessage` |
| Bash 字节预算 | `dsh-bash-local/src/index.ts` → `maxOutputBytes`，`dsh-subprocess-local/src/output.ts` → `spillAll`，`dsh-tool-bash/src/render.ts` → `full output` |
| 展示 token 预算 | `dsh-spill-policy/src/index.ts` → `bound`，`dsh-spill-local/src/store.ts` → `saveTextFile`，同目录 `index.ts` → `cleanupPeriodDays` |
