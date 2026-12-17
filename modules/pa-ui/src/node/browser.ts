import { randomUUID } from 'node:crypto'
import type { IncomingMessage, ServerResponse } from 'node:http'
import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-host-webserver'
import { WebSocket, WebSocketServer, type RawData } from 'ws'
import type { BrowserAction, BrowserStatus } from '../shared/types.ts'
import { browserPage, browserScript } from './browser-page.ts'
import { viewOnlyRfb } from './rfb.ts'

export interface BrowserService {
  viewUrl: string
  previewImage?: string
  status(): Promise<BrowserStatus>
  control(action: BrowserAction): Promise<{ paused: boolean; takenOver: boolean }>
}

export interface BrowserRemote {
  authenticates(deviceId: string, token: string): boolean
  reserveBrowserTakeover(deviceId: string, noiseSessionId: string, leaseToken: string): boolean
  armBrowserTakeover(leaseToken: string): void
  hasBrowserTakeover(leaseToken: string): Promise<boolean>
  releaseBrowserTakeover(leaseToken: string): Promise<void>
}

const path = '/pa-ui/browser'
const wsPath = path + '/websockify'
const methods = new Set(['pause', 'resume', 'takeOver', 'handBack'])
const bytes = (data: RawData): Buffer => Buffer.isBuffer(data) ? data : Array.isArray(data) ? Buffer.concat(data) : Buffer.from(data)

export function proxyOrigin(viewUrl: string): URL {
  const url = new URL(viewUrl)
  if (url.protocol !== 'http:' && url.protocol !== 'https:') throw new Error('noVNC 地址需要使用 HTTP 或 HTTPS')
  return new URL(url.origin)
}

export function installBrowser(ctx: Context, options: {
  browser(): BrowserService | undefined
  remote?(): BrowserRemote | undefined
  target?: string
  agentName(): string
  authenticate(req: IncomingMessage): number | undefined
  body(req: IncomingMessage): Promise<unknown>
  json(res: ServerResponse, status: number, data: unknown): void
}) {
  const { browser, authenticate, json } = options
  const upstream = (service: BrowserService) => proxyOrigin(options.target || service.viewUrl)
  const ws = new WebSocketServer({ noServer: true, maxPayload: 1024 * 1024 })
  type Control = {
    token: string; service: BrowserService; socket?: WebSocket; timer?: NodeJS.Timeout
    remote?: { service: BrowserRemote; deviceId: string; sessionId: string }
    reconciling?: Promise<void>
    releasing?: ReturnType<BrowserService['control']>
  }
  let control: Control | undefined

  const handBack = (lease: Control) => {
    if (lease !== control) return Promise.resolve({ paused: false, takenOver: false })
    if (lease.releasing) return lease.releasing
    lease.socket?.terminate()
    lease.releasing = (async () => {
      await lease.remote?.service.releaseBrowserTakeover(lease.token)
      const result = await lease.service.control('handBack')
      clearInterval(lease.timer)
      control = undefined
      return result
    })().finally(() => { lease.releasing = undefined })
    return lease.releasing
  }

  const expire = (lease: Control) => { void handBack(lease).catch(() => {}) }
  const reconcile = (lease: Control): Promise<void> => {
    if (!lease.remote || !lease.timer || lease !== control) return Promise.resolve()
    const remote = lease.remote.service
    lease.reconciling ??= (async () => {
      if (!await remote.hasBrowserTakeover(lease.token)) await handBack(lease)
    })().finally(() => { lease.reconciling = undefined })
    return lease.reconciling
  }
  const files = (res: ServerResponse, service: BrowserService, pathname: string) => {
    if (!pathname.startsWith(path + '/assets/')) return json(res, 404, { error: '页面不存在' })
    const name = pathname.slice(path.length + '/assets/'.length)
    if (!/^(?:core|vendor)\/[\w./-]+\.m?js$/.test(name) || name.split('/').includes('..')) return json(res, 404, { error: '页面不存在' })
    const url = new URL('/' + name, upstream(service))
    return fetch(url, { redirect: 'error', signal: AbortSignal.timeout(5000) }).then(async response => {
      if (!response.ok) return json(res, 502, { error: '读不到 noVNC 资源' })
      res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
      res.end(Buffer.from(await response.arrayBuffer()))
    }, () => json(res, 502, { error: '连不上 noVNC' }))
  }

  ctx.effect(() => {
    const http = ctx.webServer.register({
      kind: 'prefix', path,
      async handler(req, res) {
        const url = new URL(req.url ?? '/', 'http://local')
        const isControl = url.pathname === path + '/control' && req.method === 'POST'
        const deviceId = isControl ? req.headers['x-pa-remote-device'] : undefined
        let mobile: Control['remote']
        if (deviceId !== undefined) {
          const remote = options.remote?.()
          const sessionId = req.headers['x-pa-remote-session']
          const bearer = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? '')?.[1]
          if (!remote || typeof deviceId !== 'string' || typeof sessionId !== 'string' || !sessionId ||
              !bearer || !remote.authenticates(deviceId, bearer)) return json(res, 401, {})
          mobile = { service: remote, deviceId, sessionId }
        }
        const rejected = mobile ? undefined : authenticate(req)
        if (rejected) { res.statusCode = rejected; res.end(); return }
        const service = browser()
        if (!service) return json(res, 404, { error: '浏览器还没接上' })
        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader('Cache-Control', 'no-store')
        res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
        if (isControl) {
          if (!req.headers['content-type']?.startsWith('application/json')) return json(res, 415, { error: '需要 application/json' })
          const { action, token } = await options.body(req) as { action: BrowserAction; token?: string }
          if (!methods.has(action)) return json(res, 400, { error: '不认识的操作' })
          if (action === 'handBack') {
            if (!control || token !== control.token || control.remote?.deviceId !== mobile?.deviceId ||
                control.remote?.sessionId !== mobile?.sessionId) return json(res, 409, { error: '当前连接没有接管' })
            return json(res, 200, await handBack(control))
          }
          if (control) {
            try { await reconcile(control) }
            catch { return json(res, 503, { error: '暂时无法确认浏览器接管状态' }) }
          }
          if (control) return json(res, 409, { error: '浏览器正在被接管' })
          if (action === 'takeOver') {
            const lease: Control = { token: randomUUID(), service, remote: mobile }
            control = lease
            try {
              if (mobile && (!mobile.service.reserveBrowserTakeover(mobile.deviceId, mobile.sessionId, lease.token) ||
                  !await mobile.service.hasBrowserTakeover(lease.token))) {
                await mobile.service.releaseBrowserTakeover(lease.token)
                control = undefined
                return json(res, 503, { error: '手机远程连接已断开' })
              }
              const result = await service.control(action)
              if (!result.takenOver || control !== lease) throw new Error('浏览器接管失败')
              if (mobile) {
                mobile.service.armBrowserTakeover(lease.token)
                lease.timer = setInterval(() => { void reconcile(lease).catch(() => {}) }, 1000).unref()
                await reconcile(lease)
                if (control !== lease) return json(res, 503, { error: '手机远程连接已断开' })
              } else {
                // Give the web tab time to attach before returning control.
                lease.timer = setTimeout(() => expire(lease), service.previewImage ? 600_000 : 15_000).unref()
              }
              return json(res, 200, { ...result, token: lease.token })
            } catch (error) {
              await handBack(lease)
              throw error
            }
          }
          return json(res, 200, await service.control(action))
        }
        if (req.method !== 'GET') return json(res, 405, { error: '不支持此请求' })
        switch (url.pathname) {
          case path + '/status': return json(res, 200, { ...await service.status(), previewImage: service.previewImage, agentName: options.agentName() })
          case path:
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; style-src 'unsafe-inline'; img-src 'self' data:; connect-src 'self' ws: wss:; frame-ancestors 'self'")
            res.end(browserPage); return
          case path + '/view.js':
            res.setHeader('Content-Type', 'text/javascript; charset=utf-8')
            res.end(browserScript); return
          default: return files(res, service, url.pathname)
        }
      },
    })
    const upgrade = ctx.webServer.registerUpgrade({
      path: wsPath,
      handler(req, socket, head) {
        const rejected = authenticate(req)
        if (rejected) { socket.end(`HTTP/1.1 ${rejected} Forbidden\r\nConnection: close\r\n\r\n`); return }
        const service = browser()
        if (!service) { socket.destroy(); return }
        const token = new URL(req.url ?? '/', 'http://local').searchParams.get('control')
        const lease = token && control?.token === token && control.service === service && !control.remote &&
          !control.socket && !control.releasing ? control : undefined
        if (token && !lease) { socket.destroy(); return }
        const target = new URL('/websockify', upstream(service))
        target.protocol = target.protocol === 'https:' ? 'wss:' : 'ws:'
        ws.handleUpgrade(req, socket, head, downstream => {
          if (lease) lease.socket = downstream
          const remote = new WebSocket(target, 'binary', { handshakeTimeout: 5000 })
          const stop = () => { downstream.terminate(); remote.terminate() }
          const send = (data: Buffer) => { if (remote.readyState === WebSocket.OPEN) remote.send(data) }
          const relay = lease ? (data: Buffer) => { send(data); return true } : viewOnlyRfb(send)
          remote.on('open', () => { if (lease) clearTimeout(lease.timer) })
          remote.on('message', (data, binary) => {
            if (!binary || downstream.bufferedAmount > 16 * 1024 * 1024) stop()
            else if (downstream.readyState === WebSocket.OPEN) downstream.send(data, { binary: true })
          })
          remote.on('error', stop).on('close', stop)
          downstream.on('message', (data, binary) => { if (!binary || !relay(bytes(data))) stop() })
          downstream.on('error', stop).on('close', () => {
            remote.terminate()
            if (lease) expire(lease)
          })
        })
      },
    })
    return async () => {
      http(); upgrade()
      for (const peer of ws.clients) peer.terminate()
      ws.close()
      if (control) {
        clearInterval(control.timer)
        await handBack(control)
      }
    }
  }, 'pa-ui: browser proxy')
}
