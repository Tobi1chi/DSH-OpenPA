import { dateOf, isDate } from '../../shared/time.ts'
import type { AgendaEvent, Card, DaySnapshot, Reminder, Todo } from '../../shared/types.ts'
import { isClosed } from '../events/cards.ts'

export function dateOfValue(value: string, zone: string): string | undefined {
  if (isDate(value)) return value
  const ms = Date.parse(value)
  return Number.isNaN(ms) ? undefined : dateOf(ms, zone)
}

export function waitingCards(cards: readonly Card[]): Card[] {
  return cards.filter(card => !isClosed(card) && (['waiting-user', 'waiting_user', '等你'].includes(card.status.trim())
    || /^(用户|你|user)$/i.test(card.waiting?.trim() ?? '')))
}

export const openCards = (cards: readonly Card[]) => cards.filter(card => !isClosed(card))

type Waiting = { key: string; title: string; detail?: string; at?: string | null; cardId?: string; kind: 'card' | 'reminder' }
export function waitingItems(data: DaySnapshot | null, date: string, today: string, now: number, zone: string): Waiting[] {
  const cards = waitingCards(data?.cards ?? []).filter(card => date === today
    || (card.deadline && dateOfValue(card.deadline, zone) === date)
    || (card.updatedAt && dateOfValue(card.updatedAt, zone) === date))
  const reminders = (data?.reminders ?? []).filter(reminder => Date.parse(reminder.at) <= now
    && (date === today || dateOfValue(reminder.at, zone) === date))
  return [
    ...cards.map(card => ({ key: `card-${card.id}`, cardId: card.id, title: card.goal, detail: card.next, at: card.deadline, kind: 'card' as const })),
    ...reminders.map(reminder => ({ key: `reminder-${reminder.id}`, title: reminder.note, at: reminder.at, kind: 'reminder' as const })),
  ].sort((a, b) => Date.parse(a.at ?? '9999-12-31') - Date.parse(b.at ?? '9999-12-31'))
}

export function cardsForDay(cards: readonly Card[], date: string, today: string, zone: string): Card[] {
  return openCards(cards).filter(card => date === today
    || (card.deadline && dateOfValue(card.deadline, zone) === date)
    || (card.updatedAt && dateOfValue(card.updatedAt, zone) === date))
}

export function todosForDay(todos: readonly Todo[], date: string, today: string, zone: string): Todo[] {
  return todos.filter(todo => {
    if (todo.done) return todo.doneAt !== undefined && dateOfValue(todo.doneAt, zone) === date
    if (!todo.due) return date === today
    const due = dateOfValue(todo.due, zone)
    return due === undefined ? date === today : date === today ? due <= date : due === date
  })
}

export type UpcomingItem = { id: string; title: string; at: number }
export function upcomingItems(events: readonly AgendaEvent[], reminders: readonly Reminder[], now: number): UpcomingItem[] {
  return [
    ...events.filter(event => !event.allDay && !isDate(event.start)).map(event => ({
      id: `event-${event.id}`, title: event.title, at: Date.parse(event.start),
    })),
    ...reminders.map(reminder => ({ id: `reminder-${reminder.id}`, title: reminder.note, at: Date.parse(reminder.at) })),
  ].filter(item => item.at > now).sort((a, b) => a.at - b.at).slice(0, 2)
}
