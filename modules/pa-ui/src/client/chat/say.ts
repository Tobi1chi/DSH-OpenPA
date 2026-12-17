/** im_send 在聊天流里的节点：参数边到边显示，结果到了更新状态。 */
import { parsePartial } from './partial-json.ts'
import { sayArgs, type SayArgs } from './classify.ts'

export const SAY_TOOL = 'im_send'

export interface SayData extends SayArgs {
  deliveries?: SayData[]
  callId: string
  turn: number
  time: number
  streaming: boolean
  result?: { text: string; isError: boolean }
  /** 这一步已经结束而没有结果 */
  interrupted: boolean
}

interface SayState {
  deliveries?: SayData[]
  raw: string
  sealed: boolean
  turn: number
  time: number
  result?: { text: string; isError: boolean }
}

interface Action extends SayArgs { name: string; resultRef: string; receipt: string; success: boolean }
interface SayEvent {
  type: string; seq: number; time: number
  data: {
    turn: number; callId: string; name: string; arguments: string; error?: unknown; surfaceOp?: string
    chunk: { type: string; id: string; name?: string; argumentsDelta?: string; block: { type: string; id: string; name: string; arguments: string } }
    meta?: { paActions?: Action[] }
    message: { source: { callId: string }; content: { text?: string }[]; isError?: boolean }
  }
}
interface Location { kind: string; step?: { status: string }; turn?: { status: string } }
interface Match { event: SayEvent; location: Location }
interface ViewContext {
  state?: SayState; start?: Match; matches: Match[]; key: string; id: string
  current: Map<string, { data: SayData; visibility: string; location: Location }>
}

/** 已知是 im_send 的调用；没带名字的增量和结果靠它认。 */
const ours = new Set<string>()

function match(event: SayEvent): { id: string; role: 'start' | 'update'; exclusive: true } | null {
  const claim = (id: unknown, named: boolean, role: 'start' | 'update') => {
    const key = String(id)
    if (named) ours.add(key)
    return ours.has(key) ? { id: key, role, exclusive: true as const } : null
  }
  switch (event.type) {
    case 'assistant/live-chunk': {
      const chunk = event.data.chunk
      if (chunk.type === 'tool-call-delta') return claim(chunk.id, chunk.name === SAY_TOOL, 'start')
      if (chunk.type === 'block-end' && chunk.block.type === 'tool-call') return claim(chunk.block.id, chunk.block.name === SAY_TOOL, 'start')
      return null
    }
    case 'tool/call': return claim(event.data.callId, event.data.name === SAY_TOOL, 'start')
    case 'tool/result': {
      if (event.data.surfaceOp === 'replace') return null
      const sent = event.data.meta?.paActions?.find((a) => a.name === SAY_TOOL)
      return sent ? claim(sent.resultRef, true, 'start') : claim(event.data.message.source.callId, false, 'update')
    }
    default: return null
  }
}

function fold(state: SayState, event: SayEvent): SayState {
  switch (event.type) {
    case 'assistant/live-chunk': {
      if (state.sealed) return state
      const chunk = event.data.chunk
      return chunk.type === 'tool-call-delta'
        ? { ...state, raw: state.raw + (chunk.argumentsDelta ?? '') }
        : { ...state, raw: chunk.block.arguments, sealed: true }
    }
    case 'tool/call': return { ...state, raw: event.data.arguments, sealed: true, turn: event.data.turn, time: event.time }
    case 'tool/result': {
      const sent = event.data.meta?.paActions?.filter((a) => a.name === SAY_TOOL)
      if (sent?.length) {
        const deliveries = sent.map((a) => ({
          ...sayArgs(a), callId: a.resultRef, turn: event.data.turn, time: event.time, streaming: false, interrupted: false,
          result: { text: a.receipt, isError: !a.success },
        }))
        return { ...state, sealed: true, raw: JSON.stringify(sent[0]), result: deliveries[0]?.result, deliveries }
      }
      const message = event.data.message
      const text = message.content.map(b => typeof b.text === 'string' ? b.text : '').join('\n')
      return { ...state, sealed: true, result: { text, isError: message.isError === true || event.data.error !== undefined } }
    }
    default: return state
  }
}

/** 每次渲染都要解析一遍参数，内容没变就用上次的。 */
const parsed = new WeakMap<SayState, SayArgs>()
function argsOf(state: SayState): SayArgs {
  let args = parsed.get(state)
  if (!args) { args = sayArgs(parsePartial(state.raw)); parsed.set(state, args) }
  return args
}

export const sayDefinition = {
  kind: 'pa-say',
  target: 'chat',
  match: {
    'assistant/live-chunk': match, 'tool/call': match, 'tool/result': match,
  },
  start: (_context: unknown, m: Match): SayState => fold({ raw: '', sealed: false, turn: m.event.data.turn ?? 0, time: m.event.time }, m.event),
  update: (context: { state: SayState }, m: Match): SayState => fold(context.state, m.event),
  publication: (m: Match) => m.event.type === 'assistant/live-chunk' ? 'animation-frame' : 'immediate',
  buildViewNode: (context: ViewContext) => {
    const state = context.state as SayState | undefined
    const current = context.current.get('chat')
    if (state === undefined) return current ?? null
    const location = context.start?.location ?? context.matches[0]?.location ?? { kind: 'unresolved' }
    const closed = (location.kind === 'step' && location.step?.status === 'closed')
      || ((location.kind === 'step' || location.kind === 'turn') && location.turn?.status === 'closed')
    const interrupted = closed && state.result === undefined
    const args = argsOf(state)
    const visibility = args.text === '' && args.files.length === 0 ? 'hidden' : 'visible'
    const prev = current?.data as SayData | undefined
    const data: SayData = prev && prev.text === args.text && prev.streaming === !state.sealed && prev.result === state.result
      && prev.interrupted === interrupted && !state.sealed
      ? prev
      : { ...args, callId: context.id, turn: state.turn, time: state.time, streaming: !state.sealed, interrupted, ...(state.result ? { result: state.result } : {}) }
    if (state.deliveries) data.deliveries = state.deliveries
    if (current && current.data === data && current.visibility === visibility && current.location === location) return current
    return {
      key: context.key, kind: 'pa-say', id: context.id, target: 'chat',
      anchorSeq: context.start?.event.seq ?? context.matches[0]?.event.seq ?? 0,
      location, visibility, groupTree: 'turn', data,
    }
  },
}
