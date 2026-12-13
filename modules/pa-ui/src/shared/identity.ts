export const AVATAR_SLOTS = ['idle', 'busy', 'waiting'] as const
export type AvatarSlot = typeof AVATAR_SLOTS[number]

export interface WidgetPlacement {
  id: string
  on: boolean
  span: number
  order: number
}

export interface PhoneLayout {
  order: 'auto' | 'fixed'
  pins: readonly string[]
}

export interface BoardLayout {
  desktop: readonly WidgetPlacement[]
  phone: PhoneLayout
}

export interface Preferences {
  agentName: string
  userTitle: string
  modeNames: { assistant: string; work: string }
  accent: string
  board: BoardLayout
  persona: string
}

export interface Identity extends Preferences {
  avatars: Partial<Record<AvatarSlot, string>>
}

export const DEFAULT_BOARD: BoardLayout = { desktop: [], phone: { order: 'auto', pins: [] } }
export const DEFAULT_PREFERENCES: Preferences = {
  agentName: '猫猫', userTitle: '', modeNames: { assistant: '助理', work: 'Work' },
  accent: '#4655D4', board: DEFAULT_BOARD, persona: '',
}
export const DEFAULT_IDENTITY: Identity = { ...DEFAULT_PREFERENCES, avatars: {} }
export const PA_SETTINGS_ID = 'pa-ui'
export const ACCENT_PATTERN = /^#[\da-f]{6}$/i
