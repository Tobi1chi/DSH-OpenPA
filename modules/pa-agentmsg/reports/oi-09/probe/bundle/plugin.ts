import type { Context } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
type Handle = Awaited<ReturnType<Context['agents']['create']>>
interface Request { agent: string; method: 'steer' | 'followup'; text: string; keepInbox?: boolean; id: string }
import { appendFileSync } from 'node:fs'
import { createServer } from 'node:http'
import { defineTool } from '@deepseek-ai/dsh-tools'
import { createUserMessage } from '@deepseek-ai/dsh-llm'
import { installModelSelection } from '@deepseek-ai/dsh-agent'
export const name = 'oi09'
export const inject = ['tools', 'agents', 'systemPrompt', 'agentDefaultModel', 'sessions', 'compaction']
const shared = globalThis as typeof globalThis & { __oi09?: Map<string, string> }
shared.__oi09 ??= new Map()
const overrides: Map<string, string> = shared.__oi09
const LOG = process.env.OI09_LOG
const log = (o: object) => appendFileSync(LOG, JSON.stringify({ at: Date.now(), ...o }) + '\n')
const tx = (c: readonly { text?: string }[]) => (c ?? []).map((b) => b.text ?? '').join('')
export function apply(ctx: Context) {
  ctx.tools.register(defineTool({
    name: 'probe_wait', description: 'wait', parameters: { ms: { type: 'number', required: true, description: 'ms' } },
    output: { schema: { type: 'string' }, render: (_a: unknown, v: string) => [{ type: 'text', text: v }] },
    async execute(a: { ms: number }, exec: { signal?: AbortSignal }) {
      const t0 = Date.now()
      while (Date.now() - t0 < a.ms && !exec.signal?.aborted) await new Promise(r => setTimeout(r, 10))
      return exec.signal?.aborted ? 'aborted' : 'waited'
    },
  }))
  for (const e of ['inserted', 'claimed', 'discarded']) ctx.on('agent/inbox/' + e, (p) => log({ ev: 'inbox/' + e, agent: String(p.agent.id), text: tx(p.message.content), src: p.message.source, id: p.message.id, turn: p.turn }))
  ctx.on('agent/status', (p) => log({ ev: 'status', agent: String(p.agent.id), status: p.status }))
  ctx.on('agent/pre-step', (p, next) => { log({ ev: 'pre-step', agent: String(p.agent.id), turn: p.turn, step: p.step, texts: p.messages.map((m) => tx(m.content)) }); return next() })
  ctx.on('session/event', (s, e) => {
    if (['turn/start', 'turn/end', 'compaction/start', 'compaction/end', 'compaction/summary'].includes(e.type)) log({ ev: e.type, agent: String(s.id), data: e.type === 'compaction/summary' ? { provider: e.data.provider, shadowed: e.data.shadowedSeqs.length } : e.data })
    if (e.type === 'user/message') log({ ev: 'user/message', agent: String(s.id), text: tx(e.data.content).slice(0, 300), src: e.data.source })
    if (e.type === 'assistant/message') log({ ev: 'assistant/message', agent: String(s.id), turn: e.data.turn, step: e.data.step })
  })
  const handles = new Map<string, Handle>()
  const ensure = async (id: string) => {
    if (handles.has(id)) return handles.get(id)
    const agentOptions = { ...ctx.agentDefaultModel.currentSelection() }
    const setup = (c: Context, a: Agent) => { a.model.select(agentOptions); installModelSelection(c); c.tools.restrict({ allow: ['probe_wait'] }) }
    let h: Handle, how = 'resume'
    try { h = await ctx.agents.resume({ resumeSessionId: id, agentOptions, setup }) }
    catch { how = 'create'; h = await ctx.agents.create({ sessionId: id, meta: { cwd: process.cwd() }, agentOptions, setup }) }
    handles.set(id, h)
    log({ ev: 'ensure', agent: id, how, pending: pend(h.agent) })
    return h
  }
  const pend = (a: Agent) => ({ nextTurn: a.inbox.nextTurn.map((m) => ({ t: tx(m.content), src: m.source })), nextStep: a.inbox.nextStep.map((m) => ({ t: tx(m.content), src: m.source })) })
  const ops: Record<string, (q: Request) => unknown> = {
    ensure: async q => { const h = await ensure(q.agent); return pend(h.agent) },
    send: async q => { const h = await ensure(q.agent); const at = Date.now(); h.agent[q.method](createUserMessage({ content: [{ type: 'text', text: q.text }], source: { kind: 'pa-agentmsg', deliveryId: q.id ?? 'd-' + Math.random().toString(36).slice(2) } })); return { at, status: h.agent.status } },
    cancel: async q => { const h = await ensure(q.agent); h.agent.cancel({ kind: 'user' }, { keepInbox: !!q.keepInbox }); return pend(h.agent) },
    state: async q => { const h = await ensure(q.agent); return { status: h.agent.status, ...pend(h.agent), surface: h.agent.session.surface.nodes.length, seq: h.agent.session.seq, text: h.agent.session.deriveMessages?.()?.map((m) => [m.role, tx(m.content).slice(0, 400)]) } },
    idle: async q => { const h = await ensure(q.agent); await h.agent.whenIdle(); return 'idle' },
    dispose: async q => { const h = handles.get(q.agent); const before = pend(h.agent); await h.dispose(); handles.delete(q.agent); return before },
    newctx: async q => { const h = await ensure(q.agent); overrides.set(q.agent, q.text); const t = Date.now(); try { const r = await ctx.compaction.compactNow(h.agent, new AbortController().signal); return { ms: Date.now() - t, r: r && { shadowed: r.shadowedSeqs.length, tokens: r.shadowedTokenCount } } } catch (e) { return { err: e.message, code: e.code, cause: String(e.cause?.message ?? '') } } finally { overrides.delete(q.agent) } },
    compact: async q => { const h = await ensure(q.agent); const r = await ctx.compaction.compactNow(h.agent, new AbortController().signal); return r && { shadowed: r.shadowedSeqs.length } },
    boom: async () => { process.kill(process.pid, 'SIGKILL') },
  }
  ctx.effect(() => {
    const srv = createServer(async (req, res) => {
      let raw = ''; for await (const c of req) raw += c
      const q = JSON.parse(raw)
      try { res.end(JSON.stringify(await ops[q.op](q) ?? null)) } catch (e) { res.end(JSON.stringify({ error: e.message })) }
    })
    void (async () => { await ctx.get('loader')?.await(); srv.listen(Number(process.env.OI09_PORT), '127.0.0.1', () => log({ ev: 'ready' })) })()
    return () => { log({ ev: 'effect-dispose' }); srv.close(); srv.closeAllConnections() }
  }, 'oi09')
}
