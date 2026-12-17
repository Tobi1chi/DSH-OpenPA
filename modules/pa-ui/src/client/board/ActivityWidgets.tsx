import { addDays, dateOf } from '../../shared/time.ts'
import { whenText, weekday } from '../today/timeline.ts'
import { sourceName } from '../ui/sources.ts'
import { activityHeat, heatLevel } from './activity.ts'
import type { BoardWidgetProps } from './contract.ts'
import css from './board.module.css'

const DAYS = ['一', '二', '三', '四', '五', '六', '日']
const month = (date: string) => Number(date.slice(5, 7))
const shortDate = (date: string) => month(date) + '/' + Number(date.slice(8))
const source = (id: string, { identity }: BoardWidgetProps) => sourceName(id, identity.agentName)

export function Empty({ text = '还没接上' }: { text?: string }) {
  return <p className={css.empty} data-pa-widget-empty="">{text}</p>
}

function HeatCell({ cell, selectDate }: {
  cell: ReturnType<typeof activityHeat>['cells'][number]; selectDate(date: string): void
}) {
  const { date, count } = cell
  const label = shortDate(date) + ' · ' + (count === undefined ? '还没到' : count + ' 件')
  return <button type="button" className={css.heatCell} data-level={heatLevel(count ?? 0)} data-future={count === undefined || undefined}
    title={label} aria-label={label} onClick={() => { selectDate(date) }} />
}

export function Heatmap({ data, today, selectDate }: BoardWidgetProps) {
  if (!data?.activity) return <Empty />
  const { cells, streak, peak } = activityHeat(today, data.activity)
  const labels = cells.filter((_, i) => i % 7 === 0)
  return <div className={css.heat}>
    <section className={css.heatLegend} aria-label="活跃程度由浅到深">少{[0, 1, 2, 3, 4].map(level => <i key={level} className={css.heatCell} data-level={level} />)}多</section>
    <div className={css.heatGraph}>
      <div className={css.heatMonths} aria-hidden="true">{labels.map(({ date }, index) => <span key={date}>{index === 0 || month(date) !== month(labels[index - 1]?.date ?? "") ? month(date) + '月' : ''}</span>)}</div>
      <div className={css.heatDays} aria-hidden="true">{DAYS.map((day, index) => <span key={day}>{index % 2 === 0 ? day : ''}</span>)}</div>
      <section className={css.heatGrid} aria-label="过去 26 周的活动">{cells.map(cell => <HeatCell key={cell.date} cell={cell} selectDate={selectDate} />)}</section>
    </div>
    <dl className={css.heatStats}>
      <div><dt>今天</dt><dd>{data.activity[today] ?? 0} 件</dd></div>
      <div><dt>连续活跃</dt><dd>{streak} 天</dd></div>
      <div><dt>最忙一天</dt><dd>{peak ? peak.count + ' 件' : '—'}{peak && <small> · {shortDate(peak.date)}</small>}</dd></div>
    </dl>
  </div>
}

export function PhoneHeat({ data, today, selectDate }: BoardWidgetProps) {
  if (!data?.activity) return <Empty />
  const { cells, total } = activityHeat(today, data.activity, 1)
  return <div className={css.phoneHeat}>
    <div>{cells.map((cell, index) => <div key={cell.date}>
      <HeatCell cell={cell} selectDate={selectDate} /><span>{DAYS[index]}</span>
    </div>)}</div>
    <span className="pa-meta">{total} 件 · 今天 {data.activity[today] ?? 0} 件</span>
  </div>
}

export function Recent(props: BoardWidgetProps) {
  const { data, timeZone, today, openEvents } = props
  if (!data?.recent) return <Empty />
  if (!data.recent.length) return <Empty text="暂无记录" />
  const days = new Map<string, typeof data.recent>()
  for (const row of data.recent) {
    const day = dateOf(row.at, timeZone)
    const group = days.get(day) ?? []
    group.push(row)
    days.set(day, group)
  }
  return <div className={css.activityList}>{[...days].map(([day, rows]) => <section key={day}>
    <h3 className="pa-meta">{day === today ? '今天' : day === addDays(today, -1) ? '昨天' : weekday(day) + ' · ' + shortDate(day)}</h3>
    <ul>{rows.map(row => <li key={row.id}>
      {row.cardId ? <button type="button" className="pa-link" onClick={() => { openEvents(row.cardId) }}>{row.title}</button> : <span>{row.title}</span>}
      <small className="pa-meta">{source(row.source, props)}</small>
    </li>)}</ul>
  </section>)}</div>
}

export function Digest(props: BoardWidgetProps) {
  const { data } = props
  if (!data?.digest) return <Empty />
  if (!data.digest.length) return <Empty text="暂无待看" />
  return <div className={css.activityList}><ul>{data.digest.map(item => <li key={item.id}>
    <span>{item.title}</span><small className="pa-meta">{source(item.source, props)}</small>
  </li>)}</ul></div>
}

export function MailOverview({ data, timeZone, now }: BoardWidgetProps) {
  if (!data?.mail) return <Empty />
  if (!data.mail.length) return <Empty text="暂无邮件" />
  return <ul className={css.mailOverview}>{data.mail.map(message => <li key={message.id}>
    <div><strong>{message.from.name || message.from.address}</strong><small className="pa-meta">{whenText(message.date, timeZone, now)}</small></div>
    <span>{message.subject || message.excerpt || '无主题'}</span>
  </li>)}</ul>
}
