# pa-voice

## 定位

pa-voice 是实时语音原型。语音厂商负责听、说和抢话，复杂任务交给主 PA，结果等合适的空档再说。目前只有假厂商能端到端跑通。

## 设计思路

语音需要快速反馈，而主 PA 的邮件、记忆或浏览器任务可能要跑很久。把音频通道和任务执行分开，任务进行时对话可以继续。厂商、音频传输和任务委派各有接口，避免某个厂商的轮次模型决定整个交互。[语音设计](https://github.com/Tobi1chi/pa-voice/blob/main/DESIGN.md)

## 内部结构

- `packages/core` 中 `session.ts`、`call-manager.ts` 管通话、续连与播放状态，`tasks.ts`、`inserts.ts` 管任务和发言插入。`types.ts` 定义 `VoiceProvider`、`AudioTransport`、`Delegator`。
- `packages/providers` 提供假厂商和 Seeduplex 骨架；`packages/transport-ws` 处理音频/控制帧，`packages/web` 是浏览器演示。
- `packages/dsh` 发布 `paVoice`，有总线委派和 DSH 主会话委派两条适配路径。

## 关键流程

1. 浏览器经 WebSocket 接入通话，发送音频与控制消息；厂商返回音频、转写和发言时机。用户抢话时先停止当前播放。
2. 需要查询或长任务的请求建立委派，由主 PA 在后台执行。装了 pa-agentmsg 时，以语音渠道的用户消息（`userMessage`）提交，并把与该任务相关的送达当作结果；否则直接操作 DSH 主会话。
3. 结果按说话时机插入。核心按播放进度判断用户是否听完（默认听过六成算听到），重连时接着之前的通话。挂断后归档转写和任务，并向主 PA 发一条通话摘要。

## 对外接口

`paVoice.active: boolean`、`url: string | undefined`、`deliver(d: UserDelivery): Promise<DeliveryResult>`。`createVoiceSession(options): VoiceSession` 提供 `start()`、`attach(peer, hello)`、`deliver()`、`close()`。对 `paAgentmsg` 使用 `userMessage`、`publish` 和 `setUserRecipient`，把自己登记为优先级 100 的用户送达渠道。

## 配置

`provider` 默认 `fake`，另有 `seeduplex`。`host` 默认 `127.0.0.1`，`port` 默认 8787，`requireToken` 默认开，`mainSessionId` 默认 `pa-main`；另有 `dataDir`、`personaFile`、`situation`、`capabilities` 和 `timing`。`dataDir` 默认 `$PA_DATA_DIR/pa-voice`（未设时用 DSH home）。Seeduplex 的 key 由用户写在 `dataDir/config.json` 的 `seeduplex.apiKey`，文件权限必须是 0600。

## 数据与持久化

`dataDir` 下的 `voice.sqlite` 保存转写、任务和送达状态，只记已经听到的助手文本，不留原始音频。访问令牌 `token` 和带令牌的完整地址 `url.txt` 权限均为 0600。

## 测试

`npm test`、`npm run typecheck`；`npm run demo` 用假厂商启动演示。测试覆盖打断、连续对话、委派、取消、重连、重启恢复和归档。

## 已知限制与计划

Seeduplex 只有骨架，没在真实平台上验收；pa-app 默认不加载语音。只支持一个用户、一次一通电话。主 PA 在同一轮里回复两个语音任务时，只有最后一个能对上回执，前一张任务卡会一直显示进行中。浏览器只在安全上下文（localhost 或 HTTPS）里给麦克风权限。[进展与限额](https://github.com/Tobi1chi/pa-voice/blob/main/README.md)
