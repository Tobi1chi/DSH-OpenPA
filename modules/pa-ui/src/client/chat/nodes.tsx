/** PA 模式下聊天流里其余各种行的样子。 */
import { memo, useMemo, type ReactNode } from 'react'
import {
  IconAlarmClockOutlineRegular, IconChevronDownOutlineRegular, IconClockOutlineRegular, IconContextInjectionOutlineRegular,
  IconEditOutlineRegular, IconGlobeOutlineRegular, IconQueueOutlineRegular, IconSparkleRegular, IconThinkOutlineRegular,
  IconUsersOutlineRegular,
} from '@deepseek-ai/dsh-client-ui-primitives'
import type { PaController, PaState } from '../mode.ts'
import { Markdown } from '../ui/Markdown.tsx'
import { Row, firstLine } from '../ui/Row.tsx'
import { sourceName } from '../ui/sources.ts'
import { clock, duration } from '../today/timeline.ts'
import { Bubble, ChannelTag, Meta } from './Bubble.tsx'
import { channelOf, noteOf, replyView, taskText, turnFacts, type NodeLike, type NoteIcon } from './classify.ts'
import { chatFacts } from './filter.ts'
import { inboxEntries, nextInboxReply } from './inbox.ts'
import type { SayData } from './say.ts'
import { useSurfacing } from './useSurfacing.ts'
import css from './chat.module.css'

interface Block { type: string; kind: string; text: string; attachment?: object }
interface RowData {
  blocks: Block[]; content: Block[]; time: number; source: unknown; status: string
  referenceLabels?: unknown; skillNames?: string[]; batchStart?: boolean
}
interface Turn {
  turn: number; status: string; start?: { time: number }
  end?: { time: number; data: { reason: { kind: string } } }
}
interface ChatNode extends NodeLike { data: RowData; location: { kind: string; turn?: Turn } }
interface Snapshot { locations: { getTurn(turn: number): readonly string[] }; nodes: { get(key: string): ChatNode | undefined } }

/** DSH 按行给的东西里用到的部分。 */
interface NodeProps {
  node: ChatNode
  groupPart?: string
  sessionId: string
  turnProcess?: { hasContent: boolean; foldable: boolean; open: boolean; setOpen(open: boolean): void }
  loadImage: unknown
  useChat: <T>(select: (snapshot: Snapshot) => T) => T
  usePa: <T>(select: (state: PaState) => T) => T
  renderFactorySlot: (name: string, props: object) => ReactNode
  controller: PaController
}

const NOTE_ICONS: Record<NoteIcon, ReactNode> = {
  inbox: <IconQueueOutlineRegular size={14} />, task: <IconUsersOutlineRegular size={14} />, memory: <IconSparkleRegular size={14} />,
  clock: <IconClockOutlineRegular size={14} />, plan: <IconAlarmClockOutlineRegular size={14} />,
  system: <IconContextInjectionOutlineRegular size={14} />, mail: <IconGlobeOutlineRegular size={14} />,
}

const turnOf = (node: ChatNode): Turn | undefined => node.location.kind === 'turn' || node.location.kind === 'step' ? node.location.turn : undefined

function turnNodes(snapshot: Snapshot, turn: number): (ChatNode | undefined)[] {
  return (snapshot.locations.getTurn(turn) as readonly string[]).map(key => snapshot.nodes.get(key))
}

const textBlocks = (data: RowData): string => (data.blocks).filter(b => b.kind === 'text').map(b => b.text).join('\n\n').trim()

/** 助理这一步：思考一行淡色；正文按这轮有没有说过话决定。 */
export const Step = memo(function Step({ node, groupPart, sessionId, turnProcess, loadImage, useChat, usePa, renderFactorySlot }: NodeProps) {
  const data = node.data
  const turn = turnOf(node)
  const isMain = usePa(s => s.mainId) === sessionId
  const view = useChat(s => !isMain ? 'plain'
    : turn === undefined ? 'inner' : replyView(turnFacts(turnNodes(s, turn.turn)), turn.status === 'closed'))
  const running = data.status === 'running'
  const folded = turnProcess?.foldable && !turnProcess.open
  const reasoning = groupPart === 'response' || (groupPart === undefined && folded) ? []
    : (data.blocks).map((block, position) => ({ block, position })).filter(({ block: b }) => b.kind === 'reasoning' && b.text.trim() !== '')
  const text = groupPart === 'reasoning' ? '' : textBlocks(data)
  const images = groupPart === 'reasoning' ? [] : (data.blocks).filter(b => b.kind === 'image').map(b => ({ attachment: b.attachment }))
  let body: ReactNode = null
  if (text !== '') {
    if (view === 'plain') body = (
      <div className={css.paRow}>
        <Bubble><Markdown text={text} streaming={running} /></Bubble>
        {!running && <Meta text={text} time={data.time} side="left" />}
      </div>
    )
    else if (view === 'unsaid') body = (
      <Row icon={<IconEditOutlineRegular size={14} />} title="这轮没有回你，点开看它写了什么"><Markdown text={text} /></Row>
    )
  }
  if (reasoning.length === 0 && body === null && images.length === 0) return null
  return (
    <>
      {reasoning.map(({ block, position }) => (
        <Row key={position} icon={<IconThinkOutlineRegular size={14} />} title={running ? '正在想' : '想了想'} running={running} summary={firstLine(block.text)}>
          {renderFactorySlot('conversation.chat.reasoning.content', { text: block.text, running })}
        </Row>
      ))}
      {body}
      {images.length > 0 && renderFactorySlot('conversation.images.content', { images, loadImage, align: 'start' })}
    </>
  )
})

/** 用户的话；从别的通道来的标一下通道。 */
export const UserRow = memo(function UserRow({ node, sessionId, loadImage, usePa, renderFactorySlot }: NodeProps) {
  const data = node.data
  const isMain = usePa(s => s.mainId) === sessionId
  const channel = channelOf(data.source)
  const content = useMemo(() => {
    const attachments: object[] = []
    const extraBlocks: unknown[] = []
    for (const block of data.content) {
      if (block.type === 'text') continue
      if (block.type === 'image' && block.attachment) attachments.push({ type: 'image', image: { attachment: block.attachment } })
      else if (block.type === 'file' && block.attachment) attachments.push({ type: 'file', file: block.attachment })
      else extraBlocks.push(block)
    }
    const text = (data.content).filter(b => b.type === 'text').map(b => b.text).join('')
    return { text, attachments, extraBlocks, ...(data.referenceLabels ? { referenceLabels: data.referenceLabels } : {}) }
  }, [data.content, data.referenceLabels])
  const facts = useMemo(() => ({
    ...(data.referenceLabels ? { sessionLabels: data.referenceLabels } : {}), ...(data.skillNames ? { skillNames: data.skillNames } : {}),
  }), [data.referenceLabels, data.skillNames])
  // 子任务里的这一条是 PA 交代的，不是用户说的。
  if (!isMain && content.attachments.length === 0) return (
    <div className={css.brief}>
      <span>交代的事</span>
      <Markdown text={taskText(content.text)} />
    </div>
  )
  return (
    <div className={css.userRow} data-chat-steering-batch={node.kind === 'steering' && data.batchStart === true ? 'start' : undefined}>
      {renderFactorySlot('conversation.chat.user.content', { content, loadImage, facts, interactive: true })}
      <Meta text={content.text} time={data.time} side="right">
        {channel !== undefined && <ChannelTag channel={channel} prefix="来自" />}
      </Meta>
    </div>
  )
})

/** 系统塞进来的消息。 */
export const NoteRow = memo(function NoteRow(props: NodeProps) {
  const { content, source } = props.node.data
  const note = useMemo(() => noteOf(source, content), [source, content])
  if (channelOf(source) !== undefined) return <UserRow {...props} />
  // 每轮都带的例行背景，用户看了没用
  if (['time-context', 'runtime-context', 'agent-instructions', 'pa-imgateway'].includes((source as { kind?: string } | undefined)?.kind ?? '')) return null
  if (note.icon === 'inbox') return <InboxRows {...props} body={note.body} />
  const task = note.task === undefined ? undefined : props.controller.taskLabel(note.task)
  return (
    <Row icon={NOTE_ICONS[note.icon]} title={task === undefined ? note.title : `${note.title} · ${task}`}
      summary={note.icon === 'system' || note.icon === 'clock' ? undefined : firstLine(note.body)}>
      {note.body === '' ? null : note.body}
    </Row>
  )
})

function InboxRows({ node, useChat, usePa, body }: NodeProps & { body: string }) {
  const turn = turnOf(node)?.turn as number | undefined
  const agentName = usePa(s => s.identity.agentName)
  const timeZone = usePa(s => s.timeZone)
  const entries = useMemo(() => inboxEntries(body), [body])
  const reply = useChat(s => turn === undefined || !entries.some(entry => entry.id)
    ? undefined : nextInboxReply(turnNodes(s, turn), node.anchorSeq))
  const surfacing = useSurfacing((reply?.data as SayData | undefined)?.callId)
  const inferredId = useChat(s => surfacing === null && turn !== undefined && reply
    ? chatFacts(turnNodes(s, turn)).messageCauses.get(reply.anchorSeq)?.messageId : undefined)
  const coveredId = surfacing?.causeMessageId ?? inferredId
  const stamp = typeof node.data.time === 'number' ? clock(node.data.time, timeZone) : undefined
  return <>{entries.map((entry, index) => {
    if (entry.id && entry.id === coveredId) return null
    const title = [entry.source ? sourceName(entry.source, agentName) : '收件箱', entry.stamp ?? stamp].filter(Boolean).join(' · ')
    return <Row key={entry.id ?? index} icon={NOTE_ICONS.inbox} title={title} summary={entry.text && firstLine(entry.text)}>
      {entry.text || null}
    </Row>
  })}</>
}

/** 一轮做完之后那行「做了几步」。 */
export const Process = memo(function Process({ node, sessionId, turnProcess, useChat, usePa }: NodeProps) {
  const turn = turnOf(node)
  const isMain = usePa(s => s.mainId) === sessionId
  // 一个数编码两件事：步数，以及有没有折起来的内部话（选择器要返回稳定的值）。
  const facts = useChat((s) => {
    const nodes = turn === undefined ? [] : turnNodes(s, turn.turn)
    const steps = nodes.filter(n => n?.kind === 'tool-call' && n.visibility !== 'hidden').length
    const inner = isMain && replyView(turnFacts(nodes), true) === 'inner' && nodes.some(n => n?.kind === 'assistant-step' && textBlocks(n.data) !== '')
    return steps * 2 + (inner ? 1 : 0)
  })
  if (turn?.status !== 'closed' || turnProcess === undefined) return null
  const steps = facts >> 1
  const reason = turn.end?.data.reason.kind
  const stopped = reason === 'aborted' || reason === 'interrupted'
  const hasContent = turnProcess.hasContent || (facts & 1) === 1
  if (!hasContent && !stopped && steps === 0) return null
  const pinned = stopped || reason === 'error'
  const canFold = turnProcess.foldable && hasContent && !pinned
  const elapsed = turn.start && turn.end ? duration2(turn.end.time - turn.start.time) : ''
  const label = stopped ? '已停下' : reason === 'error' ? '出错了' : steps > 0 ? `做了 ${steps} 步` : '想了想'
  const open = !turnProcess.foldable || turnProcess.open
  return (
    <button type="button" className={css.process} disabled={!canFold} data-open={(canFold && open) || undefined}
      aria-expanded={canFold ? open : undefined} onClick={() => { turnProcess.setOpen(!open) }}>
      <span>{label}{!pinned && elapsed ? ` · ${elapsed}` : ''}</span>
      {canFold && <IconChevronDownOutlineRegular />}
    </button>
  )
})

const duration2 = (ms: number): string => ms < 60e3 ? `${Math.max(1, Math.round(ms / 1000))} 秒` : duration(ms)

export const Nothing = (): null => null
