# pa-mail

## 定位

pa-mail 是支持多账号的后台 IMAP/SMTP 客户端。它把信件归档在主机，给模型提供受限的搜索和读取，给用户保留现有邮箱 App 的用法。草稿可以保留在本地或同步到服务器，代发前按规则确认。

## 设计思路

采用现有邮箱而非另设邮件服务器，让用户继续用熟悉的客户端收发、改草稿和查已发送。收信按只读方式访问服务器，关注投递与索引。新信只提供注意力筛选的事实，通常无需进入主 PA 对话。对发信则把准备、人工确认和实际投递拆开：人在客户端改草稿、SMTP 结果不明或服务器归档延迟，都需要和一次正常重试区分。见[接入与通知决策](../../.arch/ground_truth.md)。

## 内部结构

| 包与代表文件 | 职责 |
| --- | --- |
| `packages/core/src/index.ts`、`config.ts` | `createMailService`、账号加载、生命周期和互斥锁。 |
| core 的 `sync.ts`、`archive.ts`、`mime.ts`、`store.ts`、`outbox.ts` | IMAP 连接与游标、邮件解析、线程和附件引用、SQLite 索引、待发布事件队列。 |
| core 的 `drafts.ts`、`draft-remote.ts`、`deliveries.ts`、`owner.ts` | 草稿的本地/服务器状态、服务器发送结果核对、主人身份验证。 |
| `packages/dsh/src/plugin.ts`、`tools.ts`、`send.ts`、`presentation.ts` | 注册工具与 `paMailSource`，选择事件发布路径，接入发送审批，给模型所见的外部正文加边界并交 `paPolicy` 检查。 |
| `packages/cli` | 账号设置、诊断、收信、搜索、草稿、确认发送与脚本化管理。 |

主要类型是 `MailService`、`SearchQuery`、`MailView`、`DraftView`、`SendPreview` 和 `SendOutcome`。源码在 [core/types.ts](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-mail/packages/core/src/types.ts)。

## 关键流程

### 收信与原文查询

1. 载入账号和授权配置，按文件夹 UID 游标同步。首次回填以 UID 基线区分存量与新到来信。并发启动时由一个进程持有收信租约，其他进程仍可读库。
2. 解析 MIME，把正文、线程、时间、位置和附件信息写本地归档。新信事件与归档进度关联，写入本地待发布队列。邮件正文和附件需要时再查。
3. DSH 适配器经 `paMailSource.subscribeNew` 让 pa-sense 订阅新信。pa-sense 在场时，事件交给它写入后才算确认。pa-sense 未加载或不接管邮件时，改为直接投给 `paAgentmsg`，事件保留自己的原始引用。
4. `mail_read` 分段读邮件或整条线索，指定附件序号时下载该附件。邮件文本在 `paPolicy` 存在时交它检查。PA 自有邮箱中声称来自主人的文字要通过可信 DMARC 或本地 DKIM 等校验，验证成功的主人说明由工具单独标识。

### 草稿确认与外发

1. `mail_draft` 建或更新草稿。配置了服务器草稿箱时，可让用户在现有客户端打开和修改。
2. `mail_send` 的前置逻辑调用 `prepareSend`，读取当前版本，生成含账号、收件人、主题、正文及附件的预览。普通外发默认请用户确认，未知结果的重发单独确认。
3. 同意后核心用草稿 ID、revision 和内容摘要重新核对，发现外部修改就显示新版并要求重新确认。工具拒绝或取消时结束本次发送。
4. SMTP 正文传输后断联时先查「已发送」，仍无定论则记录 `unknown`。服务可继续核对，用户决定是否接受重复投递的风险。

## 对外接口

- `createMailService(options: ServiceOptions): MailService`。`search(q: SearchQuery): SearchResult[]`、`read(q: ReadQuery): ReadResult`、`fetchAttachment(mailId, index)`。
- `prepareSend(draftId, options?): Promise<SendPreview>`；`send({ draftId, revision, contentHash, resendUnknown? }): Promise<SendOutcome>`。
- `paMailSource.search(q)`、`read({ id, offset?, maxChars? })`、`status()`、`failure()`、`subscribeNew(listener): () => void` 给网页和感知模块用。
- 工具 `mail_search`、`mail_read`、`mail_draft`、`mail_send({ draft_id, revision?, resend_unknown? })`；邮件侧事件可见为 `mail.new`、`mail.account`，感知接管后变成 `sense.mail.*`。

## 配置

插件 `dataDir`（默认 `$PA_DATA_DIR/pa-mail`，pa-app 用 `PA_MAIL_DIR` 指定）、`timing`、`enabled`（默认 true）选择路径、重连与轮询间隔和是否启用。账号配置含归属、IMAP/SMTP、安全方式、代理、回填与轮询、`folders.drafts` 和 `folders.sent`。`folders.drafts: "local"` 可仅留本地草稿。账号由用户运行 `bin/pa mail add` 加入。外发审批由 pa-policy 的 `approval.externalMail` 管理，没有 pa-policy 时默认确认。[配置与协议](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-mail/docs/contract.md)

## 数据与持久化

`<dataDir>/mail.sqlite`（pa-app 装配下在 `run/data/pa-mail/`）用 WAL 存邮件、FTS5 索引、游标、线程、事件 outbox、草稿和投递状态。附件在读取时才下载到 `attachments/`。账号参数在 `config.json`，授权码在 `secrets.json`，目录和凭据文件限制为当前用户。模型能用的 shell 沙箱应排除整个邮件数据目录。

## 测试

`npm test`、`npm run typecheck`。core 测试用假 IMAP/SMTP、代理和 DNS 夹具，覆盖配置、回填、同步、归档、草稿、主人验证以及结果不明的投递；DSH 测试检查工具、内容检查、事件发布路径和发送审批；CLI 测试覆盖账号、草稿和终端确认发送。另有 [验收入口](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-mail/acceptance/run.sh)。

## 已知限制与计划

真实邮箱登录、不同客户端的线程与已发送文件夹行为需要按平台验证。工具仅编辑纯文本草稿，无法自己添加附件或改富文本；可发送服务器已保存的既有附件和富文本。附件只下载不解析，正文解析上限 1 MiB。某些 IMAP 服务器缺少 UIDPLUS，删除自有草稿的核对存在短暂并发窗口。[真实邮箱验收清单](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-mail/docs/real-mailbox-checklist.md)
