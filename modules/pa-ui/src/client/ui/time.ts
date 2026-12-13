import { pad } from '../../shared/time.ts'

/** 消息时间：今天只写钟点。 */
export function messageTime(ms: number, now = Date.now()): string {
  const d = new Date(ms), n = new Date(now)
  const clock = `${pad(d.getHours())}:${pad(d.getMinutes())}`
  if (d.toDateString() === n.toDateString()) return clock
  const md = `${d.getMonth() + 1}月${d.getDate()}日 ${clock}`
  return d.getFullYear() === n.getFullYear() ? md : `${d.getFullYear()}年${md}`
}
