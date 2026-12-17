import { fail as invariantFailure } from '../required.ts'
import { useEffect, useState } from 'react'
import type { PropsRenderSlots } from '@deepseek-ai/dsh-client-ui-slots'
import type { UseSessionStatus } from '@deepseek-ai/dsh-client-ui-session/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import { DEFAULT_BOARD, type WidgetPlacement } from '../../shared/identity.ts'
import { addDays, dateOf } from '../../shared/time.ts'
import type { Action, AgendaEvent, Todo } from '../../shared/types.ts'
import type { PaController, UsePa } from '../mode.ts'
import { useForm, type PreferenceForm } from '../settings/form.ts'
import { EventEditor, TodoEditor } from '../today/Editor.tsx'
import { clock, weekday } from '../today/timeline.ts'
import { useDay } from '../today/useDay.ts'
import { PhoneTabs } from '../ui/PhoneTabs.tsx'
import { useAvatarSlot } from '../ui/sessionStatus.ts'
import type { BoardWidget, BoardWidgetProps } from './contract.ts'
import { cycleSpan, glanceWidgets, mergeLayout, movePlacement } from './layout.ts'
import { PhoneHeader, QuickInput, usePhone } from './Phone.tsx'
import type { UseWidgets } from './registry.tsx'
import css from './board.module.css'

type Editor = { kind: 'event'; event?: AgendaEvent } | { kind: 'todo'; todo: Todo }
type Draft = { rows: WidgetPlacement[]; revision: number | undefined }
interface Sessions {
  projectionsBySession: Record<string, { values?: { subagentCatalog?: readonly { id: SessionId }[] } }>
}
const EMPTY: readonly { id: SessionId }[] = []
const WIDGET_DRAG = 'application/x-pa-widget'

interface BoardProps extends PropsRenderSlots<'pa.board.widget'> {
  controller: PaController
  usePa: UsePa
  useWidgets: UseWidgets
  useSessionStatus: UseSessionStatus
  useSessions: <T>(select: (state: Sessions) => T) => T
  form: PreferenceForm
}

function widgetTitle(widget: BoardWidget, props: BoardWidgetProps): string {
  return (props.phone && widget.phone?.title) || (typeof widget.title === 'function' ? widget.title(props) : widget.title)
}

export function BoardPage({ controller, usePa, useWidgets, useSessionStatus, useSessions, renderSlot, form }: BoardProps) {
  const { identity, timeZone, mainId, phase, boardEditing, boardFull, boardDate: picked } = usePa(s => s)
  const phone = usePhone()
  const glance = phone && !boardFull && !boardEditing
  const widgets = useWidgets()
  const avatarSlot = useAvatarSlot(useSessionStatus, mainId)
  const tasks = useSessions(s => mainId === undefined ? EMPTY : s.projectionsBySession[mainId]?.values?.subagentCatalog ?? EMPTY)
  const running = useSessionStatus(s => tasks.filter(task => s.get(task.id)?.running).length)
  const [editor, setEditor] = useState<Editor>()
  const [actionError, setActionError] = useState('')
  const [layoutError, setLayoutError] = useState('')
  const [draft, setDraft] = useState<Draft>()
  const [saving, setSaving] = useState(false)
  useEffect(() => {
    if (!boardEditing) { setDraft(undefined); setLayoutError('') }
  }, [boardEditing])
  const day = useDay(glance ? undefined : picked)
  const { data, now } = day
  const zone = data?.timeZone ?? timeZone
  const today = dateOf(now, zone)
  const date = glance ? today : picked ?? today
  const selectDate = (value: string) => { controller.selectBoardDate(value === today ? undefined : value) }
  const apply = async (action: Action) => {
    setActionError('')
    try { await day.apply(action) }
    catch (error) { setActionError(error instanceof Error ? error.message : String(error)); throw error }
  }
  const props: BoardWidgetProps = {
    data, date, today, timeZone: zone, now, identity, avatarSlot, phone: glance, selectDate, apply,
    openChat: () => { controller.openChat() }, openEvents: cardId => { controller.openEvents(cardId) },
    openFullBoard: () => { controller.setBoardFull(true) },
    editEvent: event => { setEditor({ kind: 'event', event }) },
    editTodo: todo => { setEditor({ kind: 'todo', todo }) },
  }
  const config = useForm(form)
  const writable = config.status === 'ready' && config.writable
  const layout = config.value?.board ?? identity.board
  const rows = mergeLayout(boardEditing && draft ? { ...layout, desktop: draft.rows } : layout, widgets)
  const available = new Map(widgets.map(widget => [widget.id, widget]))
  const live = rows.filter(row => row.on && available.has(row.id))
  const hidden = rows.filter(row => !row.on && available.has(row.id))

  const setRows = (next: WidgetPlacement[]) => {
    if (!writable || saving) return
    setLayoutError('')
    setDraft({ rows: next, revision: draft?.revision ?? config.revision })
  }
  const update = (id: string, patch: Partial<WidgetPlacement>) => { setRows(rows.map(row => row.id === id ? { ...row, ...patch } : row)) }
  const finish = async () => {
    if (!draft) { controller.setBoardEditing(false); return }
    setSaving(true)
    setLayoutError('')
    try {
      if (!await form.mutate([{ op: 'set', path: ['board', 'desktop'], value: draft.rows.map(row => ({ ...row })) }], draft.revision)) {
        setDraft(undefined)
        setLayoutError('布局已刷新，请重新调整')
        return
      }
      setDraft(undefined)
      controller.setBoardEditing(false)
    } catch (error) {
      setLayoutError(error instanceof Error ? error.message : String(error))
    } finally { setSaving(false) }
  }

  const renderWidget = (widget: BoardWidget, row?: WidgetPlacement, position = 0) => {
    const title = widgetTitle(widget, props)
    const meta = widget.meta?.(props)
    return <section key={widget.id} className={css.frame} data-pa-widget={widget.id} data-span={row?.span}
      data-wide={glance && widget.phone?.wide || undefined} data-editing={boardEditing || undefined} aria-label={title}
      onDragOver={boardEditing && row ? event => {
        if (event.dataTransfer.types.includes(WIDGET_DRAG)) event.preventDefault()
      } : undefined}
      onDrop={boardEditing && row ? event => {
        const from = event.dataTransfer.getData(WIDGET_DRAG)
        if (!from) return
        event.preventDefault()
        setRows(movePlacement(rows, live, from, row.id))
      } : undefined}>
      <header>
        {boardEditing && row && !phone && <span className={css.drag} aria-hidden="true" draggable={!saving}
          title="拖动换位置" onDragStart={event => {
            event.dataTransfer.effectAllowed = 'move'
            event.dataTransfer.setData(WIDGET_DRAG, row.id)
          }}>⠿</span>}
        <h2>{title}</h2>{meta && <span className="pa-meta">{meta}</span>}
        <div className={css.widgetTools}>
          {boardEditing && row ? <>
            <button className="pa-mini" type="button" aria-label={`前移${title}`} disabled={saving || position <= 0}
              onClick={() => { setRows(movePlacement(rows, live, row.id, (live[position - 1] ?? invariantFailure("Expected live")).id)) }}>↑</button>
            <button className="pa-mini" type="button" aria-label={`后移${title}`} disabled={saving || position >= live.length - 1}
              onClick={() => { setRows(movePlacement(rows, live, row.id, (live[position + 1] ?? invariantFailure("Expected live")).id)) }}>↓</button>
            <button className="pa-mini" type="button" aria-label={`改${title}的宽度`} disabled={saving}
              onClick={() => { update(row.id, { span: cycleSpan(row.span, widget.minSpan) }) }}>{row.span}/12</button>
            <button className="pa-mini" type="button" aria-label={`从看板移除${title}`} disabled={saving}
              onClick={() => { update(row.id, { on: false }) }}>×</button>
          </> : <details className={css.widgetMenu}>
            <summary className="pa-mini" aria-label={`${title}更多操作`}>⋯</summary>
            <div><button type="button" className="pa-btn" disabled={!writable} onClick={event => {
              event.currentTarget.closest('details')?.removeAttribute('open')
              controller.openBoard(true)
            }}>编辑看板</button></div>
          </details>}
        </div>
      </header>
      {renderSlot('pa.board.widget', props, { only: widget.id })}
    </section>
  }

  const report = layoutError || actionError || day.error
  const compactWidgets = glance ? glanceWidgets(layout.phone, widgets.flatMap(widget => widget.phone ? [{
    id: widget.id, widget, priority: widget.phone.priority, urgency: widget.phone.urgency?.(props),
  }] : [])) : []

  return <div className={css.page} data-pa-board="" data-pa-page="" data-glance={glance || undefined}>
    {glance ? <>
      <PhoneHeader context={props} phase={phase} running={running} />
      <div className={css.phoneContent}>
        {report && <p className="pa-error" role="alert">{report}</p>}
        <div className={css.phoneGrid}>{compactWidgets.map(({ widget }) => renderWidget(widget))}</div>
        <button type="button" className={`pa-link ${css.fullLink}`} onClick={props.openFullBoard}>完整看板 ›</button>
      </div>
      <QuickInput controller={controller} agentName={identity.agentName} ready={phase === 'ready'} />
    </> : <div className={css.scroll}>
      <div className={css.inner}>
        <header className={css.pageHeader}>
          <section aria-label="看板">
            <h1>{Number(date.slice(5, 7))} 月 {Number(date.slice(8))} 日</h1>
            <span>{weekday(date)} · {clock(now, zone)}</span>
          </section>
          <div className={css.pageActions}>
            {phone && !boardEditing && <button type="button" className="pa-btn" onClick={() => { controller.setBoardFull(false) }}>返回首页</button>}
            <button type="button" className="pa-btn" aria-label="前一天" onClick={() => { selectDate(addDays(date, -1)) }}>‹</button>
            <button type="button" className="pa-btn" onClick={() => { selectDate(today) }}>今天</button>
            <button type="button" className="pa-btn" aria-label="后一天" onClick={() => { selectDate(addDays(date, 1)) }}>›</button>
            <button type="button" className="pa-btn" data-primary={boardEditing || undefined} aria-pressed={boardEditing}
              disabled={saving || (!boardEditing && !writable)} onClick={() => {
                if (boardEditing) void finish()
                else { setDraft(undefined); setLayoutError(''); controller.setBoardEditing(true) }
              }}>{saving ? '保存中' : boardEditing ? '完成' : '编辑看板'}</button>
          </div>
        </header>
        {boardEditing && <div className={css.library}>
          <strong>添加组件</strong>
          {hidden.map(({ id }) => <button className="pa-btn" type="button" key={id} disabled={saving}
            onClick={() => { update(id, { on: true }) }}>＋ {widgetTitle((available.get(id) ?? invariantFailure("Expected available.get")), props)}</button>)}
          {!hidden.length && <span className="pa-meta">全在看板上了</span>}
          <button type="button" className="pa-btn" disabled={saving} onClick={() => { setRows(mergeLayout(DEFAULT_BOARD, widgets)) }}>恢复默认</button>
        </div>}
        {report && <p className="pa-error" role="alert">{report}</p>}
        <div className={css.grid}>{live.map((row, i) => renderWidget((available.get(row.id) ?? invariantFailure("Expected available.get")), row, i))}</div>
      </div>
    </div>}
    <PhoneTabs active="board" agentName={identity.agentName} controller={controller} />
    {editor?.kind === 'event' && <EventEditor event={editor.event} date={date} timeZone={zone} agentName={identity.agentName} submit={apply}
      onClose={() => { setEditor(undefined) }} remove={(event, once) => {
        void apply({ op: 'event.remove', id: event.id, once }).then(() => { setEditor(undefined) }, () => {})
      }} />}
    {editor?.kind === 'todo' && <TodoEditor todo={editor.todo} timeZone={zone} submit={apply}
      onClose={() => { setEditor(undefined) }} remove={todo => {
        void apply({ op: 'todo.remove', id: todo.id }).then(() => { setEditor(undefined) }, () => {})
      }} />}
  </div>
}
