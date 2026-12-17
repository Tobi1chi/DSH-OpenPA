import { fail as invariantFailure } from '../required.ts'
import type { BoardLayout, PhoneLayout, WidgetPlacement } from '../../shared/identity.ts'

export const SPANS = [4, 6, 8, 12] as const
export const PHONE_MAIN = new Set(['wait', 'tl'])
export const PHONE_EXTRA = 2

interface WidgetDefault {
  id: string
  defaultSpan: number
  minSpan: number
  defaultOn?: boolean
}

function normalSpan(span: number, widget: WidgetDefault): number {
  const choice = SPANS.find(candidate => candidate >= widget.minSpan && candidate >= span)
  return choice ?? 12
}

export function cycleSpan(span: number, minSpan: number): number {
  const allowed = SPANS.filter(candidate => candidate >= minSpan)
  return allowed[(allowed.findIndex(candidate => candidate === span) + 1) % allowed.length] ?? 12
}

/** Retain placements for unloaded plugins when saving an otherwise unrelated edit. */
export function mergeLayout(layout: BoardLayout, widgets: readonly WidgetDefault[]): WidgetPlacement[] {
  const saved = new Map<string, WidgetPlacement>()
  for (const row of layout.desktop) if (!saved.has(row.id)) saved.set(row.id, row)
  const placements = [...saved.values()].sort((a, b) => a.order - b.order)
  for (const widget of widgets) {
    if (!saved.has(widget.id)) placements.push({
      id: widget.id, on: widget.defaultOn ?? true, span: widget.defaultSpan, order: placements.length,
    })
  }
  const byId = new Map(widgets.map(widget => [widget.id, widget]))
  return placements.map((row, order) => {
    const widget = byId.get(row.id)
    return { ...row, order, span: widget ? normalSpan(row.span, widget) : row.span }
  })
}

export function movePlacement(rows: readonly WidgetPlacement[], shown: readonly WidgetPlacement[], id: string, target: string): WidgetPlacement[] {
  const from = shown.findIndex(row => row.id === id)
  const to = shown.findIndex(row => row.id === target)
  if (from < 0 || to < 0 || from === to) return [...rows]
  const reordered = [...shown]
  reordered.splice(from, 1)
  reordered.splice(to, 0, (shown[from] ?? invariantFailure("Expected shown")))
  const order = new Map(reordered.map((row, i) => [row.id, (shown[i] ?? invariantFailure("Expected shown")).order]))
  return rows.map(row => ({ ...row, order: order.get(row.id) ?? row.order })).sort((a, b) => a.order - b.order)
}

export function orderPhone<T extends { id: string; priority: number; urgency?: number }>(phone: PhoneLayout, widgets: readonly T[]): T[] {
  const byId = new Map(widgets.map(widget => [widget.id, widget]))
  const pinned = [...new Set(phone.pins)].flatMap(id => {
    const widget = byId.get(id)
    if (!widget) return []
    byId.delete(id)
    return [widget]
  })
  const score = (widget: T) => widget.priority - (phone.order === 'auto' ? widget.urgency ?? 0 : 0)
  if (phone.order === 'auto') pinned.sort((a, b) => score(a) - score(b))
  return [...pinned, ...[...byId.values()].sort((a, b) => score(a) - score(b))]
}

export function glanceWidgets<T extends { id: string; priority: number; urgency?: number }>(phone: PhoneLayout, widgets: readonly T[]): T[] {
  const ordered = orderPhone(phone, widgets)
  const extras = new Set(ordered.filter(widget => !PHONE_MAIN.has(widget.id)).slice(0, PHONE_EXTRA))
  return ordered.filter(widget => PHONE_MAIN.has(widget.id) || extras.has(widget))
}
