# pa-imgateway-feishu

## 定位

通过飞书或 Lark 机器人与 PA 交互。支持文本、图片、语音、文件、群里 @、引用或话题回复、输入表情和审批卡。主会话、配对和审批决定由网关负责。

## 设计思路

默认在机器人私聊里交流，事项靠引用延续；审批卡写明具体动作，让用户离开电脑时也知道自己在批准什么。飞书要求约 3 秒内确认回调，所以适配器先把事件写进本地队列再确认，下载附件和交给网关由 worker 接着做。发送使用飞书的 UUID 去重，一小时内可用同一 key 安全重试。[飞书交互决策](../../.arch/open_items.md#已解决)

## 内部结构

`src/plugin.ts` 注册 Cordis 插件，`src/index.ts` 构造 `ChannelAdapter`。`connection.ts`、`inbound.ts`、`worker.ts` 负责接收和排队；`outbound.ts`、`render.ts`、`media.ts` 负责分片、卡片和附件；`typing.ts` 管输入表情；`store.ts` 管 SQLite。类型在 `src/types.ts`。

## 关键流程

1. 长连接收到消息或按钮事件后，先把事件写入本地队列，再确认回调。worker 按会话顺序下载附件并交给网关，失败后台重试，重启后继续。
2. 文本和附件映射为 `sink.message`，按钮映射为 `sink.action`。网关收妥后清掉正文，去重记录至少保留七天。
3. 出站按 key 记录各分片、上传凭证和消息 ID，重复提交只续发未完成的分片。`render` 决定用文本气泡还是卡片，带按钮的消息总用卡片。适配器支持用 `partial: true` 的卡片做流式更新（`editNeedsPartial`），但网关现在经 `im_send` 发完整消息，不用这条路径。

## 对外接口

`createFeishuAdapter(opts: FeishuOptions): ChannelAdapter`，由插件通过 `paImGateway.register(adapter)` 挂载。适配器实现 `start(sink)`、`send(message)`、`edit(conversation, id, message)`、`typing(conversation)` 和 `stop()`，声明 `idempotentSend: true`。[适配器源码](https://github.com/Tobi1chi/pa-imgateway/blob/main/feishu/src/index.ts)

## 配置

`$PA_DATA_DIR/pa-imgateway/feishu/config.json`（权限 0600）必填 `appId`、`appSecret`，可选 `domain`（`feishu`、`lark` 或自定义地址）、`account`、`render`、`threads`、`card.style`、`typingEmoji`、`urgent`、`maxDownloadBytes`、`rateLimits`。插件配置另有 `dataDir` 和 `timeouts`。pa-app 只在这个文件存在时加载本插件；缺少或填错时，网关状态会提示要补什么。建应用、开权限由用户完成。[设置清单](https://github.com/Tobi1chi/pa-imgateway/blob/main/feishu/docs/setup-checklist.md)

## 数据与持久化

`$PA_DATA_DIR/pa-imgateway/feishu/feishu.sqlite`（WAL）保存入站队列、最近会话、出站分片和编辑次数。附件存在 `files/<队列序号>/`，每小时清理成功交付满七天的附件和去重记录，未交付的继续保留。一个应用和数据目录只运行一个适配器实例。

## 测试

`npm run typecheck`、`npm test`。先构建本包和网关的 `@pa-imgateway/dsh`，再运行 `npm run test:integration`。用例使用假飞书服务器和假模型，覆盖连接、卡片、重试、网关一致性套件和真 DSH 联调。

## 演进与扩展空间

适配多租户飞书 / Lark 时可结合真机清单快速验证权限、手机端卡片与话题引用；对于长时间处于未知状态的发送任务，可在会话中确认后继续。后续计划引入 CardKit 流式卡片、大文件分块下载与断点续传能力。
