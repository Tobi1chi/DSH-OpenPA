---
name: pa-ui-extend
description: 为 PA 网页添加自定义看板组件、手机视图、对话侧栏和设置项。
---

# 扩展 PA 网页

用户要新增组件或偏好时，用自己的 DSH 插件注册。随附的 [example](example/) 是可安装的最小插件，同时提供一个「备忘」组件和独立设置页。

- **看板组件**用 `ctx.slots.inject('pa.board.widget', register)` 等待 PA 声明列表槽。注册项的 `id` 用稳定、带插件前缀的值，并把同一个 `id` 写进 React 入口的 `.widget` 描述。描述包含 `id, title, defaultSpan, minSpan, component`，可加 `defaultOn`、`meta(props)` 和 `phone: { priority, compact, title?, wide?, urgency? }`。TS 从 `@pa-ui/dsh/board` 导入 `BoardWidget` 和 `BoardWidgetProps` 类型。
- **组件正文**直接渲染内容。看板外框提供标题、元信息和「⋯」。跨度从 4、6、8、12 中选，`minSpan` 是最窄的可用宽度。按 `props.date` 读取选中日，缺数据源用「还没接上」，接通但无结果时写「暂无…」。在整个组件为空时给空态根元素加 `data-pa-widget-empty=""`，卡片会按内容收高。可用 `props.openEvents(cardId)` 打开对应事件。
- **手机首页**用 `phone.compact`，一张卡呈现一两条信息或一个可点的读数。较小的 `priority` 排前。`urgency(props)` 可在自动模式提前显示紧急内容，`wide: true` 占整行。用户的置顶和手动顺序优先。
- **对话侧栏**用 `ctx.slots.inject('pa.chat.rail', () => ctx.slots.register({ name: 'pa.chat.rail', id: '你的插件.条目' }, Component))`。组件收到 `sessionId`、`agentName`、可能为空的 `card` 和 `openEvents(cardId?)`。类型从 `@pa-ui/dsh/chat` 导入 `ChatRailProps`。此槽只在桌面主会话的侧栏展开时渲染。
- **浏览器面板**由 pa-ui 在侧栏显示，读取 `paBrowser.status()`。跳到 `/pa-ui/browser` 打开只读实时画面，`?takeover=1` 把焦点交给「接管」按钮。扩展可复用这个链接，接管与交还由查看页处理。
- **偏好与设置**把可改字段定义在自己插件的 `Config` 中，加 `.volatile()`。Host 读 `.get()`，并用 `settings.configure({ auto: false }, owner.fiber)` 关闭自动表单。客户端用 `ctx.configForms.get(entryId)` 订阅，`whileServed([entryId], …)` 内再用 `ctx.slots.inject('settings.section', …)` 注册手写表单。提交只写改动的路径，派生值用 `form.mutate(ops, revision)` 校验起始版本。返回 `false` 时表单会重新读取服务器值，提示用户重新修改。保存偏好走 DSH 配置，图片等资源存插件数据目录。
- **模型分工、打扰和审批**由 `pa-shell` 注册两张设置页，数据模块通过 `pa.settings.models` 和 `pa.settings.attention` 注册行。浏览器客户端可从 `@pa-ui/dsh` 复用 `ownerRows`、`useOwnerForm`、`SettingRow` 和 `ModelRow`。模型行收到 `groups` 和 `loading`。每行只向所属插件的配置表单写入。
- **颜色与排版**用 PA CSS 变量。浅色设计值为 `--pa-paper` #FFFFFF、`--pa-panel` #F6F6F4、`--pa-ink` #1C1D1F、`--pa-muted` #6B6F76、`--pa-border` #E7E7E4、`--pa-accent` #4655D4。卡片圆角 16px，手机 18px，按钮约 9px，卡片间距 16px。桌面页标题 32px、组件标题 13px、正文 14–17px、元信息 12px。随 DSH 的浅／深色主题变化。头像画 32×32，导出 128×128 PNG/GIF，预览 32px／64px，像素化缩放。
- **文案**中文为主，标题短，副标题只写状态、时间或来源。说明操作时用动作按钮，省掉产品机制的解释。

验证改动时在 PA UI 仓库运行 `npm run check`（包含 `npm run build`）。使用 DSH Web profile 安装示例目录，检查组件出现在编辑看板中、手机可置顶、设置保存后另一处 UI 立即更新，并在浅／深色下检查空态。
