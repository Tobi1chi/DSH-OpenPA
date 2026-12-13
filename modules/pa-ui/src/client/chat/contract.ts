import type { Card } from '../../shared/types.ts'

export interface ChatRailProps {
  sessionId: string
  agentName: string
  card: Card | undefined
  openEvents(cardId?: string): void
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface SlotMap {
    'pa.chat.rail': { kind: 'list'; scope: 'root'; owner: ChatRailProps }
  }
}
