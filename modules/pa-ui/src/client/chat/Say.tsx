/** im_send 显示成 PA 说的话。 */
import { memo, useState } from 'react'
import { FileTypeIcon } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PaController } from '../mode.ts'
import { Markdown } from '../ui/Markdown.tsx'
import { Bubble, ChannelTag, Meta } from './Bubble.tsx'
import { replyAfter, sayOutcome, type NodeLike } from './classify.ts'
import { chatFacts } from './filter.ts'
import type { SayData } from './say.ts'
import { useSurfacing } from './useSurfacing.ts'
import css from './chat.module.css'

interface ChatSnapshotLike {
  order: readonly string[]
  nodes: { get(key: string): NodeLike | undefined }
  locations: { getTurn(turn: number): readonly string[] }
}

/** 这一轮结束了没有：流到一半被停下的调用等不到自己的结果，看这一轮的收尾。 */
function turnClosed(s: ChatSnapshotLike, turn: number): boolean {
  return s.locations.getTurn(turn).some((key) => {
    const node = s.nodes.get(key) as { kind: string; location?: { turn?: { status: string } } } | undefined
    return node?.kind === 'turn-process' && node.location?.turn?.status === 'closed'
  })
}

interface SayProps {
  node: { anchorSeq: number; data: SayData; location?: { turn?: { turn: number } } }
  openFile: (path: string) => void
  useChat: <T>(select: (snapshot: ChatSnapshotLike) => T) => T
  controller: PaController
}

export const Say = memo(function Say(props: SayProps) {
  const { node } = props
  return <>{(node.data.deliveries ?? [node.data]).map(data => <SingleSay key={data.callId} {...props} node={{ ...node, data }} />)}</>
})

const SingleSay = memo(function SingleSay({ node, openFile, useChat, controller }: SayProps) {
  const data = node.data
  const turn = node.location?.turn?.turn ?? data.turn
  const reply = useChat(s => data.options.length === 0 ? undefined : replyAfter(s.order, key => s.nodes.get(key), node.anchorSeq))
  const stopped = useChat(s => data.result === undefined && (data.interrupted || turnClosed(s, turn)))
  const inferredCause = useChat(s => chatFacts(s.locations.getTurn(turn).map(key => s.nodes.get(key))).messageCauses.get(node.anchorSeq)?.text)
  const surfacing = useSurfacing(data.result && !data.result.isError ? data.callId : undefined)
  const cause = surfacing?.reason || (surfacing ? { notify: '主动提醒', reminder: '到点提醒', morning: '晨报' }[surfacing.cause] : inferredCause)
  const streaming = data.streaming && !stopped
  const outcome = sayOutcome(data, data.result, stopped)
  return (
    <div className={css.paRow}>
      {cause && <span className={css.cause} data-cause={surfacing?.cause} data-cause-message={surfacing?.causeMessageId}>起因：{cause}</span>}
      <Bubble tone={outcome.state === 'failed' ? 'failed' : undefined}>
        {data.text !== '' && <Markdown text={data.text} streaming={streaming} />}
        {data.files.length > 0 && <div className={css.files}>
          {data.files.map(path => (
            <button key={path} type="button" className={css.file} title={path} onClick={() => { openFile(path) }}>
              <FileTypeIcon path={path} /><span>{path.split('/').pop()}</span>
            </button>
          ))}
        </div>}
      </Bubble>
      {!streaming && !stopped && data.options.length > 0 && <Options options={data.options} reply={reply} controller={controller} />}
      <Meta text={streaming ? '' : data.text} time={streaming ? undefined : data.time} side="left">
        {outcome.channel !== undefined && <ChannelTag channel={outcome.channel} prefix={outcome.state === 'sent' ? '已发到' : '发往'} />}
        {outcome.state === 'queued' && <span className={css.state}>排队中，通道恢复后会发出</span>}
        {outcome.state === 'unsure' && <span className={css.state}>不确定对方有没有收到</span>}
        {outcome.state === 'stopped' && <span className={css.state}>停下了，没说完</span>}
        {outcome.state === 'failed' && <span className={css.state} data-tone="bad">没发出去{outcome.error ? `：${outcome.error}` : ''}</span>}
      </Meta>
    </div>
  )
})

function Options({ options, reply, controller }: { options: readonly string[]; reply: string | undefined; controller: PaController }) {
  const [picked, setPicked] = useState<string>()
  const [error, setError] = useState<string>()
  const done = reply !== undefined || picked !== undefined
  const chosen = reply ?? picked
  return (
    <fieldset className={css.options} aria-label="可以这样回答">
      {options.map(option => (
        <button
          key={option} type="button" className={css.option} disabled={done} data-chosen={chosen === option || undefined}
          onClick={() => {
            setPicked(option)
            setError(undefined)
            controller.say(option).catch((e: unknown) => { setPicked(undefined); setError(e instanceof Error ? e.message : String(e)) })
          }}
        >{option}</button>
      ))}
      {error !== undefined && <span className={css.state} data-tone="bad" role="alert">没发出去：{error}</span>}
    </fieldset>
  )
}
