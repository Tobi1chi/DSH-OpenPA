# 自定义与扩展

先在[网页和启动设置](../config.md)里改名字、口吻、布局和模型。要增加功能，就写一个独立的 DSH bundle 注册接口，再挂进 profile。模块的配置和状态由模块自己管理，连接外部平台用的凭证和审批由用户处理。

| 想改什么 | 接口与示例 |
| --- | --- |
| 桌面看板、手机首页、主对话侧栏 | [看板与对话侧栏](slots.md) |
| 改完即生效的偏好，「模型分工」「打扰和审批」里的设置行 | [设置表单](settings.md) |
| 名字、称呼、头像和主题色 | [身份与外观](identity.md) |
| 用户和模型都能调用的工作说明 | [增加技能](skills.md) |
| 新的消息平台 | [增加通道](channels.md) |
| 新的只读事件或原文来源 | [增加感知来源](sources.md) |

网页扩展从 [pa-ui-extend 技能](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/assets/pa-ui-extend/SKILL.md)和它的[可安装示例](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/assets/pa-ui-extend/example/package.json)开始。各页片段按 DSH `0.2.2-rc.5` 的接口编写。

## 打包

扩展包至少需要下面几项，可对照示例的 `package.json` 和 `cordis.patch.yml`。

- `engines.dsh` 写 `0.2.2-rc.5`。
- `dsh.bundle.patch` 指向 `cordis.patch.yml`，用 `insert` 加入插件条目。条目 `id` 也是该插件设置表单的 ID。
- 有网页部分时，`exports["./client"]` 指向客户端文件，`dsh.client` 写 `"platform": "web"`，`inject` 列出客户端要 `require` 或依赖的包，例如 `@pa-ui/dsh`、`@deepseek-ai/dsh-client-ui-settings`。客户端文件用 `window.__ModuleLoader__.load({ id: <包名>, factory: require => ({ apply, inject }) })` 包装，或像 pa-ui 一样构建成这个格式。

用 `dsh plugin --profile <profile> add <包路径>` 在独立的开发 profile 试装。要随 `pa-app` 启动，把包加进 pa-app 的 workspaces，登记到 `bin/pa.mjs` 的 `bundles` 列表，需要时补充发行 patch `profile/cordis.patch.yml`。临时试一个已装进 pa-app 的包，可在启动时设 `PA_TEST_BUNDLE=<包名>`。`bin/pa start` 每次都重写运行 profile 的 `package.json`，往运行 profile 里 `dsh plugin add` 的包会在下次启动时丢掉。用户层 `cordis.patch.yml` 不会被改写。开发联调见[参与开发](../contributing.md)。
