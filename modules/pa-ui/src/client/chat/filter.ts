import { fail as invariantFailure } from '../required.ts'
import { channelOf, contentText, sayOutcome, type NodeLike } from './classify.ts'
import { channelLabel } from '../ui/sources.ts'
import { inboxEntries } from './inbox.ts'

export const PROACTIVE = '主动找的'
const PRIORITY = ['飞书', '网页', PROACTIVE, '邮件', '浏览器', '等你的', '微信']

export function foldTags(tags: readonly string[], selected: string | undefined, expanded: boolean): string[] {
  const ordered = [...new Set(tags)]
  const visible = ordered.slice(0, 3)
  if (expanded) return ordered
  if (selected && ordered.includes(selected) && !visible.includes(selected)) visible[2] = selected
  return visible
}

interface ChatNode extends NodeLike {
  location?: { kind: string; turn?: { turn: number } }
}
interface ChatMessage {
  source?: { kind?: string; summary?: string; reason?: string; surfacingCause?: string; topics?: string[] }
  content?: unknown[]
  time?: number
  to?: string
  topic?: string
  name?: string
  toolName?: string
  result?: { text: string; isError: boolean }
}

interface Turn {
  tags: Set<string>
  hasUser: boolean
  cause?: InferredCause
  proactive?: boolean
  channel?: string
}

interface InferredCause { text: string; messageId?: string }

function proactiveCause(data: ChatMessage, entries: ReturnType<typeof inboxEntries>): InferredCause | undefined {
  const source = data.source
  if (source?.kind === 'schedule') return { text: source.summary || '定时任务' }
  if (source?.kind !== 'pa-agentmsg') return undefined
  const morning = entries.filter(entry => entry.kind === 'digest.morning')
  const reminders = entries.filter(entry => entry.kind === 'system' && entry.text.startsWith('PA 自有提醒到点：'))
  const notifications = entries.filter(entry => entry.kind === 'notify')
  const onlyId = (items: typeof entries) => items.length === 1 ? items[0]?.id : undefined
  if (source.surfacingCause === 'morning' || morning.length) return { text: '定时晨报', messageId: onlyId(morning) }
  if (source.surfacingCause === 'reminder' || reminders.length) return { text: source.reason || '提醒', messageId: onlyId(reminders) }
  if (source.surfacingCause === 'notify' || notifications.length) {
    return { text: source.reason || notifications[0]?.reason || '主动提醒', messageId: onlyId(notifications) }
  }
}

export interface ChatFacts {
  tags: string[]
  turns: ReadonlyMap<number, ReadonlySet<string>>
  messageCauses: ReadonlyMap<number, InferredCause>
  refs: string[]
  lastTime?: number
  lastChannel?: string
}

export function chatFacts(nodes: Iterable<ChatNode | undefined>): ChatFacts {
  const turns = new Map<number, Turn>()
  const latestRefs = new Set<string>()
  const messageCauses = new Map<number, InferredCause>()
  let lastTime: number | undefined
  let lastChannel: string | undefined
  const remember = (id: string) => { latestRefs.delete(id); latestRefs.add(id) }

  for (const node of nodes) {
    if (!node) continue
    const number = node.location?.turn?.turn
    if (number === undefined) continue
    let turn = turns.get(number)
    if (!turn) { turn = { tags: new Set(), hasUser: false }; turns.set(number, turn) }
    const data = (node.data ?? {}) as ChatMessage
    const origin = channelOf(data.source)
    let displayChannel: string | undefined
    if (node.kind === 'user' || node.kind === 'steering' || (origin && data.source?.kind === 'user')) {
      turn.hasUser = true
      turn.channel = displayChannel = channelLabel(origin ?? 'web')
      const text = contentText(data.content ?? [])
      const selectedCard = /^【事件 ([^】]+)】/.exec(text)?.[1]
      if (selectedCard) remember(selectedCard)
      for (const match of text.matchAll(/\bT-\d+\b/g)) remember(match[0])
    } else if (node.kind === 'pa-say') {
      if (data.topic) remember(data.topic)
      if (data.topic?.startsWith('digest-morning:')) turn.cause ??= { text: '定时晨报' }
      if (!turn.hasUser && turn.cause) {
        turn.proactive = true
        messageCauses.set(node.anchorSeq, turn.cause)
      }
      const sent = sayOutcome(data, data.result).channel
      displayChannel = sent ? channelLabel(sent) : data.result?.text.includes('已显示在网页') ? '网页' : turn.channel
    } else if (node.kind === 'context' || node.kind === 'turn-trigger') {
      const text = data.source?.kind === 'pa-agentmsg' ? contentText(data.content ?? []) : ''
      const entries = text ? inboxEntries(text) : []
      turn.cause ??= proactiveCause(data, entries)
      if (data.source?.kind === 'pa-agentmsg') {
        if (entries.some(entry => entry.kind?.startsWith('mail.'))) turn.tags.add('邮件')
        for (const match of text.matchAll(/^\s*(T-\d+) /gm)) remember((match[1] ?? invariantFailure("Expected match")))
        for (const topic of data.source.topics ?? []) remember(topic)
      }
    } else if (node.kind === 'tool-call' && (data.name === 'browser' || data.toolName === 'browser')) {
      turn.tags.add('浏览器')
    }
    if (displayChannel) turn.tags.add(displayChannel)
    if ((displayChannel || node.kind === 'pa-say') && data.time !== undefined) {
      lastTime = data.time
      lastChannel = displayChannel
    }
  }

  const tags = new Set<string>()
  for (const turn of turns.values()) {
    if (turn.proactive || (!turn.hasUser && turn.cause)) turn.tags.add(PROACTIVE)
    for (const tag of turn.tags) tags.add(tag)
  }
  const sorted = [...PRIORITY.filter(tag => tags.delete(tag)), ...[...tags].sort()]
  return { tags: sorted, turns: new Map([...turns].map(([number, turn]) => [number, turn.tags])), messageCauses,
    refs: [...latestRefs].reverse(), lastTime, lastChannel }
}
