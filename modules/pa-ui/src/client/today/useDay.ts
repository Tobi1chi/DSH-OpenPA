import { useCallback, useEffect, useRef, useState } from 'react'
import { act, readDay, watchDay } from '../api.ts'
import { setSourceLabels } from '../ui/sources.ts'
import type { Action, DaySnapshot } from '../../shared/types.ts'

/** 没有变化通知的数据（通道状态）靠这个间隔刷新，也让「现在」线往前走。 */
const POLL_MS = 60_000

export interface Day {
  data: DaySnapshot | null
  error: string | null
  /** 正在换到另一天 */
  loading: boolean
  now: number
  reload(): void
  /** 先按 optimistic 改页面，再提交；失败就读回真实数据并抛出。 */
  apply(action: Action, optimistic?: (data: DaySnapshot) => DaySnapshot): Promise<void>
}

/** date 为空表示跟着今天走。 */
export function useDay(date: string | undefined): Day {
  const [data, setData] = useState<DaySnapshot | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [now, setNow] = useState(Date.now)
  const ticket = useRef(0)
  const writes = useRef(0)
  const currentDate = useRef(date)

  const load = useCallback(async () => {
    const mine = ++ticket.current
    const requested = currentDate.current
    try {
      const next = await readDay(requested)
      if (mine !== ticket.current || requested !== currentDate.current || writes.current > 0) return
      if (next.sources) setSourceLabels(Object.fromEntries(next.sources.map(source => [source.id, source.label])))
      setData(next)
      setError(null)
    } catch (e) {
      if (mine !== ticket.current || requested !== currentDate.current) return
      setError(e instanceof Error ? e.message : String(e))
    }
    setNow(Date.now())
    setLoading(false)
  }, [])

  useEffect(() => {
    currentDate.current = date
    setLoading(true)
    void load()
    const refresh = () => { void load() }
    const stop = watchDay(refresh)
    const timer = setInterval(refresh, POLL_MS)
    const visible = () => { if (document.visibilityState === 'visible') refresh() }
    document.addEventListener('visibilitychange', visible)
    return () => { ticket.current++; stop(); clearInterval(timer); document.removeEventListener('visibilitychange', visible) }
  }, [date, load])

  const apply = useCallback(async (action: Action, optimistic?: (data: DaySnapshot) => DaySnapshot) => {
    writes.current++
    if (optimistic) setData(current => current && optimistic(current))
    try { await act(action) }
    finally { writes.current--; await load() }
  }, [load])

  return { data, error, loading, now, reload: () => { void load() }, apply }
}
