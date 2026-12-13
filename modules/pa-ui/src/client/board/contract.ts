import type { ComponentType } from 'react'
import type { AvatarSlot, Identity } from '../../shared/identity.ts'
import type { Action, AgendaEvent, DaySnapshot, Todo } from '../../shared/types.ts'

export interface BoardWidgetProps {
  date: string
  today: string
  timeZone: string
  now: number
  data: DaySnapshot | null
  identity: Identity
  avatarSlot: AvatarSlot
  phone: boolean
  selectDate(date: string): void
  openChat(): void
  openEvents(cardId?: string): void
  openFullBoard(): void
  editEvent(event?: AgendaEvent): void
  editTodo(todo: Todo): void
  apply(action: Action): Promise<void>
}

export interface BoardWidget {
  id: string
  title: string | ((props: BoardWidgetProps) => string)
  defaultSpan: number
  minSpan: number
  defaultOn?: boolean
  component: ComponentType<BoardWidgetProps>
  meta?: (props: BoardWidgetProps) => string | undefined
  phone?: {
    priority: number
    compact: ComponentType<BoardWidgetProps>
    title?: string
    wide?: boolean
    urgency?: (props: BoardWidgetProps) => number
  }
}

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface SlotMap {
    'pa.board.widget': { kind: 'list'; scope: 'root'; owner: BoardWidgetProps }
  }
}
