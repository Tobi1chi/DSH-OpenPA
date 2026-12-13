import type { Context } from '@deepseek-ai/cordis'
import type { PaController } from '../mode.ts'
import { Main } from './Main.tsx'
import { NoteRow, Nothing, Process, Step, UserRow } from './nodes.tsx'
import { Say } from './Say.tsx'
import { sayDefinition } from './say.ts'

/** 装上 PA 模式的对话呈现，返回各项的撤销。 */
export function installChat(ctx: Context, controller: PaController): (() => void)[] {
  const share = () => ({ hooks: { pa: controller.state }, controller })
  const node = (key: string, component: unknown) => ctx.slots.inject('conversation.chat.node', () => ctx.slots.register(
    { name: 'conversation.chat.node', key, priority: -100, inject: share } as never, component as never))
  return [
    ctx.uiConversation.events.register(sayDefinition as never),
    ctx.slots.inject('main.conversation', () => ctx.slots.register(
      { name: 'main.conversation', priority: -100, inject: share,
        children: { 'pa.chat.rail': { kind: 'list', scope: 'root' } } } as never, Main as never)),
    node('pa-say', Say), node('assistant-step', Step), node('user', UserRow), node('steering', UserRow),
    node('context', NoteRow), node('turn-trigger', NoteRow), node('turn-process', Process),
    node('turn-tail', Nothing), node('system-prompt', Nothing), node('unknown', Nothing),
  ]
}
