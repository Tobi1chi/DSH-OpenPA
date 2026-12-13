import { agendaRef, cardRefs, mailRef } from '../shared/cardRefs.ts'
import { dateOf, isDate } from '../shared/time.ts'
import type { Card, CardMail, CardSourceItem, MailSummary, PaAgenda, SenseSourceInfo } from '../shared/types.ts'

export interface MailSource {
  read(query: { id: string; maxChars: number; offset?: number }): { messages: CardMail[] }
  search?(query: { limit: number; folder: 'inbox' }): MailSummary[]
}

export interface SenseSource {
  list?(): Promise<Array<{ id: string; label: string; status: string; capabilities?: { read?: boolean } }>>
  read?(ref: string, around?: number): Promise<{ items: CardSourceItem[] }>
}

export function resolveCardRefs(card: Card, agenda: PaAgenda | undefined, timeZone: string): Card {
  const refs = cardRefs(card)
  if (!refs.length) return card
  return { ...card, refs: refs.map(ref => {
    const eventId = agendaRef.exec(ref.ref)?.[1]
    if (!eventId || ref.date) return ref
    if (isDate(eventId) && Number.isFinite(Date.parse(eventId))) return { ...ref, date: eventId }
    if (!/^e\d+(?:@\d{4}-\d{2}-\d{2})?$/.test(eventId)) return ref
    const event = agenda?.readEvent?.(eventId)
    if (!event) return ref
    return {
      ...ref, title: ref.title ?? event.title,
      date: isDate(event.start) ? event.start : dateOf(Date.parse(event.start), timeZone),
    }
  }) }
}

export function readCardMail(mail: MailSource, card: Card | undefined, ref: string, offset = 0, messageId?: string): CardMail[] | undefined {
  if (!card || !mailRef.test(ref) || !cardRefs(card).some(item => item.ref === ref)) return
  const messages = mail.read({ id: ref, maxChars: 16_000 }).messages
  if (messageId && !messages.some(message => message.id === messageId)) return
  const page = offset ? mail.read({ id: messageId ?? ref, maxChars: 16_000, offset }).messages : messages
  return page.map(
    ({ id, subject, from, date, text, webUrl, nextOffset }) => ({ id, subject, from, date, text, webUrl, nextOffset }),
  )
}

export async function readSenseSources(sense: SenseSource | undefined): Promise<SenseSourceInfo[] | null> {
  if (!sense?.list) return null
  try {
    const entries = await sense.list()
    return entries.map(({ id, label, status, capabilities }) => ({
      id,
      label: label || id,
      readable: Boolean(capabilities?.read && status !== 'failed' && status !== 'needs-config'),
    }))
  } catch (error) {
    console.warn('[pa-ui]', error)
    return null
  }
}

export function sourceLabelMap(sources: readonly SenseSourceInfo[] | null | undefined): Record<string, string> {
  if (!sources?.length) return {}
  return Object.fromEntries(sources.map(source => [source.id, source.label]))
}

export async function readCardSource(sense: SenseSource, card: Card | undefined, ref: string): Promise<CardSourceItem[] | undefined> {
  if (!sense.read || !card || !ref || !ref.includes(':') || !cardRefs(card).some(item => item.ref === ref)) return
  const result = await sense.read(ref, 0)
  return result?.items?.length ? result.items : undefined
}
