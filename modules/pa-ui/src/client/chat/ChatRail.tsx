import { useEffect, useState, type ReactNode } from 'react'
import type { Card } from '../../shared/types.ts'
import { readCard } from '../api.ts'
import { CardBadge, CardFacts } from '../events/CardFacts.tsx'
import { groupCards } from '../events/cards.ts'
import type { PaController } from '../mode.ts'
import { useDay } from '../today/useDay.ts'
import { BrowserBlock } from '../ui/Browser.tsx'
import { sourceName } from '../ui/sources.ts'
import type { ChatRailProps } from './contract.ts'
import css from './chat.module.css'

export function ChatRail({ controller, sessionId, agentName, userTitle, references, renderExtra }: {
  controller: PaController; sessionId: string; agentName: string; userTitle: string; references: readonly string[]
  renderExtra(props: ChatRailProps): ReactNode
}) {
  const { data, loading } = useDay(undefined)
  const { active } = groupCards(data?.cards ?? [])
  const byId = new Map(active.map(card => [card.id, card]))
  const summary = references.map(id => byId.get(id)).find(Boolean) ?? active[0]
  const [detail, setDetail] = useState<Card>()
  const id = summary?.id
  useEffect(() => {
    if (!id) return
    const abort = new AbortController()
    void readCard(id, abort.signal).then(card => { if (!abort.signal.aborted) setDetail(card) }, () => {})
    return () => { abort.abort() }
  }, [id, data?.now])
  const card = detail && detail.id === id ? detail : summary
  const openEvents = (id?: string) => { controller.openEvents(id) }
  return <aside className={css.rail} aria-label="相关事件">
    <section className={css.railCard}>
      <h2>这件事</h2>
      {card ? <>
        <div className={css.railMeta}><CardBadge card={card} />
          {card.owner && <span className="pa-meta">{sourceName(card.owner, agentName)}</span>}</div>
        <strong>{card.goal}</strong>
        <CardFacts card={card} userTitle={userTitle} compact />
        <button type="button" className="pa-link" onClick={() => { openEvents(card.id) }}>查看事件 ›</button>
      </> : <p className="pa-meta">{loading ? '加载中' : '暂无相关事件'}</p>}
    </section>
    <BrowserBlock />
    {renderExtra({ sessionId, agentName, card, openEvents })}
  </aside>
}
