import type { Card } from '../../shared/types.ts'
import { cardStatus } from '../today/timeline.ts'
import css from './events.module.css'

export function CardBadge({ card }: { card: Card }) {
  const status = cardStatus(card)
  return <span className={css.badge} data-tone={card.closed ? 'done' : status.tone}>{card.closed && status.tone !== 'done' ? '已结束' : status.text}</span>
}

export function CardFacts({ card, compact = false, userTitle = '' }: { card: Card; compact?: boolean; userTitle?: string }) {
  const facts = [
    [card.discussion?'主帖':'已知', card.known],
    ['未读',card.unread===undefined?undefined:String(card.unread)],
    ['复查',card.reviewAt],
    ['下一步', card.next],
    ['在等你', card.waiting?.replace(/^(?:用户|user)(?=$|[：:\s])/i, userTitle || '你')],
  ] as const
  if (!facts.some(([, value]) => value?.trim())) return null
  return <dl className={css.facts} data-compact={compact || undefined}>
    {facts.map(([name, value]) => value?.trim() ? <div key={name} data-waiting={name === '在等你' || undefined}>
      <dt>{name}</dt><dd>{value}</dd>
    </div> : null)}
  </dl>
}
