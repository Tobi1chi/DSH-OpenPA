import { useEffect, useRef, useState } from 'react'
import { addDays } from '../../shared/time.ts'
import type { AgendaDay } from '../../shared/types.ts'
import { readAgenda, watchDay } from '../api.ts'
import { agendaWindows, type DateWindow } from './dates.ts'

export function useAgenda({ from, to }: DateWindow, beforeUpdate?: () => void) {
  const [days, setDays] = useState<AgendaDay[]>([])
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const retry = useRef<() => void>()
  const loaded = useRef<{ range: DateWindow; days: AgendaDay[] }>()
  useEffect(() => {
    let request = 0
    let active = true
    const load = (refresh = false) => {
      const id = ++request
      const previous = loaded.current
      const older = !refresh && previous && from < previous.range.from && to === previous.range.to
      const newer = !refresh && previous && from === previous.range.from && to > previous.range.to
      const missing = older ? { from, to: addDays(previous.range.from, -1) }
        : newer ? { from: addDays(previous.range.to, 1), to } : { from, to }
      void Promise.all(agendaWindows(missing).map(window => readAgenda(window.from, window.to))).then(result => {
        if (!active || request !== id) return
        const fresh = result.flat()
        const next = older ? [...fresh, ...previous.days] : newer ? [...previous.days, ...fresh] : fresh
        loaded.current = { range: { from, to }, days: next }
        beforeUpdate?.()
        setDays(next)
        setStatus('ready')
      }, () => {
        if (active && request === id) setStatus('error')
      })
    }
    retry.current = () => { setStatus('loading'); load() }
    retry.current()
    const stop = watchDay(() => { load(true) })
    return () => { active = false; retry.current = undefined; stop() }
  }, [from, to, beforeUpdate])
  return { days, status, reload: () => retry.current?.() }
}
