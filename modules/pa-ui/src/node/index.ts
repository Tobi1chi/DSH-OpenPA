/** PA 网页接口，沿用 DSH 网页的登录校验。 */
import { mkdir } from 'node:fs/promises'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type {} from '@deepseek-ai/cordis-plugin-loader'
import type {} from '@deepseek-ai/dsh-host-webserver'
import { dateOf, daysBetween, isDate } from '../shared/time.ts'
import type { Identity } from '../shared/identity.ts'
import type { Action, Bootstrap } from '../shared/types.ts'
import { avatars } from './avatar.ts'
import { applyAction, readAgendaDays, readDay, type Services } from './day.ts'
import { installIdentity, preferenceFields, readPreferences } from './identity.ts'
import { installExtensionSkill } from './skill.ts'
import { installBrowser, type BrowserRemote, type BrowserService } from './browser.ts'
import { readCardMail, readCardSource, readSenseSources, resolveCardRefs, sourceLabelMap, type MailSource, type SenseSource } from './cardReferences.ts'
import { mutateRemoteConfig, readRemoteSnapshot, type PaRemoteServiceLike } from './remote.ts'
import { defaultVoiceDataDir, mutateVoiceHotword, readVoiceSnapshot, type PaVoiceService } from './voice.ts'

export const name = 'pa-ui'
export const inject = ['webServer', 'connection']

export const Config = z.object({
  mainSessionId: z.string().default('pa-main'),
  dataDir: z.string(),
  timeZone: z.string(),
  browserProxyTarget: z.string(),
  ...preferenceFields,
})
export type Config = ReturnType<typeof Config>

const MAX_BODY = 64 * 1024

function json(res: ServerResponse, status: number, payload: unknown): void {
  res.statusCode = status
  res.setHeader('content-type', 'application/json; charset=utf-8')
  res.setHeader('cache-control', 'no-store')
  res.end(JSON.stringify(payload))
}

async function body(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = []
  let size = 0
  for await (const chunk of req as AsyncIterable<Buffer>) {
    size += chunk.byteLength
    if (size > MAX_BODY) throw new Error('内容太长')
    chunks.push(chunk)
  }
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

export async function apply(ctx: Context, config: Config): Promise<void> {
  const dataDir = config.dataDir ?? process.env.PA_DATA_DIR ?? join(process.env.DSH_HOME ?? join(homedir(), '.dsh'), 'pa')
  const cwd = resolve(dataDir, 'workspace')
  const sessionId = config.mainSessionId ?? 'pa-main'
  const avatar = await avatars(resolve(dataDir))
  const identity = (): Identity => ({ ...readPreferences(config), avatars: { ...avatar.files } })
  installIdentity(ctx, config, sessionId)
  installExtensionSkill(ctx)
  const jobs = () => ctx.get('paJobs') as { nextDigestAt?(): string; onChange?(cb: () => void): () => void } | undefined
  const services: Services = {
    agenda: () => ctx.get('paAgenda') as never,
    bus: () => ctx.get('paAgentmsg') as never,
    gateway: () => ctx.get('paImGateway') as never,
    mail: () => ctx.get('paMailSource') as MailSource | undefined,
    sense: () => ctx.get('paSense') as SenseSource | undefined,
    nextDigestAt: () => jobs()?.nextDigestAt?.(),
  }
  const timeZone = () => services.agenda()?.timeZone ?? config.timeZone ?? process.env.TZ ?? Intl.DateTimeFormat().resolvedOptions().timeZone

  /** 沿用 DSH 的 Host/Origin 检查和登录校验。 */
  const authenticate = (req: IncomingMessage) => {
    const connection = Reflect.get(ctx, 'connection') as { requestRejection(r: IncomingMessage): 401 | 403 | undefined }
    return connection.requestRejection(req)
  }
  const rejected = (req: IncomingMessage, res: ServerResponse): boolean => {
    const status = authenticate(req)
    if (status === undefined) return false
    res.statusCode = status
    res.end()
    return true
  }
  const route = (path: string, methods: string, handler: (req: IncomingMessage, res: ServerResponse) => void | Promise<void>) => {
    ctx.effect(() => ctx.webServer.register({
      kind: 'exact', path,
      handler: async (req, res) => {
        if (rejected(req, res)) return
        if (!methods.split(', ').includes(req.method ?? '')) { res.statusCode = 405; res.setHeader('allow', methods); res.end(); return }
        try { await handler(req, res) }
        catch (error) {
          ctx.get('logger')?.('pa-ui').warn(error)
          if (!res.headersSent) json(res, 400, { error: error instanceof Error ? error.message : String(error) })
        }
      },
    }), `pa-ui: ${path}`)
  }

  installBrowser(ctx, {
    browser: () => ctx.get('paBrowser') as BrowserService | undefined,
    remote: () => ctx.get('paRemote') as BrowserRemote | undefined,
    target: config.browserProxyTarget, agentName: () => identity().agentName, authenticate, body, json,
  })

  route('/pa-ui/bootstrap', 'GET', async (_req, res) => {
    await mkdir(cwd, { recursive: true })
    const sourceLabels = sourceLabelMap(await readSenseSources(services.sense?.()))
    json(res, 200, { sessionId, cwd, timeZone: timeZone(), identity: identity(), sourceLabels } satisfies Bootstrap)
  })

  route('/pa-ui/avatar', 'GET, POST, DELETE', (req, res) => avatar.handle(req, res, notifyIdentity))

  route('/pa-ui/day', 'GET', async (req, res) => {
    const date = new URL(req.url ?? '/', 'http://x').searchParams.get('date') ?? ''
    const zone = timeZone()
    const sources = await readSenseSources(services.sense?.())
    json(res, 200, readDay(services, isDate(date) ? date : dateOf(Date.now(), zone), zone, Date.now(), sources))
  })

  route('/pa-ui/action', 'POST', async (req, res) => {
    if (!req.headers['content-type']?.startsWith('application/json')) { json(res, 415, { error: '需要 application/json' }); return }
    const agenda = services.agenda()
    if (!agenda) { json(res, 503, { error: '日程服务还没装好' }); return }
    json(res, 200, { ok: true, result: applyAction(agenda, await body(req) as Action) ?? null })
    notify()
  })

  const readCard = (id: string) => {
    const bus = services.bus()
    return bus?.cardDetail?.(id) ?? bus?.openCards?.().find(card => card.id === id)
      ?? bus?.closedCards?.().find(card => card.id === id)
  }

  route('/pa-ui/card', 'GET', (req, res) => {
    const id = new URL(req.url ?? '/', 'http://x').searchParams.get('id') ?? ''
    const card = readCard(id)
    if (!card) return json(res, 404, { error: '没有找到这件事' })
    json(res, 200, resolveCardRefs(card, services.agenda(), timeZone()))
  })

  route('/pa-ui/model-roles', 'GET', (_req, res) => {
    json(res, 200, services.bus()?.modelRoles?.() ?? [])
  })

  const voiceDataDir = defaultVoiceDataDir()
  route('/pa-ui/voice', 'GET', (_req, res) => {
    const voice = ctx.get('paVoice') as PaVoiceService | undefined
    json(res, 200, readVoiceSnapshot(voiceDataDir, voice))
  })
  route('/pa-ui/voice/launch', 'POST', (req, res) => {
    if (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin') {
      return json(res, 403, { error: '请从 PA 网页打开语音' })
    }
    if (!req.headers['content-type']?.startsWith('application/json')) {
      return json(res, 415, { error: '需要 application/json' })
    }
    const voice = ctx.get('paVoice') as PaVoiceService | undefined
    const url = voice?.startWebCall?.()
    if (!url) return json(res, 409, { error: '语音服务暂不可用或已有通话，请稍后再试' })
    json(res, 200, { url })
  })
  route('/pa-ui/voice/hotwords', 'POST', async (req, res) => {
    if (!req.headers['content-type']?.startsWith('application/json')) { json(res, 415, { error: '需要 application/json' }); return }
    const payload = await body(req) as { action?: unknown; word?: unknown }
    json(res, 200, await mutateVoiceHotword(voiceDataDir, payload))
  })

  const remoteDataDir = resolve(dataDir, 'pa-remote')
  const remoteService = () => ctx.get('paRemote') as PaRemoteServiceLike | undefined
  route('/pa-ui/remote', 'GET', async (_req, res) => {
    json(res, 200, await readRemoteSnapshot(remoteDataDir, remoteService()))
  })
  route('/pa-ui/remote/config', 'POST', async (req, res) => {
    if (!req.headers['content-type']?.startsWith('application/json')) { json(res, 415, { error: '需要 application/json' }); return }
    const payload = await body(req) as Record<string, unknown>
    json(res, 200, await mutateRemoteConfig(remoteDataDir, payload, remoteService()))
  })
  route('/pa-ui/remote/pair', 'POST', async (req, res) => {
    const svc = remoteService()
    if (!svc) return json(res, 503, { error: '未加载 pa-remote 插件' })
    const payload = req.headers['content-type']?.startsWith('application/json')
      ? await body(req) as { lanUrl?: unknown }
      : {}
    json(res, 200, await svc.createPairSession({ lanUrl: typeof payload.lanUrl === 'string' ? payload.lanUrl : undefined }))
  })
  route('/pa-ui/remote/devices/revoke', 'POST', async (req, res) => {
    if (!req.headers['content-type']?.startsWith('application/json')) { json(res, 415, { error: '需要 application/json' }); return }
    const svc = remoteService()
    if (!svc) return json(res, 503, { error: '未加载 pa-remote 插件' })
    const payload = await body(req) as { deviceId?: unknown }
    if (typeof payload.deviceId !== 'string' || !payload.deviceId.trim()) return json(res, 400, { error: '缺少 deviceId' })
    json(res, 200, await svc.revokeDevice(payload.deviceId.trim()))
  })
  route('/pa-ui/remote/browser/lease', 'DELETE', async (req, res) => {
    const svc = remoteService()
    if (!svc) return json(res, 503, { error: '未加载 pa-remote 插件' })
    const payload = req.headers['content-type']?.startsWith('application/json')
      ? await body(req) as { leaseToken?: unknown; taskId?: unknown; reason?: unknown }
      : {}
    json(res, 200, await svc.revokeBrowserLease({
      leaseToken: typeof payload.leaseToken === 'string' ? payload.leaseToken : undefined,
      taskId: typeof payload.taskId === 'string' ? payload.taskId : undefined,
      reason: typeof payload.reason === 'string' ? payload.reason : 'desktop-revoked',
    }))
  })
  route('/pa-ui/remote/rtc/offer', 'POST', async (req, res) => {
    if (!req.headers['content-type']?.startsWith('application/json')) { json(res, 415, { error: '需要 application/json' }); return }
    const svc = remoteService()
    if (!svc?.rtcOffer) return json(res, 503, { error: 'pa-remote WebRTC 服务暂不可用' })
    const payload = await body(req) as Record<string, unknown>
    if (typeof payload.sdp !== 'string' || !payload.sdp.trim()) return json(res, 400, { error: '缺少 SDP offer' })
    json(res, 200, await svc.rtcOffer({
      sessionId: typeof payload.sessionId === 'string' ? payload.sessionId : undefined,
      deviceId: typeof payload.deviceId === 'string' ? payload.deviceId : 'web-desktop',
      kind: typeof payload.kind === 'string' ? payload.kind : 'probe',
      sdp: payload.sdp,
      taskId: typeof payload.taskId === 'string' ? payload.taskId : undefined,
      windowId: typeof payload.windowId === 'string' ? payload.windowId : undefined,
      resumeToken: typeof payload.resumeToken === 'string' ? payload.resumeToken : undefined,
    }))
  })
  route('/pa-ui/remote/rtc/ice', 'POST', async (req, res) => {
    if (!req.headers['content-type']?.startsWith('application/json')) { json(res, 415, { error: '需要 application/json' }); return }
    const svc = remoteService()
    if (!svc?.rtcIce) return json(res, 503, { error: 'pa-remote WebRTC 服务暂不可用' })
    const payload = await body(req) as Record<string, unknown>
    if (typeof payload.sessionId !== 'string' || typeof payload.candidate !== 'string') return json(res, 400, { error: '缺少 sessionId 或 candidate' })
    json(res, 200, await svc.rtcIce({
      sessionId: payload.sessionId,
      candidate: payload.candidate,
      sdpMid: typeof payload.sdpMid === 'string' ? payload.sdpMid : undefined,
      sdpMLineIndex: typeof payload.sdpMLineIndex === 'number' ? payload.sdpMLineIndex : undefined,
    }))
  })
  route('/pa-ui/remote/rtc/session', 'DELETE', async (req, res) => {
    const svc = remoteService()
    if (!svc?.rtcClose) return json(res, 503, { error: 'pa-remote WebRTC 服务暂不可用' })
    const payload = req.headers['content-type']?.startsWith('application/json') ? await body(req) as { sessionId?: unknown } : {}
    if (typeof payload.sessionId !== 'string' || !payload.sessionId.trim()) return json(res, 400, { error: '缺少 sessionId' })
    json(res, 200, await svc.rtcClose(payload.sessionId.trim()))
  })

  route('/pa-ui/surfacing', 'GET', (req, res) => {
    const callId = new URL(req.url ?? '/', 'http://x').searchParams.get('call') ?? ''
    const record = services.bus()?.surfacingForCall?.(callId)
    json(res, 200, record ? { cause: record.cause, reason: record.reason, causeMessageId: record.causeMessageId } : null)
  })

  route('/pa-ui/card-mail', 'GET', (req, res) => {
    const params = new URL(req.url ?? '/', 'http://x').searchParams
    const mail = services.mail?.()
    const card = readCard(params.get('card') ?? '')
    const offset = Math.max(0, Math.trunc(Number(params.get('offset')) || 0))
    let contents: ReturnType<typeof readCardMail> = undefined
    try { contents = mail && readCardMail(mail, card, params.get('ref') ?? '', offset, params.get('message') ?? undefined) }
    catch { /* The source may have removed the archived message. */ }
    if (!contents?.length) return json(res, 404, { error: '没有找到这封邮件' })
    json(res, 200, contents)
  })

  route('/pa-ui/card-source', 'GET', async (req, res) => {
    const params = new URL(req.url ?? '/', 'http://x').searchParams
    const sense = services.sense?.()
    const card = readCard(params.get('card') ?? '')
    let contents: Awaited<ReturnType<typeof readCardSource>> = undefined
    try { contents = sense && await readCardSource(sense, card, params.get('ref') ?? '') }
    catch { /* The source may be unavailable or the item removed. */ }
    if (!contents?.length) return json(res, 404, { error: '没有找到这条来源记录' })
    json(res, 200, contents)
  })

  route('/pa-ui/agenda', 'GET', (req, res) => {
    const params = new URL(req.url ?? '/', 'http://x').searchParams
    const from = params.get('from') ?? ''
    const to = params.get('to') ?? ''
    const count = daysBetween(from, to) + 1
    if (!isDate(from) || !isDate(to) || !(count >= 1 && count <= 42))
      throw new Error('日期范围无效')
    json(res, 200, readAgendaDays(services, from, count, timeZone()))
  })

  // 页面的变化通知：日程有变就推一下，页面收到后重新读。
  const streams = new Set<ServerResponse>()
  const sendIdentity = (res: ServerResponse, current: Identity) => {
    res.write(`event: identity\ndata: ${JSON.stringify(current)}\n\n`)
  }
  const notifyIdentity = () => {
    const current = identity()
    for (const res of streams) sendIdentity(res, current)
  }
  ctx.on('loader/volatile-update', notifyIdentity)
  ctx.provide('paMobileIdentity', {
    read: () => ({
      name: identity().agentName,
      avatarUrl: avatar.files.idle ? avatar.files.idle.replace('/pa-ui/avatar', '/pa-app/mobile/avatar') : null,
    }),
    rename: async (agentName: string) => {
      const loader = ctx.get('loader')
      const entryId = loader?.locate(ctx.fiber)
      if (!loader || !entryId) throw new Error('无法保存助理名称')
      const previous = loader.resolve(entryId).options.config as Record<string, unknown> | undefined
      await loader.update(entryId, { config: { ...previous, agentName } })
    },
    avatar: () => avatar.read('idle'),
    upload: async (bytes: Buffer) => {
      await avatar.upload('idle', bytes)
      notifyIdentity()
    },
  })
  let pending: NodeJS.Timeout | undefined
  const notify = () => {
    pending ??= setTimeout(() => {
      pending = undefined
      for (const res of streams) res.write('event: change\ndata: {}\n\n')
    }, 30)
  }
  route('/pa-ui/events', 'GET', (_req, res) => {
    res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-store', 'x-accel-buffering': 'no' })
    res.write('retry: 3000\n\n')
    streams.add(res)
    sendIdentity(res, identity())
    const beat = setInterval(() => res.write(': beat\n\n'), 25_000)
    res.on('close', () => { clearInterval(beat); streams.delete(res) })
  })

  const watched = new Map<string, { service: unknown; off: (() => void) | undefined }>()
  const watchers = { paAgenda: services.agenda, paAgentmsg: services.bus, paImGateway: services.gateway, paJobs: jobs }
  const watch = (key: keyof typeof watchers) => {
    const service = watchers[key]()
    if (watched.get(key)?.service === service) return
    watched.get(key)?.off?.()
    watched.set(key, { service, off: service?.onChange?.(notify) })
    notify()
  }
  ctx.on('internal/service', (key: string) => {
    if (key === 'paAgenda' || key === 'paAgentmsg' || key === 'paImGateway' || key === 'paJobs') watch(key)
    else if (key === 'paSense') notify()
  })
  for (const key of Object.keys(watchers) as (keyof typeof watchers)[]) watch(key)
  ctx.effect(() => () => {
    for (const { off } of watched.values()) off?.()
    clearTimeout(pending)
    for (const res of streams) res.end()
    streams.clear()
  }, 'pa-ui: streams')
}
