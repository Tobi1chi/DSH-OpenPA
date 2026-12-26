# 设置

以下路径以 `pa-app` 工作目录为基准。默认运行目录是 `run/`，也可由启动环境中的 `PA_RUN` 指定。启动默认值来自 `.env`、发行 profile 或模块 schema。schema 中标为 `.volatile()` 的字段在网页保存后不重载插件即可生效，下文记作「即时」。

**重启后的保留**。发行配置 `profile/cordis.patch.yml` 由 `@pa-app/shell` 作为 bundle 层加载。网页设置写进运行 profile 自己的 `run/home/profiles/pa/cordis.patch.yml`（用户层），这一层排在发行配置之后，`bin/pa start` 和 `restart` 不会覆盖它，重启后设置仍在。DSH 的 patch 按条目整块替换 `config`：网页保存某个条目时，会把该条目的完整配置（含 `!!js` 表达式）写进用户层，此后发行配置对该条目的改动都被用户层盖住。想回到发行默认，删掉用户层里对应的条目再重启。头像、通道配置、卡片和业务数据各自存文件或数据库，随运行目录保存。

**升级日记功能**。若用户层覆盖了 `pa-agentmsg`或 `pa-shell`，保留自定义配置，按发行配置合并主 PA 和夜间整理的提示词。确认主 PA 的工具列表及 `pa-shell.dreamExtraTools` 都包含 `journal_read` 和 `journal_write`。没有这些覆盖项时直接沿用发行配置。

## 私有扩展命令

需要由主 PA 给 Coding 或 Main 安装技能、启用 MCP 或管理本地插件时，宿主可设置 `PA_MANAGEMENT_POLICY` 为[受控来源清单](extend/management.md)的绝对路径，重启加载。默认关闭。安装授权按来源、动作和目标给出，独立于下方插件动作授权。

`pa-shell.extensionTools` 列出允许 CLI 主会话执行的扩展工具名，默认空数组。发行配置从 `PA_EXTENSION_TOOLS` 读取逗号分隔的精确名称，重启生效。比如 `pa_ext_ha_light` 只授予[模拟灯命令 `pa ha light`](extend/commands.md)。`pa_ext_ha_*` 授予 `pa ha` 下的全部命令，包括插件以后新注册的，命令增减不用重启。星号只能放在完整路径之后，`pa_ext_*` 和 `pa_ext_h*` 无效，不带星号的插件根 `pa_ext_ha` 也不授权叶子。Fork 不继承。插件仍可通过实时条件收窄权限，执行时继续经过 DSH 的审批和守卫。已覆盖 `pa-shell` 的用户层需要在原有配置中单独合并该字段。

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
| 后台默认 | `pa-agentmsg.roleModels.background` | `PA_BACKGROUND_MODEL` |
| 记忆回查 | `pa-agentmsg.roleModels.recall` | `PA_RECALL_MODEL` |
| 关注判断 | `pa-agentmsg.roleModels.watch` | `PA_WATCH_MODEL` |
| 空闲探索 | `pa-agentmsg.roleModels.heartbeat` | `PA_HEARTBEAT_MODEL` |
| 通话文字推理 | 重启生效 | `PA_VOICE_FORK_MODEL` |
| 浏览器子助理 | `pa-browser.model`，更新已创建的浏览器子助理并用于新任务 | `PA_BROWSER_MODEL` |
| 编程子助理 | 重启生效 | `PA_CODING_MODEL` |
| 夜间整理 | `pa-shell.dreamModel`，用于下次整理 | `PA_DREAM_MODEL` |

未指定主模型时，有 DeepSeek key 则主 PA 默认使用 `deepseek-official/deepseek-flash`，否则使用 `openai/gpt-6.1-terra`。浏览器与编程子助理在有 OpenAI key 时默认使用 `openai/gpt-6.1-terra`，否则使用 flash。

可在 DSH 网页的模型设置中直接添加 OpenCode Go 等服务商。需要预先启用路由时，使用上表变量与 `PA_PI_PROVIDERS`，支持登录的服务商可运行 `bin/pa login <服务商>`。启动器在当前 profile 的 `pa-providers/` 下生成默认供应商字典。网页保存的 `llm-pi-ai` 配置位于 profile 根目录的 `cordis.patch.yml`，优先于生成的默认值。请在网页上修改已保存的供应商，生成目录会在下次启动时重建。

主 PA 选用启动模型时可用 `PA_MAIN_EFFORT` 指定该模型支持的推理档位，例如 `openai-codex/gpt-6.3-astra` 的 `medium`。网页换到其他模型后使用新模型的默认档位。Recall、Watch 先看各自配置，再用后台默认，未设时继承主模型。心跳、通话的文字推理和 Dream 仅在明确指定时换模型，语音识别与合成仍由语音插件配置。用 `bin/pa routes` 查看启动配置，网页覆盖优先。

推理端点相关变量包括 `PA_DEEPSEEK_BASE`、`PA_OPENAI_BASE`、`PA_OPENAI_EFFORT`、`PA_SEARCH_BASE`。嵌入使用 `PA_EMBED_URL`、`PA_EMBED_MODEL`、`PA_EMBED_INSTRUCT`，重排使用 `PA_RERANK_URL`、`PA_RERANK_MODEL`。凭证留在启动环境或本地服务商登录存储。见[记忆模块](modules/pa-mem.md)和[发行 profile](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/profile/cordis.patch.yml)。

## 打扰和审批

这些设置即时生效，由对应插件保存。

| 设置 | 字段 | 默认行为 |
| --- | --- | --- |
| 免打扰 | `pa-agentmsg.quietHours.enabled`、`start`、`end` | 关闭，预设区间 23:30–07:30，按总线时区 |
| 主动找你 | `pa-agentmsg.limits.dailyNotifyCap` | 网页可选少、适中、多（2、5、10 次/天），默认 5。启动 `PA_DAILY_NOTIFY_CAP=0` 表示不限 |
| 邮件外发 | `pa-policy.approval.externalMail` | 开启，发送结果不明的重发始终确认 |
| 提交网页表单 | `pa-policy.approval.submitForm` | 开启 |
| 浏览器登录 | `pa-policy.approval.browserLogin` | 开启 |
| 删除文件 | `pa-policy.approval.deleteFile` | 关闭，开启后覆盖常用直接删除的 bash/pwsh 命令 |
| 晨报 | `pa-shell.digestEnabled`、`digestAt` | 开启，08:00。启动时间可用 `PA_DIGEST_AT` 设置 |

免打扰只拦普通主动通知，紧急通知不受免打扰限制，但计入日上限。用户已交代的提醒和任务结果不受这两项限制。对主 PA 说「这种别再说」或「以后直接告诉我」，主 PA 会更新筛选规则卡。付款固定交给用户。审批超时、外观和参数展示见[通道网关](modules/pa-imgateway.md)。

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
| [App](modules/pa-imgateway.md) | `app/config.json` 或启用 pa-remote | 重启后配对，远程访问需对应 sidecar |
| [语音](modules/pa-voice.md) | `PA_VOICE_PROVIDER`、语音目录中的私有配置 | 指定后端后重启 |

网关在群聊中默认只处理 @ 机器人的消息（`group: mention-only`）。投递顺序、话题引用、重试和保留期限是 `pa-imgateway` 条目的配置。浏览器的显示器、端口、Chrome 启动参数和 `askFirst` 从 `run/data/pa-browser/config.json` 读取，改后重新运行 `bin/pa browser` 生成单元，再重启 `pa-browser-chrome` 和 `pa-browser-view` 用户服务。网页和 IM 的对话使用同一个主会话。

## 网络代理

`bin/pa start` 会在本机回环地址开一个转发口，PA 和它启动的子进程都经它访问外网。每条新连接按下面的先后现选代理，换代理后几秒内生效，不用重启。已经连着的不会切断。

| 先后 | 来源 | 说明 |
| --- | --- | --- |
| 1 | `.env` 里的 `https_proxy` | 固定用它，不再跟随，改后重启。填 `direct` 表示一律直连 |
| 2 | 本机正在运行的 Clash | 按进程名认 clash、mihomo，用它的 HTTP 或混合端口，不要求打开「系统代理」。仅 Linux |
| 3 | 系统默认 | GNOME 桌面的代理设置，包括「关闭」和忽略名单。没设置过就用启动时的 `https_proxy` 等环境变量，都没有则直连 |

- Clash 以其他用户（如 root）运行时看不到它开了哪些端口，只试 7890、7897 和 7893。用了别的端口，请写进 `.env`。Clash 在别的机器上时，按系统默认处理。
- 本机和局域网地址一律直连。选中的代理连不上时会重新看一次设置，结果没变就报错，不会悄悄改成直连。
- 只支持 HTTP(S) 代理。桌面设成自动（PAC）或只填了 SOCKS 时，改用环境变量。读桌面设置需要 `dconf` 命令。
- 转发口默认是 `127.0.0.1:8768`，被占用时换一个空闲端口，也可用 `PA_PROXY_PORT` 指定。本机其他用户也能使用这个端口。
- 飞书和企业微信的长连接、豆包实时语音、邮件和 PA 的浏览器不经过转发口。邮件可在账户里单独设代理，Chrome 只在自己启动时读取代理。

`bin/pa doctor` 会显示现在选中的代理，每次变化也会在 `run/pa.log` 记一行，不含账号密码。

## 会话分支与命令入口

主 PA 统一使用 CLI 入口：从 `pa --help` 查业务命令，另有文字 `im_send` 快捷入口。支持 Linux（含 WSL）与 macOS，原生 Windows 请改用 WSL。Web 保存过整个插件配置时，以用户层为准。普通 Fork 继承父会话的执行环境，受限分支按自己的工具授权运行。详见[上下文与工具视图](context.md#一次请求怎样装配)。改动后重启隔离 profile 验证。

`legacy` 工具模式已取消。环境里仍有 `PA_TOOL_MODE=legacy` 时，`bin/pa start` 会拒绝启动，删除这一行即可。用户层里保存的 `pa-shell.toolMode: legacy` 不再生效，启动时只记警告，可用 `bin/pa doctor` 检查。`toolMode` 字段仅为兼容旧配置保留一个版本。

| 环境变量 | 插件字段 | 可选值和作用 |
| --- | --- | --- |
| PA_SHELL | pa-shell.shellPath | CLI 非交互解释器的绝对路径，默认 /bin/bash，参数由宿主单独传递 |
| PA_L2_USER_TOKENS | pa-memory.userTokens | 对用户的理解，默认 8192 |
| PA_L2_SELF_TOKENS | pa-memory.selfTokens | 忆灵的自我理解，默认 8192 |
| PA_AUTO_RECALL | pa-memory.autoRecall | 设为 0 关闭自动回忆 |
| PA_PARALLEL_RECALL | pa-memory.parallelRecall | 发行版默认 1，快速筛选和异步补查。0 恢复同步等待 Recall |
| PA_RECALL_HISTORY | Recall 历史 | 并行默认 full，串行默认 recent。可选 snapshot 只用快照 |
| PA_HEARTBEAT_MINUTES | pa-agentmsg.heartbeatMinutes | 默认 30。0 关闭自主探索，定时提醒和 Watch 保持可用 |
| PA_FORK_METRICS | 宿主日志 | 1 记录推理路由、工具名、用量及延迟。没有上报的缓存数据留空 |

显式选择受限沙箱 Shell 时，Linux 主机需要 `/usr/bin/bwrap` 和可用的用户命名空间。继承父会话的普通分支沿用父级工作区与工具审批。建议在独立 `PA_RUN` 中演练审批与权限配置，全新记忆库可用 `bin/pa memory-init` 创建。详见[每日记忆交付记录](design/daily-memory-rollout.md)。

模型执行环境里的 `pa --help`、`pa mem --help` 和 `pa mem smartgrep --help` 只展示该次调用已授权的动作。宿主管理命令仍由 `bin/pa` 提供。业务动作接受一个 JSON 参数或 stdin，检索命令接受位置参数和选项。示例均为合成输入。

```sh
pa mem grep '蓝桥录音板' --in L1 --since 90d --json
pa mem smartgrep '蓝桥录音板' --instruct '找更换原因' --limit 5 --rerank 8
pa heartbeat status
pa heartbeat next --after 2h
pa heartbeat pause
pa heartbeat resume
pa mem history L1/example
pa msg read '{}'
```

`--json` 将 data、meta 或 error 输出到 stdout。诊断写入 stderr。退出码 0、2、3、4、1 依次表示成功、参数有误、未授权、服务不可用和其他错误。外部动作结果不明时先查回执。

主 PA 当天用 `pa journal write` 记录记忆更新与排除意图；夜间任务启用 `journal_read`，从上次提交边界连续读取至本次启动边界并原子提交，同时保留整理期间的新消息带入新周期。按来源排除记忆后，后续召回与整理将持续尊重这一偏好。

### 后台模型与开发者轨迹

Recall、Watch、空闲探索和通话文字分支跨提供商路由时，在 `PA_BACKGROUND_PROVIDERS` 中列出允许的目标提供商（英文逗号分隔）即可启用。例如主 PA 切换为 DeepSeek 后，仍希望后台分支继续使用 Codex，只需设置 `PA_BACKGROUND_PROVIDERS=openai-codex` 并重启，并确认目标提供商已具备启动路由与登录凭据。

`PA_BACKGROUND_WINDOW` 限制跨模型 Fork 的上下文，宿主按 DSH 的 token 估算计入消息、工具及输出预留。具体用量以模型服务返回值为准。显式设置 `PA_RECALL_HISTORY=recent` 时，Recall 用快照和至多四条近期交流（用户来信和成功回复），跳过历史工具输出。通用 [Fork 的 `recent`](context.md#分支如何取上下文) 则按轮取历史。未获取到主会话已送达的对话时，仅提供快照和本次任务。并行 Recall、Watch 和心跳默认以 `full` 继承本周期已提交的上下文。Watch 可按订阅选择 `recent` 或 `snapshot`。

`PA_LOG_LEVEL=debug` 开启本机结构化轨迹。默认只记录元数据。可用 `PA_TRACE_SESSION` 指定一个会话，限时 `PA_TRACE_MINUTES` 默认 15 分钟。观察 Main、Fork 和委派的全链路时留空会话筛选。以下开关独立生效，默认均为 `off`。

- `PA_TRACE_CONTENT=redacted` 保存发送端捕获的 JSON 正文，包括本次发送的工具定义和历史结果。正文只写入本地诊断文件，过滤环境凭据、常见密钥、链接、附件、签名和推理回放。单次发送超过 8 MiB 时保留字节数与 `oversize` 标记。无法解析时记录 `unavailable`。未覆盖的传输不会用会话历史填补。
- `PA_TRACE_REASONING=provider` 额外保存适配器返回的推理文本或摘要。每次请求最多 262144 个 UTF-16 码元，按块合并后过滤常见凭据与链接。

轨迹写入 `PA_DATA_DIR/developer-traces/`，目录权限 0700，文件权限 0600。首个周期用 `cycle-initial.jsonl`，Dream 成功提交记忆和主会话边界后，下一条事件写入 `cycle-YYYY-MM-DD.jsonl`。当日只追加。跨午夜、整理失败或重启均沿用已提交的周期。旧分支的 `cycleId` 可早于文件对应的 `logCycle`。

已关闭的轨迹文件超过 72 小时或合计 256 MiB 时移入同目录的 `.trash/`。服务日志逐项列出原文件名和回收站路径。`bin/pa recycle list` 也会列出回收记录。用 `bin/pa recycle recover <ID>` 将其中一份复制到 `run/data/recovered-logs/`。恢复副本不参与活动周期的读取和清理。回收站会占用本地空间。

`bin/pa trace list` 只列元数据。`bin/pa trace show ID` 和 `bin/pa trace export ID` 包含已开启的脱敏正文。查看指定请求时传入 `request.spanId`。同 UID 进程可读取这些文件，脱敏后仍可能包含个人经历和业务内容。建议用隔离数据目录和合成样本复现，分享前逐条检查。

用 `bin/pa trace prefix [ID]` [排查缓存未命中](context.md#排查缓存未命中)。Codex 请求的最新比较基线分 Main、前台分支、后台分支三份，按 72 小时过期，保存在 `run/data/developer-traces/prefix/`。仅写入带本机密钥的 HMAC 指纹、类型及关联元数据。请将 `run/data/.pa-prefix-key` 留在本机，分享排查结果时只使用 `trace prefix` 输出。
