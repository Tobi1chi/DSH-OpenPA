/** node 半边与网页半边共用的数据形状。 */
import type { Identity } from './identity.ts'

export interface AgendaEvent {
  id: string
  title: string
  /** ISO 带时区；allDay 为 YYYY-MM-DD */
  start: string
  end?: string
  allDay?: boolean
  location?: string
  notes?: string
  source: string
  /** 重复的日程；id 形如 e12@2026-12-03 */
  repeat?: { every: string; until?: string }
}

export interface Todo {
  id: string
  title: string
  notes?: string
  /** YYYY-MM-DD 或 ISO */
  due?: string
  done: boolean
  createdAt: string
  doneAt?: string
  source: string
}

export interface PaAgenda {
  timeZone: string
  events(range: { from: string; to: string }): AgendaEvent[]
  readEvent?(id: string): AgendaEvent | undefined
  addEvent(e: Omit<AgendaEvent, 'id' | 'source' | 'repeat'>): AgendaEvent
  updateEvent(id: string, p: Partial<AgendaEvent>): AgendaEvent
  removeEvent(id: string, options?: { occurrence?: string | boolean }): unknown
  todos(o?: { includeDone?: boolean }): Todo[]
  addTodo(t: { title: string; notes?: string; due?: string }): Todo
  updateTodo(id: string, p: Partial<Todo>): Todo
  removeTodo(id: string): unknown
  onChange(cb: () => void): () => void
}

export interface Card {
  discussion?:boolean
  unread?:number
  reviewAt?:string
  id: string
  goal: string
  status: string
  owner?: string
  known?: string
  next?: string
  waiting?: string
  deadline?: string | null
  updatedAt?: string
  closed?: boolean
  closedAt?: string
  refs?: readonly (string | CardRef)[]
  history?: readonly CardMessage[]
}

export interface CardRef { ref: string; title?: string; date?: string }
export interface CardMessage { id: string; body: string; summary?: string; createdAt: number; from?: string; refs?: readonly string[] }

export interface ActivityItem { id: string; at: number; title: string; source: string; cardId?: string }
export interface DigestItem { id: string; title: string; source: string; refs: string[] }
export interface SurfacingCause { cause: 'notify' | 'reminder' | 'morning'; reason: string; causeMessageId: string }
export interface CardMail { id: string; subject: string; date: string; text: string; from: { name?: string; address: string }; webUrl?: string; nextOffset?: number }
export interface CardSourceItem { ref: string; at: string; kind: string; text: string; title?: string; meta?: Record<string, unknown> }
export interface SenseSourceInfo { id: string; label: string; readable: boolean }
export interface MailSummary { id: string; subject: string; date: string; excerpt: string; from: { name?: string; address: string } }
export interface BrowserStatus { running: boolean; url?: string; title?: string; step?: number; active: boolean; waiting: boolean; paused: boolean; takenOver: boolean; previewImage?: string }
export type BrowserAction = 'pause' | 'resume' | 'takeOver' | 'handBack'
export interface Reminder { id: string; at: string; note: string }

export interface ChannelStatus {
  id: string
  state: string
  detail?: string
  bound?: boolean
  since?: number
  lastInboundAt?: number
  lastOutboundAt?: number
}

export interface Bootstrap { sessionId: string; cwd: string; timeZone: string; identity: Identity; sourceLabels?: Record<string, string> }
export interface AgendaDay { date: string; events: AgendaEvent[] | null }

export interface DaySnapshot {
  date: string
  timeZone: string
  now: number
  /** null：没装日程服务 */
  events: AgendaEvent[] | null
  todos: Todo[] | null
  /** null：总线没有读接口 */
  cards: Card[] | null
  closedCards?: Card[] | null
  reminders: Reminder[] | null
  channels: ChannelStatus[] | null
  sources?: SenseSourceInfo[] | null
  mailReadable?: boolean
  activity?: Record<string, number> | null
  recent?: ActivityItem[] | null
  digest?: DigestItem[] | null
  nextDigestAt?: string
  mail?: MailSummary[] | null
}

/** 页面可以发起的修改；字段为 null 表示清掉。 */
export type Action =
  | { op: 'todo.add'; title: string; notes?: string; due?: string }
  | { op: 'todo.update'; id: string; patch: Partial<Record<'title' | 'notes' | 'due', string | null>> & { done?: boolean } }
  | { op: 'todo.remove'; id: string }
  | { op: 'event.add'; event: Omit<AgendaEvent, 'id' | 'source' | 'repeat'> }
  | { op: 'event.update'; id: string; patch: Partial<Record<'title' | 'start' | 'end' | 'location' | 'notes', string | null>> & { allDay?: boolean } }
  | { op: 'event.remove'; id: string; once?: boolean }
