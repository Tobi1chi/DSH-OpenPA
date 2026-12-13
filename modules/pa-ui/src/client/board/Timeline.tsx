import { useCallback, useLayoutEffect, useRef, useState } from 'react'
import { clock, dayTitle, planDay, shortDate, weekday } from '../today/timeline.ts'
import type { AgendaDay } from '../../shared/types.ts'
import type { BoardWidgetProps } from './contract.ts'
import { dateOfValue } from './data.ts'
import { sourceName } from '../ui/sources.ts'
import { nextTimelinePage, timelineWindow } from './dates.ts'
import { usePhone } from './Phone.tsx'
import { useAgenda } from './useAgenda.ts'
import css from './board.module.css'

export const Timeline = (props: BoardWidgetProps) => <TimelineView key={props.date} {...props} />

function TimelineView(props: BoardWidgetProps) {
  const { date, today, now, timeZone, selectDate, editEvent, data } = props
  const phone = usePhone()
  const [window, setWindow] = useState(() => timelineWindow(date))
  const box = useRef<HTMLDivElement>(null)
  const height = useRef(0)
  const first = useRef<string>()
  const anchor = useRef(true)
  const paging = useRef(false)
  const beforeUpdate = useCallback(() => { height.current = box.current?.scrollHeight ?? 0 }, [])
  const { days, status, reload } = useAgenda(window, beforeUpdate)

  const jump = (smooth: boolean) => {
    const element = box.current
    const target = element?.querySelector<HTMLElement>(date === today ? '[data-now]' : '[data-selected-day]')
    if (!element || !target) return
    if (phone) {
      if (smooth) target.scrollIntoView({ behavior: 'smooth', block: 'start' })
      return
    }
    element.scrollTo({ top: Math.max(0, target.getBoundingClientRect().top - element.getBoundingClientRect().top + element.scrollTop - 80),
      behavior: smooth ? 'smooth' : 'instant' })
  }
  useLayoutEffect(() => {
    const start = days[0]?.date
    if (!start) return
    if (anchor.current) { jump(false); anchor.current = false }
    else if (first.current !== undefined && start < first.current && box.current) {
      box.current.scrollTop += box.current.scrollHeight - height.current
    }
    first.current = start
  }, [days])
  useLayoutEffect(() => { if (status !== 'loading') paging.current = false }, [status, days])

  const page = (direction: 'older' | 'newer') => {
    if (paging.current || status !== 'ready') return
    paging.current = true
    const next = nextTimelinePage(window, direction)
    setWindow(direction === 'older' ? { ...window, from: next.from } : { ...window, to: next.to })
  }

  return <>
    <div className={css.timelineTools}>
      <button type="button" className="pa-mini" onClick={() => { if (date === today) jump(true); else selectDate(today) }}>回到现在</button>
      {data?.events != null && <button type="button" className="pa-mini" onClick={() => { editEvent() }}>＋ 日程</button>}
    </div>
    <div className={css.timeline} ref={box} tabIndex={0} aria-label="时间线"
      onScroll={phone ? undefined : event => {
        const element = event.currentTarget
        if (element.scrollTop <= 8) page('older')
        else if (element.scrollHeight - element.clientHeight - element.scrollTop <= 8) page('newer')
      }}
      onWheel={phone ? undefined : event => {
        if (event.deltaY < 0 && event.currentTarget.scrollTop <= 0) page('older')
        if (event.deltaY > 0 && event.currentTarget.scrollHeight <= event.currentTarget.clientHeight) page('newer')
      }}>
      <button type="button" className={css.pageMore} disabled={status !== 'ready'} onClick={() => { page('older') }}>更早</button>
      {days.map(day => <TimelineDay key={day.date} {...props} day={day} />)}
      {status === 'loading' && <p className="pa-meta" role="status">加载中</p>}
      {status === 'error' && <button type="button" className="pa-mini" onClick={reload}>重试</button>}
      <button type="button" className={css.pageMore} disabled={status !== 'ready'} onClick={() => { page('newer') }}>之后</button>
    </div>
  </>
}

function TimelineDay({ day, date, today, now, timeZone, editEvent, data, identity }: BoardWidgetProps & { day: AgendaDay }) {
  const plan = planDay(day.events ?? [], day.date, timeZone, now)
  const reminders = (data?.reminders ?? []).filter(item => dateOfValue(item.at, timeZone) === day.date)
  const rows = [
    ...plan.slots.map(slot => ({ key: slot.event.id, at: slot.startMs, title: slot.event.title, label: slot.fromBefore ? '接前一天' : clock(slot.startMs, timeZone),
      meta: [slot.event.location, sourceName(slot.event.source, identity.agentName)].filter(Boolean).join(' · '), event: slot.event })),
    ...reminders.map(item => ({ key: `reminder-${item.id}`, at: Date.parse(item.at), title: item.note, label: clock(Date.parse(item.at), timeZone), meta: '提醒', event: undefined })),
  ].sort((a, b) => a.at - b.at)
  const index = rows.findIndex(row => row.at > now)
  const marker = (position: number) => day.date === today && (index < 0 ? rows.length : index) === position
    ? <div className={css.now} data-now="" role="separator" aria-label={`现在 ${clock(now, timeZone)}`}>{clock(now, timeZone)}<i /></div> : null

  return <section className={css.timelineDay} data-selected-day={date === day.date || undefined}>
    <h3>{dayTitle(day.date, today)} <small>{shortDate(day.date, today)} · {weekday(day.date)}</small></h3>
    {plan.allDay.map(event => <button key={event.id} type="button" className={css.scheduleRow} onClick={() => { editEvent(event) }}>
      <time>全天</time><span>{event.title}<small>{sourceName(event.source, identity.agentName)}</small></span>
    </button>)}
    {rows.map(({ key, label, title, meta, event }, i) => (
      <div key={key}>{marker(i)}
        {event ? <button type="button" className={css.scheduleRow} onClick={() => { editEvent(event) }}>
          <time>{label}</time><span>{title}<small>{meta}</small></span>
        </button> : <div className={css.scheduleRow}><time>{label}</time><span>{title}<small>{meta}</small></span></div>}
      </div>
    ))}
    {marker(rows.length)}
    {plan.allDay.length + rows.length === 0 && <p className="pa-meta">{day.events ? '无日程' : '还没接上'}</p>}
  </section>
}
