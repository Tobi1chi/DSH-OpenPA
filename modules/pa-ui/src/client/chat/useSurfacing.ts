import { useEffect, useState } from 'react'
import type { SurfacingCause } from '../../shared/types.ts'
import { readSurfacing } from '../api.ts'

// The inbox and reply can look up the same call together.
const pending = new Map<string, Promise<SurfacingCause | null>>()

export function useSurfacing(callId: string | undefined): SurfacingCause | null | undefined {
  const [record, setRecord] = useState<{ callId: string; value: SurfacingCause | null }>()
  useEffect(() => {
    if (!callId) return
    let lookup = pending.get(callId)
    if (!lookup) {
      lookup = readSurfacing(callId).catch(() => null).finally(() => { pending.delete(callId) })
      pending.set(callId, lookup)
    }
    let active = true
    void lookup.then(value => { if (active) setRecord({ callId, value }) })
    return () => { active = false }
  }, [callId])
  return record?.callId === callId ? record?.value : undefined
}
