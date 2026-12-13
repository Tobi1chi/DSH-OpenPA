/** 按指定时区算日期；不依赖运行环境自己的时区。 */

const cache = new Map<string, Intl.DateTimeFormat>()
function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = cache.get(timeZone)
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
    })
    cache.set(timeZone, f)
  }
  return f
}

interface Parts { date: string; hour: number; minute: number; second: number }

export function zoned(ms: number, timeZone: string): Parts {
  const p: Record<string, string> = {}
  for (const { type, value } of formatter(timeZone).formatToParts(ms)) p[type] = value
  return { date: `${p.year}-${p.month}-${p.day}`, hour: Number(p.hour), minute: Number(p.minute), second: Number(p.second) }
}

export const dateOf = (ms: number, timeZone: string): string => zoned(ms, timeZone).date

/** 某时区里 date 这天 hh:mm 的时间戳。 */
export function zonedMs(date: string, time: string, timeZone: string): number {
  const guess = Date.parse(`${date}T${time.length === 5 ? `${time}:00` : time}Z`)
  let ms = guess
  for (let i = 0; i < 2; i++) {
    const z = zoned(ms, timeZone)
    const shown = Date.parse(`${z.date}T${pad(z.hour)}:${pad(z.minute)}:${pad(z.second)}Z`)
    ms += guess - shown
  }
  return ms
}

export function pad(n: number): string { return String(n).padStart(2, '0') }

export function addDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 864e5)
}

export function isDate(value: string): boolean { return /^\d{4}-\d{2}-\d{2}$/.test(value) }

/** 带时区偏移的 ISO，如 2026-01-02T09:30:00+08:00 */
export function zonedIso(date: string, time: string, timeZone: string): string {
  const ms = zonedMs(date, time, timeZone)
  const offset = Math.round((Date.parse(`${date}T${time}:00Z`) - ms) / 60000)
  const sign = offset < 0 ? '-' : '+'
  const abs = Math.abs(offset)
  return `${date}T${time}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}

export function dayRange(date: string, timeZone: string): { from: string; to: string; fromMs: number; toMs: number } {
  const fromMs = zonedMs(date, '00:00', timeZone)
  const toMs = zonedMs(addDays(date, 1), '00:00', timeZone)
  return { from: new Date(fromMs).toISOString(), to: new Date(toMs).toISOString(), fromMs, toMs }
}

export function weekStart(date: string): string {
  return addDays(date, -((new Date(date + 'T00:00:00Z').getUTCDay() + 6) % 7))
}
