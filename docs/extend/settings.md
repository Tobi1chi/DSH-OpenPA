# 设置表单

在自己的插件 schema 声明 `.volatile()`。宿主读配置引用的 `.get()`，需要订阅变化时可监听 `loader/volatile-update`。如果提供自己的设置页，关闭 DSH 对该插件的自动表单。下面是 `pa-ui-extend` 示例的 Node 入口。

```js
import z from '@deepseek-ai/schemastery'

export const name = 'pa-example'
export const Config = z.object({ note: z.string().default('').volatile() })

export function apply(ctx) {
  ctx.inject(['settings'], child => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })
}
```

客户端声明依赖 `slots` 和 `configForms`，用 profile 条目 ID 取表单。示例中的 `Settings` 通过 `form.subscribe` 和 `getSnapshot()` 读取当前值、是否可写及版本。

```js
const form = ctx.configForms.get('pa-example')
ctx.effect(() => ctx.configForms.whileServed(['pa-example'], () => ctx.slots.inject('settings.section', () =>
  ctx.slots.register({ name: 'settings.section', id: 'pa-example.note', label: '备忘', order: 40 }, Settings))))
```

提交只写改动的路径。基于读出的值编辑时，随提交带上编辑开始时的版本。下面是示例的保存语句，`saved` 为 `false` 时重读并提示重新修改。

```js
const saved = await form.mutate([{ op: 'set', path: ['note'], value: draft.note }], draft.revision)
```

如果扩展的是已有的「模型分工」或「打扰和审批」，注册到 `pa.settings.models` 或 `pa.settings.attention`。可从 `@pa-ui/dsh` 复用 `ownerRows`、`useOwnerForm`、`SettingRow`、`ModelRow`。pa-agentmsg 的客户端实际用法如下，`id` 指它自己的表单。

```js
ctx.effect(() => ownerRows(ctx, id, modelRowsSlot, Models, 10))
ctx.effect(() => ownerRows(ctx, id, attentionRowsSlot, Attention, 10))
```

表单保存到当前 DSH profile 的用户层 patch，经 `pa-app` 启动时重启后仍然保留，细节见[设置说明](../config.md)。

[Node 示例](https://github.com/Tobi1chi/pa-ui/blob/main/assets/pa-ui-extend/example/node.mjs) · [客户端示例](https://github.com/Tobi1chi/pa-ui/blob/main/assets/pa-ui-extend/example/client.js) · [消息总线设置行](https://github.com/Tobi1chi/pa-agentmsg/blob/main/packages/dsh/client.js)
