import { useCallback, useSyncExternalStore } from 'react'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import type { Preferences } from '../../shared/identity.ts'

export type PreferenceForm = ConfigForm<Preferences>

export function useForm(form: PreferenceForm) {
  const subscribe = useCallback((listener: () => void) => form.subscribe(listener), [form])
  const snapshot = useCallback(() => form.getSnapshot(), [form])
  return useSyncExternalStore(subscribe, snapshot)
}
