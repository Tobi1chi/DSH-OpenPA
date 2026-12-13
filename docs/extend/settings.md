# 设置表单

可在网页修改的字段在自己插件的 `Config` 里加 `.volatile()`。Node 端用 `config.<字段>.get()` 读当前值，改动后插件不重启；需要在变化时刷新缓存，可监听 `loader/volatile-update`。自己提供设置页时，关闭 DSH 对该插件的自动表单。下面是 `pa-ui-extend` 示例的 Node 入口。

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

客户端 `inject` 声明 `slots` 和 `configForms`，`package.json` 的 `dsh.client.inject` 要含 `@deepseek-ai/dsh-client-ui-settings`。表单按 profile 条目 ID 取，示例的 `cordis.patch.yml` 把条目 ID 定为 `pa-example`。示例的 `Settings` 组件用 `form.subscribe` 和 `form.getSnapshot()` 读当前值（`value`）、是否可写（`writable`）和版本（`revision`）。

```js
const form = ctx.configForms.get('pa-example')
ctx.effect(() => ctx.configForms.whileServed(['pa-example'], () => ctx.slots.inject('settings.section', () =>
  ctx.slots.register({ name: 'settings.section', id: 'pa-example.note', label: '备忘', order: 40 }, Settings))))
```

提交只写改动的路径。在读出的值上编辑时，随提交带上开始编辑时的版本。下面是示例的保存语句，`saved` 为 `false` 表示设置已被别处改过，表单会重读，提示用户重新修改。

```js
const saved = await form.mutate([{ op: 'set', path: ['note'], value: draft.note }], draft.revision)
```

要往已有的「模型分工」或「打扰和审批」页加设置行，注册到 `pa.settings.models` 或 `pa.settings.attention`。客户端从 `@pa-ui/dsh` 取 `ownerRows`、`useOwnerForm`、`SettingRow`、`ModelRow` 和这两个槽名常量，`dsh.client.inject` 要含 `@pa-ui/dsh`。模型行组件收到 `groups`、`loading` 和 `agentName`。下面是 pa-agentmsg 客户端的用法，`id` 是它自己的条目 ID，`Models`、`Attention` 是它的行组件。

```js
const { attentionRowsSlot, modelRowsSlot, ModelRow, ownerRows, SettingRow, useOwnerForm } = require('@pa-ui/dsh')

ctx.effect(() => ownerRows(ctx, id, modelRowsSlot, Models, 10))
ctx.effect(() => ownerRows(ctx, id, attentionRowsSlot, Attention, 10))
```

表单写入当前 DSH profile 的用户层 patch。用 `pa-app` 启动时，`bin/pa start` 不改写这一层，重启后设置仍在，细节见[设置说明](../config.md)。

[Node 示例](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/assets/pa-ui-extend/example/node.mjs) · [客户端示例](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/assets/pa-ui-extend/example/client.js) · [消息总线设置行](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-agentmsg/packages/dsh/client.js)
