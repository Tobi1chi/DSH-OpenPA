import { addDays, dateOf, dayRange, weekStart } from '../shared/time.ts'
import type { Action, ActivityItem, AgendaDay, AgendaEvent, Card, ChannelStatus, DaySnapshot, DigestItem, PaAgenda, Reminder, SenseSourceInfo, SurfacingCause, Todo } from '../shared/types.ts'
import { resolveCardRefs, type MailSource, type SenseSource } from './cardReferences.ts'

export interface Services {
  agenda(): PaAgenda | undefined
  bus(): {
    modelRoles?(): { id: string; name: string; main?: boolean; defaultModel?: string }[]
    openCards?(): Card[]; closedCards?(limit?: number): Card[]; cardDetail?(id: string): Card | null
    reminders?(): Reminder[]; onChange?(cb: () => void): () => void
    activityCounts?(range: { from: string; to: string; timeZone: string }): Record<string, number>
    recentActivity?(options: { from: number; limit: number }): ActivityItem[]
    pendingDigest?(): DigestItem[]
    surfacingForCall?(callId: string): SurfacingCause | undefined
  } | undefined
  nextDigestAt?(): string | undefined
  gateway(): { status?(): ChannelStatus[]; onChange?(cb: () => void): () => void } | undefined
  mail?(): MailSource | undefined
  sense?(): SenseSource | undefined
}

/** 某个服务出错时只丢那一块，不让整页打不开。 */
function part<T>(read: () => T | undefined): T | null {
  try { return read() ?? null } catch (error) { console.warn('[pa-ui]', error); return null }
}

export function readDay(services: Services, date: string, timeZone: string, now = Date.now(), sources?: SenseSourceInfo[] | null): DaySnapshot {
  const { from, to } = dayRange(date, timeZone)
  const today = dateOf(now, timeZone)
  const bus = services.bus()
  return {
    date, timeZone, now,
    events: part(() => services.agenda()?.events({ from, to })),
    todos: part(() => services.agenda()?.todos({ includeDone: true })),
    cards: part(() => bus?.openCards?.().map(card => resolveCardRefs(bus.closedCards ? { ...card, closed: false } : card, services.agenda(), timeZone))),
    closedCards: part(() => bus?.closedCards?.()),
    activity: part(() => bus?.activityCounts?.({ from: addDays(weekStart(today), -175), to: today, timeZone })),
    recent: part(() => bus?.recentActivity?.({ from: dayRange(addDays(today, -2), timeZone).fromMs, limit: 9 })),
    digest: part(() => bus?.pendingDigest?.()),
    nextDigestAt: services.nextDigestAt?.(),
    mail: part(() => services.mail?.()?.search?.({ limit: 3, folder: 'inbox' })),
    reminders: part(() => services.bus()?.reminders?.()),
    channels: part(() => services.gateway()?.status?.().map(({ id, state, detail, bound, since, lastInboundAt, lastOutboundAt }) => ({
      id, state, ...(detail === undefined ? {} : { detail }), ...(bound === undefined ? {} : { bound }),
      ...(since === undefined ? {} : { since }), ...(lastInboundAt === undefined ? {} : { lastInboundAt }),
      ...(lastOutboundAt === undefined ? {} : { lastOutboundAt }),
    }))),
    ...(sources !== undefined ? { sources } : {}),
    ...(services.mail?.() ? { mailReadable: true } : {}),
  }
}

export function readAgendaDays(services: Services, from: string, count: number, timeZone: string): AgendaDay[] {
  const agenda = services.agenda()
  return Array.from({ length: count }, (_, index) => {
    const date = addDays(from, index)
    const range = dayRange(date, timeZone)
    return { date, events: part(() => agenda?.events({ from: range.from, to: range.to })) }
  })
}

const title = (value: string): string => {
  const text = value?.trim()
  if (!text) throw new Error('标题不能为空')
  return text
}

/** 清掉一个字段时 patch 里是 null（pa-agenda 的约定），undefined 表示不动。 */
export function applyAction(agenda: PaAgenda, action: Action): unknown {
  switch (action.op) {
    case 'todo.add': return agenda.addTodo({
      title: title(action.title), ...(action.notes ? { notes: action.notes } : {}), ...(action.due ? { due: action.due } : {}),
    })
    case 'todo.update': return agenda.updateTodo(action.id, action.patch as Partial<Todo>)
    case 'todo.remove': return agenda.removeTodo(action.id)
    case 'event.add': return agenda.addEvent({ ...action.event, title: title(action.event.title) })
    case 'event.update': return agenda.updateEvent(action.id, action.patch as Partial<AgendaEvent>)
    case 'event.remove': return action.once ? agenda.removeEvent(action.id, { occurrence: true }) : agenda.removeEvent(action.id)
    default: throw new Error('不认识的操作')
  }
}
