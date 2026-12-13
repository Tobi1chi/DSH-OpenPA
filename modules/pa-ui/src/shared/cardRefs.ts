import type { Card, CardRef } from './types.ts'

export function cardRefs(card: Card): CardRef[] {
  const refs = new Map<string, CardRef>()
  for (const ref of card.history?.flatMap(row => row.refs ?? []) ?? []) refs.set(ref, { ref })
  for (const ref of card.refs ?? []) {
    if (typeof ref === 'string') { if (!refs.has(ref)) refs.set(ref, { ref }) }
    else refs.set(ref.ref, ref)
  }
  return [...refs.values()]
}

export const mailRef = /^(?:mail|thread):\d+$/
export const agendaRef = /^(?:calendar|agenda|日程):(.+)$/
