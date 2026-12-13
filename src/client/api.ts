import type { Action, AgendaDay, Bootstrap, BrowserAction, BrowserStatus, Card, CardMail, CardSourceItem, DaySnapshot, SurfacingCause } from '../shared/types.ts'
import type { AvatarSlot, Identity } from '../shared/identity.ts'

export interface VoiceToolSummary {
  name: string
  description: string
  kind: 'exec' | 'http' | 'script' | 'custom'
  timeoutMs?: number
}

export interface VoiceSnapshot {
  mounted: boolean
  active: boolean
  canLaunch: boolean
  providers: string[]
  configuredProviders: string[]
  hotwords: string[]
  tools: VoiceToolSummary[]
  funasrConfigured: boolean
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response
  try { response = await fetch(path, { credentials: 'same-origin', ...init }) }
  catch { throw new Error('连不上 DSH') }
  if (response.ok) return await response.json() as T
  if (response.status === 401) throw new Error('登录过期了，请用启动时打印的地址重新打开')
  const body = await response.json().catch(() => null) as { error?: string } | null
  throw new Error(body?.error ?? `请求失败（${response.status}）`)
}

export const bootstrap = (): Promise<Bootstrap> => call('/pa-ui/bootstrap')
export const readDay = (date: string | undefined): Promise<DaySnapshot> => call(`/pa-ui/day${date ? `?date=${date}` : ''}`)
export const readAgenda = (from: string, to: string): Promise<AgendaDay[]> => call(`/pa-ui/agenda?from=${from}&to=${to}`)
export const readCard = (id: string, signal?: AbortSignal): Promise<Card> => call('/pa-ui/card?' + new URLSearchParams({ id }), { signal })
export const readCardMail = (card: string, ref: string, offset = 0, signal?: AbortSignal, message?: string): Promise<CardMail[]> =>
  call('/pa-ui/card-mail?' + new URLSearchParams({ card, ref, offset: String(offset), ...(message ? { message } : {}) }), { signal })
export const readCardSource = (card: string, ref: string, signal?: AbortSignal): Promise<CardSourceItem[]> =>
  call('/pa-ui/card-source?' + new URLSearchParams({ card, ref }), { signal })
export const readSurfacing = (callId: string, signal?: AbortSignal): Promise<SurfacingCause | null> =>
  call('/pa-ui/surfacing?' + new URLSearchParams({ call: callId }), { signal })
export const browserStatus = (signal?: AbortSignal): Promise<BrowserStatus> => call('/pa-ui/browser/status', { signal })
export const browserControl = (action: BrowserAction): Promise<Pick<BrowserStatus, 'paused' | 'takenOver'>> =>
  call('/pa-ui/browser/control', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action }) })
export const updateAvatar = (slot: AvatarSlot, file?: File): Promise<unknown> =>
  call(`/pa-ui/avatar?slot=${slot}`, { method: file ? 'POST' : 'DELETE', body: file })
export const act = (action: Action): Promise<unknown> =>
  call('/pa-ui/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(action) })
export interface RemoteDevice {
  id: string
  name: string
  platform: string
  created: number
  lastSeen: number | null
  seq: number
  acked: number
}

export interface RemoteBrowserLease {
  leaseToken: string
  deviceId: string
  taskId: string
  windowId: string
  grantedAt?: string
}

export interface RemoteConfigView {
  lanListen: string
  relayUrl: string
  hasRelayAccessToken: boolean
  pairTtlMs: number
  dshUpstream: string
}

export interface RemoteConfigPatch {
  lanListen?: string
  relayUrl?: string
  relayAccessToken?: string
  clearRelayAccessToken?: boolean
  pairTtlMs?: number
}

export interface RemoteStatus {
  mounted: boolean
  running: boolean
  sidecarReady: boolean
  sidecarError?: string
  publicKey: string
  fingerprint: string
  certFingerprint: string
  roomId: string
  lanUrls: string[]
  relayUrl: string
  relayConnected: boolean
  activeSessions: number
  onlineDevices: string[]
  devices: RemoteDevice[]
  activeLeases: RemoteBrowserLease[]
  activeVoice: number
  config: RemoteConfigView
}

export interface RemotePairPayload {
  code: string
  expiresAt: number
  ttlMs: number
  pairUrl: string
  legacyPairUrl?: string
  qrSvg: string
  publicKey: string
  fingerprint: string
  certFingerprint: string
  roomId: string
  lanUrl?: string
  lanUrls: string[]
  relayUrl: string
}

export const readVoice = (): Promise<VoiceSnapshot> => call('/pa-ui/voice')
export const launchVoice = (): Promise<{ url: string }> =>
  call('/pa-ui/voice/launch', { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' })
export const updateVoiceHotword = (action: 'add' | 'remove', word: string): Promise<{ hotwords: string[]; synced: boolean }> =>
  call('/pa-ui/voice/hotwords', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ action, word }) })
export const readRemoteStatus = (): Promise<RemoteStatus> => call('/pa-ui/remote')
export const updateRemoteConfig = (patch: RemoteConfigPatch): Promise<{ snapshot: RemoteStatus; restarted: boolean }> =>
  call('/pa-ui/remote/config', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(patch) })
export const createRemotePair = (lanUrl?: string): Promise<RemotePairPayload> =>
  call('/pa-ui/remote/pair', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(lanUrl ? { lanUrl } : {}) })
export const revokeRemoteDevice = (deviceId: string): Promise<{ removed: boolean; kicked: number }> =>
  call('/pa-ui/remote/devices/revoke', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ deviceId }) })
export const revokeRemoteBrowserLease = (opts: { leaseToken?: string; taskId?: string; reason?: string }): Promise<{ revoked: boolean }> =>
  call('/pa-ui/remote/browser/lease', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify(opts) })
export interface RemoteRtcAnswer {
  sessionId: string
  kind: string
  sdp: string
  iceServers: RTCIceServer[]
}
export const remoteRtcOffer = (payload: { kind: 'browser' | 'voice' | 'probe'; sdp: string; sessionId?: string; taskId?: string; windowId?: string }): Promise<RemoteRtcAnswer> =>
  call('/pa-ui/remote/rtc/offer', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
export const remoteRtcIce = (payload: { sessionId: string; candidate: string; sdpMid?: string; sdpMLineIndex?: number }): Promise<{ ok: boolean }> =>
  call('/pa-ui/remote/rtc/ice', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) })
export const remoteRtcClose = (sessionId: string): Promise<{ closed: boolean }> =>
  call('/pa-ui/remote/rtc/session', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sessionId }) })

let source: EventSource | undefined
interface Listener { change?: () => void; identity?: (value: Identity) => void }
const listeners = new Set<Listener>()

function watch(listener: Listener): () => void {
  listeners.add(listener)
  if (!source) {
    source = new EventSource('/pa-ui/events')
    let opened = false
    source.addEventListener('open', () => {
      if (opened) for (const entry of listeners) entry.change?.()
      opened = true
    })
    source.addEventListener('change', () => { for (const entry of listeners) entry.change?.() })
    source.addEventListener('identity', (event: MessageEvent<string>) => {
      const identity = JSON.parse(event.data) as Identity
      for (const entry of listeners) entry.identity?.(identity)
    })
  }
  return () => {
    listeners.delete(listener)
    if (!listeners.size) { source?.close(); source = undefined }
  }
}

export const watchDay = (change: () => void): (() => void) => watch({ change })
export const watchIdentity = (identity: (value: Identity) => void): (() => void) => watch({ identity })
