
/** 一行淡色说明，可展开看原文。 */
import { useState, type ReactNode } from 'react'
import { DisclosureRow } from '@deepseek-ai/dsh-client-ui-primitives'
import css from './ui.module.css'

export function Row({ icon, title, summary, running, defaultOpen = false, children }: {
  icon: ReactNode
  title: string
  summary?: string | undefined
  running?: boolean
  defaultOpen?: boolean
  children?: ReactNode
}) {
  const [open, setOpen] = useState(defaultOpen)
  const expandable = children !== undefined && children !== null
  return (
    <DisclosureRow
      icon={icon} title={title} open={open && expandable} expandable={expandable} running={running}
      expandOnRowClick onToggle={() => { setOpen(v => !v) }}
      collapsedContent={summary ? <span className={css.rowSummary}>{summary}</span> : undefined}
    >
      <div className={css.rowBody}>{children}</div>
    </DisclosureRow>
  )
}

export const firstLine = (text: string): string => (text.trim().split('\n', 1)[0] ?? '').replaceAll('**', '').replace(/^(#+|[-*])\s+/, '')
