# 参与开发

按[安装指南](install.md#安装)递归克隆，在主仓根目录构建。核心模块在 `modules/` 直接编辑。pa-mem、pa-voice、pa-imgateway 和 pa-remote 是 Git 子模块。修改时先在子模块创建开发分支并推送，再在主仓提交对应路径的版本更新。网关和五个适配器共用一个仓库，分别在 `gateway/` 和各适配器目录执行下表命令。可用启动环境变量 `PA_RUN` 和 `PA_ENV` 指定联调数据和配置。

## 根目录检查

递归检出四个子模块后，在根目录安装一次依赖。CI 用 Node 24.15.0 和 pa-remote 固定的 Rust 工具链。完整检查需要 FFmpeg、rustup、系统 C 编译器、可用的本机回环端口及 Unix socket。Linux 邮件终端测试用 util-linux 的 script，macOS 用 uv 和本机 Python。

若在 macOS 上只有邮件伪终端测试超时，先核对隔离 HOME 后 `uv run --no-project --offline python --version` 选中的解释器。根检查保留 `PATH`，可以用 `PATH="$(dirname "$(uv python find)"):$PATH" npm run check` 仅为本次检查优先使用当前 uv 解释器。

~~~sh
npm ci --ignore-scripts
(cd modules/pa-remote/iroh && cargo fetch --locked)
npm run check
~~~

push、PR 和本地使用相同入口。Biome 错误和警告都会阻断检查。单项命令为 `npm run lint`、`npm run typecheck`（含 cargo check）、`npm test`（含编译临时 sidecar 和 cargo test）及 `npm run build`。只查主仓 Shell 和架构时用 `npm run test:root`。根测试进程使用独立 HOME 和环境白名单。默认离线回归不启动真 Chrome，也不读取独立评测数据。

`npm run test:integration` 先构建，再运行使用假服务的 DSH、邮件和 IM 联调。邮件验收还需要 OpenSSL 与可离线使用的 uv Python。真机、外部账号和独立模型评测分开运行。详见[测试清单与实测记录](design/test-ci-rollout.md)。

## 发版

1. 需要升版本时，先改根目录 `package.json` 和 `package-lock.json` 的 `version`，经 PR 合入 `main`，等检查通过。
2. 在 `main` 上打标签并推送。标签为 `v<version>`，预发布版加后缀，例如 `git tag v0.1.0-beta.1 && git push origin v0.1.0-beta.1`。
3. [发版流程](../.github/workflows/release.yml)重跑完整检查，打出含子模块、构建结果和 Linux x64 远程连接程序的完整包，安装试启动后生成 release 草稿。带后缀的标签会标为预发布。
4. 由人核对草稿，补上不兼容变更和已知问题，再点发布。流程不会自动发布，也不会部署到任何主机。

流程中断时可直接重跑。草稿已存在时只更新附件，已发布的版本不会被覆盖。在 Actions 页面手动运行只打包和试启动，不生成草稿。

## 维护上下文与文档

- 产品定位与示例放中英文 README。新增入口时更新 [AGENTS.md](../AGENTS.md) 和 [llms.txt](../llms.txt) 的导航，避免复制参数表。配置由[设置](config.md)维护，源码与测试入口放[模块索引](modules/README.md)。
- 跨模块行为先更新[架构](architecture.md)及对应专题，清晰说明实现路径、模型自主空间与演进方向。历史规格保留原始语境，在开头链接现行行为入口。
- 角色、工具或事件改变时核对 `arch/manifest.yml`，运行 `node scripts/arch/build.mjs` 和 `node --test scripts/arch/*.test.mjs`，并从[事件目录](../arch/events.md)检查发布方、运行时 Watch 与交接关系。动态条件注册的角色专属工具可参照 `agents.dream.toolFiles`，通过 `file` 和 `pick` 精准声明实际启用的定义。
- 文档较大调整可用[冷启动阅读方法和结果](design/onboarding-2026-12-18.md)复测。让独立读者用相同预算解释工作流程，再给一个有失败分支的新问题。给读者的快照排除评测报告。

## 仓库验证入口

| 仓库 | 在对应模块目录运行 |
| --- | --- |
| [pa-app](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md) | `npm run check`、`npm run test:integration` |
| [pa-ui](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-ui) | `npm run check`，含类型检查、单测、构建。联调用 `test/fixtures/` 的假模型和假服务 |
| [pa-agentmsg](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-agentmsg) | `npm test`、`npm run typecheck` |
| [pa-mail](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-mail) | `npm test`、`npm run typecheck`。假 IMAP/SMTP 验收入口见 `acceptance/` |
| [pa-browser](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-browser) | `npm test`、`npm run typecheck`。需要真 Chrome 的验收脚本在 `acceptance/`，路径按本机调整 |
| [pa-agenda](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-agenda) | `npm test`、`npm run typecheck`，用 `DSH_BIN` 指定 DSH 后可跑 `npm run test:smoke` |
| [pa-mem](https://github.com/Tobi1chi/pa-mem) | `npm test`、`npm run typecheck`。设 `PA_MEM_BENCH=<pa-mem-bench 路径>` 时 `npm test` 另跑防泄漏检查。多 agent 冒烟需设 `DSH_BIN` 和 `PA_MEM_SMOKE_DIR`，运行 `node --test packages/dsh/test/integration/multi-agent.test.mjs` |
| [pa-mem-bench](https://github.com/Tobi1chi/pa-mem-bench) | `npm run pa-bundle -- ../DSH-OpenPA/modules/pa-mem` 准备源码，按 README 选择进程内或 DSH 沙箱评测 |
| [pa-policy](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-policy) | `npm test`、`npm run typecheck` |
| [pa-policy-eval](https://github.com/Tobi1chi/pa-policy-eval) | `node scripts/stats.mjs` 校验统计，`node scripts/build.mjs` 重建数据 |
| [pa-sense](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-sense) | `npm test`、`npm run typecheck` |
| [pa-voice](https://github.com/Tobi1chi/pa-voice) | `npm test`、`npm run typecheck`、`npm run demo` |
| [pa-imgateway](https://github.com/Tobi1chi/pa-imgateway) | `npm test`、`npm run typecheck`、`npm run build`、`npm run test:integration` |
| pa-remote | 在模块目录执行 npm run build:sidecar、npm test、npm run test:sidecar。Worker 类型检查使用根目录依赖 |
| pa-imgateway/app | 运行 npm test 和 npm run typecheck。手机 App 模拟器与网关共享一致性套件 |
| [pa-imgateway-feishu](https://github.com/Tobi1chi/pa-imgateway/tree/main/feishu) | `npm test`、`npm run typecheck`，先构建通道和网关再跑 `npm run test:integration` |
| [pa-imgateway-telegram](https://github.com/Tobi1chi/pa-imgateway/tree/main/telegram) | `npm test`、`npm run typecheck`，测试使用假 Bot API 和本地代理 |
| [pa-imgateway-wecom](https://github.com/Tobi1chi/pa-imgateway/tree/main/wecom) | `npm test`、`npm run typecheck`、`npm run build`、`npm run test:integration`，集成测试用 `WECOM_DSH_BIN` 指定 DSH |
| [pa-imgateway-weixin](https://github.com/Tobi1chi/pa-imgateway/tree/main/weixin) | `npm test`、`npm run typecheck`，带 `DSH_BIN` 时可跑 `node --test test/integration/dsh.test.mjs` |

假服务联调前清除真实模型密钥，DSH 启动时可能主动列模型。策略调参只用 dev 划分，记忆模块的变化与固定评测样本隔离。涉及真实账号的测试由用户授权并完成登录。

提交标题建议用短句写明改动，例如 `修复晨报时间更新`。跨仓库改动分仓提交并互链。功能问题在拥有该服务的仓库开 issue，主仓模块、发行和文档问题集中在 DSH-OpenPA。附版本、复现步骤和模拟输入，清理日志中的凭证和个人数据。

## 推荐自定义什么、怎么做

1. **名字、头像、称呼和口吻**。先在网页设置中改，再按需调整 profile 人设。[身份与外观](extend/identity.md)
2. **看板组件**。先编辑桌面布局和手机置顶，新内容可单独做插件。[看板与对话侧栏](extend/slots.md)
3. **提醒规则**。调整免打扰、频率和晨报时间，直接告诉 PA 哪类值得说。[设置表单](extend/settings.md) · [打扰和审批](config.md#打扰和审批)
4. **角色模型**。按主 PA、注意力中枢、浏览器子助理和夜间整理分别选。[设置表单](extend/settings.md) · [模型分工](config.md#模型分工)
5. **聊天通道**。先配对一个现有通道，需要新平台时实现适配器。[通道扩展](extend/channels.md)
6. **新技能**。把可复用的工作说明和资源随插件注册。[技能扩展](extend/skills.md)
