# 按插件树扩展 PA Shell

`skill`、`mcp`、`plugin` 为[宿主管理](management.md)保留的根路径。用它们管理本地来源和作用域，具体业务操作仍挂在各插件自己的路径下。

Home Assistant 的命令统一在 `pa ha` 下。开灯用 `pa ha light '{"on":true}'`，状态走通用入口 `pa sense read '{"ref":"ha:light"}'`。房间与设备通过目标参数选择，示例只允许 `light.study`。

- 开发入口是 [openpa-extend](../../.agents/skills/openpa-extend/SKILL.md)。在主会话的 `shell` 内运行 `pa extend`，用 `pa extend --help` 查看可按需读取的文件。Codex 在仓库中用 `$openpa-extend`，Coding 使用 DSH 的 `skill`。
- 实作看[完整插件](../../.agents/skills/openpa-extend/assets/ha/plugin.mjs)、[注册契约](../../.agents/skills/openpa-extend/references/commands.md)和[感知接口](../../.agents/skills/openpa-extend/references/sense.md)。[临时安装与回退](../../.agents/skills/openpa-extend/references/install.md)可在独立 profile 中验证。
- 只在可信插件进程里加载审核过的代码。Cordis 插件有宿主进程的访问能力，下面的授权限制模型经由 PA Shell 调用的操作。真实凭据、外发和设备控制仍需对应的审批与验证。

## 注册和授权

在插件的 `inject` 中声明 `paCli`。在 `apply(ctx)` 里绑定插件路径，随后在句柄上注册相对命令。下面的 `tool` 来自[完整示例](../../.agents/skills/openpa-extend/assets/ha/plugin.mjs)中的 `defineTool`。

```js
const ha = ctx.paCli.namespace("ha", "Home Assistant 模拟灯")
const off = ha.register({ command: "light", summary: "设置模拟灯并回读状态", tool })
```

同一实例的其他动作也在 `ha` 上注册。需要子树时，父插件先绑定路径，再通过 `ctx.plugin(...)` 挂载子插件。子插件用自己的上下文绑定完整路径，例如 `ha scene`，再注册相对动作。宿主按真实 Cordis 实例和最近的已绑定祖先校验归属，拒绝跨插件占用、跳层、重复和命令与子树重名。插件先于 Shell 安装时等待依赖就绪，卸载时自动释放子树。也可用 `off()` 只撤掉一条命令，或用 `ha.dispose()` 释放命名空间。

| 在 Main 的 Shell 内查询 | 已授权的模拟灯 |
| --- | --- |
| `pa --help` | 可见根入口 `pa ha` |
| `pa ha --help` | 下一层 `pa ha light` 及简介 |
| `pa ha light --help` | 详细用法和 JSON 参数 |

只展示有授权叶子的分支。未授权操作和空树在帮助及提示中都不可见。

`pa_ext_ha_light` 是给宿主授权、策略匹配和回执使用的内部名称。通过 [extensionTools](../config.md#私有扩展命令) 逐项授权，或用 `pa_ext_ha_*` 授权整个子树，包括以后新注册的命令。当前实现将这类私有命令限定在 CLI 模式的主会话。安装样例后，Sense 的读取权限和写命令的权限分别生效。内置 `pa extend` 只提供固定的随附开发文件，`pa guide` 只读[已装插件附带的技能](skills.md)。

## 一次调用怎样落地

1. [注册表](../../packages/shell/src/commands.ts)按当前主会话、授权和实时条件选择可见操作。[契约比较](../../packages/shell/src/contracts.ts)在首次可用、换日、可见性变化、更新和卸载后按根插件合并提示。详细说明及参数留在帮助里。
2. `shell` 内的 [pa 客户端](../../packages/shell/cli/pa)通过本次调用的私有通道传递参数。[分派器](../../packages/shell/src/cli.ts)接受单个 JSON 对象或标准输入，`--json` 用于获取结构化回执。
3. DSH 的 `ToolExecutionPipeline` 和 `executeToolBatch` 持有原会话、工具集与取消信号，处理参数、执行前审批、守卫、结果与额外上下文。批准后再次核对原注册与有效性。插件应在自己的动作里继续做目标校验、最小授权和实际状态回读。
4. 模型侧声明和系统提示保持原样。独立的原生工具、Fork 别名和嵌套调用无法从 PA Shell 注册表解析出私有命令。变更提示只随已有请求送达。授权被撤销后，历史中的旧说明不会恢复执行权。

## 本地验收

```bash
node --test packages/shell/test/extensions.test.ts packages/shell/test/extension-bundle.test.ts
```

用[调用测试](../../packages/shell/test/extensions.test.ts)核对请求前缀、审批、执行结果和来源事件。用[启动器测试](../../packages/shell/test/extension-bundle.test.ts)核对新的 profile 确实包含插件，以及移除后不再加载。
