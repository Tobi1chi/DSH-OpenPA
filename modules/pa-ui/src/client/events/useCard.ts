import { useEffect, useState } from 'react'
import type { Card } from '../../shared/types.ts'
import { readCard } from '../api.ts'

export function useCard(id?: string, revision?: string | number) {
  const [record, setRecord] = useState<{ id: string; card?: Card; error?: string }>()
  useEffect(() => {
    if (!id) return
    const abort = new AbortController()
    void readCard(id, abort.signal).then(card => {
      if (!abort.signal.aborted) setRecord({ id, card })
    }, (reason: unknown) => {
      if (!abort.signal.aborted) setRecord({ id, error: reason instanceof Error ? reason.message : String(reason) })
    })
    return () => abort.abort({ id, revision })
  }, [id, revision])
  return record?.id === id ? record : undefined
}
