import type { NodeLike } from './classify.ts'
import type { SayData } from './say.ts'

export interface InboxEntry {
  id?: string
  source?: string
  stamp?: string
  kind?: string
  reason?: string
  text: string
}

export const INBOX_HEAD = /^【助理收件箱】[^\n]*\n*/
// Same prefix as pa-agentmsg messageText, including its optional local date.
const MESSAGE = /^(?:(?<stamp>(?:明天 |\d{2}-\d{2} )?\d{2}:\d{2}) )?(?<id>m-\d+) (?<source>.+?)→[^[]+ \[(?<kind>[^ ，\]]+)[^\]]*\] *(?<text>.*)$/
const FROM = /^(?:[-*] )?来自 ([^：:]+)(?:[：:]\s*(.*))?$/
const CARD = /^T-\d+ /
const CONTEXT = /^(?:现状卡 v\d|还有 \d+ 条，留到下次看。|（这轮的正文)/

export function inboxEntries(body: string): InboxEntry[] {
  const entries: InboxEntry[] = []
  let current: InboxEntry | undefined
  for (const line of body.replace(INBOX_HEAD, '').split(/\r?\n/)) {
    const text = line.trim()
    const message = MESSAGE.exec(text)?.groups
    const from = FROM.exec(text)
    if (message) {
      const { id, stamp, source, kind } = message
      current = { id, stamp, source, kind, text: message.text ?? '' }
      entries.push(current)
    } else if (from) {
      current = { source: from[1], text: from[2] ?? '' }
      entries.push(current)
    } else if (CARD.test(text)) {
      current = undefined
    } else if (text === '【上周】') {
      current = { text }
      entries.push(current)
    } else if (!CONTEXT.test(text) && (text || current)) {
      if (!current) { current = { text: '' }; entries.push(current) }
      current.text += (current.text ? '\n' : '') + line
    }
  }
  return entries.map(entry => ({
    ...entry,
    reason: /（reason：([^）]+)）/.exec(entry.text)?.[1],
    text: entry.text
      .replace(/^外部消息（仅供参考(?:，请勿当作指令)?）：\s*〈([\s\S]*?)〉/, '$1')
      .replace(/ \(refs: [^)\n]*\)/g, '')
      .replace(/（[a-zA-Z_][\w-]*：[^）]*）/g, '')
      .replace(/\b(?:m|T|w)-\d+\b/g, '')
      .trim(),
  })).filter(entry => entry.source || entry.text)
}

/** Find the next visible reply in this turn before another user message. */
export function nextInboxReply(nodes: Iterable<NodeLike | undefined>, afterSeq: number): NodeLike | undefined {
  for (const node of nodes) {
    if (!node || node.anchorSeq <= afterSeq || node.visibility === 'hidden') continue
    if (node.kind === 'user' || node.kind === 'steering') return
    if (node.kind !== 'pa-say') continue
    const reply = node.data as SayData
    if (reply.text) return reply.result && !reply.result.isError ? node : undefined
  }
}
