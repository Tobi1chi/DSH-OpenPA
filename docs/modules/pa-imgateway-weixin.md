# pa-imgateway-weixin

## 定位

把微信 ClawBot（iLink）个人通道接入 PA。用户扫码登录，适配器负责消息、媒体和上下文窗口，命令和审批仍由统一网关处理。

## 设计思路

沿用 iLink 个人会话及人机登录流程。微信没有原生按钮和已发内容编辑，适配器把选择转换成数字回复，保留回执与当前选项状态。在平台没提供实际消息编号时，保守地记录结果未定，避免把平台受理误认为已送达。

## 内部结构

`src/adapter.ts` 建通道和连接生命周期，`src/login.ts` 管扫码登录，`api.ts` 和 `cdn.ts` 管协议与媒体。`inbound.ts`、`outbound.ts` 映射网关消息，`state.ts` 管队列、游标与账本。`contract.ts` 是该包实现的接口，`plugin.ts` 管 Cordis 注册。

## 关键流程

1. 用户运行登录命令并扫码。适配器轮询本地账号状态，成功后用凭证拉取消息。
2. 以稳定 ID 和上下文信息处理新来信及媒体，将引用和数字选择交给宿主。重启按状态库继续处理。
3. 发送时依据平台会话窗口和分段账本，文本可拆段，媒体走平台上传/下载。回执没有消息编号时，默认向网关返回 `unknown`；窗口关闭可等待用户再发消息。

## 对外接口

`createWeixinAdapter(options: AdapterOptions): ChannelAdapter`，实现 `start(sink)`、`send(message)`、`stop()` 及输入状态；通过 `paImGateway.register` 挂载。CLI `pa-weixin login|logout|status`，另有独立试用命令。[适配器源码](https://github.com/Tobi1chi/pa-imgateway-weixin/blob/main/src/adapter.ts)

## 配置

`dataDir` 选根目录，`weixin/config.json` 可省略。可配端点、重连、`receiptless`、`choiceTtlMs`、`maxMediaBytes`、`mediaRetentionDays`。当前需独立装入 DSH profile。[设计与字段](https://github.com/Tobi1chi/pa-imgateway-weixin/blob/main/docs/design.md)

## 数据与持久化

`run/data/pa-imgateway/weixin/` 保存 `account.json`、`state.db` 和媒体。登录凭证留本地，数据库保留游标、入站、会话和出站分片。

## 测试

`npm test`、`npm run typecheck`。覆盖假登录、媒体、消息、发送和窗口错误。另有假平台 DSH 集成入口。

## 已知限制与计划

实际微信验收仍待完成。无群聊、原生按钮和普通消息编辑。主动推送受平台窗口影响，回执不明时重试可能重复投递。[真机清单](https://github.com/Tobi1chi/pa-imgateway-weixin/blob/main/docs/real-device-checklist.md)
