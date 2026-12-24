# 自定义与扩展

从 [openpa-extend](../../.agents/skills/openpa-extend/SKILL.md) 开始。可直接对 PA 说「用 openpa-extend 为 Home Assistant 模拟一盏书房灯，把灯控放在 `pa ha` 下，在本地验证开关、回读和撤销」。主会话通过 `pa extend` 读指导，执行者在 DSH 的技能目录或仓库里读取同一份文件。

先在[网页和启动设置](../config.md)里改名字、口吻、布局和模型。要增加功能，就写一个独立的 DSH bundle 注册接口，再挂进 profile。模块的配置和状态由模块自己管理，连接外部平台用的凭证和审批由用户处理。

| 想改什么 | 接口与示例 |
| --- | --- |
| 桌面看板、手机首页、主对话侧栏 | [看板与对话侧栏](slots.md) |
| 改完即生效的偏好，「模型分工」「打扰和审批」里的设置行 | [设置表单](settings.md) |
| 名字、称呼、头像和主题色 | [身份与外观](identity.md) |
| 用户和模型都能调用的工作说明 | [增加技能](skills.md) |
| 新的消息平台 | [增加通道](channels.md) |
| 新的只读事件或原文来源 | [增加感知来源](sources.md) |
| 可执行的私有命令、帮助、授权和卸载 | [扩展 PA Shell](commands.md) |
| 将已有技能、MCP 绑定到 Coding 或 Main，启停本地 DSH 包 | [按目标管理本地扩展](management.md) |

网页扩展从 [pa-ui-extend 技能](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/assets/pa-ui-extend/SKILL.md)和它的[可安装示例](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/assets/pa-ui-extend/example/package.json)开始。各页片段按 DSH `0.2.2-rc.5` 的接口编写。

## 打包

扩展包至少需要下面几项，可对照示例的 `package.json` 和 `cordis.patch.yml`。

- `engines.dsh` 写 `0.2.2-rc.5`。
- `dsh.bundle.patch` 指向 `cordis.patch.yml`，用 `insert` 加入插件条目。条目 `id` 也是该插件设置表单的 ID。
- 有网页部分时，`exports["./client"]` 指向客户端文件，`dsh.client` 写 `"platform": "web"`，`inject` 列出客户端要 `require` 或依赖的包，例如 `@pa-ui/dsh`、`@deepseek-ai/dsh-client-ui-settings`。客户端文件用 `window.__ModuleLoader__.load({ id: <包名>, factory: require => ({ apply, inject }) })` 包装，或像 pa-ui 一样构建成这个格式。

在独立 DSH profile 里可用 `dsh plugin --profile <profile> add <包路径>`。OpenPA 启动器会重建运行 profile 的包清单。试跑时可在启动进程中传 `PA_TEST_BUNDLE=./ha`，按[试装步骤](../../.agents/skills/openpa-extend/references/install.md)将包放到该 profile 下。长期随发行版加载的包加入工作区并登记到 `bin/pa.mjs` 的 `bundles`。按 Cordis 插件层级绑定 CLI 命名空间。每个动作在所属插件下相对注册。用户层 `cordis.patch.yml` 会保留，配置覆盖见[设置](../config.md)。
