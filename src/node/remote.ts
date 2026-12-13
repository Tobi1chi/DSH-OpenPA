import { chmodSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export interface RemoteBrowserLease {
  leaseToken: string
  deviceId: string
  taskId: string
  windowId: string
  grantedAt?: string
}

export interface RemoteDeviceRecord {
  id: string
  name: string
  platform: string
  created: number
  lastSeen: number | null
  seq: number
  acked: number
}

export interface RemoteConfigView {
  lanListen: string
  relayUrl: string
  hasRelayAccessToken: boolean
  pairTtlMs: number
  dshUpstream: string
}

export interface RemoteSnapshot {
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
  devices: RemoteDeviceRecord[]
  activeLeases: RemoteBrowserLease[]
  activeVoice: number
  config: RemoteConfigView
}

export interface RemoteConfigPatch {
  lanListen?: string
  relayUrl?: string
  relayAccessToken?: string
  clearRelayAccessToken?: boolean
  pairTtlMs?: number
}

export interface PaRemoteServiceLike {
  status(): Promise<Omit<RemoteSnapshot, 'mounted' | 'config'>>
  configSnapshot(): RemoteConfigView
  updateConfig(patch: RemoteConfigPatch): Promise<{ config: RemoteConfigView; restarted: boolean; status: Omit<RemoteSnapshot, 'mounted' | 'config'> }>
  createPairSession(opts?: { lanUrl?: string }): Promise<unknown>
  revokeDevice(deviceId: string): Promise<{ removed: boolean; kicked: number }>
  revokeBrowserLease(opts: { leaseToken?: string; taskId?: string; reason?: string }): Promise<{ revoked: boolean }>
  rtcOffer?(req: { sessionId?: string; deviceId?: string; kind?: string; sdp: string; taskId?: string; windowId?: string; resumeToken?: string }): Promise<unknown>
  rtcIce?(req: { sessionId: string; candidate: string; sdpMid?: string; sdpMLineIndex?: number }): Promise<unknown>
  rtcClose?(sessionId: string): Promise<unknown>
}

interface RawConfigFile {
  lanListen?: string
  relayUrl?: string
  relayAccessToken?: string
  pairTtlMs?: number
  dshUpstream?: string
}

function readRawConfig(remoteDir: string): RawConfigFile {
  const path = join(remoteDir, 'config.json')
  if (!existsSync(path)) return {}
  try {
    const parsed = JSON.parse(readFileSync(path, 'utf8')) as unknown
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed as RawConfigFile : {}
  } catch {
    return {}
  }
}

export function validateRemoteConfigPatch(input: Record<string, unknown>): RemoteConfigPatch {
  const patch: RemoteConfigPatch = {}
  if (input.lanListen !== undefined) {
    if (typeof input.lanListen !== 'string') throw new Error('局域网监听地址应为字符串')
    const v = input.lanListen.trim()
    if (v && !/^(?:[0-9a-fA-F.:[\]]*)?:\d{1,5}$/.test(v)) {
      throw new Error('局域网监听地址格式应如 :8790 或 0.0.0.0:8790')
    }
    patch.lanListen = v
  }
  if (input.relayUrl !== undefined) {
    if (typeof input.relayUrl !== 'string') throw new Error('中继地址应为字符串')
    const v = input.relayUrl.trim().replace(/\/+$/, '')
    if (v) {
      let url: URL
      try { url = new URL(v) } catch { throw new Error('中继地址必须是有效的 https:// 或 http:// 地址') }
      if (url.protocol !== 'https:' && url.protocol !== 'http:') {
        throw new Error('中继地址必须使用 https:// 或 http://')
      }
    }
    patch.relayUrl = v
  }
  if (input.clearRelayAccessToken === true) {
    patch.clearRelayAccessToken = true
  } else if (typeof input.relayAccessToken === 'string' && input.relayAccessToken.trim() !== '') {
    patch.relayAccessToken = input.relayAccessToken.trim()
  }
  if (input.pairTtlMs !== undefined) {
    const ttl = Math.trunc(Number(input.pairTtlMs))
    if (!Number.isFinite(ttl) || ttl < 60_000 || ttl > 3_600_000) {
      throw new Error('配对码有效期需在 1 到 60 分钟之间')
    }
    patch.pairTtlMs = ttl
  }
  return patch
}

export function readOfflineConfig(remoteDir: string): RemoteConfigView {
  const file = readRawConfig(remoteDir)
  return {
    lanListen: file.lanListen ?? process.env.PA_REMOTE_LAN_LISTEN ?? ':8790',
    relayUrl: (file.relayUrl ?? process.env.PA_REMOTE_RELAY_URL ?? '').replace(/\/+$/, ''),
    hasRelayAccessToken: Boolean(file.relayAccessToken || process.env.PA_REMOTE_RELAY_TOKEN),
    pairTtlMs: file.pairTtlMs ?? 5 * 60_000,
    dshUpstream: file.dshUpstream ?? process.env.PA_REMOTE_DSH_UPSTREAM ?? 'http://127.0.0.1:8765',
  }
}

export async function readRemoteSnapshot(remoteDir: string, service?: PaRemoteServiceLike): Promise<RemoteSnapshot> {
  if (service) {
    const live = await service.status()
    return {
      mounted: true,
      ...live,
      config: service.configSnapshot(),
    }
  }
  const config = readOfflineConfig(remoteDir)
  return {
    mounted: false,
    running: false,
    sidecarReady: false,
    publicKey: '',
    fingerprint: '',
    certFingerprint: '',
    roomId: '',
    lanUrls: [],
    relayUrl: config.relayUrl,
    relayConnected: false,
    activeSessions: 0,
    onlineDevices: [],
    devices: [],
    activeLeases: [],
    activeVoice: 0,
    config,
  }
}

export async function mutateRemoteConfig(
  remoteDir: string,
  payload: Record<string, unknown>,
  service?: PaRemoteServiceLike,
): Promise<{ snapshot: RemoteSnapshot; restarted: boolean }> {
  const patch = validateRemoteConfigPatch(payload)
  if (service) {
    const res = await service.updateConfig(patch)
    return {
      restarted: res.restarted,
      snapshot: { mounted: true, ...res.status, config: res.config },
    }
  }

  mkdirSync(remoteDir, { recursive: true, mode: 0o700 })
  const next: RawConfigFile = { ...readRawConfig(remoteDir) }
  if (patch.lanListen !== undefined) next.lanListen = patch.lanListen
  if (patch.relayUrl !== undefined) next.relayUrl = patch.relayUrl
  if (patch.clearRelayAccessToken) delete next.relayAccessToken
  else if (patch.relayAccessToken !== undefined) next.relayAccessToken = patch.relayAccessToken
  if (patch.pairTtlMs !== undefined) next.pairTtlMs = patch.pairTtlMs

  const path = join(remoteDir, 'config.json')
  writeFileSync(path, JSON.stringify(next, null, 2) + '\n', { mode: 0o600 })
  try { chmodSync(path, 0o600) } catch { /* ignore */ }
  return { restarted: false, snapshot: await readRemoteSnapshot(remoteDir) }
}
