# pa-sense

## 定位

pa-sense 把多种信息源映射为统一的只读条目和可选推送。注意力中枢用它查证原文，夜间整理用它补出处。发行版有邮件、日程和待办来源，增加新来源可以沿用同一查询与事件契约。

## 设计思路

邮件、日程和未来的来源各有不同分页、时钟、登录和权限。若让信息聚合或记忆分别调用整套平台 API，每加一种来源都要调整多个助理。网关只处理登记、查询、队列与来源状态，连接器负责把具体平台转换成共同契约。原文和写操作留给来源自己的模块，感知只读。同一时段的跨源查找用统一的半开区间，引用可以从搜索结果一直传到现状卡。[来源决策](../../.arch/ground_truth.md#作用域--sensing-pa_attention-pa_memory_dreaming)

## 内部结构

| 包 | 角色 |
| --- | --- |
| `packages/core/src/index.ts` | `SourceConnector`、`SourceRange`、`SourceItem`、`SourceEvent`、`SourceSink` 等契约。 |
| `packages/connectors/src/mail.ts`、`calendar.ts` | 把 `paMailSource`、`paAgenda` 适配为统一读模型。邮件支持推送，日程/待办供查询。 |
| `packages/dsh/src/gateway.ts` | 来源生命周期、查找、SQLite 待发表队列、投递与诊断。 |
| DSH 的 `plugin.ts`、`tools.ts`、`settings.ts` | 注册 Cordis 服务和三种读工具，按服务可用性挂内置来源，处理目录与启用项。 |
| `packages/conformance` | 提供假来源和可复用的连接器一致性测试。 |

`SourceItem` 有 `ref`、`at`、`kind`、`text`，可带标题与元数据。`SourceEvent` 有稳定事件 ID、摘要、时间和引用。`SourceCapabilities` 分别声明推送、按天读取、搜索和按引用读取。

## 关键流程

1. 连接器在 `register` 时声明自己的 ID、能力和状态。网关调用 `start(sink)`；底层 DSH 服务出现或退出时，内置挂载器重新挂载或报告缺配置，清理时调用 `stop()`。
2. 推送调用 `sink.event(event)`。网关把条目映射为 `sense.<source>.<kind>` 和 `pa-sense:<source>:<id>`，在 SQLite 插入待投递记录后返回。邮件原事件的 ID 用于两条投递路径去重。
3. 网关按序向 `paAgentmsg.publish` 投递。总线暂不可用或抛错时保留队列，稍后重试；拒绝则标记，供 CLI 排查。接受或已见过的事件去掉 payload，仅留 ID 和时间用于排重。
4. `source_search` 可聚合多个连接器，按时间排序、限量，并收集单来源的错误。`source_read` 根据引用前缀选择连接器，返回指定条目和可选邻近项。三种工具都把结果包装成外部资料。只有连接器自身产生的状态事件才标系统信任，期望直达的状态可带 `asked`。

## 对外接口

- `paSense.register(connector: SourceConnector): () => Promise<void>`；`paSense.unavailable(id, detail): () => Promise<void>`；`paSense.list(since?)`。
- `SourceConnector.start(sink)`、`stop()`，按声明实现 `days(range)`、`search(query, range, limit)`、`read(ref, around?)`；`sink.event(event): Promise<void>` 表明事件已进队列。
- `source_list({ since? })`；`source_search({ query, source?, from?, to?, limit? })`；`source_read({ ref, around? })`。时间用带时区 ISO，起点包含，终点排除。搜索最多 50 项，邻近读取最多前后各 5 项。
- 内置的 `sense.mail.new` 带新信引用；`sense.mail.account` 可承载登录状态提醒。日程的引用形如 `calendar:e3`。
- `bin/pa sense status` 查看状态、待发表和总线拒绝的事件。[扩展示例](../extend/sources.md)

## 配置

`pa-sense.dataDir` 或 `PA_DATA_DIR` 决定数据根目录。内置来源读取 `pa-sense/mail/config.json` 和 `pa-sense/calendar/config.json`，可用 `enabled: false` 停用。邮箱凭据仍由 pa-mail 配置。日程默认查询窗口为最近 30 天至未来 90 天，可用时间范围覆盖。

## 数据与持久化

`run/data/pa-sense/sense.sqlite` 中的 `source_status` 保存状态，`outgoing` 保存需要重试的事件与已送达 ID。去重 ID 默认保留 30 天。源模块还有自身的归档和排重机制。原文和写入状态继续在邮件或日程模块。

## 测试

`npm test`、`npm run typecheck`。连接器测试覆盖来源映射、时间边界与原文读取；网关测试覆盖拒绝、错误、重启和去重。第三方来源可用 `@pa-sense/conformance` 验证能力、创建与释放、引用查询和事件输入。[测试入口（待发布）](https://github.com/Tobi1chi/pa-sense/blob/main/packages/dsh/test/gateway.test.ts)

## 已知限制与计划

邮件有推送，内置日程/待办的变更不生产推送事件。按引用回查取决于原模块仍保有条目。当前 GitHub 仓库待发布，眼镜等连接器仍属计划。[仓库（待发布）](https://github.com/Tobi1chi/pa-sense)
