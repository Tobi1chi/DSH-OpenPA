import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { agendaRef, cardRefs, mailRef } from '../../shared/cardRefs.ts'
import type { Card, SenseSourceInfo } from '../../shared/types.ts'
import { readCard } from '../api.ts'
import { usePhone } from '../board/Phone.tsx'
import type { PaController, UsePa } from '../mode.ts'
import { whenText } from '../today/timeline.ts'
import { useDay } from '../today/useDay.ts'
import { PhoneTabs } from '../ui/PhoneTabs.tsx'
import { BROWSER_VIEW, useBrowser } from '../ui/Browser.tsx'
import { sourceName } from '../ui/sources.ts'
import { CardBadge, CardFacts } from './CardFacts.tsx'
import { MailDrawer } from './MailDrawer.tsx'
import { SourceDrawer } from './SourceDrawer.tsx'
import { cardPrompt, groupCards, isClosed } from './cards.ts'
import css from './events.module.css'

interface CardDisplay { agentName: string; userTitle: string; zone: string; now: number }

export function EventsPage({ controller, usePa }: { controller: PaController; usePa: UsePa }) {
  const { identity, timeZone, eventId, phase } = usePa(state => state)
  const { data, now, error, loading } = useDay(undefined)
  const phone = usePhone()
  const context: CardDisplay = { agentName: identity.agentName, userTitle: identity.userTitle, zone: data?.timeZone ?? timeZone, now }
  const { active, closed } = groupCards([...(data?.cards ?? []), ...(data?.closedCards ?? [])])
  const summary = eventId ? [...active, ...closed].find(card => card.id === eventId) : !phone ? active[0] ?? closed[0] : undefined
  const selectedId = eventId ?? summary?.id
  const [record, setRecord] = useState<{ id: string; card?: Card; error?: string }>()
  useEffect(() => {
    if (!selectedId) return
    const abort = new AbortController()
    void readCard(selectedId, abort.signal).then(card => {
      if (!abort.signal.aborted) setRecord({ id: selectedId, card })
    }, (reason: unknown) => {
      if (!abort.signal.aborted) setRecord({ id: selectedId, error: reason instanceof Error ? reason.message : String(reason) })
    })
    return () => { abort.abort() }
  }, [selectedId, data?.now])
  const selected = (record?.id === selectedId ? record?.card : undefined) ?? summary
  const listSelection = phone ? undefined : selected?.id
  const showingDetail = phone && Boolean(selectedId)
  const detail = useRef<HTMLElement>(null)

  useLayoutEffect(() => {
    if (phone) window.scrollTo(0, 0)
    else if (detail.current) detail.current.scrollTop = 0
  }, [selected?.id, phone])

  return <main className={css.page} data-pa-events="" data-pa-page="">
    <div className={css.columns} data-detail={showingDetail || undefined}>
      {!showingDetail && <aside className={css.list} aria-label="事件列表">
        <header><h1>事件</h1>{active.length > 0 && <span className="pa-meta">{active.length} 件进行中</span>}</header>
        {error && <p className="pa-error" role="alert">{error}</p>}
        <CardGroup title="进行中" cards={active} selected={listSelection} context={context} controller={controller}
          empty={loading ? '加载中' : data?.cards ? '暂无事件' : '还没接上'} />
        <CardGroup title="最近结束" cards={closed} selected={listSelection} context={context} controller={controller} empty="暂无记录" />
      </aside>}
      {(!phone || showingDetail) && <article className={css.detail} ref={detail} aria-label="事件详情">
        {showingDetail && <button type="button" className={`pa-link ${css.back}`} onClick={() => { controller.selectEvent() }}>‹ 返回事件</button>}
        {selected ? <CardDetail key={selected.id} card={selected} context={context} controller={controller}
          mailReadable={Boolean(data?.mailReadable)} sources={data?.sources} ready={phase === 'ready'} />
          : <p className="pa-meta">{record?.id === selectedId && record?.error ? record.error : loading || selectedId ? '加载中' : '暂无事件'}</p>}
      </article>}
    </div>
    {!showingDetail && <PhoneTabs active="events" agentName={identity.agentName} controller={controller} />}
  </main>
}

function displayTime(timestamp: string | undefined | null, context: CardDisplay): string | undefined {
  return timestamp ? whenText(timestamp, context.zone, context.now) : undefined
}

function CardGroup({ title, cards, selected, context, controller, empty }: {
  title: string; cards: Card[]; selected?: string; context: CardDisplay; controller: PaController; empty: string
}) {
  return <section className={css.group} aria-label={title}>
    <h2>{title}</h2>
    {cards.length === 0 && <p className="pa-meta">{empty}</p>}
    {cards.map(card => {
      const stamp = isClosed(card) ? displayTime(card.closedAt ?? card.updatedAt, context)
        : card.deadline ? `截止 ${displayTime(card.deadline, context)}` : displayTime(card.updatedAt, context)
      return <button type="button" key={card.id} className={css.listItem} aria-current={card.id === selected ? 'true' : undefined}
        onClick={() => { controller.selectEvent(card.id) }}>
        <span><strong>{card.goal}</strong><CardBadge card={card} /></span>
        <small className="pa-meta">{[card.owner && sourceName(card.owner, context.agentName), stamp].filter(Boolean).join(' · ')}</small>
      </button>
    })}
  </section>
}

function CardDetail({ card, context, controller, mailReadable, sources, ready }: {
  card: Card; context: CardDisplay; controller: PaController; mailReadable: boolean; sources?: readonly SenseSourceInfo[] | null; ready: boolean
}) {
  const [expanded, setExpanded] = useState(false)
  const [mail, setMail] = useState<string>()
  const [sourceRef, setSourceRef] = useState<string>()
  const { data: browser } = useBrowser()
  const history = [...card.history ?? []].sort((a, b) => b.createdAt - a.createdAt)
  const refs = cardRefs(card)
  const owner = card.owner && sourceName(card.owner, context.agentName)
  const deadline = displayTime(card.deadline, context)
  const updated = displayTime(card.updatedAt, context)
  const closed = displayTime(card.closedAt, context)
  return <div className={css.detailBody}>
    <header className={css.detailHeader}>
      <div><CardBadge card={card} /><span className="pa-meta">
        {[owner && `${owner}负责`, deadline && `截止 ${deadline}`, closed ? `结束 ${closed}` : updated && `更新 ${updated}`].filter(Boolean).join(' · ')}
      </span></div>
      <h2>{card.goal}</h2>
    </header>
    <CardFacts card={card} userTitle={context.userTitle} />
    {history.length > 0 && <section className={css.history}>
      <h3>经过</h3>
      <ol>{(expanded ? history : history.slice(0, 5)).map(row => <li key={row.id}>
        <time className="pa-meta">{displayTime(new Date(row.createdAt).toISOString(), context)}</time>
        <div>{row.summary ?? row.body}{row.from && <small className="pa-meta">{sourceName(row.from, context.agentName)}</small>}</div>
      </li>)}</ol>
      {history.length > 5 && <button type="button" className="pa-mini" aria-expanded={expanded}
        onClick={() => { setExpanded(value => !value) }}>{expanded ? '收起' : `显示另外 ${history.length - 5} 条`}</button>}
    </section>}
    {refs.length > 0 && <section className={css.related}>
      <h3>相关</h3>
      <div>{refs.map(({ ref, title, date }) => {
        if (agendaRef.test(ref)) {
          const label = `日程 · ${title || date || ref}`
          return date ? <button type="button" key={ref} className="pa-btn" onClick={() => { controller.openBoard(false, date) }}>{label}</button>
            : <span key={ref} className={css.refLabel}>{label}</span>
        }
        if (mailRef.test(ref)) {
          const label = `邮件 · ${title || ref}`
          return mailReadable ? <button type="button" key={ref} className="pa-btn" onClick={() => { setMail(ref) }}>{label}</button>
            : <span key={ref} className={css.refLabel}>{label}</span>
        }
        if (/^https?:\/\//i.test(ref) && URL.canParse(ref)) {
          const url = new URL(ref)
          const current = browser?.running && browser.url && URL.canParse(browser.url) ? new URL(browser.url) : undefined
          const watching = current?.href === url.href
          return <a key={ref} className="pa-btn" href={watching ? BROWSER_VIEW : ref} target="_blank" rel="noopener noreferrer">
            {watching ? '看浏览器' : `网页 · ${title || url.hostname}`}
          </a>
        }
        const sep = ref.indexOf(':')
        if (sep > 0) {
          const prefix = ref.slice(0, sep)
          const matched = sources?.find(source => source.id === prefix)
          const prefixLabel = matched?.label ?? sourceName(prefix, context.agentName)
          const label = prefixLabel !== prefix ? `${prefixLabel} · ${title || ref}` : title || ref
          if (matched?.readable) {
            return <button type="button" key={ref} className="pa-btn" onClick={() => { setSourceRef(ref) }}>{label}</button>
          }
          return <span key={ref} className={css.refLabel}>{label}</span>
        }
        return <span key={ref} className={css.refLabel}>{title || ref}</span>
      })}</div>
    </section>}
    {mail && <MailDrawer key={mail} cardId={card.id} reference={mail} zone={context.zone} now={context.now} close={() => { setMail(undefined) }} />}
    {sourceRef && <SourceDrawer key={sourceRef} cardId={card.id} reference={sourceRef} agentName={context.agentName} zone={context.zone} now={context.now} close={() => { setSourceRef(undefined) }} />}
    <CardReply card={card} controller={controller} ready={ready} agentName={context.agentName} />
  </div>
}

function CardReply({ card, controller, ready, agentName }: { card: Card; controller: PaController; ready: boolean; agentName: string }) {
  const [text, setText] = useState('')
  const [pending, setPending] = useState(false)
  const [status, setStatus] = useState('')
  const [error, setError] = useState('')
  return <form className={css.reply} aria-label="对这件事说" onSubmit={async event => {
    event.preventDefault()
    const message = text.trim()
    if (!ready || !message || pending) return
    setPending(true); setStatus(''); setError('')
    try {
      await controller.say(cardPrompt(card, message))
      setText(''); setStatus('已发送')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally { setPending(false) }
  }}>
    <textarea value={text} rows={2} aria-label="对这件事说" placeholder="对这件事说一句" disabled={pending}
      onChange={event => { setText(event.target.value); setStatus('') }} />
    <div>
      {error && <span className="pa-error" role="alert">{error}</span>}
      {status && <span className="pa-meta" role="status">{status}</span>}
      <button type="submit" className="pa-btn" data-primary="" disabled={!ready || pending || !text.trim()}>{pending ? '发送中' : `发给${agentName}`}</button>
    </div>
  </form>
}
