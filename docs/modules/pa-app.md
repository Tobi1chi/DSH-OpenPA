# pa-app

## 定位

pa-app 把模块检出、DSH 运行时、默认角色和配置装成可启动的产品。它决定发行版默认加载什么、哪些工具交给哪个角色，以及每天何时整理和发晨报。首次安装与命令见[安装](../install.md)。

## 设计思路

早期在单体工作区里同时接入多项能力，集成失败很难定位；自建运行循环又使上下文和重试与 DSH 分叉。现在各模块通过独立的包提供接口，发行层只保留组合、权限和少量跨模块任务。Main 是常驻角色。Coding、Browser 使用 DSH 的独立预设。需要依据 Main 既有上下文工作的角色则用 [paFork](../context.md)，其中 Dream 由 Shell 发起并限定范围和预算。见[废弃方案](../../.arch/graveyard.md)和[夜间整理决策](../../.arch/open_items.md#已解决)。

## 内部结构

| 入口 | 职责 |
| --- | --- |
| `.gitmodules`、`package.json` | 固定四个独立子模块的版本，把模块工作区与锁定的 DSH 版本一起安装和构建。 |
| `bin/pa`、`bin/pa.mjs` | 入口脚本、环境装配、profile 初始化、进程控制、诊断与各模块 CLI。 |
| `profile/cordis.patch.yml` | 发行配置：主 PA 的模型引用、人设、订阅和工具清单，Coding 与 Browser 预设，shell 的调度参数。`packages/shell/assembly.patch.yml` 是指向它的软链，作为 shell 的 bundle 层加载，排在用户层之前。 |
| [`packages/fork/src/plugin.ts`](../../packages/fork/src/plugin.ts)、[`project.ts`](../../packages/fork/src/project.ts) | `paFork` 注册、模型路由、历史投影、分支生命周期。 |
| [`packages/shell/src/cli.ts`](../../packages/shell/src/cli.ts)、`contracts.ts` | 请求装配、CLI 桥接、角色工具视图、工具契约变化提示和 `paActions`。 |
| [`commands.ts`](../../packages/shell/src/commands.ts)、[`extension-skill.ts`](../../packages/shell/src/extension-skill.ts) | [私有命令](../extend/commands.md)按插件树注册和释放，主 PA 用 `pa extend` 读开发技能。 |
| [`management.ts`](../../packages/shell/src/management.ts)、[`managed-store.ts`](../../packages/shell/src/managed-store.ts)、[`managed-roles.ts`](../../packages/shell/src/managed-roles.ts) | [管理获准的本地扩展](../extend/management.md)。从清单解析来源与动作，在目标作用域挂载技能与 MCP，插件启停留到下次启动。 |
| [`fork-view.ts`](../../packages/shell/src/fork-view.ts)、[`branch-tool.ts`](../../packages/shell/src/branch-tool.ts) | 主会话与 Fork 共用的声明、分支实际可用操作和受限入口。详见[调用授权](../context.md#工具声明与调用授权)。 |
| `packages/shell/src/plugin.ts` | 注入当前时间，限制其他会话的 PA 专用工具，注册每日任务和登录代理。 |
| shell 的 `provider-status.ts`、`client.js` | `/pa-shell/providers` 列出已登录或已配密钥的模型服务商；设置页的夜间整理模型与晨报行。 |
| shell 的 `daily.ts`、`dream.ts` | 每日调度和完成进度；整理会话、工具白名单、步数和预算，以及整理结果的事件发布。 |
| shell 的 `job-requests.ts`、`login.ts` | 把外部终端的手动任务和凭证操作送到已运行的宿主。 |

## 关键流程

1. **装配源码**。递归检出子模块后直接在源码目录开发。工作区安装 DSH 和模块依赖，构建网关、飞书和网页的发行产物。
2. **启动**。`setup()` 在运行目录生成 `pa` profile 的 `package.json` 和 `cordis.yml`。bundle 先列 DSH Base 和 Web App，再从候选 bundle 里选已安装且未被 `PA_OFF` 排除的模块。飞书与 Telegram 还要求各自的配置文件存在。App 适配器需要自身的配置或加载远程模块。语音要设置 `PA_VOICE_PROVIDER`。profile 自己的 `cordis.patch.yml` 是用户层，只在不存在时建成空层，旧版整份复制的发行配置会被换成空层。启动器把数据目录、工作区、DSH home 和模型路由经环境变量传给 DSH，进程在后台以 `run/data/workspace` 为工作目录运行。重复启动先检查已有进程。
3. **每日任务**。shell 每 30 秒按北京时间（固定，不读配置）检查每日进度。同名同日期的并发请求复用正在运行的结果。错过当天计划时间后开机补跑，失败半小时后重试。全新数据目录先把当天记为已处理，用户可手动跑当天任务。
4. **整理与晨报**。`paMemoryDream.run` 固定整理范围，交给 [`dreamDriver`](../../packages/shell/src/dream.ts) 通过 `paFork.create({role: "dream", …})` 继承主会话的工作环境，挂载本次整理工具并在结束后释放。shell 发布 `dream.done` 或 `dream.failed`，有 followups 时另发 `dream.followups` 给 Watch。晨报独立发布 `digest.morning`。具体流程见[夜间整理到晨报](../flows.md#流程四夜间整理到晨报)。
5. **模型登录**。终端经本地 socket 调用宿主的 DSH `authorization` 和 `credentials` 服务。终端显示网址、验证码或选项，由用户操作；凭据由 DSH 保存。

## 对外接口

- `bin/pa setup|start|stop|restart|status|url|logs|doctor|dump` 处理 profile、进程和诊断；`bin/pa browser|autostart` 安装 systemd 用户服务。
- `bin/pa recycle list` 列出已移入回收站的日记原始日志和调试轨迹，包括编号、原文件名、字节数和存放位置。`bin/pa recycle recover <ID>` 复制到 `run/data/recovered-logs/` 供核对，保留回收原件和当前周期，不覆盖已恢复的文件。该入口只读取两类宿主管理的日志。
- `bin/pa mail …`、`sense status`、`pair [码]` 转给相应模块 CLI。`bin/pa login [服务商] [方式]`、`logout <服务商>` 和 `dream|digest` 需要已运行的宿主。
- `paJobs.run(name: "dream" | "digest", date?: string): Promise<JobResult>` 为手动与计划任务的共同入口。
- `paJobs.nextDigestAt(): string | undefined`、`onChange(cb): () => void` 给看板预告下次晨报。整理依赖 `paMemoryDream.run`，事件经 `paAgentmsg.publish` 发布。

## 配置

`PA_RUN`、`PA_ENV` 从启动环境选运行目录和环境文件。日常配置包括端口 `PA_PORT`（默认 8765），[各角色的模型路径](../context.md#多模型上下文轨)，以及额外路由 `PA_PI_PROVIDERS`。启动进程的 `PA_OFF` 可排除指定 bundle。角色模型按 `provider/model` 引用，网页覆盖应选择宿主已加载的路由。

shell 的 `dreamAt`（默认 `00:10`，`PA_DREAM_AT`）、`dreamExtraTools`（发行配置包含三个来源工具与日记读写）、`dreamTokenBudget`（默认 0 即不限，`PA_DREAM_TOKEN_BUDGET`）和 `dreamMaxSteps`（默认 80）用于调度和约束整理。`dreamModel`（取 `PA_DREAM_MODEL`）、`digestAt`（默认 `08:00`，`PA_DIGEST_AT`）、`digestEnabled` 可在网页即时改。发行人设和工具集见 [profile 源码](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/profile/cordis.patch.yml)。环境变量与网页字段的对应见[设置](../config.md)。

## 数据与持久化

`run/home` 是 DSH home，网页设置写在其中的 `profiles/pa/cordis.patch.yml`。`run/data` 是模块状态和默认工作区。`run/data/daily.json` 记录每日任务的完成日期，`job-requests/` 接收本机触发请求，`login.sock` 供当前进程的登录代理。启动器在 `run/` 存 `pa.pid`、`pa.log` 和可选的 `persona.md`。`pa.log` 里的启动网址带一次性口令，不要外传。环境文件和运行数据分别备份。

## 测试

同步依赖后运行 `npm test` 和 `npm run build`。shell 测试覆盖每日调度和错过补跑、手动与定时任务共用一次运行、晨报即时设置、整理事件与工具范围、终端登录和取消，以及网页设置的用户层压过发行配置。[测试目录](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/packages/shell/test)

## 演进与扩展空间

DSH 的用户层 patch 按插件条目生效，确保网页保存的个性化配置在版本升级与重启后稳定保留；需要恢复某项发行默认时，移除用户层对应条目并重启即可（见[设置](../config.md)）。完整发行默认装配 `pa-sense`，语音按配置启用，微信、企业微信与评测套件支持独立按需装配；新增 bundle 推荐先在独立 profile 验证，再纳入默认启动列表。[启动器源码](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/bin/pa.mjs)
