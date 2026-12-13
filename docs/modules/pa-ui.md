# pa-ui

## 定位

pa-ui 把 DSH Web App 的日常使用方式改为「看板、事件、对话、设置」。Work 模式沿用 DSH 界面。它聚合来自各模块的读模型，提供用户发起的操作和插件可注册的展示位置。

## 设计思路

DSH 已经拥有会话、登录、聊天增量事件和通用配置，早期独立聊天宿主会把这些能力再实现一遍。pa-ui 挂在 DSH 扩展点上，沿用同一主会话，用卡片、抽屉和手机视图承载不同的信息密度。对话流把模型正文、工具详情和对用户说的话分开显示，只有 `im_send` 调用算作对用户的发言。参见[废弃方案](../../.arch/graveyard.md)和[界面设计](../design/README.md)。

## 内部结构

| 目录或文件 | 职责 |
| --- | --- |
| `src/node/index.ts`、`day.ts` | 认证路由、服务装配、按天聚合 `DaySnapshot`、日程与待办动作。 |
| `src/node/cardReferences.ts`、`browser.ts`、`browser-page.ts`、`rfb.ts` | 卡片引用解析和邮件分页；浏览器查看页、noVNC 代理、接管与只读转发。 |
| `src/node/identity.ts`、`avatar.ts`、`skill.ts` | 即时身份配置、头像文件和随包扩展技能。 |
| `src/client/board/`、`events/`、`chat/`、`settings/`、`sidebar/`、`today/`、`ui/` | React 视图、布局、对话节点、表单和共用组件。模式切换与导航状态在 `src/client/mode.ts`。 |
| `src/shared/types.ts`、`identity.ts`、`cardRefs.ts`、`time.ts` | `Identity`、`BoardLayout`、`DaySnapshot`、`Action` 等前后端共享的契约和工具函数。 |

## 关键流程

1. 页面通过 `bootstrap` 获得主会话、工作区、时区和身份，再从 `day` 取所选日期的摘要。各数据块从相应服务读取，服务缺失或读取失败时可独立显示空态。日程、总线、通道或每日任务有变化时，经 SSE 通知页面重读。即时身份变更另发 `identity` 事件。
2. 看板先取已注册组件目录，同用户保存的位置合并。桌面按启用状态、顺序和跨度排版。手机用各组件的 `phone.compact`，结合置顶、手动顺序或紧急度。看板上的日程与待办操作使用自己的 `Action`，服务端转给 `paAgenda`。
3. 事件页从总线读现状卡和历史。邮件详情以请求中的卡片和引用为准，先确认卡片引用了这封信，再向邮件模块分段取正文。
4. 对话流把 `im_send` 渲染成气泡，参数逐步到达时可增量显示。其他工具、收件箱、记忆和任务通知可展开。传输结果可标出排队、失败等状态，主动消息通过调用 ID 查询实际起因。
5. 浏览器视图默认只读。用户接管后，对应连接可以传输入；交还或接管连接断开时恢复。HTTP 和 WebSocket 的 Host、Origin 与登录检查复用 DSH。

## 对外接口

| 接口 | 用途 |
| --- | --- |
| `GET /pa-ui/bootstrap → Bootstrap`；`GET /pa-ui/day?date → DaySnapshot` | 给浏览器端初始化与构建看板。 |
| `GET /pa-ui/events` | SSE，`change` 通知数据重读，`identity` 推身份。 |
| `GET /pa-ui/agenda?from&to`；`POST /pa-ui/action` | 查询日期范围和提交日程/待办动作。 |
| `GET /pa-ui/card?id`；`GET /pa-ui/card-mail?card&ref` | 读取现状卡和其中已引用的邮件，可进一步指定邮件与偏移。 |
| `GET /pa-ui/surfacing?call`；`GET /pa-ui/model-roles` | 按工具调用取主动提醒的起因；列出模型角色。 |
| `GET/POST/DELETE /pa-ui/avatar?slot` | 读取、上传、删除 `idle`、`busy`、`waiting` 三种头像（PNG 或 GIF，不超过 2 MB）。 |
| `GET /pa-ui/browser`、`/pa-ui/browser/status`；`POST /pa-ui/browser/control`；`/pa-ui/browser/websockify` | 浏览器查看页、状态、暂停/接管/交还，以及 noVNC 的 WebSocket 代理。 |
| `pa.board.widget` | 看板组件插槽。注册的组件带 `.widget: BoardWidget` 描述，渲染时收到 `BoardWidgetProps`。 |
| `pa.chat.rail` | 桌面主对话侧栏，组件收到 `ChatRailProps`。 |
| `settings.section`、`pa.settings.models`、`pa.settings.attention` | 设置页面以及按模块提供的配置行，使用 DSH `configForms`。 |

消费的服务包括 `paAgenda`（日程）、`paAgentmsg`（卡片、提醒与活动）、`paMailSource`（邮件）、`paBrowser`（预览/接管）、`paImGateway`（通道状态）和 `paJobs`（下次晨报）。注册示例见[扩展](../extend/README.md)。

## 配置

`mainSessionId` 默认为 `pa-main`。时区依次用日程服务、`timeZone`、宿主时区。`dataDir` 决定工作区和头像位置。`browserProxyTarget` 可覆盖浏览器服务提供的查看地址来源，目标需是 DSH 宿主可达的 noVNC origin。

`agentName`、`userTitle`、`modeNames`、`persona`、`accent`、`board` 为即时配置。名字、称呼和口吻同时写进主会话的系统提示。网页写入带 DSH 设置的版本号，避免并发覆盖。

## 数据与持久化

模块不设独立业务数据库。布局和身份配置经 DSH 设置写进运行 profile 的用户层 patch，`pa-app` 重启后仍保留，见[设置](../config.md)。头像文件保存在 `dataDir/avatars/`。业务记录由来源模块存储，网页只读投影。

## 测试

`npm run check` 包含类型检查、单测和构建。现有测试覆盖按天聚合与日程修改转发、看板布局与手机排序、时间线和月历、事件分组与筛选、聊天消息归类与残缺 JSON 解析、卡片邮件的引用校验，以及 noVNC 只读通道的输入拦截。联调可用 [假服务夹具](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/test/fixtures/fake-services/package.json) 与仓库假模型。

## 已知限制与计划

对话侧栏槽只在桌面主会话展开时渲染。通道设置页显示状态，凭证和配对各走通道自身入口。卡片未引用的邮件、或来源已删除的邮件，详情打不开。浏览器视图依赖宿主可访问的 noVNC。功能组件应复用已有插槽，减少新增对宿主 UI 的假设。[路由源码](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/src/node/index.ts)
