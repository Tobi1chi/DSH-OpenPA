import test from 'node:test'
import assert from 'node:assert/strict'
import { DEFAULT_BOARD } from '../src/shared/identity.ts'
import { agendaWindows, calendarDays, nextTimelinePage, timelineWindow } from '../src/client/board/dates.ts'
import { cycleSpan, glanceWidgets, mergeLayout, movePlacement, orderPhone } from '../src/client/board/layout.ts'

const widgets = [
  { id: 'wait', defaultSpan: 12, minSpan: 4 },
  { id: 'calendar', defaultSpan: 4, minSpan: 4 },
  { id: 'channels', defaultSpan: 4, minSpan: 4, defaultOn: false },
  { id: 'new', defaultSpan: 6, minSpan: 6 },
]

test('board preserves saved order and hidden or unloaded widgets, and appends new defaults', () => {
  const rows = mergeLayout({ ...DEFAULT_BOARD, desktop: [
    { id: 'calendar', on: true, span: 5, order: 11 },
    { id: 'wait', on: false, span: 8, order: 2 },
    { id: 'unloaded', on: true, span: 12, order: 7 },
    { id: 'calendar', on: false, span: 12, order: 0 },
  ] }, widgets)
  assert.deepEqual(rows, [
    { id: 'wait', on: false, span: 8, order: 0 },
    { id: 'unloaded', on: true, span: 12, order: 1 },
    { id: 'calendar', on: true, span: 6, order: 2 },
    { id: 'channels', on: false, span: 4, order: 3 },
    { id: 'new', on: true, span: 6, order: 4 },
  ])
  const visible = rows.filter(row => row.on && row.id !== 'unloaded')
  assert.deepEqual(movePlacement(rows, visible, 'new', 'calendar').map(row => row.id), ['wait', 'unloaded', 'new', 'channels', 'calendar'])
  assert.equal(mergeLayout(DEFAULT_BOARD, widgets).find(row => row.id === 'channels')?.on, false)
})

test('span cycling uses only widths at or above the widget minimum', () => {
  assert.equal(cycleSpan(4, 4), 6)
  assert.equal(cycleSpan(8, 6), 12)
  assert.equal(cycleSpan(12, 6), 6)
  assert.equal(cycleSpan(12, 12), 12)
  assert.equal(cycleSpan(5, 8), 8)
})

test('phone prioritizes pins, then urgency in auto mode or explicit pin order in fixed mode', () => {
  const entries = [
    { id: 'wait', priority: 0 }, { id: 'tl', priority: 10 },
    { id: 'events', priority: 20 }, { id: 'todo', priority: 25, urgency: 15 },
    { id: 'heat', priority: 30 },
  ]
  const pins = ['heat', 'missing', 'events', 'heat']
  assert.deepEqual(orderPhone({ order: 'fixed', pins }, entries).map(entry => entry.id), ['heat', 'events', 'wait', 'tl', 'todo'])
  assert.deepEqual(orderPhone({ order: 'auto', pins }, entries).map(entry => entry.id), ['events', 'heat', 'wait', 'tl', 'todo'])
  assert.deepEqual(orderPhone({ order: 'auto', pins: [] }, entries).map(entry => entry.id), ['wait', 'tl', 'todo', 'events', 'heat'])
  assert.deepEqual(glanceWidgets({ order: 'fixed', pins: ['heat', 'events', 'todo'] }, entries).map(entry => entry.id), ['heat', 'events', 'wait', 'tl'])
})

test('timeline pages by consecutive days without overlap across year and leap-day boundaries', () => {
  const initial = timelineWindow('2026-01-01')
  assert.deepEqual(initial, { from: '2025-12-31', to: '2026-01-02' })
  assert.deepEqual(nextTimelinePage(initial, 'older'), { from: '2025-12-27', to: '2025-12-30' })
  assert.deepEqual(nextTimelinePage(timelineWindow('2028-02-27'), 'newer'), { from: '2028-02-29', to: '2028-03-03' })
  assert.deepEqual(agendaWindows({ from: '2026-01-01', to: '2026-02-13' }), [
    { from: '2026-01-01', to: '2026-02-11' }, { from: '2026-02-12', to: '2026-02-13' },
  ])
})

test('calendar weeks start on Monday and a long month can occupy six weeks', () => {
  const month = calendarDays('2026-08-05', true)
  assert.deepEqual([month.length, month[0], month.at(-1)], [42, '2026-07-27', '2026-09-06'])
  assert.equal(calendarDays('2026-08-09', false)[0], '2026-08-03')
})
