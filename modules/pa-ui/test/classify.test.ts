import assert from 'node:assert/strict'
import { test } from 'node:test'
import { channelLabel, channelOf, noteOf, replyAfter, replyView, taskText, sayArgs, sayOutcome, turnFacts } from '../src/client/chat/classify.ts'
import { parsePartial } from '../src/client/chat/partial-json.ts'

const text = (t: string) => [{ type: 'text', text: t }]

test('系统塞进来的消息归成一行说明', () => {
  const inbox = noteOf({ kind: 'pa-agentmsg', batch: true, messageIds: ['a', 'b'] }, text('【助理收件箱】以下是收件内容，请与用户原话分开看。\n\n- 来自 mail\n\n- 来自 browser'))
  assert.equal(inbox.title, '收件箱 · 2 条')
  assert.ok(!inbox.body.includes('【助理收件箱】'))
  assert.equal(noteOf({ kind: 'other' }, text('【助理收件箱】以下是收件内容。\n\n一条')).title, '收件箱')
  assert.equal(noteOf({ kind: 'subagent-settled', stopReason: 'completed' }, text('x')).title, '子任务完成')
  const settled = noteOf({ kind: 'subagent-settled', stopReason: 'completed', senderSessionId: 'c1' }, [...text('Background subagent a finished.'), ...text('Its closing message:'), ...text('查到了')])
  assert.deepEqual([settled.body, settled.task], ['查到了', 'c1'])
  assert.equal(taskText('查机票\nYour final answer is delivered automatically if x'), '查机票')
  assert.equal(noteOf({ kind: 'subagent-settled', stopReason: 'error' }, text('x')).title, '子任务出错')
  const memory = noteOf({ kind: 'plugin:pa-memory' }, text('<pa-memory-recall>\n- 不吃香菜\n</pa-memory-recall>'))
  assert.deepEqual([memory.icon, memory.body], ['memory', '- 不吃香菜'])
  assert.equal(noteOf({ kind: 'time-context' }, text('now')).icon, 'clock')
  assert.equal(noteOf(undefined, []).title, '系统提示')
})

test('通道来的用户消息认得出通道，网页的没有', () => {
  assert.equal(channelOf({ kind: 'user', paMessage: { channel: 'feishu' } }), 'feishu')
  assert.equal(channelOf({ kind: 'user' }), undefined)
  assert.equal(channelLabel('feishu'), '飞书')
  assert.equal(channelLabel('feishu:abc'), '飞书')
  assert.equal(channelLabel('my-own'), 'my-own')
})

test('正文默认不显示；网页来话整轮没回的，留一行', () => {
  const user = (source: unknown) => ({ kind: 'user', anchorSeq: 1, data: { source } })
  const say = { kind: 'pa-say', anchorSeq: 2, data: { text: '好' } }
  assert.equal(replyView(turnFacts([user({ kind: 'user' }), say]), true), 'inner')
  assert.equal(replyView(turnFacts([user({ kind: 'user' })]), true), 'unsaid')
  assert.equal(replyView(turnFacts([user({ kind: 'user' })]), false), 'inner')
  assert.equal(replyView(turnFacts([user({ kind: 'user', paMessage: { channel: 'feishu' } })]), true), 'inner')
  assert.equal(replyView(turnFacts([undefined]), true), 'inner')
  // 飞书开头、网页中途插话，也算网页来话
  assert.equal(replyView(turnFacts([user({ paMessage: { channel: 'feishu' } }), { kind: 'steering', anchorSeq: 3, data: { source: { kind: 'user' } } }]), true), 'unsaid')
})

test('按钮：有后续用户发言就失效', () => {
  const said = (t: string) => ({ source: { kind: 'user' }, content: text(t) })
  const nodes: Record<string, { kind: string; anchorSeq: number; data: unknown }> = {
    a: { kind: 'user', anchorSeq: 1, data: said('早') }, b: { kind: 'pa-say', anchorSeq: 5, data: {} },
    n: { kind: 'context', anchorSeq: 6, data: said('系统') },
    c: { kind: 'steering', anchorSeq: 9, data: said('[点了按钮] 好') }, d: { kind: 'user', anchorSeq: 12, data: said('还有') },
  }
  const get = (k: string) => nodes[k]
  assert.equal(replyAfter(['a', 'b', 'n'], get, 5), undefined)
  assert.equal(replyAfter(['a', 'b', 'n', 'c', 'd'], get, 5), '好')
  assert.equal(replyAfter([], get, 5), undefined)
})

test('im_send 结果', () => {
  assert.deepEqual(sayOutcome({}, undefined), { state: 'sending' })
  assert.deepEqual(sayOutcome({}, { text: '已显示在网页', isError: false }), { state: 'sent' })
  assert.deepEqual(sayOutcome({}, { text: '已送达（feishu）', isError: false }), { state: 'sent', channel: 'feishu' })
  assert.deepEqual(sayOutcome({ to: 'feishu' }, { text: '排队中，会自动补发，不用重发', isError: false }), { state: 'queued', channel: 'feishu' })
  assert.deepEqual(sayOutcome({}, { text: '发送结果不明，别重发', isError: false }), { state: 'unsure' })
  assert.deepEqual(sayOutcome({ to: 'x' }, { text: '失败：没有这个通道', isError: true }), { state: 'failed', error: '没有这个通道', channel: 'x' })
  assert.equal(sayOutcome({}, undefined, true).state, 'stopped')
  assert.deepEqual(sayArgs({ text: 'a', options: ['好', '好', '', 1], files: 'x' }), { text: 'a', options: ['好'], files: [] })
})

test('残缺 JSON 逐字都能读，且只增不错', () => {
  const full = JSON.stringify({ text: '第一行\n"引号" \\ 路径 \u0001 完', options: ['好', '不'], to: 'feishu', n: 12 })
  let last = ''
  for (let i = 0; i <= full.length; i++) {
    const v = parsePartial(full.slice(0, i))
    const t = typeof v.text === 'string' ? v.text : ''
    assert.ok(t.startsWith(last), `${i}: ${t}`)
    last = t
  }
  assert.deepEqual(parsePartial(full), JSON.parse(full))
  assert.deepEqual(parsePartial('{"text":"a\\u00'), { text: 'a' })
  assert.deepEqual(parsePartial('{"text":"a","opt'), { text: 'a' })
  assert.deepEqual(parsePartial('{"options":["a","b'), { options: ['a', 'b'] })
  assert.deepEqual(parsePartial('{"a":{"b":1},"text":"x'), { a: { b: 1 }, text: 'x' })
  assert.deepEqual(parsePartial('[1'), {})
  assert.deepEqual(parsePartial(''), {})
})
