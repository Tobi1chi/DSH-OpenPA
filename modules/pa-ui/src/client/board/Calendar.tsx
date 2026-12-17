import { fail as invariantFailure } from '../required.ts'
import { useState } from 'react'
import { shortDate, weekday } from '../today/timeline.ts'
import type { BoardWidgetProps } from './contract.ts'
import { calendarDays, changeCalendarDate } from './dates.ts'
import { useAgenda } from './useAgenda.ts'
import css from './board.module.css'

const WEEK = ['一', '二', '三', '四', '五', '六', '日']

export function Calendar({ date, today, data, selectDate }: BoardWidgetProps) {
  const [month, setMonth] = useState(true)
  const cells = calendarDays(date, month)
  const { days, status, reload } = useAgenda({ from: (cells[0] ?? invariantFailure("Expected cells")), to: (cells[cells.length - 1] ?? invariantFailure("Expected cells")) })
  const events = new Map(days.map(day => [day.date, day.events]))
  const selected = events.get(date) ?? (data?.date === date ? data.events : null)

  return <div className={css.calendar}>
    <div className={css.calendarBar}>
      <button className="pa-mini" type="button" aria-label={month ? '上个月' : '上一周'} onClick={() => { selectDate(changeCalendarDate(date, month, -1)) }}>‹</button>
      <strong>{Number(date.slice(0, 4))} 年 {Number(date.slice(5, 7))} 月</strong>
      <button className="pa-mini" type="button" aria-label={month ? '下个月' : '下一周'} onClick={() => { selectDate(changeCalendarDate(date, month, 1)) }}>›</button>
      <fieldset className="pa-segment" aria-label="日历范围">
        <button type="button" aria-pressed={month} onClick={() => { setMonth(true) }}>月</button>
        <button type="button" aria-pressed={!month} onClick={() => { setMonth(false) }}>周</button>
      </fieldset>
    </div>
    <div className={css.calendarGrid}>
      {WEEK.map(day => <span key={day} className="pa-meta">{day}</span>)}
      {cells.map(cell => {
        const count = events.get(cell)?.length ?? 0
        return <button type="button" key={cell} aria-pressed={cell === date} aria-current={cell === today ? 'date' : undefined}
          aria-label={`${shortDate(cell, today)} ${weekday(cell)}${count ? `，${count} 件日程` : ''}`}
          data-other={cell.slice(0, 7) !== date.slice(0, 7) || undefined} onClick={() => { selectDate(cell) }}>
          {Number(cell.slice(8))}<i data-marked={count > 0 || undefined} data-past={cell < today || undefined} />
        </button>
      })}
    </div>
    {status === 'error' ? <button className="pa-mini" type="button" onClick={reload}>重试</button> : (
      <div className={css.calendarSummary}><strong>{shortDate(date, today)} {weekday(date)}</strong>
        <span className="pa-meta">{selected?.map(event => event.title).join(' · ') || (selected ? '无日程' : status === 'loading' ? '加载中' : '还没接上')}</span>
      </div>
    )}
  </div>
}
