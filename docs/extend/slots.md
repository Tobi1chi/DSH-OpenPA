# 看板与对话侧栏

## 看板组件

在自己的 DSH bundle 里提供客户端入口（打包方式见[自定义与扩展](README.md#打包)），`inject` 声明 `slots`。`ctx.slots.inject` 会等槽声明后再注册。入口组件的 `.widget` 描述和注册项用同一个稳定 ID。下面取自 `pa-ui-extend` 的可安装示例，`h` 是 `require('react')` 得到的 `createElement`，`Note` 是示例里读设置表单的 React 组件。

```js
const widget = {
  id: 'pa-example.note', title: '备忘', defaultSpan: 4, minSpan: 4, component: Note,
  phone: { priority: 70, compact: Note },
}
const entry = Object.assign(props => h(props.phone ? widget.phone.compact : widget.component, props), { widget })
ctx.slots.inject('pa.board.widget', () => ctx.slots.register({ name: 'pa.board.widget', id: widget.id }, entry))
```

用 TypeScript 时，类型 `BoardWidget`、`BoardWidgetProps` 从 `@pa-ui/dsh/board` 导入。`props.date` 是用户选中的日期，`props.openEvents(cardId)` 打开对应事件。跨度从 4、6、8、12 中选，`minSpan` 是最窄可用宽度。组件只渲染正文，标题、元信息和「⋯」菜单由看板外框提供。手机首页用 `phone.compact`，`priority` 小的排前，自动排序时 `urgency(props)` 越大越靠前。用户的置顶和手动顺序优先于自动排序。

[可安装示例的客户端入口](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/assets/pa-ui-extend/example/client.js) · [看板组件类型](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/src/client/board/contract.ts)

## 对话侧栏

`pa.chat.rail` 是主对话右侧栏里的列表槽，排在内置的「这件事」和浏览器面板之后，只在桌面主会话展开侧栏时渲染。pa-ui 这样把它交给扩展：

```tsx
renderExtra={props => renderSlot('pa.chat.rail', props)}
```

在同一个客户端入口注册自己的组件。组件收到 `sessionId`、`agentName`、可能为空的 `card` 和 `openEvents(cardId?)`，类型 `ChatRailProps` 从 `@pa-ui/dsh/chat` 导入。

```js
ctx.effect(() => ctx.slots.inject('pa.chat.rail', () =>
  ctx.slots.register({ name: 'pa.chat.rail', id: 'pa-example.events' },
    ({ openEvents }) => h('button', { type: 'button', className: 'pa-link', onClick: () => openEvents() }, '查看事件'))))
```

[主对话渲染源码](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/src/client/chat/Main.tsx) · [扩展技能](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/assets/pa-ui-extend/SKILL.md)
