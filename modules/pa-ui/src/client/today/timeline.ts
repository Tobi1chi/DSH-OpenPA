import { fail as invariantFailure } from '../required.ts'
/** 「今天」页的排布与文字，只算数据。 */
import { addDays, dateOf, daysBetween, isDate, zoned, zonedMs, pad } from '../../shared/time.ts'
import type { AgendaEvent, Card, Reminder, Todo } from '../../shared/types.ts'

export interface Slot {
  event: AgendaEvent
  startMs: number
  endMs: number
  state: 'past' | 'now' | 'next' | 'later'
  /** 这天之前开始 / 这天之后才结束 */
  fromBefore: boolean
  toAfter: boolean
  /** 和别的日程时间重叠 */
  clash: boolean
}

export interface DayPlan {
  allDay: AgendaEvent[]
  slots: Slot[]
  /** 「现在」线画在第几条之前；不是今天则 null */
  nowIndex: number | null
  current: Slot[]
  next: Slot | null
}

/** 没写结束时间的当一个时间点，占 30 分钟算「正在」。 */
const POINT_MS = 30 * 60e3

export function planDay(events: readonly AgendaEvent[], date: string, timeZone: string, now: number): DayPlan {
  const dayStart = zonedMs(date, '00:00', timeZone)
  const dayEnd = zonedMs(addDays(date, 1), '00:00', timeZone)
  const allDay: AgendaEvent[] = []
  const slots: Slot[] = []
  for (const event of events) {
    if (event.allDay || isDate(event.start)) { allDay.push(event); continue }
    const startMs = Date.parse(event.start)
    if (Number.isNaN(startMs)) continue
    const parsed = event.end ? Date.parse(event.end) : NaN
    const endMs = Number.isNaN(parsed) || parsed <= startMs ? startMs + POINT_MS : parsed
    slots.push({ event, startMs, endMs, state: 'later', fromBefore: startMs < dayStart, toAfter: endMs > dayEnd, clash: false })
  }
  slots.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs)
  for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) {
    const a = (slots[i] ?? invariantFailure("Expected slots")), b = (slots[j] ?? invariantFailure("Expected slots"))
    if (a.event.end && b.event.end && b.startMs < a.endMs) a.clash = b.clash = true
  }
  const isToday = now >= dayStart && now < dayEnd
  const current: Slot[] = []
  let next: Slot | null = null
  for (const slot of slots) {
    if (slot.endMs <= now) slot.state = 'past'
    else if (slot.startMs <= now) { slot.state = 'now'; current.push(slot) }
    else if (isToday && !next) { slot.state = 'next'; next = slot }
  }
  const index = slots.findIndex(s => s.startMs > now)
  return { allDay, slots, nowIndex: isToday ? (index < 0 ? slots.length : index) : null, current: isToday ? current : [], next }
}

export function clock(ms: number, timeZone: string): string {
  const z = zoned(ms, timeZone)
  return `${pad(z.hour)}:${pad(z.minute)}`
}

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
export const weekday = (date: string): string => (WEEK[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? invariantFailure("Expected WEEK"))

export function dayTitle(date: string, today: string): string {
  const diff = daysBetween(today, date)
  if (diff === 0) return '今天'
  if (diff === 1) return '明天'
  if (diff === 2) return '后天'
  if (diff === -1) return '昨天'
  if (diff === -2) return '前天'
  return shortDate(date, today)
}

export function shortDate(date: string, today: string): string {
  const [y, m, d] = date.split('-').map(Number)
  return `${y === Number(today.slice(0, 4)) ? '' : `${y}年`}${m}月${d}日`
}

export function fullDate(date: string, today: string): string {
  return `${shortDate(date, today)} ${weekday(date)}`
}

export function duration(ms: number): string {
  const min = Math.max(1, Math.round(ms / 60e3))
  if (min < 60) return `${min} 分钟`
  const h = Math.floor(min / 60), m = min % 60
  if (h >= 24) return `${Math.floor(h / 24)} 天`
  return m === 0 ? `${h} 小时` : `${h} 小时 ${m} 分`
}

/** 页头一句话。 */
export function headline(plan: DayPlan, now: number, hasAgenda: boolean): string {
  if (!hasAgenda) return ''
  if (plan.current.length > 0) {
    const slot = (plan.current[0] ?? invariantFailure("Expected plan.current"))
    const left = slot.event.end ? `，还有 ${duration(slot.endMs - now)}` : ''
    return `正在：${slot.event.title}${left}`
  }
  if (plan.next) return `下一件：${plan.next.event.title}，${duration(plan.next.startMs - now)}后`
  if (plan.slots.length > 0) return '今天的日程都过完了'
  return '今天没有安排'
}

// —— Todo ——

export interface DueView { text: string; tone: 'overdue' | 'today' | 'normal' }

export function dueView(due: string | undefined, timeZone: string, now: number): DueView | null {
  if (!due) return null
  const today = dateOf(now, timeZone)
  if (isDate(due)) {
    const diff = daysBetween(today, due)
    if (diff < 0) return { text: diff === -1 ? '昨天到期' : `逾期 ${-diff} 天`, tone: 'overdue' }
    return { text: dayTitle(due, today), tone: diff === 0 ? 'today' : 'normal' }
  }
  const ms = Date.parse(due)
  if (Number.isNaN(ms)) return null
  const date = dateOf(ms, timeZone)
  const time = clock(ms, timeZone)
  const text = date === today ? `今天 ${time}` : `${dayTitle(date, today)} ${time}`
  if (ms < now) return { text: date === today ? `${time} 已过` : `逾期 ${Math.max(1, daysBetween(date, today))} 天`, tone: 'overdue' }
  return { text, tone: date === today ? 'today' : 'normal' }
}

const dueMs = (todo: Todo, timeZone: string): number => {
  if (!todo.due) return Infinity
  const ms = isDate(todo.due) ? zonedMs(addDays(todo.due, 1), '00:00', timeZone) - 1 : Date.parse(todo.due)
  return Number.isNaN(ms) ? Infinity : ms
}

/** 未完成：先按到期，没到期的按新旧；已完成：只留今天完成的。 */
export function splitTodos(todos: readonly Todo[], timeZone: string, now: number): { open: Todo[]; done: Todo[] } {
  const today = dateOf(now, timeZone)
  const open = todos.filter(t => !t.done)
    .sort((a, b) => dueMs(a, timeZone) - dueMs(b, timeZone) || a.createdAt.localeCompare(b.createdAt))
  const done = todos.filter((t): t is Todo & { doneAt: string } => t.done && t.doneAt !== undefined && dateOf(Date.parse(t.doneAt), timeZone) === today)
    .sort((a, b) => b.doneAt.localeCompare(a.doneAt))
  return { open, done }
}

// —— 进行中的事与提醒 ——

const STATUS: Record<string, { text: string; tone: 'active' | 'wait' | 'bad' | 'done' }> = {
  working: { text: '进行中', tone: 'active' }, active: { text: '进行中', tone: 'active' }, running: { text: '进行中', tone: 'active' },
  open: { text: '进行中', tone: 'active' }, 'in-progress': { text: '进行中', tone: 'active' }, in_progress: { text: '进行中', tone: 'active' },
  waiting: { text: '等待中', tone: 'wait' }, 'waiting-user': { text: '等你', tone: 'wait' }, waiting_user: { text: '等你', tone: 'wait' },
  'waiting-external': { text: '等对方', tone: 'wait' }, scheduled: { text: '已安排', tone: 'wait' }, paused: { text: '搁置', tone: 'wait' },
  blocked: { text: '卡住了', tone: 'bad' }, failed: { text: '出错', tone: 'bad' }, stuck: { text: '卡住了', tone: 'bad' },
  done: { text: '完成', tone: 'done' }, closed: { text: '完成', tone: 'done' },
  cancelled: { text: '已取消', tone: 'done' }, canceled: { text: '已取消', tone: 'done' },
}
export function cardStatus(card: Card): { text: string; tone: 'active' | 'wait' | 'bad' | 'done' } {
  const text = card.status.trim()
  // 状态是 agent 随手写的话，认得出的给个颜色，认不出就照写。
  return STATUS[text] ?? { text: text || '进行中', tone: /卡|失败|出错|异常/.test(text) ? 'bad' : /等|待|搁|暂停/.test(text) ? 'wait' : /完成|办好|结束|取消|关闭/.test(text) ? 'done' : 'active' }
}

export function upcoming(reminders: readonly Reminder[], now: number): Reminder[] {
  return reminders.filter(r => Date.parse(r.at) > now - 60e3).sort((a, b) => Date.parse(a.at) - Date.parse(b.at)).slice(0, 5)
}

export function whenText(iso: string, timeZone: string, now: number): string {
  if (isDate(iso)) return dayTitle(iso, dateOf(now, timeZone))
  const ms = Date.parse(iso)
  if (Number.isNaN(ms)) return iso
  const today = dateOf(now, timeZone)
  const date = dateOf(ms, timeZone)
  return date === today ? `今天 ${clock(ms, timeZone)}` : `${dayTitle(date, today)} ${clock(ms, timeZone)}`
}

export function agoText(iso: string | undefined, now: number): string {
  const ms = iso ? Date.parse(iso) : NaN
  if (Number.isNaN(ms)) return ''
  return now - ms < 60e3 ? '刚刚更新' : `${duration(now - ms)}前更新`
}

export function greeting(now: number, timeZone: string): string {
  const { hour } = zoned(now, timeZone)
  if (hour < 5) return '夜深了'
  if (hour < 11) return '早上好'
  if (hour < 13) return '中午好'
  if (hour < 18) return '下午好'
  return '晚上好'
}

const EVERY: Record<string, string> = { day: '每天', weekday: '每个工作日', week: '每周', month: '每月', year: '每年' }
export const repeatText = (repeat: { every: string }): string => EVERY[repeat.every] ?? '定期'
