import { fail as invariantFailure } from "node:assert/strict";
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { cardStatus, clock, dayTitle, dueView, duration, headline, planDay, splitTodos, upcoming, whenText } from '../src/client/today/timeline.ts'
import { addDays, dateOf, dayRange, zonedIso, zonedMs } from '../src/shared/time.ts'
import type { AgendaEvent, Todo } from '../src/shared/types.ts'

const TZ = 'Asia/Shanghai'
const D = '2026-11-30'
const at = (hm: string, d = D) => zonedMs(d, hm, TZ)
const ev = (id: string, start: string, end?: string, extra: Partial<AgendaEvent> = {}): AgendaEvent =>
  ({ id, title: id, start: `${D}T${start}:00+08:00`, ...(end ? { end: `${D}T${end}:00+08:00` } : {}), source: 't', ...extra })

test('时区换算', () => {
  assert.equal(dateOf(Date.parse('2026-11-29T17:00:00Z'), TZ), '2026-11-30')
  assert.equal(zonedMs(D, '09:30', TZ), Date.parse('2026-11-30T09:30:00+08:00'))
  assert.equal(zonedIso(D, '09:30', TZ), '2026-11-30T09:30:00+08:00')
  assert.equal(zonedIso('2026-07-01', '09:30', 'America/New_York'), '2026-07-01T09:30:00-04:00')
  assert.equal(addDays('2026-12-31', 1), '2027-01-01')
  const spring = dayRange('2026-03-08', 'America/New_York')
  assert.equal(spring.toMs - spring.fromMs, 23 * 36e5)
})

test('现在与下一件', () => {
  const plan = planDay([ev('晚', '20:00', '21:00'), ev('早', '09:00', '10:00'), ev('中', '11:30', '12:30'), ev('全天', '00:00', undefined, { allDay: true, start: D })], D, TZ, at('12:00'))
  assert.deepEqual(plan.slots.map(s => [s.event.id, s.state]), [['早', 'past'], ['中', 'now'], ['晚', 'next']])
  assert.equal(plan.nowIndex, 2)
  assert.equal(plan.allDay.length, 1)
  assert.equal(headline(plan, at('12:00'), true), '正在：中，还有 30 分钟')
  const later = planDay([ev('晚', '20:00', '21:00')], D, TZ, at('18:30'))
  assert.equal(headline(later, at('18:30'), true), '下一件：晚，1 小时 30 分后')
  assert.equal(headline(planDay([ev('早', '09:00', '10:00')], D, TZ, at('12:00')), at('12:00'), true), '今天的日程都过完了')
})

test('别的日子没有现在线；跨天与撞车标出来', () => {
  const plan = planDay([ev('a', '09:00', '10:00')], D, TZ, at('09:30', '2026-12-01'))
  assert.equal(plan.nowIndex, null)
  assert.equal(plan.next, null)
  const cross = (planDay([{ ...ev('x', '09:00'), start: '2026-11-29T22:00:00+08:00', end: '2026-12-01T02:00:00+08:00' }], D, TZ, at('12:00')).slots[0] ?? invariantFailure("Expected planDay"))
  assert.deepEqual([cross.fromBefore, cross.toAfter], [true, true])
  const clash = planDay([ev('a', '09:00', '10:00'), ev('b', '09:30', '10:30'), ev('c', '10:30', '11:00')], D, TZ, at('08:00'))
  assert.deepEqual(clash.slots.map(s => s.clash), [true, true, false])
  assert.equal(planDay([{ ...ev('bad', '09:00'), start: 'xx' }], D, TZ, at('12:00')).slots.length, 0)
})

test('Todo 到期文字与排序', () => {
  const now = at('12:00')
  assert.deepEqual(dueView('2026-11-29', TZ, now), { text: '昨天到期', tone: 'overdue' })
  assert.deepEqual(dueView('2026-11-20', TZ, now), { text: '逾期 10 天', tone: 'overdue' })
  assert.deepEqual(dueView(D, TZ, now), { text: '今天', tone: 'today' })
  assert.deepEqual(dueView('2026-11-30T09:00:00+08:00', TZ, now), { text: '09:00 已过', tone: 'overdue' })
  assert.deepEqual(dueView('2026-12-01T09:00:00+08:00', TZ, now), { text: '明天 09:00', tone: 'normal' })
  assert.equal(dueView(undefined, TZ, now), null)
  const t = (id: string, due?: string, extra: Partial<Todo> = {}): Todo => ({ id, title: id, done: false, createdAt: `2026-11-0${id}T00:00:00Z`, source: 't', ...(due ? { due } : {}), ...extra })
  const { open, done } = splitTodos([
    t('1'), t('2', '2026-12-05'), t('3', '2026-11-29'), t('4', '2026-11-30T09:00:00+08:00'),
    t('5', undefined, { done: true, doneAt: '2026-11-30T01:00:00Z' }), t('6', undefined, { done: true, doneAt: '2026-11-20T01:00:00Z' }),
  ], TZ, now)
  assert.deepEqual(open.map(x => x.id), ['3', '4', '2', '1'])
  assert.deepEqual(done.map(x => x.id), ['5'])
})

test('零碎文字', () => {
  assert.equal(clock(at('09:05'), TZ), '09:05')
  assert.equal(duration(90 * 60e3), '1 小时 30 分')
  assert.equal(duration(3 * 864e5), '3 天')
  assert.equal(dayTitle('2026-12-01', D), '明天')
  assert.equal(dayTitle('2027-01-02', D), '2027年1月2日')
  assert.equal(whenText('2026-12-01T08:30:00+08:00', TZ, at('12:00')), '明天 08:30')
  assert.equal(cardStatus({ id: '', goal: '', status: 'waiting-user' }).text, '等你')
  assert.equal(cardStatus({ id: '', goal: '', status: '自定义' }).text, '自定义')
  assert.deepEqual(upcoming([{ id: 'a', at: '2026-11-30T20:00:00+08:00', note: '' }, { id: 'b', at: '2026-11-30T08:00:00+08:00', note: '' }], at('12:00')).map(r => r.id), ['a'])
})
