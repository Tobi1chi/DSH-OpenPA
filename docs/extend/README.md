# 自定义与扩展

先从[网页和启动设置](../config.md)改名字、口吻、布局和模型。增加功能时，在独立 DSH bundle 中注册接口，从 profile 挂载。模块的配置和状态由模块自己管理，连接外部平台的凭证及审批由用户处理。

| 想改什么 | 接口与示例 |
| --- | --- |
| 桌面看板、手机首页、主对话侧栏 | [看板与对话侧栏](slots.md) |
| 可实时保存的偏好，模型或提醒设置行 | [设置表单](settings.md) |
| 名字、称呼、头像和主题色 | [身份与外观](identity.md) |
| 可由用户和模型调用的工作说明 | [增加技能](skills.md) |
| 新的消息平台 | [增加通道](channels.md) |
| 新的只读事件或原文入口 | [增加感知来源](sources.md) |

网页扩展从 [pa-ui-extend 技能](https://github.com/Tobi1chi/pa-ui/blob/main/assets/pa-ui-extend/SKILL.md)及其[可安装示例](https://github.com/Tobi1chi/pa-ui/blob/main/assets/pa-ui-extend/example/package.json)开始。片段以 DSH `0.2.2-rc.5` 的已用接口为准。

用 `dsh plugin --profile <profile> add <bundle>` 在独立开发 profile 试装。要随 `pa-app` 启动时，将 bundle 加进发行的依赖和模块加载列表，按需要补充发行 patch。`bin/pa start` 每次重写运行 profile 的 `package.json`，用户层 `cordis.patch.yml` 保持不动。开发联调见[参与开发](../contributing.md)。
