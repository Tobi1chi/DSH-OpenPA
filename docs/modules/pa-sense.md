# pa-sense

## 定位

pa-sense 把多种信息源映射为统一的只读条目和可选推送事件。主 PA、注意力中枢用它查证原文，夜间整理用它补出处。内置邮件、「日程和待办」与「RSS 订阅」三个来源，新来源沿用同一套查询与事件契约。

## 设计思路

邮件、日程和以后的来源各有不同的分页、时钟、登录和权限。如果注意力中枢和整理助理各自调用各平台的 API，每加一种来源都要改多个助理。网关只处理登记、查询、队列与来源状态，连接器负责把具体平台转换成共同契约。原文和写操作留给来源自己的模块，感知只读。同一时段的跨源查找用统一的半开区间，引用可以从搜索结果一直传到现状卡。[来源决策](../../.arch/ground_truth.md#作用域--sensing-pa_attention-pa_memory_dreaming)

## 内部结构

| 包 | 角色 |
| --- | --- |
| `packages/core/src/index.ts` | `SourceConnector`、`SourceRange`、`SourceItem`、`SourceEvent`、`SourceSink` 等契约。 |
| `packages/connectors/src/mail.ts`、`calendar.ts`、`rss.ts`、`rss-parser.ts` | 把 `paMailSource`、`paAgenda` 和 RSS/Atom 订阅适配为统一读模型。邮件与 RSS 支持推送，日程/待办供查询。 |
| `packages/dsh/src/gateway.ts` | 来源生命周期、查找、SQLite 待投递队列、投递与诊断。 |
| dsh 包的 `plugin.ts`、`tools.ts`、`settings.ts` | 注册 Cordis 服务和三个读工具，按服务可用性挂内置来源，处理数据目录与停用开关。 |
| `packages/conformance` | 提供假来源和可复用的连接器一致性测试。 |

`SourceItem` 有 `ref`、`at`、`kind`、`text`，可带 `title` 与 `meta`。`SourceEvent` 有稳定的事件 ID、`kind`、时间、摘要和引用，可带 `data`。`SourceCapabilities` 分别声明推送（`push`）、按时间段列出（`days`）、搜索（`search`）和按引用读取（`read`）。

## 关键流程

1. 连接器带 ID、名称和能力注册，网关调用 `start(sink)`，之后连接器用 `sink.state` 报告状态。内置来源依赖的服务（`paMailSource`、`paAgenda`）出现或退出时，网关重新挂载或标为待配置；注销时调用 `stop()`。
2. 推送调用 `sink.event(event)`。网关把事件映射为类型 `sense.<source>.<kind>`、ID `pa-sense:<source>:<id>`，写入 SQLite 待投递队列后返回。停用邮件连接器时 pa-mail 直接投给总线；pa-agentmsg 按邮件原始 ID 去重，同一封信不会经两条路径各投一次。
3. 网关按序调用 `paAgentmsg.publish` 投递。总线不可用或抛错时保留队列，每 5 秒重试；被拒绝的事件做标记，供命令行排查。已接受或重复的事件删掉 payload，只留 ID 和时间用于去重。
4. `source_search` 可同时查多个连接器，按时间倒序合并、截断，并列出单个来源的错误。`source_read` 按引用前缀选择连接器，返回指定条目和可选的邻近条目。三个工具都把结果包在 `<external-content … trust="untrusted">` 里。事件方面，只有连接器自己写的状态事件（不含来源原文）可以标 `trust: "system"`，需要直接送达用户时再加 `asked: true`。

## 对外接口

- `paSense.register(connector: SourceConnector): () => Promise<void>`；`paSense.unavailable(id, detail, label?): () => Promise<void>`；`paSense.list(since?)`；`paSense.read(ref, around?)`；`paSense.routesMail` 表示邮件是否经 pa-sense 投递。
- `SourceConnector.start(sink)`、`stop()`，按声明实现 `days(range)`、`search(query, range, limit)`、`read(ref, around?)`；`sink.event(event): Promise<void>` 表明事件已进队列。
- `source_list({ since? })`；`source_search({ query, source?, from?, to?, limit? })`；`source_read({ ref, around? })`。时间用带时区 ISO，起点包含，终点排除。搜索最多 50 项，邻近读取最多前后各 5 项。
- 内置的 `sense.mail.new` 带新信引用；`sense.mail.account` 承载邮箱登录状态提醒；`sense.rss.item` 承载新增 RSS/Atom 条目（首次抓取仅归档不推送）。邮件引用形如 `mail:12`，日程和待办引用形如 `calendar:e3`、`calendar:t7`，RSS 引用形如 `rss:<16位哈希>`。
- `bin/pa sense status` 查看各来源状态和总线拒绝的事件；`bin/pa sense rss list|add|remove|enable|disable|test` 管理 RSS 订阅。[扩展示例](../extend/sources.md)

## 配置

数据根目录依次取插件配置 `dataDir`、`PA_DATA_DIR`、DSH home 下的 `pa/`。在 `pa-sense/mail/config.json`、`pa-sense/calendar/config.json` 或 `pa-sense/rss/config.json` 写 `"enabled": false` 可停用对应内置来源。RSS 订阅列表与轮询间隔（默认 15 分钟）存在 `pa-sense/rss/config.json`，归档库在 `pa-sense/rss/rss.sqlite`。邮箱凭据仍由 pa-mail 配置。查询日程时未给起点或终点的一侧，按前 30 天、后 90 天补齐。

## 数据与持久化

pa-app 下为 `run/data/pa-sense/sense.sqlite`：`source_status` 保存来源状态，`outgoing` 保存待投递事件、被拒绝事件和已送达 ID。已送达 ID 保留 30 天。原文和写入状态仍在邮件或日程模块，各自有归档和去重。

## 测试

`npm test`、`npm run typecheck`。连接器测试覆盖字段映射、时间边界与原文读取；网关测试覆盖落库与重启补投、去重、无效事件、总线拒绝和邮件路由切换。仓库内的 `@pa-sense/conformance` 提供假来源和一致性测试，检查引用前缀与按引用读回、半开区间、关键词与条数限制、重投 ID 不变和只读。[网关测试](https://github.com/Tobi1chi/pa-sense/blob/main/packages/dsh/test/gateway.test.ts)

## 已知限制与计划

邮件与 RSS 支持推送，日程和待办的变更不产生推送事件。按引用回读要求原模块仍保留该条目。眼镜等连接器仍在计划中。[仓库](https://github.com/Tobi1chi/pa-sense)
