# pa-voice

## 定位

pa-voice 管通话、播放、打断和语音消息。按配置选择语音服务或自建流水线。需要通话中的文字推理时，流水线可通过 pa-agentmsg 接入 [Voice Fork](../context.md#分支如何取上下文)。本地架构看板可直接定位[通话文字分支](../../.arch/dashboard.html#agent_voice)。

## 设计思路

语音需要快速反馈，而主 PA 的邮件、记忆或浏览器任务可能要跑很久。把音频通道和任务执行分开，任务进行时对话可以继续。厂商、音频传输和任务委派各有接口，避免某个厂商的轮次模型决定整个交互。[语音设计](https://github.com/Tobi1chi/pa-voice/blob/main/DESIGN.md)

## 内部结构

- `packages/core` 中 `session.ts`、`call-manager.ts` 管通话、续连与播放状态，`tasks.ts`、`inserts.ts` 管任务和发言插入。`types.ts` 定义 `VoiceProvider`、`AudioTransport`、`Delegator`。
- [`packages/providers`](../../modules/pa-voice/packages/providers/src) 包含假后端、Seeduplex、ElevenLabs、可组合的语音识别与合成适配器；`packages/transport-ws` 处理音频/控制帧，`packages/web` 是浏览器演示。
- [`packages/dsh`](../../modules/pa-voice/packages/dsh/src/plugin.ts) 发布 `paVoice`，注册语音后端、可用的通话分支和两条委派路径。

## 关键流程

1. Web 或 App 接入通话，发送音频与控制消息；厂商返回音频、转写和发言时机。用户抢话时先停止当前播放。
2. 配置了流水线工具时，`openBranch` 经 `paAgentmsg.openVoice` 和 [`openVoiceBranch`](../../modules/pa-agentmsg/packages/dsh/src/voice.ts) 创建可多轮复用的文字分支，绑定本次通话的话题和操作。正文用于播报。通话分支可在继承的权限内处理日程和日记。需要跨通话继续的工作可明确委派给 Main。
3. 走任务委派接口时，优先由 `agentmsg-delegator.ts` 将语音请求交给总线。未装总线时使用 `session-delegator.ts` 对接 DSH 主会话。正文只带通话转交标记、口语要求和任务。修订时保留简短的原请求与关联键。未播结果单独标记。宿主从通道与请求编号识别转交，避免把播报提示写成用户原话。跨模型投影用 `delegatedVoice` 保留转述身份，去掉原始通话路由。
4. 通话原文留在语音侧。确认记录包括用户最终转写、文字输入和有完整播放回执的回复。中途打断时不按时间比例推测用户听到了哪些字。Iroh 语音桥接端播放队列的回执只能证明链路进度。
5. 挂断后，同一个 Voice 分支根据确认记录生成一份摘要，工具执行和对外播报均由宿主关闭。Agent Message 按通话编号去重，静默追加摘要和话题编号。超过 500 字时，Main 只收到首尾节选，完整摘要可按话题编号查阅。摘要为空或生成失败时，原文留在语音侧。只有明确委派会在通话中交给 Main 处理。PA Mem 按系统来源保存摘要，需独立依据才能据此更新对用户的长期判断。

## 对外接口

`paVoice.active: boolean`、`url: string | undefined`、`deliver(d: UserDelivery): Promise<DeliveryResult>`。`createVoiceSession(options): VoiceSession` 提供 `start()`、`attach(peer, hello)`、`deliver()`、`close()`。对 `paAgentmsg` 使用 `userMessage`、`publish` 和 `setUserRecipient`，把自己登记为优先级 100 的用户送达渠道。

## 配置

发行版仅在设置 `PA_VOICE_PROVIDER` 时加载语音。插件 schema 的 `provider` 默认值为 `fake`。当前注册表另有 `seeduplex`、`elevenlabs`、`pipeline` 和 `qwen-elevenlabs`，需要相应的配置、依赖或凭据。`host` 默认 `127.0.0.1`，`port` 默认 8787，`requireToken` 默认开，`mainSessionId` 默认 `pa-main`；另有 `dataDir`、`personaFile`、`situation`、`capabilities` 和 `timing`。`dataDir` 默认 `$PA_DATA_DIR/pa-voice`（未设时用 DSH home）。Seeduplex 的 key 由用户写在 `dataDir/config.json` 的 `seeduplex.apiKey`，文件权限必须是 0600。

## 数据与持久化

`dataDir` 下的 `voice.sqlite` 保存转写、任务和送达状态，只记已经听到的助手文本，不留原始音频。访问令牌 `token` 和带令牌的完整地址 `url.txt` 权限均为 0600。

## 测试

主仓下运行 `node --test packages/shell/test/dream-voice.test.ts`，使用真实 DSH 与 Agent Message、模拟模型及播放回执，核对实时委派、重复挂断、静默交接和下一轮 Main 的实际输入。音频采集与外部语音服务另测。

`npm test`、`npm run typecheck`；`npm run demo` 用假厂商启动演示。测试覆盖打断、连续对话、委派、取消、重连、重启恢复和归档。对照 [Cordis 生命周期测试](../../modules/pa-voice/packages/dsh/test/plugin.test.ts)、[语音组件测试](../../modules/pa-voice/packages/dsh/test/speech-components.test.ts)与 [Voice 分支换日测试](../../packages/shell/test/branches.test.ts)。

## 演进与扩展空间

注册表支持灵活切换语音后端，在 `localhost` 或 HTTPS 安全上下文中即可启用麦克风实时通话。集成新后端时，可按离线协议、实机收音播放、打断响应与通话交接分层验证，稳步打磨全双工语音体验。
