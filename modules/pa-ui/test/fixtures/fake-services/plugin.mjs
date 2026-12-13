// 只用于测试：假的 im_send、paAgenda、paAgentmsg、paImGateway，加一个本机控制口。
import Schema from '@deepseek-ai/schemastery'
import { previewImage } from './browser-preview.mjs'
import { createServer } from 'node:http'
import { randomUUID } from 'node:crypto'
import { stat } from 'node:fs/promises'
import { basename } from 'node:path'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { installModelSelection } from '@deepseek-ai/dsh-agent'

export const name = 'pa-ui-fake-services'
export const inject = ['tools', 'agents', 'sessions', 'agentDefaultModel']

const MAIN = 'pa-main'
const off = new Set((process.env.FAKE_OFF ?? '').split(',').filter(Boolean))
const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Shanghai', dateStyle: 'short' })
const day = (offset = 0) => dayFormat.format(Date.now() + offset * 86_400_000)
const at = (d, hm) => `${day(d)}T${hm}:00+08:00`
const soon = min => new Date(Date.now() + min * 60e3).toISOString()

function fakeAgenda(empty) {
  const listeners = new Set()
  const emit = () => { for (const l of listeners) l() }
  let events = empty ? [] : [
    { id: 'e1', title: '晨会', start: at(0, '09:30'), end: at(0, '10:00'), location: '会议室 302', source: 'calendar' },
    { id: 'e2', title: '和林工过硬件清单', start: soon(-20), end: soon(25), location: '线上', notes: '带上 BOM v3', source: 'calendar' },
    { id: 'e3', title: '取快递', start: soon(70), source: 'pa' },
    { id: 'e4', title: '团队羽毛球', start: at(0, '20:00'), end: at(0, '22:00'), location: '奥体 5 号场', source: 'calendar' },
    { id: 'e5', title: '季度 OKR 截止', start: day(0), end: day(1), allDay: true, source: 'calendar' },
    { id: 'e6', title: '产品周会', start: at(1, '09:30'), end: at(1, '11:00'), source: 'calendar' },
    { id: 'e7', title: '读完《系统之美》', start: at(-1, '21:00'), end: at(-1, '22:00'), source: 'pa' },
  ]
  let todos = empty ? [] : [
    { id: 't1', title: '回复猎头邮件', due: day(-1), done: false, createdAt: soon(-3000), source: 'pa' },
    { id: 't2', title: '买周末的电影票', due: day(0), done: false, createdAt: soon(-300), source: 'web', notes: '两张，靠后排' },
    { id: 't3', title: '整理报销单', done: false, createdAt: soon(-200), source: 'feishu' },
    { id: 't4', title: '给绿萝浇水', due: day(0), done: true, createdAt: soon(-900), doneAt: soon(-60), source: 'web' },
    { id: 't5', title: '续签域名', due: day(5), done: false, createdAt: soon(-100), source: 'pa' },
  ]
  const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null))
  return {
    timeZone: 'Asia/Shanghai',
    events: ({ from, to }) => events.filter(e => {
      const s = e.allDay ? `${e.start}T00:00:00+08:00` : e.start
      const n = e.allDay ? `${e.end ?? e.start}T23:59:59+08:00` : e.end ?? e.start
      return Date.parse(s) < Date.parse(to) && Date.parse(n) >= Date.parse(from)
    }),
    readEvent: id => events.find(event => event.id === id),
    addEvent(e) { const x = { ...e, id: randomUUID(), source: 'web' }; events.push(x); emit(); return x },
    updateEvent(id, p) { events = events.map(e => e.id === id ? clean({ ...e, ...p }) : e); emit(); return events.find(e => e.id === id) },
    removeEvent(id) { events = events.filter(e => e.id !== id); emit() },
    todos: (o = {}) => todos.filter(t => o.includeDone || !t.done),
    addTodo(t) { const x = { ...t, id: randomUUID(), done: false, createdAt: new Date().toISOString(), source: 'web' }; todos.push(x); emit(); return x },
    updateTodo(id, p) {
      todos = todos.map(t => t.id === id ? clean({ ...t, ...p, ...(p.done === undefined ? {} : { doneAt: p.done ? new Date().toISOString() : undefined }) }) : t)
      emit(); return todos.find(t => t.id === id)
    },
    removeTodo(id) { todos = todos.filter(t => t.id !== id); emit() },
    onChange(cb) { listeners.add(cb); return () => listeners.delete(cb) },
  }
}

export const Config = Schema.object({
  roleModels: Schema.dict(Schema.string()).default({}).volatile(),
  digestAt: Schema.string().default('08:00').volatile(),
  digestEnabled: Schema.boolean().default(true).volatile(),
  quietHours: Schema.object({ enabled: Schema.boolean(), start: Schema.string(), end: Schema.string() })
    .default({ enabled: true, start: '23:30', end: '07:30' }).volatile(),
  dailyNotifyCap: Schema.natural().default(5).volatile(),
  approval: Schema.object({
    externalMail: Schema.boolean().default(true), submitForm: Schema.boolean().default(true),
    browserLogin: Schema.boolean().default(true), deleteFile: Schema.boolean().default(false),
  }).default({ externalMail: true, submitForm: true, browserLogin: true, deleteFile: false }).volatile(),
})

const currentUrl = 'https://lu.ma/signin'
const email = {
  id: 'mail:305', subject: 'Registration pending approval', from: { name: 'AAIF Community Beijing', address: 'events@example.org' },
  get date() { return soon(-78) }, excerpt: '请补充 Luma 上的公司和职位。', text: "你好，\n\n我们已收到你提交的报名。请在 Luma 的个人资料补全公司和职位，之后会邮件通知审核结果。\n\n周六见！\nAAIF Community Beijing",
  webUrl: 'https://mail.google.com/mail/u/0/#search/rfc822msgid%3Aaaif-305%40example.org',
}
const cause = { cause: 'notify', reason: '主办方要求补资料，报名还在审核', causeMessageId: 'm-78' }
const proactiveCall = 'pa-ui-fixture-aaif-reminder'
const proactiveArgs = JSON.stringify({ topic: 'c1', text: 'AAIF 报名还在审核。Luma 要你补公司和职位，我把回信草稿写好了。' })
const proactiveInput = message => message.role === 'user' && message.source?.fixtureProactive === true
const proactiveResult = message => message.role === 'tool' && message.toolCallId === proactiveCall && !message.isError
async function* proactiveStream() {
  yield { type: 'block-start', index: 0, blockType: 'tool-call' }
  yield { type: 'tool-call-delta', index: 0, id: proactiveCall, name: 'im_send', argumentsDelta: proactiveArgs }
  yield { type: 'block-end', index: 0, block: { type: 'tool-call', id: proactiveCall, name: 'im_send', arguments: proactiveArgs } }
  yield { type: 'finish', reason: { kind: 'tool-calls' } }
}
const history = (id, from, body, minutes, refs = []) => ({ id, from, body, createdAt: Date.parse(soon(minutes)), refs })

export function apply(ctx, config) {
  ctx.inject(['settings'], child => child.effect(() => child.settings.configure({ auto: false }, ctx.fiber)))
  ctx.inject(['webServer', 'connection'], child => child.effect(() => child.webServer.register({
    kind: 'exact', path: '/pa-ui-fixture/providers',
    handler(req, res) {
      const rejection = child.connection.requestRejection(req)
      if (rejection) { res.statusCode = rejection; res.end(); return }
      res.setHeader('Content-Type', 'application/json')
      res.end(JSON.stringify([{ id: 'deepseek-fake', label: 'DeepSeek 演示账号', kind: '已登录' }]))
    },
  })))
  const empty = off.has('data')
  const showProactive = !empty && !off.has('cards') && !off.has('im')
  const agenda = fakeAgenda(empty)
  if (!off.has('agenda')) ctx.provide('paAgenda', agenda)
  if (!off.has('mail')) ctx.provide('paMailSource', {
    read: ({ id }) => ({ messages: !empty && id === email.id ? [email] : [] }),
    search: () => empty ? [] : [email,
      { id: 'mail:308', date: soon(-195), from: { name: 'Lebara' }, subject: '赠送流量即将到期' },
      { id: 'mail:312', date: soon(-345), from: { name: 'ChatGPT' }, subject: '你的 Pro 订阅即将续订' },
    ],
  })
  ctx.provide('paJobs', { nextDigestAt: () => config.digestEnabled.get() ? at(1, config.digestAt.get()) : undefined })
  if (!off.has('browser')) {
    let paused = false, takenOver = false
    ctx.provide('paBrowser', {
      viewUrl: 'http://127.0.0.1:6087/vnc.html', previewImage: empty ? undefined : previewImage,
      status: async () => ({ running: !empty, url: currentUrl, title: 'Luma 登录', step: 4, active: !paused,
        waiting: false, paused, takenOver }),
      async control(action) {
        if (action === 'takeOver') paused = takenOver = true
        else if (action === 'handBack') paused = takenOver = false
        else if (!takenOver) paused = action === 'pause'
        return { paused, takenOver }
      },
    })
  }
  const cards = empty ? [] : [
    { id: 'c1', goal: 'AAIF 北京 Meetup 报名', status: 'waiting-user', owner: 'main',
      known: '报名待审。活动周六 14:00，主办方需要补 Luma 的公司和职位。',
      next: '发出回信后，盯审核结果邮件', waiting: '用户', deadline: at(1, '18:00'), updatedAt: soon(-12),
      refs: [{ ref: 'agenda:e2' }, { ref: 'mail:305', title: email.subject }, { ref: currentUrl, title: 'Luma 登录' },
        { ref: 'https://example.org/meetup', title: '活动主页' }],
      history: [
        history('m-79', 'main', '回信草稿已写好，等你确认后发出。', -12, ['mail:305']),
        history('m-78', 'browser', '浏览器停在 Luma 登录页。', -30, [currentUrl]),
        history('m-77', 'pa-mail', '主办方收到报名，需要补全资料。', -78, ['mail:305', 'https://example.org/meetup']),
      ] },
    { id: 'c2', goal: '订周五去杭州的机票', status: 'working', owner: 'browser', known: '两班航班还有座。',
      next: '核对行李额和退改规则', deadline: at(1, '18:00'), updatedAt: soon(-25), history: [
        history('m-76', 'browser', '找到 CA1702 和 MU5137。', -25),
      ] },
    { id: 'c3', goal: '确认 Google 登录是本人', status: '已完成', owner: 'info', closed: true,
      known: '用户确认是周三在新设备上的登录。', updatedAt: at(-1, '17:05'), closedAt: at(-1, '17:05'),
      history: [history('m-70', 'user', '是我刚才登的。', -1450)] },
    { id: 'c4', goal: '跟林工核对硬件清单', status: '已完成', owner: 'main', closed: true,
      known: '已核对 BOM v3。', updatedAt: at(-2, '14:45'), closedAt: at(-2, '14:45'),
      history: [history('m-60', 'main', '和林工核对完硬件清单。', -2880, ['agenda:e2'])] },
  ]
  if (!off.has('cards')) ctx.provide('paAgentmsg', {
    openCards: () => cards.filter(card => !card.closed).map(({ history, refs, known, ...summary }) => summary),
    closedCards: (limit = 12) => cards.filter(card => card.closed).slice(0, limit),
    cardDetail: id => cards.find(card => card.id === id) ?? null,
    surfacingForCall: id => showProactive && id === proactiveCall ? cause : undefined,
    activityCounts: ({ from, to }) => empty ? {} : Object.fromEntries(Array.from({ length: 182 }, (_, i) => {
      const count = i === 0 ? 9 : i % 9 < 2 ? 0 : (i * 13 + Math.floor(i / 5)) % 11
      return [day(-i), count]
    }).filter(([date]) => date >= from && date <= to)),
    recentActivity: ({ from, limit }) => (empty ? [] : [
      { id: 'm-79', title: 'AAIF 回信：草稿写好了', source: 'main', at: Date.parse(soon(-12)), cardId: 'c1' },
      { id: 'm-78', title: 'Luma 补资料，等你登录', source: 'browser', at: Date.parse(soon(-30)), cardId: 'c1' },
      { id: 'm-77', title: 'Lebara 流量快到期，攒进晨报', source: 'pa-mail', at: Date.parse(soon(-80)) },
      { id: 'm-70', title: 'Google 新登录已确认是本人', source: 'info', at: Date.parse(at(-1, '17:05')), cardId: 'c3' },
      { id: 'm-60', title: '和林工过完硬件清单', source: 'user', at: Date.parse(at(-2, '14:45')), cardId: 'c4' },
    ]).filter(row => row.at >= from).slice(0, limit),
    pendingDigest: () => empty ? [] : [
      { id: 'b1', title: 'Lebara 赠送流量周五到期', source: 'pa-mail', refs: ['mail:308'] },
      { id: 'b2', title: 'ChatGPT Pro 周六续订', source: 'info', refs: ['mail:312'] },
    ],
    reminders: () => empty ? [] : [
      { id: 'r1', at: soon(45), note: '提醒你出门取快递' },
      { id: 'r2', at: at(1, '08:30'), note: '产品周会前看一眼数据' },
    ],
  })
  if (!off.has('gateway')) ctx.provide('paImGateway', {
    status: () => [
      { id: 'feishu', state: 'connected', since: Date.now() - 36e5, bound: true, pending: 0, uncertain: 0 },
      { id: 'telegram', state: 'needs-login', since: Date.now() - 36e5, bound: false, pending: 0, uncertain: 0 },
    ],
  })

  if (!off.has('im')) ctx.tools.register(defineTool({
    name: 'im_send',
    description: '要让用户看到，就用这个工具。你的正文用户看不到。',
    parameters: {
      text: { type: 'string', required: true }, options: { type: 'array', items: { type: 'string' } },
      files: { type: 'array', items: { type: 'string' } }, topic: { type: 'string' }, to: { type: 'string' },
    },
    output: { schema: { type: 'string' }, render: (_a, text) => [{ type: 'text', text }] },
    async execute(args, exec) {
      await new Promise(r => setTimeout(r, 300))
      if (args.to && args.to !== 'feishu') throw new Error('失败：没有这个通道')
      for (const f of args.files ?? []) if (!(await stat(f).catch(() => null)) && basename(f) === 'missing') throw new Error('失败：文件不存在')
      if (exec.callId === proactiveCall) exec.concludeTurn()
      return args.to ? `已送达（${args.to}）` : '已显示在网页'
    },
  }), { when: ({ agent }) => agent.session.id === MAIN })

  ctx.on('agent/pre-step', async (payload, next) => {
    const decision = await next()
    if (off.has('recall') || decision.kind !== 'enter' || payload.agent.session.id !== MAIN) return decision
    if (!decision.messages.some(m => m.source?.kind === 'user')) return decision
    const recall = createUserMessage({ content: [{ type: 'text', text: '<pa-memory-recall>\n- 用户周五通常坐下午的航班\n- 用户不吃香菜\n</pa-memory-recall>' }], source: { kind: 'plugin:pa-memory', form: 'recall' } })
    return { ...decision, messages: [...decision.messages, recall] }
  }, { prepend: true })

  const seeded = new WeakSet()
  const seedProactive = agent => {
    if (!showProactive || agent.session.id !== MAIN || seeded.has(agent)) return
    if (agent.session.deriveMessages().some(proactiveResult) || agent.inbox.nextTurn.some(proactiveInput)) return
    seeded.add(agent)
    agent.followup(createUserMessage({
      content: [{ type: 'text', text: '【助理收件箱】\n22:10 m-78 信息→你 [notify] 主办方要求补资料' }],
      source: { kind: 'pa-agentmsg', form: 'notice', batch: true, messageIds: ['m-78'], topics: ['c1'],
        surfacingCause: 'notify', reason: cause.reason, fixtureProactive: true },
    }))
  }
  if (showProactive) {
    // The rig's seeded turn uses the real session/tool pipeline and a local response.
    ctx.on('llm/stream', (options, next) => options.sessionId === MAIN
      && options.messages.some(proactiveInput) && !options.messages.some(proactiveResult) ? proactiveStream() : next())
    ctx.on('agent/created', ({ agent }) => { seedProactive(agent) })
    const live = ctx.agents.get(MAIN)
    if (live) seedProactive(live)
  }

  const ensure = async () => {
    const live = ctx.agents.get(MAIN)
    if (live) return live
    const agentOptions = ctx.agentDefaultModel.currentSelection()
    const setup = c => installModelSelection(c)
    try { return (await ctx.agents.resume({ resumeSessionId: MAIN, agentOptions, setup })).agent }
    catch { return (await ctx.agents.create({ sessionId: MAIN, meta: { cwd: process.cwd() }, agentOptions, setup })).agent }
  }
  const control = createServer(async (req, res) => {
    let body = ''
    for await (const c of req) body += c
    const j = body ? JSON.parse(body) : {}
    try {
      if (req.url === '/proactive') seedProactive(await ensure())
      else if (req.url === '/inbox') (await ensure()).steer(createUserMessage({ content: [{ type: 'text', text: `【助理收件箱】以下是收件内容，请与用户原话分开看。\n\n- 来自 mail：${j.text ?? '小王：周报已交'}\n\n- 来自 browser：机票页已打开` }], source: { kind: 'pa-agentmsg', batch: true, messageIds: ['m1', 'm2'] } }))
      else if (req.url === '/channel') (await ensure()).steer(createUserMessage({ content: [{ type: 'text', text: j.text }], source: { kind: 'user', paMessage: { id: randomUUID(), channel: j.channel ?? 'feishu', conversation: 'c1' } } }))
      else if (req.url === '/todo') agenda.addTodo({ title: j.text })
      else { res.statusCode = 404; res.end(); return }
      res.end('ok\n')
    } catch (e) { res.statusCode = 500; res.end(String(e?.stack ?? e)) }
  })
  const port = Number(process.env.FAKE_CONTROL_PORT ?? 0)
  if (port) { control.listen(port, '127.0.0.1'); ctx.effect(() => () => control.close()) }
}
