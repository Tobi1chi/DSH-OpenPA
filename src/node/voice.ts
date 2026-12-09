import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'

export interface VoiceToolSummary {
  name: string
  description: string
  kind: 'exec' | 'http' | 'script' | 'custom'
  timeoutMs?: number
}

export interface VoiceSnapshot {
  mounted: boolean
  active: boolean
  url?: string
  providers: string[]
  configuredProviders: string[]
  hotwords: string[]
  tools: VoiceToolSummary[]
  funasrUrl?: string
}

export interface PaVoiceService {
  readonly active?: boolean
  readonly url?: string
  readonly providers?: { list(): string[] }
}

export function defaultVoiceDataDir(): string {
  return join(process.env.PA_DATA_DIR || process.env.DSH_HOME || join(homedir(), '.dsh'), 'pa-voice')
}

function readJsonSafe(path: string): unknown {
  try {
    return JSON.parse(readFileSync(path, 'utf8')) as unknown
  } catch {
    return undefined
  }
}

export function readHotwords(voiceDir: string): string[] {
  const parsed = readJsonSafe(join(voiceDir, 'hotwords.json'))
  const rawList = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { hotwords?: unknown }).hotwords)
      ? (parsed as { hotwords: unknown[] }).hotwords
      : []
  const seen = new Set<string>()
  const result: string[] = []
  for (const item of rawList) {
    if (typeof item !== 'string') continue
    const trimmed = item.trim()
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    result.push(trimmed)
  }
  return result
}

export function writeHotwords(voiceDir: string, words: string[]): string[] {
  const seen = new Set<string>()
  const cleaned: string[] = []
  for (const item of words) {
    const trimmed = item.trim()
    if (!trimmed || seen.has(trimmed)) continue
    seen.add(trimmed)
    cleaned.push(trimmed)
  }
  const file = join(voiceDir, 'hotwords.json')
  mkdirSync(dirname(file), { recursive: true })
  writeFileSync(file, `${JSON.stringify({ hotwords: cleaned }, null, 2)}\n`, 'utf8')
  return cleaned
}

export function readVoiceToolsSummary(voiceDir: string): VoiceToolSummary[] {
  const parsed = readJsonSafe(join(voiceDir, 'tools.json'))
  const list = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && Array.isArray((parsed as { tools?: unknown }).tools)
      ? (parsed as { tools: unknown[] }).tools
      : []
  const result: VoiceToolSummary[] = []
  for (const item of list) {
    if (!item || typeof item !== 'object') continue
    const rec = item as Record<string, unknown>
    const name = typeof rec.name === 'string' ? rec.name.trim() : ''
    const description = typeof rec.description === 'string' ? rec.description.trim() : ''
    if (!name) continue
    const kind = rec.exec ? 'exec' : rec.http ? 'http' : rec.script ? 'script' : 'custom'
    const timeoutMs = typeof rec.timeoutMs === 'number' ? rec.timeoutMs : undefined
    result.push({ name, description, kind, timeoutMs })
  }
  return result
}

function readPublicVoiceConfig(voiceDir: string): { configuredProviders: string[]; funasrUrl?: string } {
  const parsed = readJsonSafe(join(voiceDir, 'config.json'))
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return { configuredProviders: [] }
  }
  const rec = parsed as Record<string, unknown>
  const configuredProviders = ['seeduplex', 'elevenlabs', 'qwenElevenlabs'].filter((key) => {
    const section = rec[key]
    return Boolean(section && typeof section === 'object' && !Array.isArray(section))
  })
  const qwen = rec.qwenElevenlabs
  const funasrUrl = qwen && typeof qwen === 'object' && typeof (qwen as Record<string, unknown>).funasrUrl === 'string'
    ? ((qwen as Record<string, unknown>).funasrUrl as string).trim() || undefined
    : undefined
  return { configuredProviders, funasrUrl }
}

export function readVoiceSnapshot(voiceDir: string, service?: PaVoiceService): VoiceSnapshot {
  const { configuredProviders, funasrUrl } = readPublicVoiceConfig(voiceDir)
  let url = service?.url
  try {
    const fileUrl = readFileSync(join(voiceDir, 'url.txt'), 'utf8').trim()
    if (fileUrl) url = fileUrl
  } catch {
    // Fallback to service.url when url.txt is absent.
  }
  return {
    mounted: Boolean(service),
    active: Boolean(service?.active),
    url,
    providers: service?.providers?.list() ?? [],
    configuredProviders,
    hotwords: readHotwords(voiceDir),
    tools: readVoiceToolsSummary(voiceDir),
    funasrUrl,
  }
}

export async function mutateVoiceHotword(
  voiceDir: string,
  payload: { action?: unknown; word?: unknown },
  fetchImpl: typeof fetch = fetch,
): Promise<{ hotwords: string[]; synced: boolean }> {
  const action = payload.action === 'remove' ? 'remove' : 'add'
  const word = typeof payload.word === 'string' ? payload.word.trim() : ''
  if (!word) throw new Error('热词不能为空')

  const current = readHotwords(voiceDir)
  const next = action === 'add'
    ? writeHotwords(voiceDir, [...current, word])
    : writeHotwords(voiceDir, current.filter(item => item !== word))

  const { funasrUrl } = readPublicVoiceConfig(voiceDir)
  let synced = false
  if (funasrUrl) {
    try {
      const response = await fetchImpl(`${funasrUrl.replace(/\/+$/, '')}/hotwords`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ action: 'set', words: next }),
        signal: AbortSignal.timeout(1500),
      })
      synced = response.ok
    } catch {
      synced = false
    }
  }
  return { hotwords: next, synced }
}
