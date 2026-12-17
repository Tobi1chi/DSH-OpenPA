# 测试与 CI 交付记录

2026-12-15。本地 macOS arm64。主仓含 Shell、Fork、架构和七个业务模块，另含 pa-mem、pa-voice、pa-remote、pa-imgateway 四个子模块。IM 包括 gateway、App、飞书、Telegram、企微、微信。下表按 node:test 的 tests 和 Go 顶层测试计数，suite、断言、重复复跑和构建均不重复计数。

## 入口和边界

在已递归检出且子模块版本匹配的干净目录运行以下命令。日常有未提交修改的目录不要用重新检出来覆盖本地子模块。

~~~sh
npm ci --ignore-scripts --no-audit --no-fund
(cd modules/pa-remote/sidecar && go mod download)
npm run check
~~~

- GitHub Actions 的 `.github/workflows/check.yml` 在 push 和 pull_request 默认运行。只读 contents，递归检出，不持久化 checkout 凭据。Ubuntu 24.04、Node 24.15.0、Go 版本取自 sidecar/go.mod。安装 FFmpeg 和 util-linux。安装依赖需要包源，测试使用本机服务。
- `npm run check` 顺序执行 `npm run lint`、`npm run typecheck`、`npm test`、`npm run build`。类型检查覆盖 19 个 TS 项目和 go vet。离线套件先把当前源码的 sidecar 编到 .tmp，运行根测试和 16 个模块入口，再运行 CGO_ENABLED=0 的 go test -count=1 -v ./...。Go 不复用测试结果，不覆盖部署二进制。仅安装网页服务仍可独立运行 npm run build。
- `npm run test:root` 只运行主仓 packages 和架构测试。`npm run test:integration` 另行构建并运行 DSH 真实进程、假模型、回环 IMAP/SMTP 和假 IM 平台。在 macOS 上需 uv 可离线启动 Python。邮件集成还需要 OpenSSL 和 uv。两套根测试入口为子进程建立临时 HOME，只传入运行所需的环境变量及合成配置。允许回环、Unix socket、PTY、子进程和 Go 编译缓存。环境白名单不提供网络隔离。
- 真 Chrome 的 PA_BROWSER_IT、真实账号、真实语音、模型下载和独立数据集均需另选入口。pa-mem-bench 与 pa-policy-eval 留在独立仓库。PA_MEM_BENCH 的防泄漏检查在 pa-mem 目录单独运行。reports 下的历史实验及浏览器 trial 不属于默认测试发现范围。具体命令见[参与开发](../contributing.md)。

## 实跑结论

- 完整工作树用 Git 文件清单复制到新目录，包含未提交的新源文件和子模块变更，未复制 node_modules、.env、运行资料或旧 sidecar 二进制。在该副本使用 Node 24.15.0、npm 11.11.0 和本机包缓存，运行 npm ci --offline --ignore-scripts --no-audit --no-fund 安装 879 包。npm run check 返回 0。Node 1247 项通过，Go 14 项通过，合计 1261 项通过、13 项跳过，失败和取消均为 0。
- 独立副本用 Node 25.8.1 实跑 npm run test:integration，返回 0。169 项中 168 项通过、1 项跳过。agenda 1、agentmsg 4、mail 121、mem 1、gateway 30、飞书 4、企微 3、微信 4 项通过。邮件 I13 需要安装插件，沿用 IT_INSTALL 开关，未执行。App 和 Telegram 的假平台及本地网关、代理检查走默认套件。
- 当前工作树另跑 lint、类型检查、构建、架构再生成及五个仓库的 git diff --check，均通过。工作流 YAML 已本地解析。未在 Linux 或 GitHub runner 实跑，未验证 bwrap、线上私有仓权限、真实 IM、真机 UI、模型推理效果或缓存命中率。

## 默认离线回归

| 范围 | 原项数 | 当前项数 | 跳过 |
| --- | ---: | ---: | ---: |
| 主仓 Shell、Fork 与架构 | 19 | 22 | 0 |
| agenda | 21 | 21 | 0 |
| agentmsg | 194 | 194 | 0 |
| browser | 24 | 161 | 1 |
| mail | 86 | 86 | 0 |
| mem | 99 | 102 | 1 |
| policy | 39 | 39 | 0 |
| remote Node | 3 | 3 | 0 |
| sense | 30 | 30 | 0 |
| UI | 33 | 33 | 0 |
| voice | 133 | 133 | 1 |
| IM gateway | 115 | 115 | 0 |
| App | 58 | 58 | 9 |
| 飞书 | 97 | 97 | 1 |
| Telegram | 77 | 77 | 0 |
| 企微 | 54 | 54 | 0 |
| 微信 | 35 | 35 | 0 |
| Go sidecar | 14 | 14 | 0 |
| 合计 | 1131 | 1274 | 13 |

原数以交接汇总及各入口变更前项数为基准。净增 143 项，其中 137 项来自原先未接入默认入口的浏览器纯函数验收，覆盖 URL、页面状态、操作上下文等数据组合。其余 6 项为本次新增回归。没有把同一条测试的多轮运行相加。

- 三项主仓测试分别覆盖工具契约首次投递、重启去重和分支独立，真实 Bash 与 Unix socket 下的 Journal 读写和旧反馈拒绝，以及 DSH AgentLoop 中跨日 Main、旧 Voice、新 Voice、权限尾序、递归拒绝和幂等释放。
- 三项记忆测试分别覆盖日记跳页、重复页、失败重试、未读、整理时新写入与同日幂等，L0 排除加无关编辑的原子回滚、双 L2 版本及引用日记过滤，以及历史读取、移动、撤下与正反引用的一致性。采用合成 SQLite 和受控时间。
- 13 项沿用既有条件。真 Chrome、外部数据集、语音 ONNX 样本各 1。App 假平台缺语音和群注入、两项编辑能力及五种错误模拟，共 9。飞书缺 window-closed 模拟 1。未增加跳过分支，缺失网关一致性套件会直接失败。

## 复用与修复

- Shell 的 DSH 宿主与记忆配置复用同一 fixture，去掉早已退役的 feedback、staging、chat 配置和假密钥。agentmsg 的两组卡片检查共享时钟、数据库和 transport，保留不同显示名。pa-mem 的提案测试统一内存库清理。微信四处一次性投递改用同一假后端方法。App、飞书和 Telegram 共用一致性入口。
- 旧集成检查改为核对主会话 L0 和空 staging 表，验证换日仍保留任务、摘要且不补回旧对话。独立旧评测器保留长输入提炼为空时再次尝试的契约，逐项比较两次输入及原话顺序。生产 Dreaming 由新版生命周期和 Fork 测试覆盖。
- 根工作区加入微信和企微，锁定 gpt-tokenizer 4.1.2、@types/html-to-text 9.0.4、Workers 类型及 Biome 2.4.3。Telegram 显式依赖 node-fetch 3.3.2，适配 grammY 请求体、响应及取消信号。Worker 使用平台类型，移除冲突的手写声明。架构快照和已跟踪 UI 构建产物已重建。
- 首轮旧 policy fixture 继承了宿主 OPENAI_API_KEY，严格模式有请求默认模型接口的路径，出现长时间等待，已中止。无法确认合成样本请求是否送达。已修复根进程的环境传递及模块独立运行时的默认凭据继承。后续回归未配置真实凭据。

## Lint

Biome 推荐规则保持开启，未批量格式化。显式排除依赖、运行目录、.tmp、dist、生成的架构面板、UI 和 IM 编译产物。保留 Voice web/lib 的手写 JS。无扩展名的 pa 客户端另用 node --check。根 lint 脚本启用 --error-on-warnings，本地和 CI 都会因错误或警告失败。控制台最多显示 30 条诊断，不影响规则判定。

| 时点 | 源文件 | 错误 | 警告 |
| --- | ---: | ---: | ---: |
| 接手 | 603 | 162 | 1478 |
| 首轮 CI 接入 | 609 | 0 | 1433 |
| 警告清理后 | 611 | 0 | 0 |

修复赋值表达式、回调返回值、隐式类型、控制字符集合、清理路径和 React 依赖及语义元素等问题。首轮剩余 936 个非空断言、405 个显式 any 和 92 个其他警告。第二轮保留相同规则和扫描范围，按 TypeScript 推断移除冗余断言。必须存在的回执、记录或资源在缺失时明确报错。实际提供编辑和输入状态的 IM 适配器声明相应能力，登录消息、聊天事件和假平台补充字段类型。历史验收脚本共用 Agentmsg fixture。删去无用变量时保留实际业务调用。CSS 改用选择器优先级，未做真机视觉回归。

本轮复核在原工作树使用 Node 25.8.1。Biome 2.4.3 仍有 1416 条 info 级建议。可用以下命令查看所有警告及更高等级诊断。

~~~sh
npm run lint
node_modules/.bin/biome lint . --diagnostic-level=warn --max-diagnostics=none
~~~

历史验收脚本中 G01、01、R01 在共用 fixture 前后分别通过，未计入默认套件。另对受影响的历史、试验和验收脚本运行 node --check，并单独检查共用 fixture 的类型。历史脚本没有全部纳入默认 19 个 TypeScript 工程。

复跑中微信异常退出用例曾在杀掉子进程前得到 needs-login，期望为 failed。强制 GC 对照确认子进程丢弃了解锁回调，SQLite 连接可被提前回收。现在通过 exit 监听保留回调引用，SIGKILL 仍由系统回收进程锁，保留原断言。单项连续 10 次通过。最终 npm run check 通过，离线回归 1261 项通过、13 项跳过，类型检查、Go vet 和构建通过。集成入口复跑 168 项通过、1 项跳过。

## 版本与发布顺序

用本地 git archive 展开主仓 HEAD 和对应 gitlink，再用新主仓配旧子模块复核。原主仓 HEAD 缺少 Fork 包和本工作流。新主仓配旧子模块时 npm ci --dry-run 能解析安装计划，Biome 仍报 50 个错误，且旧子模块缺少 layers.ts、Worker 配置、共享一致性入口等文件。安装计划成功无法验证子模块源码版本。

| 子模块 | 当前 gitlink 前缀 |
| --- | --- |
| pa-imgateway | ae12c96c |
| pa-mem | ae8591bb |
| pa-remote | 7d9c3320 |
| pa-voice | 829e01d1 |

四个子模块均有本地改动。发布时先分别提交并发布可拉取的子模块版本，再将四个新 gitlink 与主仓代码、锁文件、生成物、工作流一起提交。私有子模块还需只读跨仓访问权限。本次没有创建提交、改写 gitlink、推送、部署或触发线上 CI。
