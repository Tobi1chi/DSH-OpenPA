import { addDays, daysBetween } from '../../shared/time.ts'

export interface DateWindow { from: string; to: string }

export function timelineWindow(date: string): DateWindow {
  return { from: addDays(date, -1), to: addDays(date, 1) }
}

const PAGE_DAYS = 4
export function nextTimelinePage(window: DateWindow, direction: 'older' | 'newer'): DateWindow {
  return direction === 'older'
    ? { from: addDays(window.from, -PAGE_DAYS), to: addDays(window.from, -1) }
    : { from: addDays(window.to, 1), to: addDays(window.to, PAGE_DAYS) }
}

export function agendaWindows(window: DateWindow): DateWindow[] {
  const chunks: DateWindow[] = []
  for (let from = window.from; from <= window.to; from = addDays(from, 42)) {
    chunks.push({ from, to: daysBetween(from, window.to) < 42 ? window.to : addDays(from, 41) })
  }
  return chunks
}

export function calendarDays(date: string, month: boolean): string[] {
  const base = month ? `${date.slice(0, 7)}-01` : date
  const weekday = (new Date(`${base}T00:00:00Z`).getUTCDay() + 6) % 7
  let count = 7
  if (month) {
    const next = new Date(`${base}T00:00:00Z`)
    next.setUTCMonth(next.getUTCMonth() + 1)
    count = Math.ceil((weekday + daysBetween(base, next.toISOString().slice(0, 10))) / 7) * 7
  }
  return Array.from({ length: count }, (_, index) => addDays(base, index - weekday))
}

export function changeCalendarDate(date: string, month: boolean, step: -1 | 1): string {
  if (!month) return addDays(date, step * 7)
  const first = new Date(`${date.slice(0, 7)}-01T00:00:00Z`)
  first.setUTCMonth(first.getUTCMonth() + step)
  return first.toISOString().slice(0, 10)
}
