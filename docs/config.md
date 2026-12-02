# 设置

以下路径以 `pa-app` 工作目录为基准。默认运行目录是 `run/`，也可由启动环境中的 `PA_RUN` 指定。启动默认值来自 `.env`、发行 profile 或模块 schema。schema 中标为 `.volatile()` 的字段在网页保存后不重载插件即可生效，下文记作「即时」。

**重启后的保留**。发行配置 `profile/cordis.patch.yml` 由 `@pa-app/shell` 作为 bundle 层加载。网页设置写进运行 profile 自己的 `run/home/profiles/pa/cordis.patch.yml`（用户层），这一层排在发行配置之后，`bin/pa start` 和 `restart` 不会覆盖它，重启后设置仍在。DSH 的 patch 按条目整块替换 `config`：网页保存某个条目时，会把该条目的完整配置（含 `!!js` 表达式）写进用户层，此后发行配置对该条目的改动都被用户层盖住。想回到发行默认，删掉用户层里对应的条目再重启。头像、通道配置、卡片和业务数据各自存文件或数据库，随运行目录保存。

## 身份与外观

| 网页位置 | 字段或文件 | 生效时机 |
| --- | --- | --- |
| 设置中以 PA 名字命名的页（默认「猫猫」） | `pa-ui.agentName`、`userTitle`、`persona`，对应名字、称呼、口吻 | 即时更新界面，主会话组装提示词时读取 |
| 外观 | `pa-ui.modeNames.assistant`、`modeNames.work`，默认「助理」「Work」，各最多 24 字符 | 即时 |
| 外观 | `pa-ui.accent`，六位十六进制主题色，默认靛蓝 `#4655D4` | 即时 |
| 同上 | `run/data/avatars/` 下的 `idle`、`busy`、`waiting` | 上传或重置后即时 |
| DSH 通用设置 | 语言和浅色/深色主题，发行默认语言为中文 | 由 DSH 管理 |
| `run/persona.md`，或 `PA_PERSONA_FILE` 指定的文件 | 主角色的额外口吻文本，基础角色指令在 `profile/cordis.patch.yml` 的 `pa-agentmsg.agents` | 重启读取 |

名字和称呼最多 40 字符，口吻最多 500 字符。头像接受正方形 PNG/GIF，边长最多 1024 像素、2 MB。示例见[身份、头像和颜色](extend/identity.md)。

## 看板

- 桌面「编辑看板」保存 `pa-ui.board.desktop`，每个组件记录 `id`、`on`、`span`、`order`。宽度用 4、6、8、12 栏。
- 设置「看板」保存 `pa-ui.board.phone.order`（`auto` 或 `fixed`）和 `board.phone.pins`。自动模式按紧急程度排序，手动模式可调整置顶顺序。
- 两端布局都即时保存。新增组件见[看板与对话侧栏](extend/slots.md)。

## 模型分工

模型用 `provider/model` 表示。网页显示已配置的服务商，设置写入各角色的插件。

| 角色 | 即时设置 | 启动默认 |
| --- | --- | --- |
| 主 PA | `pa-agentmsg.roleModels.main` | `PA_MAIN_MODEL` |
| 注意力中枢 | `pa-agentmsg.roleModels.info` | `PA_INFO_MODEL` |
| 浏览器子助理 | `pa-browser.model`，更新已创建的浏览器子助理并用于新任务 | `PA_BROWSER_MODEL` |
| 夜间整理 | `pa-shell.dreamModel`，用于下次整理 | `PA_DREAM_MODEL` |

有 DeepSeek key 时，主 PA、注意力中枢和夜间整理默认用 `deepseek-official/deepseek-flash`，否则用 `openai/gpt-6.1-terra`。浏览器子助理在有 OpenAI key 时默认用 `openai/gpt-6.1-terra`，否则用 flash。启动时只按上表四个启动变量和 `PA_PI_PROVIDERS` 生成 pi-ai 路由，网页改选的服务商若不在其中则没有路由。新增路由先更新启动环境并重启，再由用户执行 `bin/pa login <服务商>`，例如用 `openai-codex` 登录 ChatGPT 订阅。模型启动默认和网页覆盖可分别调整。

推理端点相关变量包括 `PA_DEEPSEEK_BASE`、`PA_OPENAI_BASE`、`PA_OPENAI_EFFORT`、`PA_SEARCH_BASE`。记忆规划和兜底整理有独立参数 `PA_CHAT_URL`、`PA_CHAT_MODEL`、`PA_CHAT_API_KEY`，嵌入使用 `PA_EMBED_URL`、`PA_EMBED_MODEL`、`PA_EMBED_INSTRUCT`，重排使用 `PA_RERANK_URL`、`PA_RERANK_MODEL`。凭证留在启动环境或本地服务商登录存储。见[记忆模块](modules/pa-mem.md)和[发行 profile](https://github.com/Tobi1chi/pa-app/blob/main/profile/cordis.patch.yml)。

## 打扰和审批

这些设置即时生效，由对应插件保存。

| 设置 | 字段 | 默认行为 |
| --- | --- | --- |
| 免打扰 | `pa-agentmsg.quietHours.enabled`、`start`、`end` | 关闭，预设区间 23:30–07:30，按总线时区 |
| 主动找你 | `pa-agentmsg.limits.dailyNotifyCap` | 网页可选少、适中、多（2、5、10 次/天），默认 5。启动 `PA_DAILY_NOTIFY_CAP=0` 表示不限 |
| 邮件外发 | `pa-imgateway.approval.rules.externalMail` | 开启，发送结果不明的重发始终确认 |
| 提交网页表单 | `pa-imgateway.approval.rules.submitForm` | 开启 |
| 浏览器登录 | `pa-imgateway.approval.rules.browserLogin` | 开启 |
| 删除文件 | `pa-imgateway.approval.rules.deleteFile` | 关闭，开启后覆盖常用直接删除的 bash/pwsh 命令 |
| 晨报 | `pa-shell.digestEnabled`、`digestAt` | 开启，08:00。启动时间可用 `PA_DIGEST_AT` 设置 |

免打扰只拦普通主动通知，紧急通知不受免打扰限制，但计入日上限。用户已交代的提醒和任务结果不受这两项限制。对主 PA 说「这种别再说」或「以后直接告诉我」，注意力中枢会更新筛选规则卡。付款固定交给用户。审批超时、外观和参数展示见[通道网关](modules/pa-imgateway.md)。

夜间整理的启动参数是 `PA_DREAM_AT`（00:10）、`PA_DREAM_TIMEOUT_MS`（30 分钟）、`PA_DREAM_MAX_STEPS`（80 步）和 `PA_DREAM_TOKEN_BUDGET`（0 为不限）。晨报与整理按北京时间（`Asia/Shanghai`，由 `bin/pa` 固定）。运行中可用 `bin/pa digest` 和 `bin/pa dream` 手动请求当天任务。

## 通道

网页「通道」显示状态和最近收发时间。各平台凭证由用户写入 `run/data/pa-imgateway/<通道>/config.json` 或用模块的登录命令取得。选项和独立安装方式见对应模块页。

| 通道 | 本地入口 | 生效时机 |
| --- | --- | --- |
| [飞书](modules/pa-imgateway-feishu.md) | `feishu/config.json` 中的 `appId`、`appSecret`、`domain` | 核对参数后重启并配对 |
| [Telegram](modules/pa-imgateway-telegram.md) | `telegram/config.json` 中的 `token`、`proxy`、`richMessages` 等 | 重启并配对 |
| [企业微信](modules/pa-imgateway-wecom.md) | `wecom/config.json` 中的 `botId`、`secret` 等 | 独立加载插件并配对 |
| [微信](modules/pa-imgateway-weixin.md) | `weixin/config.json` 可省略，登录生成 `account.json` | 独立加载插件，凭证被轮询读取 |
| [邮箱](modules/pa-mail.md) | `bin/pa mail add` 写入邮件模块自身的配置和授权文件 | 邮件服务定时重读配置，加好后也可 `bin/pa restart` |
| [语音](modules/pa-voice.md) | 独立插件或假厂商演示 | 安装时加载，真厂商待验证 |

网关在群聊中默认只处理 @ 机器人的消息（`group: mention-only`）。投递顺序、话题引用、重试和保留期限是 `pa-imgateway` 条目的配置。浏览器的显示器、端口、Chrome 启动参数和 `askFirst` 从 `run/data/pa-browser/config.json` 读取，改后重新运行 `bin/pa browser` 生成单元，再重启 `pa-browser-chrome` 和 `pa-browser-view` 用户服务。网页和 IM 的对话使用同一个主会话。
