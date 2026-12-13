import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import type {} from '@deepseek-ai/dsh-agent'
import type {} from '@deepseek-ai/dsh-system-prompt'
import type {} from '@deepseek-ai/dsh-settings'
import { ACCENT_PATTERN, DEFAULT_BOARD, DEFAULT_PREFERENCES, type Preferences } from '../shared/identity.ts'

const { agentName, userTitle, modeNames, accent, persona } = DEFAULT_PREFERENCES
export const preferenceFields = {
  agentName: z.string().min(1).max(40).default(agentName).volatile(),
  userTitle: z.string().max(40).default(userTitle).volatile(),
  modeNames: z.object({
    assistant: z.string().min(1).max(24).default(modeNames.assistant),
    work: z.string().min(1).max(24).default(modeNames.work),
  }).default(modeNames).volatile(),
  accent: z.string().pattern(ACCENT_PATTERN).default(accent).volatile(),
  board: z.object({
    desktop: z.array(z.object({
      id: z.string().required(), on: z.boolean().required(), span: z.number().required(), order: z.number().required(),
    })).default([...DEFAULT_BOARD.desktop]),
    phone: z.object({
      order: z.union([z.const('auto'), z.const('fixed')]).default(DEFAULT_BOARD.phone.order),
      pins: z.array(z.string()).default([...DEFAULT_BOARD.phone.pins]),
    }).default({ order: 'auto', pins: [] }),
  }).default({ desktop: [], phone: { order: 'auto', pins: [] } }).volatile(),
  persona: z.string().max(500).default(persona).volatile(),
}

type PreferenceRefs = { [K in keyof Preferences]: ReturnType<(typeof preferenceFields)[K]> }

export function readPreferences(config: PreferenceRefs): Preferences {
  return {
    agentName: config.agentName.get()?.trim() || agentName,
    userTitle: config.userTitle.get()?.trim() ?? userTitle,
    modeNames: {
      assistant: config.modeNames.get()?.assistant.trim() || modeNames.assistant,
      work: config.modeNames.get()?.work.trim() || modeNames.work,
    },
    accent: config.accent.get() ?? accent,
    board: config.board.get() ?? DEFAULT_BOARD,
    persona: config.persona.get()?.trim() ?? persona,
  }
}

export function installIdentity(ctx: Context, config: PreferenceRefs, sessionId: string): void {
  ctx.inject(['settings'], child => {
    child.effect(() => child.settings.configure({ auto: false }, ctx.fiber))
  })
  ctx.inject(['systemPrompt'], child => {
    child.systemPrompt.section({
      name: 'pa-ui.identity', order: 120, interpolate: false,
      text: ({ agent }) => {
        if (agent?.session.id !== sessionId) return ''
        const identity = readPreferences(config)
        return [
          `你的名字是${identity.agentName}。`,
          identity.userTitle && `称呼用户为${identity.userTitle}。`,
          identity.persona && `用户指定的交流口吻：${identity.persona}`,
        ].filter(Boolean).join('\n')
      },
    })
  })
}
