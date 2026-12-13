import type { UseSessionStatus } from '@deepseek-ai/dsh-client-ui-session/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { AvatarSlot } from '../../shared/identity.ts'
import type { PaState } from '../mode.ts'
import { STATUS_LABELS } from './Avatar.tsx'

export function useAvatarSlot(useSessionStatus: UseSessionStatus, id: SessionId | undefined): AvatarSlot {
  return useSessionStatus(statuses => {
    const status = id === undefined ? undefined : statuses.get(id)
    return status?.pendingInteraction != null ? 'waiting' : status?.running ? 'busy' : 'idle'
  })
}

export const agentStateLabel = (phase: PaState['phase'], slot: AvatarSlot) =>
  phase === 'ready' ? STATUS_LABELS[slot] : phase === 'loading' ? '连接中' : '未连接'
