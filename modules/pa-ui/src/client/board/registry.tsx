import type { Context } from '@deepseek-ai/cordis'
import type { ComponentType } from 'react'
import { useSyncExternalStore } from 'react'
import type { BoardWidget, BoardWidgetProps } from './contract.ts'

const SLOT = 'pa.board.widget' as const
type Registration = ComponentType<BoardWidgetProps> & { widget: BoardWidget }

export function registerWidget(ctx: Context, widget: BoardWidget, order: number) {
  const Entry: Registration = Object.assign((props: BoardWidgetProps) => {
    const Component = (props.phone && widget.phone?.compact) || widget.component
    return <Component {...props} />
  }, { widget })
  return ctx.slots.inject(SLOT, () => ctx.slots.register({ name: SLOT, id: widget.id, order }, Entry))
}

export function widgetCatalog(slots: Context['slots']) {
  const subscribe = (listener: () => void) => slots.subscribe(SLOT, listener)
  const version = () => slots.getVersion(SLOT)
  const read = () => slots.entriesOfSlot(SLOT).flatMap(({ component }) => {
    const widget = (component as Partial<Registration>).widget
    return widget ? [widget] : []
  })
  let cached: { version: ReturnType<typeof version>; widgets: BoardWidget[] } | undefined
  function snapshot() {
    const current = version()
    if (!cached || cached.version !== current) cached = { version: current, widgets: read() }
    return cached.widgets
  }
  return function useWidgets(): readonly BoardWidget[] {
    return useSyncExternalStore(subscribe, snapshot)
  }
}

export type UseWidgets = ReturnType<typeof widgetCatalog>
