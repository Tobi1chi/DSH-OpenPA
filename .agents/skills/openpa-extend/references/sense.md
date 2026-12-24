# 从设备状态到 Sense 事件

先读 [Home Assistant 模拟插件](../assets/ha/plugin.mjs)，在仓库定位 `modules/pa-sense/packages/core/src/index.ts` 的 SourceConnector 和 `docs/extend/sources.md`。只接入状态时可以只依赖 `paSense`。

1. 选稳定来源 ID 和带来源前缀的引用。示例中 `ha:light` 是当前值，变化事件引用单独的历史样本。使用带时区的时间，明确状态采集时间和事件发生时间。
2. 只声明实际支持的 `capabilities`。用 `start(sink)` 发布连接状态并接入上游，`stop()` 取消监听、重试和定时器。用 `ctx.effect(() => ctx.paSense.register(source))` 将来源绑定到插件寿命。
3. 用 `observe()` 读本地快照，用 `read(ref)` 精确回查。支持按时段查询时实现 `search` 或 `days`，提供观测变化汇总时实现 `observe(since)` 的 changes。耗时网络操作放到异步接收或拉取环节。
4. 仅在真实变化时调用 `await sink.event({ id, kind, at, summary, data, refs })`。重投同一事件要复用 ID。承诺入队和实际送达分开验收。来自设备或平台的文本按外部资料处理，经现有 Policy 检查。让自动化使用经过验证的结构化数据，避免把设备名称当成指令。
5. 有 `observe` 的推送按观测入队。示例事件为 `sense.ha.changed`，一级字段 `on` 为布尔值。需要触发 Watch 时另行配置精确订阅，在样例环境确认相同状态没有重复事件。

把灯换成门磁时，可只实现 `observe` 和 `read`，将真实上游的打开或关闭转成稳定事件。同一 HA 插件增加操作时仍在 `ha` 下面注册命令。状态查询统一保留在 `pa sense` 下。接入真实服务时，限定实体和允许的动作，用插件本地配置保存连接参数，凭据由用户在本机配置。示例只保留最近 64 条进程内记录，重新加载后重置。需要跨进程追溯时改用持久存储并制定保留策略。
