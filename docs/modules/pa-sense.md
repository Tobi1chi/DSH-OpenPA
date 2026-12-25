# pa-sense

## 定位

pa-sense 把多种信息源映射为统一的只读条目和可选推送事件。主 PA、Watch用它查证原文，夜间整理用它补出处。内置来源包括邮件、日程和待办、RSS 订阅，以及需单独启用的桌面感知。新来源沿用[连接器契约](../extend/sources.md)。

## 设计思路

邮件、日程和以后的来源各有不同的分页、时钟、登录和权限。如果 Watch 和整理助理各自调用各平台的 API，每加一种来源都要改多个助理。网关只处理登记、查询、队列与来源状态，连接器负责把具体平台转换成共同契约。原文和写操作留给来源自己的模块，感知只读。同一时段的跨源查找用统一的半开区间，引用可以从搜索结果一直传到现状卡。[来源决策 GT-58](../../.arch/ground_truth.md#作用域--pa_sense-agent_info-agent_dream) · [当前分流](../flows.md#流程一新邮件如何出现)

## 内部结构

| 包 | 角色 |
| --- | --- |
| `packages/core/src/index.ts` | `SourceConnector`、`SourceRange`、`SourceItem`、`SourceEvent`、`SourceSink` 等契约。 |
| `packages/connectors/src/mail.ts`、`calendar.ts`、`rss.ts`、`rss-parser.ts` | 把 `paMailSource`、`paAgenda` 和 RSS/Atom 订阅适配为统一读模型。邮件与 RSS 支持推送，日程/待办供查询。 |
| `packages/connectors/src/desktop.ts` | 接收桌面快照，比较相邻样本，保存可回读的变化，按类型统计心跳摘要。 |
| `packages/dsh/src/gateway.ts` | 来源生命周期、查找、SQLite 待投递队列、投递与诊断。 |
| dsh 包的 `plugin.ts`、`tools.ts`、`settings.ts` | 注册 Cordis 服务和三个读工具，按服务可用性挂内置来源，处理数据目录与停用开关。 |
| `packages/conformance` | 提供假来源和可复用的连接器一致性测试。 |

`SourceItem` 有 `ref`、`at`、`kind`、`text`，可带 `title` 与 `meta`。`SourceEvent` 有稳定的事件 ID、`kind`、时间、摘要和引用，可带 `data`。`SourceCapabilities` 分别声明推送（`push`）、按时间段列出（`days`）、搜索（`search`）和按引用读取（`read`）。

## 关键流程

1. 连接器带 ID、名称和能力注册，网关调用 `start(sink)`，之后连接器用 `sink.state` 报告状态。内置来源依赖的服务（`paMailSource`、`paAgenda`）出现或退出时，网关重新挂载或标为待配置；注销时调用 `stop()`。
2. 推送调用 `sink.event(event)`。网关把事件映射为类型 `sense.<source>.<kind>`、ID `pa-sense:<source>:<id>`，写入 SQLite 待投递队列后返回。停用邮件连接器时 pa-mail 直接投给总线；pa-agentmsg 按邮件原始 ID 去重，同一封信不会经两条路径各投一次。
3. 网关按序调用 `paAgentmsg.publish` 投递。总线不可用或抛错时保留队列，每 5 秒重试；被拒绝的事件做标记，供命令行排查。已接受或重复的事件删掉 payload，只留 ID 和时间用于去重。来源实现 `retained(id)` 时，网关在投递前核对事件是否仍可送达，已撤回的直接清除正文。来源未就绪时先等待，不影响其他来源。手机解除配对或更换令牌后，未投递的通知由此清除。
4. `source_search` 可同时查多个连接器，按时间倒序合并、截断，并列出单个来源的错误。`source_read` 按引用前缀选择连接器，返回指定条目和可选的邻近条目。三个工具都把结果包在 `<external-content … trust="untrusted">` 里。事件方面，只有连接器自己写的状态事件（不含来源原文）可以标 `trust: "system"`，需要直接送达用户时再加 `asked: true`。

### 进入空闲心跳的观测

连接器声明 `observe(since)` 时，普通推送作为观测保留，显式订阅仍可匹配。发行版的心跳 Fork 同时获准使用 `source_list` 和 `source_read` 时，会从本地缓存读取变化摘要。首次查看过去 30 分钟，以后从上次成功心跳的起点继续。过滤或读取抛错时保留原来的观察起点。分支可用引用回查原文，Main 只接收分支最终交接。

宿主把同一引用的最近变化合并，保留来源、采样时间、次数和引用。在约 3600 个字符内按完整条目装入，`omitted` 说明省略的条数，`truncated` 说明文字是节选。手机连接器的通知正文保持在来源。心跳按记忆留存设置过滤，观测摘要和三个读取工具均沿用已配置 PA Policy 的 `watch` 规则与当前会话标识。策略过滤后无法安全恢复 JSON 时只提供状态。

## 对外接口

- `paSense.register(connector: SourceConnector): () => Promise<void>`；`paSense.unavailable(id, detail, label?): () => Promise<void>`；`paSense.list(since?)`；`paSense.read(ref, around?)`；`paSense.routesMail` 表示邮件是否经 pa-sense 投递。
- `SourceConnector.start(sink)`、`stop()`，按声明实现 `days(range)`、`search(query, range, limit)`、`read(ref, around?)`；`sink.event(event): Promise<void>` 表明事件已进队列。
- `source_list({ since? })`；`source_search({ query, source?, from?, to?, limit? })`；`source_read({ ref, around? })`。时间用带时区 ISO，起点包含，终点排除。搜索最多 50 项，邻近读取最多前后各 5 项。
- `source_list` 近期条目与 `source_search` 搜索结果的正文分别展示至多 120、320 个字符。搜索命中正文时尽量保留命中处的连续原文。长元数据省略，有节选时标记 `truncated: true`，完整内容可按 `ref` 申请读取。
- 内置的 `sense.mail.new` 带新信引用；`sense.mail.account` 承载邮箱登录状态提醒；`sense.rss.item` 承载新增 RSS/Atom 条目（首次抓取仅归档不推送）。邮件引用形如 `mail:12`，日程和待办引用形如 `calendar:e3`、`calendar:t7`，RSS 引用形如 `rss:<16位哈希>`。
- `bin/pa sense status` 查看各来源状态和总线拒绝的事件；`bin/pa sense rss list|add|remove|enable|disable|test` 管理 RSS 订阅。[扩展示例](../extend/sources.md)

## 手机边缘感知

[一期设计](../design/mobile-edge.md)把传感器读取、过滤和本地动作放在手机。主机只汇总收到的记录。取值时看观测时间，设备在线时间单独展示。虚拟实体需标出程序来源，过期位置不能当作当前位置。主动查询和设备动作由配对通道处理，常规感知只读工具保持原有语义。

手机的 `mobile-edge` 心跳摘要按设备、实体给出最新时间与引用。`reports` 统计窗口内实际变化上报，静默续期只刷新观测时间。30 分钟前的状态标为过期。空间不足时按整条记录省略，并在压缩的实体列表上标注 `omitted`。通知正文不进入循环状态摘要。查明细时按权限用 `pa sense read` 回读，设备刚解锁只能说明设备状态，无法判断人有没有读消息。参见[按手机事件筛选 Watch](pa-agentmsg.md#结构化订阅)。

读手机记录默认只返回指定的那一条。获准核对变化时用 `pa sense read '{"ref":"mobile-edge:123","around":2}'`，先返回目标，再列前后各至多两条同设备、同实体的记录。设备状态按采样时间排序。Android 通知按本次发布的 `instance` 和 `revision` 排序，还要求通知键、应用和标题一致。遇到移除或再次发布时停止。通知移除只描述通知栏的变化。

手机端需启用用户允许的本地通知规则。Android 的事件触发器搭配省略 `data` 的 `sense.report` 保留事件类型、采样时间和这次发布的编号。旧的扁平记录只读单条。没有 `entity` 和 `event` 的自定义上报不能命中通知专用订阅。没有实例编号时也不会用发件人或应用名拼接其他消息。

手机通知的事件数据经 JSON 编码超过 4096 字节时，有来源编号的新增和更新会在判断分支保留 `truncated` 预览。标题最多 120 个字符，正文超过 440 个字符时各取开头和结尾 220 个字符。中段可能有收件人、时限或更正，须用原编号按权限核对全文。

## 桌面感知

桌面连接器 `desktop` 默认关闭。启用后，应用名和切换时间可能进入模型上下文。主 PA 授权的空闲分支可看到当前观测和变化摘要，例如某个应用多次进入前台。需要核对某次变化时可按时间调用 `source_search` 并用 `source_read` 回读引用。对需要及时处理的变化，可设置 [watch](pa-agentmsg.md#结构化订阅)。

**启用。** 在 PA 主机已同步的 `pa-app` 目录启用桌面来源，重启宿主后配置生效。

```sh
bin/pa sense desktop enable
bin/pa restart
```

采集程序在登录图形桌面的 Mac 上运行。PA 也运行在这台 Mac 上时，直接用管道将采样交给主机进程。

```sh
bin/pa sense desktop capture | bin/pa sense desktop ingest
```

PA 在另一台机器上时，将标准输出通过已认证的通道传给主机的 `ingest`。例如将下方主机名和目录替换为实际值，确保远端非交互会话可用 Node.js 24.9 或更高版本。

```sh
bin/pa sense desktop capture | ssh my-pa /path/to/pa-app/bin/pa sense desktop ingest
```

采集程序每约 5 秒输出一行 JSON，只包括采样时间、前台应用名和正在运行的常规应用名列表，不读取窗口内容。两台机器需要对时。每个数据目录使用一条采集流，以免将两台设备的应用列表当作同一台的前后变化。

```json
{"at":"2026-12-13T08:30:00.000Z","application":"ExampleEditor","running":["Finder","ExampleEditor"]}
```

**核对。** 在主机运行 `bin/pa sense status`，也可让主 PA 调用 `source_list` 查看最近的 `application`。首个样本建立基线。后续样本按应用名比较，变化对应 `active_application_changed`（切到前台的应用）、`application_started` 和 `application_closed`。三者都用 `data.application` 表示应用名。不会捕获两次采样之间已经恢复原状的变化。超过 30 秒没有新样本时，过期的应用名不再作为当前状态提供，恢复采样后重新建立基线。

**停止。** 终止采集管道，再在主机执行 `bin/pa sense desktop disable` 和 `bin/pa restart`。停止采集不会擦除历史。连接器在主机的 `pa-sense/desktop/desktop.sqlite` 中保存最近快照和变化记录，运行期间每分钟检查一次并清理超过七天的记录。已经交给消息总线、会话或模型的内容另按各自的保留规则处理。

## 配置

数据根目录依次取插件配置 `dataDir`、`PA_DATA_DIR`、DSH home 下的 `pa/`。在 `pa-sense/mail/config.json`、`pa-sense/calendar/config.json` 或 `pa-sense/rss/config.json` 写 `"enabled": false` 可停用对应内置来源。RSS 订阅列表与轮询间隔（默认 15 分钟）存在 `pa-sense/rss/config.json`，归档库在 `pa-sense/rss/rss.sqlite`。邮箱凭据仍由 pa-mail 配置。查询日程时未给起点或终点的一侧，按前 30 天、后 90 天补齐。

## 数据与持久化

pa-app 下为 `run/data/pa-sense/sense.sqlite`：`source_status` 保存来源状态，`outgoing` 保存待投递事件、被拒绝事件和已送达 ID。已送达 ID 保留 30 天。原文和写入状态仍在邮件或日程模块，各自有归档和去重。

## 测试

`npm test`、`npm run typecheck`。连接器测试覆盖字段映射、时间边界与原文读取；网关测试覆盖落库与重启补投、去重、无效事件、总线拒绝和邮件路由切换。仓库内的 `@pa-sense/conformance` 提供假来源和一致性测试，检查引用前缀与按引用读回、半开区间、关键词与条数限制、重投 ID 不变和只读。[网关测试](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-sense/packages/dsh/test/gateway.test.ts)

## 演进与扩展空间

邮件与 RSS 支持实时事件推送，日程与待办支持按引用精准回读。随着连接器生态扩展，眼镜等更多随身与桌面感知源均可按同一契约无缝接入。[仓库](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-sense)
