# pa-agenda

## 定位

pa-agenda 管理主机上的日程和待办，供主 PA 编辑、网页呈现、注意力中枢和整理助理读取。跟进提醒由消息总线处理。

## 设计思路

用户明确安排的时间和标题以日程库为准。待办是能单独勾掉的事项，现状卡则记录证据和进展。夜间整理从日程核对安排，长期记忆只记日程放不下的原因和结果。重复日程保存规则本身，查询时只展开需要的时间段，便于修改整组或取消其中一次。[日程归属决策 GT-50](../../.arch/ground_truth.md#作用域--agent_dream)

## 内部结构

`packages/core/src/index.ts` 的 `createAgenda` 打开库、组装 `PaAgenda`，`time.ts` 和 `recurrence.ts` 处理时间解析和重复规则展开。`types.ts` 定义 `AgendaEvent`、`Todo`、`Repeat`、`EventPatch`。`packages/dsh/src/plugin.ts` 发布服务，`tools.ts` 处理角色权限和参数。

## 关键流程

1. 时间可写 `YYYY-MM-DD HH:mm`（按配置时区解释）、带时区的 ISO 时间，或纯日期（表示全天）。全天日程的结束日期不包含在内。
2. 查询 `[from, to)` 时，展开与区间相交的各次日程；重复支持每天、工作日、每周、每月、每年，并保持当地开始时间。按月重复遇到短月落在当月最后一天；闰日的年重复在平年落在 2 月 28 日。
3. 修改和删除默认作用于整组；删除时用 `occurrence` 指定日期，只取消其中一次。勾掉待办时记录完成时间。写入成功后 `onChange` 通知网页等使用方重读。

## 对外接口

- `paAgenda.events(range: EventRange): AgendaEvent[]`，`readEvent(id): AgendaEvent | undefined`，`toInstant(value): string`，`timeZone`。
- `addEvent(event)`、`updateEvent(id, patch)`、`removeEvent(id, { occurrence }?)`；`todos({ includeDone? })`、`addTodo(todo)`、`updateTodo(id, patch)`、`removeTodo(id)`、`onChange(cb)`。
- DSH 工具 `calendar({ action, ... })`（list、add、update、remove）、`todo({ action, ... })`（另有 done）。`calendar` 的 list 默认查今天起 7 天，`todo` 的 list 默认只列未完成。网页、pa-sense 和 shell 的夜间整理直接使用服务。[类型定义](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-agenda/packages/core/src/types.ts)

## 配置

`timeZone` 默认取环境变量 `TZ`，再退到 `Asia/Shanghai`。工具权限：`writers` 默认 `["pa-main"]`，`readers` 默认 `[]`，继承主 PA 执行权限的分支按主 PA 的授权访问日程。读者只能 list，未获授权的会话看不到这两个工具。数据根取 `PA_DATA_DIR`，否则为 DSH home 下的 `pa/`。

## 数据与持久化

`<数据根>/pa-agenda/agenda.sqlite`，pa-app 下为 `run/data/pa-agenda/agenda.sqlite`，用 WAL。表分日程、待办和重复例外。完成的待办继续保留，带完成时间。

## 测试

`npm test`、`npm run typecheck`。`npm run test:smoke` 需要 `DSH_BIN` 指向 DSH 0.2.2-rc.5 的绝对路径，用真 DSH 加日程和待办、重启后再列出。测试覆盖日期与时区边界、重复与例外、重叠提示、角色权限和工具流程。

## 演进与扩展空间

当前提供轻量可靠的本地日程与待办管理，并通过 `pa-sense` 连接器支持按需检索与回读。后续可按需扩展外部日历同步与日程变更推送事件。[仓库说明](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-agenda/README.md)
