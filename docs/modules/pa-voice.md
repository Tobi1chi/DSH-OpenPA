# pa-voice

## 定位

pa-voice 是实时语音原型。语音 provider 处理听说和抢话，复杂任务发给主 PA，结果等合适的空档再说。当前可端到端运行的是假厂商环境。

## 设计思路

语音需要快速反馈，主 PA 的邮件、记忆或浏览器任务可能长时间运行。把音频通道和任务执行分开可让对话继续。provider、音频传输和后端委派分别定义接口，避免某个上游的轮次形状决定整个交互。[语音设计](https://github.com/Tobi1chi/pa-voice/blob/main/DESIGN.md)

## 内部结构

- `packages/core` 中 `session.ts`、`call-manager.ts` 管通话、续连与播放状态，`tasks.ts`、`inserts.ts` 管任务和发言插入。`types.ts` 定义 `VoiceProvider`、`AudioTransport`、`Delegator`。
- `packages/providers` 提供假厂商和 Seeduplex 骨架；`packages/transport-ws` 处理音频/控制帧，`packages/web` 是浏览器演示。
- `packages/dsh` 发布 `paVoice`，有总线委派和 DSH 主会话委派两条适配路径。

## 关键流程

1. 浏览器接入通话，发送音频与控制消息；provider 返回音频、转写和发言时机。用户抢话时先停止当前播放。
2. 请求需要查询或长任务时建立委派，主 PA 可在后台执行。带总线的部署用主人消息提交，可把与请求相关的总线送达作为结果。
3. 结果按说话时机插入。核心结合播放进度判定是否听完，续连时尝试继续此前的通话。结束后归档转写和任务，可向 PA 发一条总结。

## 对外接口

`paVoice.active: boolean`、`url: string | undefined`、`deliver(d: UserDelivery): Promise<DeliveryResult>`。`createVoiceSession(options): VoiceSession` 提供 `start()`、`attach(peer, hello)`、`deliver()`、`close()`。面向 `paAgentmsg` 使用 `userMessage`、`setUserRecipient` 等接口。

## 配置

`provider` 默认 `fake`，另有 `seeduplex`；`host`、`port`、`dataDir`、`mainSessionId`、`personaFile`、`situation`、`capabilities`、`requireToken` 和 `timing` 可配置。真实账号只由用户在本机设置。

## 数据与持久化

`voice.sqlite` 保存转写、任务和送达状态，语音存档只写已经听到的助手文本，不留原始音频。访问凭证和 `url.txt` 仅供本机使用。

## 测试

`npm test`、`npm run typecheck`；`npm run demo` 启动假厂商。夹具覆盖打断、连续对话、委派、取消、重连和归档。

## 已知限制与计划

Seeduplex 骨架尚未通过真实平台验收，默认发行未加载语音。一次一通电话；同轮答复多条任务时，回执关联有局限。浏览器麦克风还依赖受信任的页面上下文。[进展与限额](https://github.com/Tobi1chi/pa-voice/blob/main/README.md)
