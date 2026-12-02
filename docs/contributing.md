# 参与开发

按[安装指南](install.md#安装)建立兄弟源码目录。IM 适配器放在 `pa-imgateway/` 下与 `gateway/` 并排，测试会从这个位置寻找一致性套件。只安装正在修改的仓库及其测试所需依赖。联调时在原仓库完成修改，再从 `pa-app` 运行 `node scripts/sync.mjs`、`npm install --ignore-scripts`、`npm run build`，使用独立运行目录启动。可用启动环境变量 `PA_RUN` 和 `PA_ENV` 指定联调数据和配置。

## 仓库验证入口

| 仓库 | 在仓库根目录运行 |
| --- | --- |
| [pa-app](https://github.com/Tobi1chi/pa-app) | 同步后 `npm test`、`npm run build` |
| [pa-ui](https://github.com/Tobi1chi/pa-ui) | `npm run check`，含类型检查、单测、构建。联调用 `test/fixtures/` 的假模型和假服务 |
| [pa-agentmsg](https://github.com/Tobi1chi/pa-agentmsg) | `npm test`、`npm run typecheck` |
| [pa-mail](https://github.com/Tobi1chi/pa-mail) | `npm test`、`npm run typecheck`。假 IMAP/SMTP 验收入口见 `acceptance/` |
| [pa-browser](https://github.com/Tobi1chi/pa-browser) | `npm test`、`npm run typecheck`。需要真 Chrome 的验收脚本在 `acceptance/`，路径按本机调整 |
| [pa-agenda](https://github.com/Tobi1chi/pa-agenda) | `npm test`、`npm run typecheck`，用 `DSH_BIN` 指定 DSH 后可跑 `npm run test:smoke` |
| [pa-mem](https://github.com/Tobi1chi/pa-mem) | `npm test`、`npm run typecheck`。设 `PA_MEM_BENCH=<pa-mem-bench 路径>` 时 `npm test` 另跑防泄漏检查。多 agent 冒烟需设 `DSH_BIN` 和 `PA_MEM_SMOKE_DIR`，运行 `node --test packages/dsh/test/integration/multi-agent.test.mjs` |
| [pa-mem-bench](https://github.com/Tobi1chi/pa-mem-bench) | `npm run pa-bundle -- ../pa-mem` 准备源码，按 README 选择进程内或 DSH 沙箱评测 |
| [pa-policy](https://github.com/Tobi1chi/pa-policy) | `npm test`、`npm run typecheck` |
| [pa-policy-eval](https://github.com/Tobi1chi/pa-policy-eval) | `node scripts/stats.mjs` 校验统计，`node scripts/build.mjs` 重建数据 |
| [pa-sense](https://github.com/Tobi1chi/pa-sense) | `npm test`、`npm run typecheck` |
| [pa-voice](https://github.com/Tobi1chi/pa-voice) | `npm test`、`npm run typecheck`、`npm run demo` |
| [pa-imgateway](https://github.com/Tobi1chi/pa-imgateway) | `npm test`、`npm run typecheck`、`npm run build`、`npm run test:integration` |
| [pa-imgateway-feishu](https://github.com/Tobi1chi/pa-imgateway-feishu) | `npm test`、`npm run typecheck`，先构建通道和网关再跑 `npm run test:integration` |
| [pa-imgateway-telegram](https://github.com/Tobi1chi/pa-imgateway-telegram) | `npm test`、`npm run typecheck`，测试使用假 Bot API 和本地代理 |
| [pa-imgateway-wecom](https://github.com/Tobi1chi/pa-imgateway-wecom) | `npm test`、`npm run typecheck`、`npm run build`、`npm run test:integration`，集成测试用 `WECOM_DSH_BIN` 指定 DSH |
| [pa-imgateway-weixin](https://github.com/Tobi1chi/pa-imgateway-weixin) | `npm test`、`npm run typecheck`，带 `DSH_BIN` 时可跑 `node --test test/integration/dsh.test.mjs` |

假服务联调前清除真实模型密钥，DSH 启动时可能主动列模型。策略调参只用 dev 划分，记忆模块的变化与固定评测样本隔离。涉及真实账号的测试由用户授权并完成登录。

提交标题建议用短句写明改动，例如 `修复晨报时间更新`。跨仓库改动分仓提交并互链。功能问题在拥有该服务的仓库开 issue，发行装配在 pa-app，本站导航或文档问题在 DSH-OpenPA。附版本、复现步骤和模拟输入，清理日志中的凭证和个人数据。

## 推荐自定义什么、怎么做

1. **名字、头像、称呼和口吻**。先在网页设置中改，再按需调整 profile 人设。[身份与外观](extend/identity.md)
2. **看板组件**。先编辑桌面布局和手机置顶，新内容可单独做插件。[看板与对话侧栏](extend/slots.md)
3. **提醒规则**。调整免打扰、频率和晨报时间，直接告诉 PA 哪类值得说。[设置表单](extend/settings.md) · [打扰和审批](config.md#打扰和审批)
4. **角色模型**。按主 PA、注意力中枢、浏览器子助理和夜间整理分别选。[设置表单](extend/settings.md) · [模型分工](config.md#模型分工)
5. **聊天通道**。先配对一个现有通道，需要新平台时实现适配器。[通道扩展](extend/channels.md)
6. **新技能**。把可复用的工作说明和资源随插件注册。[技能扩展](extend/skills.md)
