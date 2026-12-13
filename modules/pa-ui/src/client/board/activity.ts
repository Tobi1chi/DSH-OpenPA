import { addDays, weekStart } from '../../shared/time.ts'

export function heatLevel(count: number): number {
  return count === 0 ? 0 : Math.min(4, Math.ceil(count / 2))
}

export function activityHeat(today: string, counts: Readonly<Record<string, number>>, weeks = 26) {
  const start = addDays(weekStart(today), (1 - weeks) * 7)
  const cells = Array.from({ length: weeks * 7 }, (_, index) => {
    const date = addDays(start, index)
    const count = date > today ? undefined : counts[date] ?? 0
    return { date, count }
  })
  let total = 0
  let streak = 0
  let peak: { date: string; count: number } | undefined
  for (const { date, count } of cells) {
    if (count === undefined) break
    total += count
    streak = count ? streak + 1 : 0
    if (count && (!peak || count >= peak.count)) peak = { date, count }
  }
  return { cells, total, streak, peak }
}
