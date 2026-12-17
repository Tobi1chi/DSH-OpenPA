
/** 日程与待办的编辑框。 */
import { useId, useState, type ReactNode } from 'react'
import { Button, Checkbox, Input, Modal } from '@deepseek-ai/dsh-client-ui-primitives'
import { addDays, dateOf, isDate, pad, zoned, zonedIso } from '../../shared/time.ts'
import type { Action, AgendaEvent, Todo } from '../../shared/types.ts'
import { repeatText } from './timeline.ts'
import css from './today.module.css'

type Submit = (action: Action) => Promise<void>

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId()
  return <div className={css.field}><label htmlFor={id}>{label}</label>{children(id)}</div>
}

function useSubmit(submit: Submit, onClose: () => void) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const run = (action: Action) => {
    setBusy(true)
    setError(undefined)
    submit(action).then(onClose, (e: unknown) => { setError(e instanceof Error ? e.message : String(e)); setBusy(false) })
  }
  return { busy, error, setError, run }
}

function Shell({ title, busy, error, remove, onClose, onSubmit, children }: {
  title: string; busy: boolean; error: string | undefined; remove?: ReactNode; onClose: () => void; onSubmit: () => void; children: ReactNode
}) {
  return (
    <Modal open title={title} closeLabel="关闭" onClose={onClose} className={css.dialog}
      footer={<div className={css.dialogFooter}>
        {remove}
        <span className={css.grow} />
        <Button variant="outline" onClick={onClose}>取消</Button>
        <Button variant="primary" disabled={busy} onClick={onSubmit}>保存</Button>
      </div>}>
      <form className={css.form} onSubmit={(e) => { e.preventDefault(); onSubmit() }}>
        {children}
        {error !== undefined && <p className={css.formError} role="alert">{error}</p>}
        <button type="submit" hidden />
      </form>
    </Modal>
  )
}

const clockOf = (iso: string | undefined, timeZone: string): string => {
  if (!iso || isDate(iso)) return ''
  const z = zoned(Date.parse(iso), timeZone)
  return `${pad(z.hour)}:${pad(z.minute)}`
}

/** 新日程默认放在下一个整点。 */
function defaultStart(date: string, timeZone: string): string {
  const z = zoned(Date.now(), timeZone)
  return z.date === date && z.hour < 23 ? `${pad(z.hour + 1)}:00` : '09:00'
}

export function EventEditor({ event, date, timeZone, agentName, submit, remove, onClose }: {
  event?: AgendaEvent | undefined
  date: string
  timeZone: string
  agentName: string
  submit: Submit
  remove: (event: AgendaEvent, once: boolean) => void
  onClose: () => void
}) {
  const allDay0 = event ? event.allDay === true || isDate(event.start) : false
  const start0 = event ? (allDay0 ? '' : clockOf(event.start, timeZone)) : defaultStart(date, timeZone)
  const endDate0 = event?.end && !allDay0 ? dateOf(Date.parse(event.end), timeZone) : ''
  const [title, setTitle] = useState(event?.title ?? '')
  const [day, setDay] = useState(event ? (allDay0 ? event.start : dateOf(Date.parse(event.start), timeZone)) : date)
  const [allDay, setAllDay] = useState(allDay0)
  const [start, setStart] = useState(start0)
  const [end, setEnd] = useState(event ? (allDay0 ? '' : clockOf(event.end, timeZone)) : '')
  const [location, setLocation] = useState(event?.location ?? '')
  const [notes, setNotes] = useState(event?.notes ?? '')
  const { busy, error, setError, run } = useSubmit(submit, onClose)
  const repeating = event?.repeat !== undefined

  const save = () => {
    if (!title.trim()) { setError('写个标题'); return }
    if (!repeating && !day) { setError('选个日期'); return }
    if (!repeating && !allDay && !start) { setError('选个开始时间'); return }
    const range = () => {
      if (allDay) return { start: day, end: null as string | null }
      // 结束早于开始当作跨到第二天；原来就跨多天的，没动时间就保留原来的结束日期。
      const endDay = event && endDate0 && end === clockOf(event?.end, timeZone) && day === dateOf(Date.parse(event.start), timeZone) ? endDate0
        : end && end <= start ? addDays(day, 1) : day
      return { start: zonedIso(day, start, timeZone), end: end ? zonedIso(endDay, end, timeZone) : null }
    }
    if (!event) {
      const r = range()
      run({ op: 'event.add', event: {
        title: title.trim(), start: r.start, ...(r.end ? { end: r.end } : {}), ...(allDay ? { allDay: true } : {}),
        ...(location.trim() ? { location: location.trim() } : {}), ...(notes.trim() ? { notes: notes.trim() } : {}),
      } })
      return
    }
    // 只发改了的字段；重复日程不在这里改时间，免得挪动整组的起点。
    const patch: Extract<Action, { op: 'event.update' }>['patch'] = {}
    if (title.trim() !== event.title) patch.title = title.trim()
    if (location.trim() !== (event.location ?? '')) patch.location = location.trim() || null
    if (notes.trim() !== (event.notes ?? '')) patch.notes = notes.trim() || null
    const timeChanged = allDay !== allDay0 || start !== start0 || end !== (allDay0 ? '' : clockOf(event.end, timeZone))
      || day !== (allDay0 ? event.start : dateOf(Date.parse(event.start), timeZone))
    if (!repeating && timeChanged) {
      const r = range()
      patch.start = r.start
      patch.end = r.end
      if (allDay !== allDay0) patch.allDay = allDay
    }
    if (Object.keys(patch).length === 0) { onClose(); return }
    run({ op: 'event.update', id: event.id, patch })
  }

  return (
    <Shell title={event ? '日程' : '新日程'} busy={busy} error={error} onClose={onClose} onSubmit={save}
      remove={event && (repeating
        ? <>
          <Button variant="ghost" className={css.danger} disabled={busy} onClick={() => { remove(event, true) }}>删这一次</Button>
          <Button variant="ghost" className={css.danger} disabled={busy} onClick={() => { remove(event, false) }}>删整组</Button>
        </>
        : <Button variant="ghost" className={css.danger} disabled={busy} onClick={() => { remove(event, false) }}>删除</Button>)}>
      <Field label="标题">{id => <Input id={id} data-modal-autofocus value={title} onChange={(e) => { setTitle(e.target.value) }} />}</Field>
      {event?.repeat
        ? <p className={css.hint}>{repeatText(event.repeat)}重复。标题、地点、备注会改整组；要改时间，直接跟{agentName}说。</p>
        : <>
          <div className={css.fields}>
            <Field label="日期">{id => <Input id={id} type="date" value={day} onChange={(e) => { setDay(e.target.value) }} />}</Field>
            {!allDay && <>
              <Field label="开始">{id => <Input id={id} type="time" value={start} onChange={(e) => { setStart(e.target.value) }} />}</Field>
              <Field label="结束">{id => <Input id={id} type="time" value={end} onChange={(e) => { setEnd(e.target.value) }} />}</Field>
            </>}
          </div>
          <Checkbox checked={allDay} onChange={setAllDay} label="全天" />
        </>}
      <Field label="地点">{id => <Input id={id} value={location} onChange={(e) => { setLocation(e.target.value) }} />}</Field>
      <Field label="备注">{id => <textarea id={id} className={css.textarea} rows={3} value={notes} onChange={(e) => { setNotes(e.target.value) }} />}</Field>
    </Shell>
  )
}

export function TodoEditor({ todo, timeZone, submit, remove, onClose }: {
  todo: Todo; timeZone: string; submit: Submit; remove: (todo: Todo) => void; onClose: () => void
}) {
  const day0 = todo.due ? (isDate(todo.due) ? todo.due : dateOf(Date.parse(todo.due), timeZone)) : ''
  const time0 = clockOf(todo.due, timeZone)
  const [title, setTitle] = useState(todo.title)
  const [day, setDay] = useState(day0)
  const [time, setTime] = useState(time0)
  const [notes, setNotes] = useState(todo.notes ?? '')
  const { busy, error, setError, run } = useSubmit(submit, onClose)
  const save = () => {
    if (!title.trim()) { setError('写个标题'); return }
    const patch: Extract<Action, { op: 'todo.update' }>['patch'] = {}
    if (title.trim() !== todo.title) patch.title = title.trim()
    if (notes.trim() !== (todo.notes ?? '')) patch.notes = notes.trim() || null
    if (day !== day0 || time !== time0) patch.due = day ? (time ? zonedIso(day, time, timeZone) : day) : null
    if (Object.keys(patch).length === 0) { onClose(); return }
    run({ op: 'todo.update', id: todo.id, patch })
  }
  return (
    <Shell title="待办" busy={busy} error={error} onClose={onClose} onSubmit={save}
      remove={<Button variant="ghost" className={css.danger} disabled={busy} onClick={() => { remove(todo) }}>删除</Button>}>
      <Field label="标题">{id => <Input id={id} data-modal-autofocus value={title} onChange={(e) => { setTitle(e.target.value) }} />}</Field>
      <div className={css.fields}>
        <Field label="到期">{id => <Input id={id} type="date" value={day} onChange={(e) => { setDay(e.target.value) }} />}</Field>
        <Field label="时间">{id => <Input id={id} type="time" value={time} disabled={!day} onChange={(e) => { setTime(e.target.value) }} />}</Field>
      </div>
      <Field label="备注">{id => <textarea id={id} className={css.textarea} rows={3} value={notes} onChange={(e) => { setNotes(e.target.value) }} />}</Field>
    </Shell>
  )
}
