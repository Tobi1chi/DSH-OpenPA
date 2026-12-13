import type { PaController, View } from '../mode.ts'
import { BoardIcon, ChatIcon, ThingsIcon } from './icons.tsx'
import css from './ui.module.css'

export function PhoneTabs({ active, controller, agentName }: { active: View; controller: PaController; agentName: string }) {
  return <nav className={css.phoneTabs} aria-label="主导航">
    <button type="button" aria-current={active === 'board' ? 'page' : undefined} onClick={() => { controller.openBoard() }}><BoardIcon size={22} />看板</button>
    <button type="button" aria-current={active === 'chat' ? 'page' : undefined} onClick={() => { controller.openChat() }}><ChatIcon size={22} />{agentName}</button>
    <button type="button" aria-current={active === 'events' ? 'page' : undefined} onClick={() => { controller.openEvents() }}><ThingsIcon size={22} />事件</button>
  </nav>
}
