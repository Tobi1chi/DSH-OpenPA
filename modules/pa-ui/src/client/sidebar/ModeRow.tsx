import type { ReactNode } from 'react'
import { SegmentedControl, Tooltip } from '@deepseek-ai/dsh-client-ui-primitives'
import type { Mode, PaController, UsePa } from '../mode.ts'
import css from './sidebar.module.css'

export function ModeRow({ wide, children, controller, usePa }: {
  wide: boolean; children?: ReactNode; controller: PaController; usePa: UsePa
}) {
  const mode = usePa(s => s.mode)
  const { assistant, work } = usePa(s => s.identity.modeNames)
  const next: Mode = mode === 'pa' ? 'coding' : 'pa'
  const toggleLabel = `切到${next === 'pa' ? assistant : work}`
  return (
    <div className={css.top} data-wide={wide || undefined}>
      {wide
        ? <SegmentedControl id="pa-mode" label="界面" className={css.mode} value={mode}
          options={[{ value: 'pa', label: assistant }, { value: 'coding', label: work }]}
          onChange={v => { controller.setMode(v) }} />
        : <Tooltip label={toggleLabel} delayMs={300}>
          <button type="button" className={css.railMode} aria-label={toggleLabel} onClick={() => { controller.setMode(next) }}>
            {mode === 'pa' ? assistant : work}
          </button>
        </Tooltip>}
      {mode === 'coding' && <div className={css.below}>{children}</div>}
    </div>
  )
}
