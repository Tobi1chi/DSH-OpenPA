import { IconPanelLeftOutlineRegular, IconSettingsOutlineRegular, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { UseSessionStatus } from '@deepseek-ai/dsh-client-ui-session/client'
import type { UsePa } from '../mode.ts'
import { PA_SETTINGS_ID } from '../../shared/identity.ts'
import { Avatar } from '../ui/Avatar.tsx'
import { agentStateLabel, useAvatarSlot } from '../ui/sessionStatus.ts'
import css from './sidebar.module.css'

export const Mark = () => <IconPanelLeftOutlineRegular className={css.mark} size={18} />
export const IDENTITY_SECTION = PA_SETTINGS_ID + '.identity'

export function Brand({ usePa, useSessionStatus }: { usePa: UsePa; useSessionStatus: UseSessionStatus }) {
  const { identity, mainId, phase } = usePa(s => s)
  const slot = useAvatarSlot(useSessionStatus, mainId)
  return <span className={css.brand}>
    <Avatar identity={identity} slot={slot} />
    <span><b>{identity.agentName}</b><small>{agentStateLabel(phase, slot)}</small></span>
  </span>
}

export function SettingsButton({ wide, settingsOpen, settingsShortcut, openSettings }: {
  wide: boolean; settingsOpen: boolean; settingsShortcut?: { keys: readonly string[]; aria?: string }; openSettings: (sectionId?: string) => void
}) {
  return (
    <Tooltip label="设置" disabled={wide || settingsOpen} shortcutKeys={settingsShortcut?.keys} delayMs={300}>
      <button type="button" className={css.item} data-wide={wide || undefined} data-rail={!wide || undefined} aria-label="设置" aria-haspopup="dialog" aria-expanded={settingsOpen}
        aria-keyshortcuts={settingsShortcut?.aria} onClick={() => { openSettings(IDENTITY_SECTION) }}>
        <span className={css.glyph} aria-hidden="true"><IconSettingsOutlineRegular size={wide ? 16 : 18} /></span>
        {wide && <span className={css.label}>设置</span>}
      </button>
    </Tooltip>
  )
}
