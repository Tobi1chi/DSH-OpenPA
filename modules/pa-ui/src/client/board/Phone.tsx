import { useState, useSyncExternalStore } from 'react'
import { Avatar } from '../ui/Avatar.tsx'
import { agentStateLabel } from '../ui/sessionStatus.ts'
import { clock, weekday } from '../today/timeline.ts'
import type { PaController, PaState } from '../mode.ts'
import type { BoardWidgetProps } from './contract.ts'
import css from './board.module.css'

const QUERY = '(width < 760px)'
function subscribe(listener: () => void) {
  const media = window.matchMedia(QUERY)
  media.addEventListener('change', listener)
  return () => { media.removeEventListener('change', listener) }
}
const getPhone = () => window.matchMedia(QUERY).matches
export const usePhone = () => useSyncExternalStore(subscribe, getPhone)

export function PhoneHeader({ context, phase, running }: { context: BoardWidgetProps; phase: PaState['phase']; running: number }) {
  const { identity, avatarSlot, today, now, timeZone } = context
  const [, month, day] = today.split('-').map(Number)
  return <header className={css.phoneHeader}>
    <Avatar identity={identity} slot={avatarSlot} />
    <div><strong>{identity.agentName}</strong>
      <span role="status"><i />{agentStateLabel(phase, avatarSlot)}
        {running > 0 && ` · 后台 ${running} 个在跑`}</span></div>
    <time className="pa-meta">{month}/{day} {weekday(today)}<br />{clock(now, timeZone)}</time>
  </header>
}

export function QuickInput({ controller, agentName, ready }: { controller: PaController; agentName: string; ready: boolean }) {
  const [text, setText] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  return <form className={css.quick} onSubmit={event => {
    event.preventDefault()
    if (!ready || busy || !text.trim()) return
    setBusy(true)
    setError('')
    void controller.say(text.trim()).then(
      () => { setText(''); setBusy(false) },
      (reason: unknown) => { setError(reason instanceof Error ? reason.message : String(reason)); setBusy(false) },
    )
  }}>
    {error && <p className="pa-error" role="alert">{error}</p>}
    <div>
      <input aria-label={`跟${agentName}说`} placeholder={`跟${agentName}说一句`} value={text} disabled={busy}
        onChange={event => { setText(event.target.value) }} />
      <button type="submit" aria-label="发送" disabled={!ready || busy || !text.trim()}>
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M12 20V4m-7 7 7-7 7 7" /></svg>
      </button>
    </div>
  </form>
}
