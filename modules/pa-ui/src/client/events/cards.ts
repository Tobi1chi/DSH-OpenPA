import type { Card } from '../../shared/types.ts'
import { cardStatus } from '../today/timeline.ts'

export const isClosed = (card: Card) => card.closed ?? cardStatus(card).tone === 'done'

const time = (value?: string) => (value ? Date.parse(value) : NaN) || 0

export function groupCards(cards: readonly Card[]): { active: Card[]; closed: Card[] } {
  const active: Card[] = []
  const closed: Card[] = []
  for (const card of cards) (isClosed(card) ? closed : active).push(card)
  active.sort((a, b) => time(b.updatedAt) - time(a.updatedAt))
  closed.sort((a, b) => time(b.closedAt ?? b.updatedAt) - time(a.closedAt ?? a.updatedAt))
  return { active, closed }
}

export function cardPrompt(card: Pick<Card, 'id' | 'goal'>, message: string): string {
  return `【事件 ${card.id}】${card.goal}\n${message}`
}
