import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
interface Request { agent: string; method?: 'steer' | 'followup'; text: string; event: unknown; m: unknown; a: unknown }
interface Args { draft: string; ms: number; text: string; options?: string[]; topic?: string }
interface Execution { signal?: AbortSignal; agent: Agent }
import { appendFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { defineTool } from '@deepseek-ai/dsh-tools'
export const name = 'vert'
export const inject = ['tools', 'agents', 'paAgentmsg', 'compaction', 'sessions']
const LOG = process.env.VERT_LOG
const log = (o: object) => appendFileSync(LOG, JSON.stringify({ at: Date.now(), ...o }) + '\n')
const tx = (c: readonly { text?: string }[]) => (c ?? []).map((b) => b.text ?? '').join('')
export function apply(ctx: Context) {
  const tool = (n: string, params: Record<string, object>, fn: (args: Args, exec: Execution) => string | Promise<string>) => ctx.tools.register(defineTool({ name: n, description: n, parameters: params, output: { schema: { type: 'string' }, render: (_a: unknown, v: string) => [{ type: 'text', text: v }] }, async execute(a: Args, e: Execution) { log({ ev: 'tool', n, a }); return fn(a, e) } }))
  const q = { q: { type: 'string', required: true, description: 'q' } }
  tool('mem_lookup', q, () => '老王：老朋友，常约饭'); tool('cal_lookup', q, () => '周四下午有空')
  tool('send_mail', { draft: { type: 'string', required: true, description: 'd' } }, (a: Args) => `已发送 ${a.draft}`)
  tool('slow_work', { ms: { type: 'number', required: true, description: 'ms' } }, async (a: Args, e: Execution) => { const t = Date.now(); while (Date.now() - t < a.ms && !e.signal?.aborted) await new Promise(r => setTimeout(r, 20)); return '查完了' })
  ctx.on('agent/pre-step', async (p, next) => { const d = await next(); log({ ev: 'pre-step', agent: String(p.agent.id), turn: p.turn, step: p.step, claimed: p.messages.map((m) => m.source), out: d.kind === 'enter' ? d.messages.map((m) => [m.source, tx(m.content)]) : d.kind }); return d })
  ctx.on('session/event', (s, e) => { if (['turn/start', 'turn/end', 'compaction/end', 'compaction/start'].includes(e.type)) log({ ev: e.type, agent: String(s.id), data: e.data }); if (e.type === 'assistant/message') log({ ev: 'assistant', agent: String(s.id), text: tx(e.data.message?.content) }) })
  ctx.on('agent/status', (p) => log({ ev: 'status', agent: String(p.agent.id), status: p.status }))
  ctx.on('agent/inbox/discarded', (p) => log({ ev: 'discarded', agent: String(p.agent.id), src: p.message.source }))
  const A = (id: string) => ctx.agents.get(id)
  const view = (a: Agent) => a && ({ status: a.status, inbox: a.inbox.nextTurn.length + a.inbox.nextStep.length, nodes: a.session.surface.nodes.length, msgs: a.session.deriveMessages().map((m) => [m.role, tx(m.content).slice(0, 9000)]) })
  const ops: Record<string, (x: Request) => unknown> = {
    publish: (x) => ctx.paAgentmsg.publish(x.event), user: (x) => ctx.paAgentmsg.userMessage(x.m), action: (x) => ctx.paAgentmsg.userAction(x.a),
    state: (x) => view(A(x.agent)), cancel: (x) => { A(x.agent).cancel({ kind: 'user' }); return 1 }, idle: (x) => A(x.agent).whenIdle(),
    follow: async (x) => { const { createUserMessage } = await import('@deepseek-ai/dsh-llm'); A(x.agent)[x.method ?? 'followup'](createUserMessage({ content: [{ type: 'text', text: x.text }], source: { kind: 'user' } })); return 1 },
    compact: async (x) => { const r = await ctx.compaction.compactNow(A(x.agent), new AbortController().signal); return r?.shadowedSeqs.length },
  }
  if (process.env.VERT_GW) { // stand-in channel gateway: same shape as pa-imgateway's im_send
    let replyTo: string | undefined
    ctx.provide('paImGateway', {})
    ctx.on('session/event', (s, e) => { if (String(s.id) !== 'pa-main') return; if (e.type === 'turn/start') replyTo = undefined; if (e.type === 'user/message') { const x = e.data.source; const id = x.paMessage?.id ?? (x.kind === 'pa-agentmsg' ? x.replyTo : undefined); if (id) replyTo = id } })
    tool('im_send', { text: { type: 'string', required: true, description: 't' }, options: { type: 'array', items: { type: 'string' }, description: 'o' }, topic: { type: 'string', description: 'topic' } }, async (a: Args, e: Execution) => {
      const r = await ctx.paAgentmsg.imSend({ session: String(e.agent.session.id), text: a.text, options: a.options, topic: a.topic }); log({ ev: 'im', a, r, replyTo }); return r.error ?? '已送达（feishu）' })
    const voice = ctx.paAgentmsg.setUserRecipient({ id: 'voice', priority: 100, async deliver(d: { key: string }) { if (!d.key.startsWith('said:')) return { delivered: false, reason: 'no-call' }; log({ ev: 'voice', d }); return { delivered: true, channel: 'voice' } } })
    ctx.effect(() => voice)
  }
  let sink: { message(input: unknown): unknown; action(input: unknown): unknown; state(input: {status: string}): void }
  if (process.env.VERT_REALGW) ctx.inject(['paImGateway'], (c: Context) => { const un = c.paImGateway.register({ id: 'feishu', capabilities: { markdown: true, buttons: true, edit: true, typing: true, threads: false, inbound: ['text'], outbound: ['text'], maxTextLength: 4000, proactive: { mode: 'always' } },
    async start(x: typeof sink) { sink = x; x.state({ status: 'connected' }) }, async stop() {}, async send(m: unknown) { log({ ev: 'gwsend', m }); return { ok: true, messageIds: ['om' + Date.now() + Math.random()] } } }); c.effect(() => un) })
  const ops2: Record<string, (x: Request) => unknown> = { page: () => ({ cards: ctx.paAgentmsg.openCards(), reminders: ctx.paAgentmsg.reminders() }), watchpage: () => { ctx.effect(() => ctx.paAgentmsg.onChange(() => log({ ev: 'pagechange' }))); return 1 }, inbound: (x) => sink.message(x.m), press: (x) => sink.action(x.a) }
  const off = process.env.VERT_REALGW ? () => {} : ctx.paAgentmsg.setUserRecipient({ id: 'vert', ...(process.env.VERT_GW ? {} : { relayChannels: ['feishu'] }), async deliver(d: { key: string }) { log({ ev: 'deliver', d }); return { delivered: true, channel: 'feishu' } } })
  ctx.effect(() => {
    const srv = createServer(async (req, res) => { let raw = ''; for await (const c of req) raw += c; const x = JSON.parse(raw); try { res.end(JSON.stringify(await (ops[x.op] ?? ops2[x.op])(x) ?? null)) } catch (e) { res.end(JSON.stringify({ error: e instanceof Error ? e.stack : String(e) })) } })
    srv.listen(Number(process.env.VERT_PORT), '127.0.0.1', () => log({ ev: 'ready' }))
    return () => { off(); srv.close(); srv.closeAllConnections() }
  }, 'vert')
}
