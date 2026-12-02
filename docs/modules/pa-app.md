# pa-app

## 定位

pa-app 把模块检出、DSH 运行时、默认角色和配置装成可启动的产品。它决定发行版默认加载什么、哪些工具交给哪个角色，以及每天何时整理和发晨报。首次安装与命令见[安装](../install.md)。

## 设计思路

早期在单体工作区里同时接入多项能力，集成失败很难定位；自建运行循环又使上下文和重试与 DSH 分叉。现在各模块在自己的仓库实现，发行层只保留组合、权限和少量跨模块任务。常驻角色与浏览器预设都由 DSH 驱动。夜间整理需要独立于主对话运行，因而由 shell 创建有范围和超时的子会话。见[废弃方案](../../.arch/graveyard.md)和[夜间整理决策](../../.arch/open_items.md#已解决)。

## 内部结构

| 入口 | 职责 |
| --- | --- |
| `scripts/sync.mjs`、`package.json` | 从相邻源码生成 `modules/` 镜像；把模块工作区与锁定的 DSH 版本一起安装和构建。 |
| `bin/pa`、`bin/pa.mjs` | 入口脚本、环境装配、profile 初始化、进程控制、诊断与各模块 CLI。 |
| `profile/cordis.patch.yml` | 定义主 PA 和注意力中枢、默认 models、人设、订阅、工具清单与浏览器/整理预设。 经 `packages/shell/assembly.patch.yml` 软链作为 shell 的 bundle 层加载，排在用户层之前。 |
| `packages/shell/src/plugin.ts` | 注入当前时间，限制其他会话的 PA 专用工具，注册每日任务、登录和模型状态。 |
| shell 的 `daily.ts`、`dream.ts` | 日历和调度进度；整理会话、工具白名单、步数和预算，以及整理结果的事件发布。 |
| shell 的 `job-requests.ts`、`login.ts` | 把外部终端的手动任务和凭证操作送到已运行的宿主。 |

## 关键流程

1. **装配源码**。运行 `sync.mjs` 后，rsync 按排除列表清理和刷新镜像。模块修改应落在原检出。工作区安装 DSH 和模块依赖，构建网关、飞书和网页的发行产物。
2. **启动**。`setup()` 在运行目录生成 `pa` profile。先载入 DSH Base 和 Web App，再从候选 bundle 里选已安装且未被禁用的模块。飞书与 Telegram 还要求各自的配置文件存在。启动器把模块目录、工作区、会话 home 和模型路由传给 DSH，后台进程在独立工作区运行。重复启动先检查已有进程。
3. **每日任务**。shell 每 30 秒检查目标时区和每日进度。同名同日期的并发请求复用正在运行的结果。错过当天计划时间后可补跑，失败后延后重试；全新数据目录先把当天初始化为已处理，用户可手动跑当天任务。
4. **整理与晨报**。`dreamDriver` 挂载 `dream` 预设和允许的工具，从记忆模块获得整理结果，发布 `dream.done` 或 `dream.failed`，有 followups 时另给注意力中枢。晨报等待仍在运行的整理，然后发布 `digest.morning`。具体流程见[架构](../architecture.md#流程四夜间整理到晨报)。
5. **模型登录**。终端通过本地 socket 调用宿主的 DSH authorization 和 credentials。终端负责呈现选择或验证码，由用户操作，DSH 负责保存凭据。

## 对外接口

- `bin/pa setup|start|stop|restart|status|doctor|dump` 处理 profile、进程和诊断；`bin/pa browser|autostart` 管理用户级服务。
- `bin/pa mail …`、`sense status`、`pair [码]` 转给相应模块 CLI。`bin/pa login [服务商] [方式]`、`logout <服务商>` 和 `dream|digest` 需要已运行的宿主。
- `paJobs.run(name: "dream" | "digest", date?: string): Promise<JobResult>` 为手动与计划任务的共同入口。
- `paJobs.nextDigestAt(): string | undefined`、`onChange(cb): () => void` 给网页预告使用。整理依赖 `paMemoryDream.run`，事件使用 `paAgentmsg.publish`。

## 配置

`PA_RUN`、`PA_ENV` 从启动环境选运行目录和环境文件。日常配置包括端口 `PA_PORT`，各角色 `PA_MAIN_MODEL`、`PA_INFO_MODEL`、`PA_BROWSER_MODEL`、`PA_DREAM_MODEL`，以及额外路由 `PA_PI_PROVIDERS`。启动进程的 `PA_OFF` 可排除指定 bundle。角色模型按 `provider/model` 引用，网页覆盖应选择宿主已加载的路由。

shell 的 `dreamAt`、`dreamExtraTools`、`dreamTokenBudget` 和 `dreamMaxSteps` 用于调度和约束整理。`dreamModel`、`digestAt`、`digestEnabled` 可以即时改。发行人设和工具集见 [profile 源码](https://github.com/Tobi1chi/pa-app/blob/main/profile/cordis.patch.yml)。环境变量与网页字段的对应见[设置](../config.md)。

## 数据与持久化

`run/home` 是 DSH home，`run/data` 是模块状态和默认工作区。`run/data/daily.json` 记录每日任务的完成日期，`job-requests/` 接收本机触发请求，`login.sock` 供当前进程的登录代理。启动器在 `run/` 存 PID、启动日志和可选的 `persona.md`。应用日志含启动网址，只保留在主机。环境文件和运行数据分别备份。

## 测试

同步依赖后运行 `npm test` 和 `npm run build`。shell 测试覆盖每日调度和断点补跑、同一手动/定时操作复用、晨报即时设置、整理事件与工具范围、终端登录和取消。[测试目录](https://github.com/Tobi1chi/pa-app/blob/main/packages/shell/test/daily.test.ts)

## 已知限制与计划

启动会重新写运行 profile 的 manifest 和 patch。网页产生的即时设置若要跨重启保留，需要合并进自己的发行 patch。完整发行依赖待发布的 pa-sense。微信、企业微信、语音及评测工具独立组装。新 bundle 应先在独立 profile 验证，再接入默认装配。[启动器源码](https://github.com/Tobi1chi/pa-app/blob/main/bin/pa.mjs)
