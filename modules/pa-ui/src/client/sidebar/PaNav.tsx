import type { ReactNode } from 'react'
import { StateDot, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { UsePanelInfo } from '@deepseek-ai/dsh-client-ui-layout/client'
import type { UseSessionStatus } from '@deepseek-ai/dsh-client-ui-session/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { SubagentAddress } from '@deepseek-ai/dsh-subagent/client'
import type { PaController, UsePa } from '../mode.ts'
import { BOARD_PANEL, EVENTS_PANEL } from '../mode.ts'
import { useDay } from '../today/useDay.ts'
import { Channels } from '../ui/Channels.tsx'
import { BoardIcon, ChatIcon, ThingsIcon } from '../ui/icons.tsx'
import { useAvatarSlot } from '../ui/sessionStatus.ts'
import css from './sidebar.module.css'

interface Task { id: SessionId; label: string; mode: SubagentAddress['mode'] }
interface Sessions {
  byId: Record<string, { id: string; retainedBy: { mainView?: number } }>
  projectionsBySession: Record<string, { values?: { subagentCatalog?: readonly Task[] } }>
}
const EMPTY: readonly Task[] = []

export function PaNav({ wide, controller, usePa, useSessions, useSessionStatus, usePanelInfo }: {
  wide: boolean
  controller: PaController
  usePa: UsePa
  useSessions: <T>(select: (sessions: Sessions) => T) => T
  useSessionStatus: UseSessionStatus
  usePanelInfo: UsePanelInfo
}) {
  const mainId = usePa(s => s.mainId)
  const panel = usePanelInfo(info => info.activePanelId)
  const { agentName } = usePa(s => s.identity)
  const current = useSessions(s => Object.values(s.byId).find(r => (r.retainedBy.mainView ?? 0) > 0)?.id)
  const catalog = useSessions(s => mainId === undefined ? EMPTY : s.projectionsBySession[mainId]?.values?.subagentCatalog ?? EMPTY)
  const activeIds = useSessionStatus(s => catalog.filter(t => s.get(t.id)?.running).map(t => t.id).join('\n'))
  const active = activeIds ? catalog.filter(t => activeIds.split('\n').includes(t.id)).reverse() : EMPTY
  const slot = useAvatarSlot(useSessionStatus, mainId)
  return (
    <div className={css.nav} data-wide={wide || undefined} role="navigation" aria-label={agentName}>
      <Item wide={wide} label="看板" current={panel === BOARD_PANEL} icon={<BoardIcon size={18} />} onClick={() => { controller.openBoard() }} />
      <Item wide={wide} label={agentName} current={panel === null && current === mainId} icon={<ChatIcon size={18} />}
        badge={slot === 'waiting' ? '等你' : undefined} running={slot === 'busy'} onClick={() => { controller.openChat() }} />
      <Item wide={wide} label="事件" current={panel === EVENTS_PANEL} icon={<ThingsIcon size={18} />} onClick={() => { controller.openEvents() }} />
      {wide && <>
        <div className={css.heading}>正在跑</div>
        {active.length === 0 && <span className={css.noTasks}>暂无</span>}
        {mainId !== undefined && active.map(t => (
          <Item key={t.id} wide label={t.label} current={panel === null && current === t.id} icon={<StateDot state="ongoing" />} small
            onClick={() => { controller.openTask({ parentSessionId: mainId, childSessionId: t.id, mode: t.mode }) }} />
        ))}
        <SidebarChannels />
      </>}
    </div>
  )
}

function SidebarChannels() {
  const { data } = useDay(undefined)
  return <section className={css.channelBox} aria-label="通道">
    <h2>通道</h2><Channels channels={data?.channels} />
  </section>
}

function Item({ wide, label, icon, current, badge, running = false, small = false, onClick }: {
  wide: boolean; label: string; icon: ReactNode; current: boolean; badge?: string; running?: boolean; small?: boolean; onClick: () => void
}) {
  return (
    <Tooltip label={label} delayMs={500} disabled={wide}>
      <button type="button" className={css.item} data-small={small || undefined} aria-label={wide ? undefined : label}
        aria-current={current ? 'page' : undefined} onClick={onClick}>
        <span className={css.glyph} aria-hidden="true">{icon}</span>
        {wide && <span className={css.label} title={label}>{label}</span>}
        {wide && badge && <span className={css.badge}>{badge}</span>}
        {wide && !badge && running && <StateDot state="ongoing" />}
      </button>
    </Tooltip>
  )
}
