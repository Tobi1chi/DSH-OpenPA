# pa-imgateway-weixin

## 定位

把微信 ClawBot（iLink）个人通道接入 PA。用户扫码登录，适配器负责消息、媒体和发送窗口，配对和审批仍由网关处理。

## 设计思路

沿用 iLink 的个人会话和扫码登录流程。微信机器人没有原生按钮，也不能编辑已发消息，适配器把选择改成“回复 1 / 2”的数字回复，并记住当前选项。平台受理但没给消息编号时，默认按结果不明处理，不把受理当成送达。

## 内部结构

`src/adapter.ts` 构造通道并管理连接生命周期，`src/login.ts` 管扫码登录，`api.ts`、`cdn.ts` 管协议和媒体传输。`inbound.ts`、`outbound.ts` 与网关消息互相映射，`state.ts` 管队列、游标和发送账本。`contract.ts` 是本包实现的网关接口，`plugin.ts` 负责 Cordis 注册。

## 关键流程

1. 用户运行 `pa-weixin login` 扫码。运行中的适配器会轮询本地账号文件，登录成功后自动开始拉取消息，不用重启。
2. 新来信和媒体按稳定 ID 处理，引用和数字选择交给网关。重启后按状态库继续。
3. 发送时检查会话窗口和分段账本，长文按 `maxTextLength` 拆段，媒体走平台 CDN 上传。回执没有消息编号时默认向网关返回 `unknown`；窗口关闭时返回 `window-closed`，等用户再发一句话后恢复。

## 对外接口

`createWeixinAdapter(options: AdapterOptions): ChannelAdapter`，实现 `start(sink)`、`send(message)`、`stop()` 和 `typing`，由插件通过 `paImGateway.register` 挂载。CLI `pa-weixin login|status|logout|trial|push`，其中 `trial` 是不接 DSH 的真机试用。[适配器源码](https://github.com/Tobi1chi/pa-imgateway-weixin/blob/main/src/adapter.ts)

## 配置

数据根依次取插件的 `dataDir`、`PA_DATA_DIR`、DSH 主目录下的 `pa`。`<数据根>/pa-imgateway/weixin/config.json` 可以不建；可调平台地址、重连间隔、`receiptless`、`maxTextLength`、`choiceTtlMs`、`maxMediaBytes`、`mediaRetentionDays` 等。pa-app 默认不加载本插件，需要单独装进 DSH profile。[设计与字段](https://github.com/Tobi1chi/pa-imgateway-weixin/blob/main/docs/design.md)

## 数据与持久化

`<数据根>/pa-imgateway/weixin/` 下有 `account.json`（登录凭证，0600）、`state.db` 和 `media/`。数据库保存游标、入站、会话和出站分片。收到的媒体默认保留 30 天。

## 测试

`npm test`、`npm run typecheck`，覆盖假登录、媒体、收发和窗口错误。真 DSH 集成测试另行运行：`DSH_BIN=<dsh 入口> node --test test/integration/dsh.test.mjs`，使用假微信后端和假网关。

## 已知限制与计划

尚未在真实微信上验收。不支持群聊、原生按钮、编辑已发消息和发送语音条。主动推送受平台窗口限制；没有声明幂等发送，`unknown` 之后用同一 key 重试可能重复投递。[真机清单](https://github.com/Tobi1chi/pa-imgateway-weixin/blob/main/docs/real-device-checklist.md)
