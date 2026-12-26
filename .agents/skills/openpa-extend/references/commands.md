# 给插件增加可执行命令

在 [Home Assistant 模拟插件](../assets/ha/plugin.mjs) 里，`ha` 是插件路径，`light` 是动作，`light.study` 是目标。用户说「开书房灯」时，动作走 `pa ha light '{"on":true}'`，状态走 `pa sense read '{"ref":"ha:light"}'`。同一插件以后控制其他设备时仍从 `pa ha` 进入。

## 先绑定插件，再注册相对命令

1. 在 Cordis 插件中声明 `inject = ["paCli"]`，如需提供感知来源再加 `paSense`。在 `apply(ctx)` 内先调用 `const ha = ctx.paCli.namespace("ha", "Home Assistant 模拟灯")`。路径由插件显式声明，独立于包名、展示名和设备名。
2. 在同一实例上调用 `ha.register({ command: "light", summary: "设置模拟灯并回读状态", tool })`。把 `defineTool` 返回的定义交给它。每次注册一个相对词，按需要多次注册。新增同类设备时扩展受控的目标参数集合。新增动作时再注册一个相对词，例如 `fan`。命令仅保存在 Shell 内部。
3. 真实子插件用父插件的 `ctx.plugin(...)` 挂载。在子插件自己的 `apply(child)` 中声明完整路径，例如 `const scene = child.paCli.namespace("ha scene", "场景")`。通过 `scene.register` 注册相对词 `apply` 时得到 `pa ha scene apply`。这条示范路径只在测试中注册，随附插件只实现灯控。
4. 每个实例同时绑定一条路径。最接近的已绑定祖先决定父路径，每个子插件增加一级。先绑定父插件，再加载子插件。兄弟插件、同名实例和缺少父级的路径都不能占用已有分支。每个位置只能是叶子命令或子树之一。宿主保留 `sense`、`mem`、`extend` 等内置入口。
5. `register` 返回单条命令的清理函数。调用 `ha.dispose()` 可释放整棵子树，插件卸载时 Cordis 会自动清理。重新加载后获取新句柄，旧句柄失效。

## 约束与授权

- 路径按空格分词，每个词最多 64 字符，以小写英文字母起头，其后允许小写字母、数字、连字符。命名空间和命令的简介使用固定的短标签，每条最多 36 字。把参数和例子放在 `tool.description` 与 `parameters`。行为改变而帮助与结构不变时更新 `version`。
- 私有工具名为 `pa_ext_` 加完整路径，空格换成下划线。灯控为 `pa_ext_ha_light`，子插件示例为 `pa_ext_ha_scene_apply`。仅列出实际允许的叶子到宿主的 `pa-shell.extensionTools`。命令会在运行中增减时，用 `pa_ext_ha_*` 授权整个子树，新命令不用重启就可用。只写父路径或 `pa_ext_*` 无效。
- CLI Main 获准后才可见。用可选的同步 `when(agent)` 收窄实时条件，只有返回 true 才放行。执行经过 DSH 守卫和审批，再核对注册与授权。操作内部继续校验对象、响应 `exec.signal`、回读结果。外发、解锁等动作按场景落实用户确认。
- 同一个根内的变化合并成一条简短说明。只对当前可用的子树计算变化，未授权的叶子及空分支保持隐藏。Fork 和其他执行者不继承命令权限。

## 按层验收

`pa --help` 查看插件入口，`pa ha --help` 列出可用下一层，`pa ha light --help` 才返回参数。传一个 JSON 对象或 stdin，`--json` 查看回执。验证无权拒绝、冲突、授权执行、状态回读、重载与卸载。对比请求，确保原消息前缀、根工具与系统字段稳定。

仓库入口见 `packages/shell/src/commands.ts`、`cli.ts`、`contracts.ts` 以及 `packages/shell/test/extensions.test.ts`。
