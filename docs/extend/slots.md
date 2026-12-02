# 看板与对话侧栏

## 看板组件

在自己的 DSH bundle 提供客户端入口，声明依赖 `slots`。`ctx.slots.inject` 等到槽可用再注册。入口函数的 `.widget` 和注册项使用同一个稳定 ID。下面取自 `pa-ui-extend` 的可安装示例，`Note` 是示例读设置表单的 React 组件。

```js
const widget = {
  id: 'pa-example.note', title: '备忘', defaultSpan: 4, minSpan: 4, component: Note,
  phone: { priority: 70, compact: Note },
}
const entry = Object.assign(props => h(props.phone ? widget.phone.compact : widget.component, props), { widget })
ctx.slots.inject('pa.board.widget', () => ctx.slots.register({ name: 'pa.board.widget', id: widget.id }, entry))
```

`h` 是 React 的 `createElement`。类型 `BoardWidget`、`BoardWidgetProps` 从 `@pa-ui/dsh/board` 导入。用 `props.date` 取用户选中的日期，`props.openEvents(cardId)` 打开事件。跨度选 4、6、8、12。组件正文由自己渲染，标题、元信息和操作菜单由外框提供。缩略版设 `phone.compact`，`priority` 较小优先，`urgency(props)` 可参与自动排序。用户置顶和顺序覆盖自动布局。

[可安装示例的客户端入口](https://github.com/Tobi1chi/pa-ui/blob/main/assets/pa-ui-extend/example/client.js) · [看板组件类型](https://github.com/Tobi1chi/pa-ui/blob/main/src/client/board/contract.ts)

## 对话侧栏

`pa.chat.rail` 在桌面主会话侧栏展开时出现在宿主下的列表槽。源码交给扩展的是下面这个渲染入口。

```tsx
renderExtra={props => renderSlot('pa.chat.rail', props)}
```

按仓库技能给出的注册方式，在同一个客户端入口注册自己的组件。类型 `ChatRailProps` 可从 `@pa-ui/dsh/chat` 导入，含 `sessionId`、`agentName`、可空的 `card`、`openEvents(cardId?)`。

```js
ctx.effect(() => ctx.slots.inject('pa.chat.rail', () =>
  ctx.slots.register({ name: 'pa.chat.rail', id: 'pa-example.events' },
    ({ openEvents }) => h('button', { onClick: () => openEvents() }, '查看事件'))))
```

[主对话渲染源码](https://github.com/Tobi1chi/pa-ui/blob/main/src/client/chat/Main.tsx) · [扩展技能](https://github.com/Tobi1chi/pa-ui/blob/main/assets/pa-ui-extend/SKILL.md)
