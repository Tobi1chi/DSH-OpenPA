import { fail as invariantFailure } from '../required.ts'
/** 消息归类：谁说的、该怎么显示。只看数据，不碰界面。 */

import { INBOX_HEAD } from './inbox.ts'

export type NoteIcon = 'inbox' | 'task' | 'memory' | 'clock' | 'plan' | 'system' | 'mail'
export interface Note {
  /** 说的是哪个子任务 */
  task?: string
  icon: NoteIcon
  title: string
  /** 展开后看的原文；空字符串就不能展开 */
  body: string
}

type Dict = Record<string, unknown>
const dict = (v: unknown): Dict => typeof v === 'object' && v !== null ? v as Dict : {}
const str = (v: unknown): string => typeof v === 'string' ? v : ''

export function contentText(content: readonly unknown[]): string {
  return content.map(b => str(dict(b).text)).filter(Boolean).join('\n').trim()
}

/** 用户从别的通道说的话：返回通道名；网页里说的返回 undefined。 */
export function channelOf(source: unknown): string | undefined {
  return str(dict(dict(source).paMessage).channel) || undefined
}

export { channelLabel } from '../ui/sources.ts'

const STOP: Record<string, string> = {
  completed: '子任务完成', aborted: '子任务被停下', error: '子任务出错', 'max-tokens': '子任务没做完', refusal: '子任务被拒绝',
}

const stripTags = (text: string): string => text.replace(/<\/?[a-z][\w-]*(?:\s[^<>]*)?>/gi, '').trim()

/** 子任务完成通知里给用户看的部分：它最后说的话。 */
function settledText(content: readonly unknown[]): string {
  const parts = content.map(b => str(dict(b).text))
  const at = parts.indexOf('Its closing message:')
  return at < 0 ? '' : parts.slice(at + 1).join('\n').trim()
}

/** 派子任务时 DSH 自动附在后面、写给模型看的那段。 */
const GUIDANCE = /\s*Your final answer is delivered automatically[\s\S]*$/
export const taskText = (text: string): string => text.replace(GUIDANCE, '').trim()

/** 系统塞进对话的消息：一行淡色说明。 */
export function noteOf(source: unknown, content: readonly unknown[]): Note {
  const s = dict(source)
  const kind = str(s.kind)
  const text = contentText(content)
  if (kind === 'pa-agentmsg' || INBOX_HEAD.test(text)) {
    const body = text.replace(INBOX_HEAD, '').trim()
    const items = Array.isArray(s.messageIds) ? s.messageIds.length : 0
    return { icon: 'inbox', title: items > 1 ? `收件箱 · ${items} 条` : '收件箱', body }
  }
  if (kind === 'plugin:pa-memory' || kind.includes('memory')) return { icon: 'memory', title: '想起了相关的记忆', body: stripTags(text) }
  switch (kind) {
    case 'subagent-settled': return { icon: 'task', title: STOP[str(s.stopReason)] ?? '子任务结束', body: settledText(content), task: str(s.senderSessionId) }
    case 'agent-message': case 'team-message': return { icon: 'task', title: '子任务来消息', body: text.replace(/^Agent \S+ sent a message:\s*/, ''), task: str(s.senderSessionId) }
    case 'tool-jobs': return { icon: 'task', title: '后台任务有结果', body: text }
    case 'time-context': return { icon: 'clock', title: '时间', body: stripTags(text) }
    case 'runtime-context': return { icon: 'system', title: '环境信息', body: stripTags(text) }
    case 'schedule': return { icon: 'clock', title: '定时任务', body: text }
    case 'webhook': return { icon: 'mail', title: '外部通知', body: text }
    case 'goal': return { icon: 'plan', title: '继续进行中的目标', body: text }
    case 'retry': return { icon: 'system', title: '接着上次继续', body: text }
    case 'session-reference': return { icon: 'memory', title: '翻看了以前的对话', body: text }
    case 'skill-invocation': return { icon: 'plan', title: str(s.name) ? `用上了「${str(s.name)}」` : '用上了一项技能', body: text }
    case 'agent-instructions': return { icon: 'system', title: '读了说明', body: text }
    case 'model-selection': return { icon: 'system', title: '换了模型', body: text }
    case 'compact-checkpoint': return { icon: 'system', title: '整理了之前的对话', body: text }
    default: return { icon: 'system', title: '系统提示', body: stripTags(text) }
  }
}

// —— 一轮里的事实 ——

export interface NodeLike { kind: string; anchorSeq: number; data: unknown; visibility?: string }
export interface TurnFacts { said: boolean; web: boolean }

/** 这轮有没有用 im_send 说过话、有没有用户从网页说的话。 */
export function turnFacts(nodes: Iterable<NodeLike | undefined>): TurnFacts {
  const facts = { said: false, web: false }
  for (const node of nodes) {
    if (!node) continue
    if (node.kind === 'pa-say' && dict(node.data).text) facts.said = true
    else if ((node.kind === 'user' || node.kind === 'steering') && !channelOf(dict(node.data).source)) facts.web = true
  }
  return facts
}

export type ReplyView = 'inner' | 'unsaid'
/**
 * 助理正文默认不显示：它是内部话，对用户说话靠 im_send。
 * 用户从网页说了话而整轮没有 im_send 时，留一行让用户能翻出来看。
 */
export function replyView(facts: TurnFacts, closed: boolean): ReplyView {
  return closed && facts.web && !facts.said ? 'unsaid' : 'inner'
}

/**
 * 这条消息之后用户说的第一句话；还没说就是 undefined。
 * 有了后续发言，这条消息上的按钮就失效。
 */
export function replyAfter(order: readonly string[], get: (key: string) => NodeLike | undefined, saySeq: number): string | undefined {
  let reply: string | undefined
  for (let i = order.length - 1; i >= 0; i--) {
    const node = get((order[i] ?? invariantFailure("Expected order")))
    if (!node) continue
    if (node.anchorSeq <= saySeq) break
    if (node.kind === 'user' || node.kind === 'steering') {
      const content = dict(node.data).content
      reply = Array.isArray(content) ? contentText(content).replace(/^\[点了按钮\]\s*/, '') : ''
    }
  }
  return reply
}

// —— im_send 的结果 ——

export interface SayOutcome {
  state: 'sending' | 'sent' | 'queued' | 'unsure' | 'failed' | 'stopped'
  /** 发到了哪个通道；网页里显示的没有 */
  channel?: string
  error?: string
}

export function sayOutcome(args: { to?: string | undefined }, result: { text: string; isError: boolean } | undefined, interrupted = false): SayOutcome {
  const to = args.to?.trim() || undefined
  const hint = to ? { channel: to } : {}
  if (!result) return interrupted ? { state: 'stopped', ...hint } : { state: 'sending', ...hint }
  const text = result.text.trim()
  if (result.isError) return { state: 'failed', error: text.replace(/^(Error:\s*)?失败[：:]\s*/, '') || '没发出去', ...hint }
  const channel = /已送达[（(]([^）)]+)[）)]/.exec(text)?.[1]
  if (channel) return { state: 'sent', channel }
  if (text.startsWith('排队中')) return { state: 'queued', ...hint }
  if (text.startsWith('发送结果不明')) return { state: 'unsure', ...hint }
  return { state: 'sent', ...hint }
}

export interface SayArgs { text: string; options: string[]; files: string[]; to?: string; topic?: string }
export function sayArgs(value: unknown): SayArgs {
  const v = dict(value)
  const list = (x: unknown) => Array.isArray(x) ? x.filter((i): i is string => typeof i === 'string' && i.trim() !== '') : []
  return {
    text: str(v.text), options: [...new Set(list(v.options))], files: list(v.files),
    ...(str(v.to) ? { to: str(v.to) } : {}), ...(str(v.topic) ? { topic: str(v.topic) } : {}),
  }
}
