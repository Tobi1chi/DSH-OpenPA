import assert from 'node:assert/strict'
import { test } from 'node:test'
import { applyAction, readDay } from '../src/node/day.ts'
import type { PaAgenda } from '../src/shared/types.ts'

function fake() {
  const calls: unknown[][] = []
  const rec = (name: string, out: unknown) => (...args: unknown[]) => { calls.push([name, ...args]); return out }
  const agenda = {
    timeZone: 'Asia/Shanghai', events: rec('events', []), todos: rec('todos', []),
    addEvent: rec('addEvent', { id: 'e' }), updateEvent: rec('updateEvent', {}), removeEvent: rec('removeEvent', undefined),
    addTodo: rec('addTodo', { id: 't' }), updateTodo: rec('updateTodo', {}), removeTodo: rec('removeTodo', undefined), onChange: () => () => {},
  } as unknown as PaAgenda
  return { agenda, calls }
}

test('服务都不在：每块都是 null', () => {
  const day = readDay({ agenda: () => undefined, bus: () => undefined, gateway: () => undefined }, '2026-11-30', 'Asia/Shanghai', 0)
  assert.deepEqual([day.events, day.todos, day.cards, day.reminders, day.channels], [null, null, null, null, null])
})

test('总线没有读接口、某块抛错，都不影响其他块', () => {
  const { agenda, calls } = fake()
  const day = readDay({
    agenda: () => agenda, bus: () => ({ reminders: () => { throw new Error('x') } }),
    gateway: () => ({ status: () => [{ id: 'feishu', state: 'connected', secret: 1 } as never] }),
  }, '2026-11-30', 'Asia/Shanghai')
  assert.deepEqual([day.events, day.cards, day.reminders], [[], null, null])
  assert.deepEqual(day.channels, [{ id: 'feishu', state: 'connected' }])
  assert.deepEqual(calls[0], ['events', { from: '2026-11-29T16:00:00.000Z', to: '2026-11-30T16:00:00.000Z' }])
})

test('修改转给日程服务；空标题不收', () => {
  const { agenda, calls } = fake()
  applyAction(agenda, { op: 'todo.add', title: ' 买菜 ', due: '2026-12-01' })
  applyAction(agenda, { op: 'todo.update', id: 't', patch: { done: true, due: null } })
  applyAction(agenda, { op: 'todo.remove', id: 't' })
  applyAction(agenda, { op: 'event.remove', id: 'e' })
  assert.deepEqual(calls, [['addTodo', { title: '买菜', due: '2026-12-01' }], ['updateTodo', 't', { done: true, due: null }], ['removeTodo', 't'], ['removeEvent', 'e']])
  assert.throws(() => applyAction(agenda, { op: 'todo.add', title: '  ' }), /标题/)
  assert.throws(() => applyAction(agenda, { op: 'nope' } as never), /不认识/)
})
