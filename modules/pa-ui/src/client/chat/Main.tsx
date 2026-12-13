/** PA 模式的主栏。DSH 继续负责消息渲染、分页和输入框。 */
import { createContext, useContext, useMemo, useRef, useState, type ReactNode } from 'react'
import { Button, IconChevronLeftOutlineRegular, StateDot, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { PropsRuntime, PropsRenderFactories, PropsRenderSlots } from '@deepseek-ai/dsh-client-ui-slots'
import type { PaController, UsePa } from '../mode.ts'
import { usePhone } from '../board/Phone.tsx'
import { clock, greeting } from '../today/timeline.ts'
import { Avatar } from '../ui/Avatar.tsx'
import { PhoneTabs } from '../ui/PhoneTabs.tsx'
import { agentStateLabel, useAvatarSlot } from '../ui/sessionStatus.ts'
import ui from '../ui/ui.module.css'
import { ChatRail } from './ChatRail.tsx'
import type {} from './contract.ts'
import { chatFacts, foldTags } from './filter.ts'
import { useComposerCopy, useTurnVisibility } from './surface.ts'
import css from './chat.module.css'

type MainProps = PropsRuntime<'main.conversation'> & PropsRenderFactories & PropsRenderSlots<'pa.chat.rail'> & {
  controller: PaController
  usePa: UsePa
}

const InlineHeader = createContext<ReactNode>(null)
const slots = { views: ChatBody, widthControls: () => null }

export function Main({ sessionId, controller, usePa, useSession, useConversation, useSessions, useSessionStatus, renderFactorySlot, renderSlot }: MainProps) {
  const { mainId, phase, error, identity, timeZone } = usePa(state => state)
  const isMain = sessionId !== undefined && sessionId === mainId
  const childTitle = useSessions(s => sessionId === undefined ? undefined : s.byId[sessionId]?.displayTitle)
  const childLabel = useSessions(s => {
    if (isMain || mainId === undefined || sessionId === undefined) return undefined
    const catalog = s.projectionsBySession[mainId]?.values?.subagentCatalog as readonly { id: string; label: string }[] | undefined
    return catalog?.find(task => task.id === sessionId)?.label
  })
  const hasParent = useSessions(s => sessionId !== undefined && s.byId[sessionId]?.parentId !== undefined)
  const status = useAvatarSlot(useSessionStatus, sessionId)
  const running = useSessions(s => sessionId !== undefined && s.byId[sessionId]?.running === true)
  const blank = useSessions(s => sessionId !== undefined && s.byId[sessionId]?.blank === true)
  const openState = useSession(s => s?.openState)
  const chat = useConversation(s => s?.views.get('chat'))
  const facts = useMemo(() => chatFacts(chat?.order.map(key => chat.nodes.get(key)) ?? []), [chat])
  const [filter, setFilter] = useState<string>()
  const [railOpen, setRailOpen] = useState(true)
  const selected = isMain && filter && facts.tags.includes(filter) ? filter : undefined
  const matchKey = selected === undefined ? undefined : [...facts.turns].filter(([, tags]) => tags.has(selected)).map(([turn]) => turn).join(',')
  const matches = useMemo(() => matchKey === undefined ? null : new Set(matchKey ? matchKey.split(',').map(Number) : []), [matchKey])
  const phone = usePhone()
  const root = useRef<HTMLDivElement>(null)
  const composerLabel = `和${identity.agentName}说点什么`
  const visible = sessionId !== undefined && (isMain || hasParent || childLabel !== undefined)
  useTurnVisibility(root, matches)
  useComposerCopy(root, composerLabel, visible && isMain && phase !== 'error')
  const tabs = <PhoneTabs active="chat" agentName={identity.agentName} controller={controller} />
  const header = isMain || !visible ? (
    <div className={css.chatHeader}>
      <header className={css.header}>
        <Avatar identity={identity} slot={status} />
        <h1 className={css.title}>{identity.agentName}</h1>
        <span className={css.statusChip} data-status={status} role="status"><i />{agentStateLabel(phase, status)}</span>
        <div className={css.headerMeta}>
          {facts.lastTime !== undefined && <time className="pa-meta">{clock(facts.lastTime, timeZone)}</time>}
          {facts.lastChannel && <span className="pa-meta">{facts.lastChannel}</span>}
        </div>
        {!phone && visible && <button className="pa-mini" type="button" aria-expanded={railOpen}
          aria-label={railOpen ? '收起相关事件' : '展开相关事件'} onClick={() => { setRailOpen(open => !open) }}>{railOpen ? '收起' : '相关事件'}</button>}
      </header>
      {visible && <Filters tags={facts.tags} selected={selected} select={setFilter} />}
    </div>
  ) : (
    <header className={css.header}>
      <Tooltip label={`回到${identity.agentName}`} side="bottom">
        <button type="button" className={ui.icon} aria-label={`回到${identity.agentName}`} onClick={() => { controller.openChat() }}>
          <IconChevronLeftOutlineRegular />
        </button>
      </Tooltip>
      <h1 className={css.title}>{childLabel ?? childTitle ?? '子任务'}</h1>
      <StateDot state={running ? 'ongoing' : 'done'} />
      <span className={css.sub}>{running ? '进行中' : '已结束'}</span>
      <span className={css.spacer} />
      {running && <Button variant="outline" className={css.stop}
        onClick={() => { void controller.stopTask(sessionId).catch(() => { /* 任务可能已停止 */ }) }}>停下</Button>}
    </header>
  )

  if (!visible || phase === 'error') return <div className={css.main} ref={root} data-pa-chat="">
    {header}
    {phase === 'error' && <div className={css.center} role="alert">
      <p>对话没能打开：{error}</p><Button variant="outline" onClick={() => { controller.retry() }}>再试一次</Button>
    </div>}
    {tabs}
  </div>

  const settling = openState === 'loading' && !blank && !chat?.order.length
  return <div className={css.main} ref={root} data-pa-chat="" data-phase={settling ? 'settling' : 'active'}
    data-readonly={(!isMain && status !== 'waiting') || undefined}>
    {!phone && header}
    <div className={css.workspace}>
      <div className={css.conversation}>
        <InlineHeader.Provider value={phone ? header : null}>
          {renderFactorySlot('conversation.content', { variant: 'main', phase: settling ? 'settling' : 'active', hero: false }, { slots })}
        </InlineHeader.Provider>
      </div>
      {isMain && !phone && railOpen && <ChatRail controller={controller} sessionId={sessionId} agentName={identity.agentName} userTitle={identity.userTitle} references={facts.refs}
        renderExtra={props => renderSlot('pa.chat.rail', props)} />}
    </div>
    {tabs}
  </div>
}

function Filters({ tags, selected, select }: { tags: readonly string[]; selected: string | undefined; select(tag?: string): void }) {
  const [expanded, setExpanded] = useState(false)
  const pick = (tag?: string) => { select(tag); setExpanded(false) }
  return <div className={css.filters} role="group" aria-label="只看">
    <button className="pa-mini" type="button" aria-pressed={selected === undefined} onClick={() => { pick() }}>全部</button>
    {foldTags(tags, selected, expanded).map(tag => <button className="pa-mini" type="button" key={tag}
      aria-pressed={tag === selected} onClick={() => { pick(tag) }}>{tag}</button>)}
    {tags.length > 3 && <button className="pa-mini" type="button" aria-expanded={expanded} aria-label={expanded ? '收起筛选' : '更多筛选'}
      onClick={() => { setExpanded(value => !value) }}>{expanded ? '收起' : '…'}</button>}
  </div>
}

type ChatBodyProps = Pick<PropsRuntime<'conversation.session'>, 'sessionId' | 'useSessions' | 'useSession'> & PropsRenderSlots<'conversation.session'>

function ChatBody({ sessionId, useSessions, useSession, renderSlot }: ChatBodyProps) {
  const header = useContext(InlineHeader)
  const blank = useSessions(s => s.byId[sessionId]?.blank === true && s.byId[sessionId]?.parentId === undefined)
  const pending = useSession(s => (s.pendingSubmissions?.length ?? 0) > 0 || s.running === true)
  return <>{header}{blank && !pending ? <Welcome /> : renderSlot('conversation.session', { view: 'chat' })}</>
}

function Welcome() {
  return <div className={css.blank}><h2>{greeting(Date.now(), Intl.DateTimeFormat().resolvedOptions().timeZone)}</h2></div>
}
