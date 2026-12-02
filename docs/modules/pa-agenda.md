# pa-agenda

## 定位

pa-agenda 管理主机上的日程和待办，供主 PA 编辑、网页呈现、注意力中枢和整理助理读取。跟进提醒由消息总线处理。

## 设计思路

用户已明确安排的时间与标题属于日程。待办描述能独立勾选的事项，现状卡则保留证据和进展。夜间整理可以从日程核对安排，把长期记忆用于日程之外的原因和结果。重复日程保留原规则，查询时只展开需要的时间段，以便调整整组或取消其中一次。[日程归属决策](../../.arch/ground_truth.md)

## 内部结构

`packages/core/src/index.ts` 的 `createAgenda` 打开库、组装 `PaAgenda`，`time.ts` 和 `recurrence.ts` 处理时间、发生编号和重复规则。`types.ts` 定义 `AgendaEvent`、`Todo`、`Repeat`、`EventPatch`。`packages/dsh/src/plugin.ts` 发布服务，`tools.ts` 处理角色权限和参数。

## 关键流程

1. 录入定时时使用具体时刻，全天日程用当地日期。全天结束日不包含在日程内；工具和服务按配置时区解释日期。
2. 查询 `[from, to)` 时，展开与区间相交的发生；重复支持日、工作日、周、月、年。短月和闰日按实现落到有效日期，重复保持当地开始时间。
3. 修改一般作用于整组。删除可用发生编号和 `occurrence` 指定一次例外。勾掉待办时记录完成时刻。成功写入后 `onChange` 通知网页等消费者重读。

## 对外接口

- `paAgenda.events(range: EventRange): AgendaEvent[]`，`readEvent(id): AgendaEvent | undefined`。
- `addEvent(event)`、`updateEvent(id, patch)`、`removeEvent(id, { occurrence }?)`；`todos({ includeDone? })`、`addTodo(todo)`、`updateTodo(id, patch)`、`removeTodo(id)`、`onChange(cb)`。
- DSH 工具 `calendar({ action, ... })`、`todo({ action, ... })`。网页和感知直接消费服务。[类型定义](https://github.com/Tobi1chi/pa-agenda/blob/main/packages/core/src/types.ts)

## 配置

`timeZone` 可显式指定。工具 `writers` 默认 `pa-main`，`readers` 默认 `pa-info`。数据根用 `PA_DATA_DIR`，否则由 DSH home 派生。

## 数据与持久化

默认 `run/data/pa-agenda/agenda.sqlite`，用 WAL。表分日程、待办和重复例外。完成的待办继续保留，带完成时间。

## 测试

`npm test`、`npm run typecheck`。有 DSH 时可指定 `DSH_BIN` 跑 `npm run test:smoke`。测试覆盖日期边界、重复例外、角色权限和工具流程。

## 已知限制与计划

删除整组目前硬删，尚无独立的取消历史。连接器提供日程/待办查询，当前不发布变更推送。外部日历同步没有装入默认发行。[仓库说明](https://github.com/Tobi1chi/pa-agenda/blob/main/README.md)
