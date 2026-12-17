import { fail as invariantFailure } from '../required.ts'
import { useRef, useState } from 'react'
import { addDays, dateOf } from '../../shared/time.ts'
import type { Card } from '../../shared/types.ts'
import { Avatar } from '../ui/Avatar.tsx'
import { Channels } from '../ui/Channels.tsx'
import { sourceName } from '../ui/sources.ts'
import { cardStatus, clock, dueView, duration, greeting, headline, planDay, splitTodos, whenText } from '../today/timeline.ts'
import { activityHeat } from './activity.ts'
import { Digest, Empty, Heatmap, MailOverview, PhoneHeat, Recent } from './ActivityWidgets.tsx'
import { Calendar } from './Calendar.tsx'
import { Timeline } from './Timeline.tsx'
import type { BoardWidget, BoardWidgetProps } from './contract.ts'
import { cardsForDay, todosForDay, upcomingItems, waitingItems } from './data.ts'
import { useAgenda } from './useAgenda.ts'
import css from './board.module.css'


const waiting = ({ data, date, today, now, timeZone }: BoardWidgetProps) => waitingItems(data, date, today, now, timeZone)
const things = ({ data, date, today, timeZone }: BoardWidgetProps) => cardsForDay(data?.cards ?? [], date, today, timeZone)

function Summary({ data, date, today, identity, avatarSlot, now, timeZone, openChat }: BoardWidgetProps) {
  const events = data?.date === date ? data.events : null
  const text = date === today
    ? headline(planDay(events ?? [], date, timeZone, now), now, events != null)
    : events && (events.length ? `${events.length} 件日程` : '无日程')
  return <div className={css.summary}>
    <Avatar identity={identity} slot={avatarSlot} />
    <div>
      <p>{date === today && `${greeting(now, timeZone)}${identity.userTitle}。`}{text}</p>
      <span className="pa-meta">{events != null ? '日程 · ' : ''}{clock(now, timeZone)} · </span>
      <button type="button" className="pa-link" onClick={openChat}>和{identity.agentName}接着说</button>
    </div>
  </div>
}

function WaitItem({ item, context }: { item: ReturnType<typeof waiting>[number]; context: BoardWidgetProps }) {
  return <div className={css.waitItem}>
    <div className={css.waitMeta}><span className={css.waitTag}>{item.kind === 'card' ? '等你' : '提醒'}</span>
      {item.at && <span className="pa-meta">{whenText(item.at, context.timeZone, context.now)}</span>}</div>
    <strong>{item.title}</strong>
    {item.detail && <p>{item.detail}</p>}
    <button type="button" className="pa-btn" onClick={item.kind === 'card' ? () => { context.openEvents(item.cardId) } : context.openChat}>
      {item.kind === 'card' ? '看事件' : `和${context.identity.agentName}说`}
    </button>
  </div>
}

function Waiting({ context }: { context: BoardWidgetProps }) {
  const items = waiting(context)
  const box = useRef<HTMLDivElement>(null)
  if (!items.length) return <Empty text={context.data?.cards != null || context.data?.reminders != null ? '没有等你的事' : undefined} />
  return <>
    {items.length > 2 && <div className={css.waitArrows}>
      {([-1, 1] as const).map(step => <button className="pa-mini" type="button" key={step} aria-label={step < 0 ? '向左看' : '向右看'}
        onClick={() => { box.current?.scrollBy({ left: step * box.current.clientWidth / 2, behavior: 'smooth' }) }}>{step < 0 ? '‹' : '›'}</button>)}
    </div>}
    <div ref={box} className={css.waitRail} data-scroll={items.length > 2 || undefined} tabIndex={items.length > 2 ? 0 : undefined}>
      {items.map(item => <WaitItem key={item.key} item={item} context={context} />)}
    </div>
  </>
}

function PhoneWaiting(context: BoardWidgetProps) {
  const [selected, setSelected] = useState(0)
  const items = waiting(context)
  const index = items.length ? selected % items.length : 0
  const item = items[index]
  if (!item) return <Empty text={context.data?.cards != null || context.data?.reminders != null ? '没有等你的事' : undefined} />
  return <>
    <WaitItem item={item} context={context} />
    {items.length > 1 && <section className={css.waitDots} aria-label={`第 ${index + 1} 件，共 ${items.length} 件`}>
      {items.map((row, i) => <button type="button" key={row.key} aria-label={`第 ${i + 1} 件`} aria-pressed={i === index} onClick={() => { setSelected(i) }}><i /></button>)}
      <button type="button" className="pa-link" onClick={() => { setSelected(index + 1) }}>下一件 ›</button>
    </section>}
  </>
}

function Next({ today, now, timeZone, data }: BoardWidgetProps) {
  const { days, status, reload } = useAgenda({ from: today, to: addDays(today, 6) })
  const events = new Map(days.flatMap(day => (day.events ?? []).map(event => [event.id, event] as const)))
  const items = upcomingItems([...events.values()], data?.reminders ?? [], now)
  if (!items.length) {
    if (status === 'error') return <button className="pa-mini" type="button" onClick={reload}>重试</button>
    return <Empty text={status === 'loading' ? '加载中' : days.some(day => day.events != null) || data?.reminders != null ? '暂无安排' : undefined} />
  }
  return <div className={css.next}>
    <span className="pa-meta">{duration((items[0] ?? invariantFailure("Expected items")).at - now)}后</span>
    {items.map(item => <div className={css.scheduleRow} key={item.id}>
      <time>{dateOf(item.at, timeZone) === today ? clock(item.at, timeZone) : whenText(new Date(item.at).toISOString(), timeZone, now)}</time>
      <span>{item.title}</span>
    </div>)}
  </div>
}

function Todos(props: BoardWidgetProps) {
  const { data, date, today, now, timeZone, apply, editTodo } = props
  const [title, setTitle] = useState('')
  const [adding, setAdding] = useState(false)
  if (data?.todos == null) return <Empty />
  const rows = todosForDay(data.todos, date, today, timeZone)
  const { open } = splitTodos(rows, timeZone, now)
  const done = rows.filter(todo => todo.done)
  return <div className={css.todos}>
    {!rows.length && <Empty text="没有待办" />}
    {[...open, ...done].map(todo => {
      const due = dueView(todo.due, timeZone, now)
      return <div key={todo.id} className={css.todoRow} data-done={todo.done || undefined}>
        <input type="checkbox" aria-label={todo.title} checked={todo.done}
          onChange={event => { void apply({ op: 'todo.update', id: todo.id, patch: { done: event.target.checked } }).catch(() => {}) }} />
        <button type="button" onClick={() => { editTodo(todo) }}>{todo.title}</button>
        {due && !todo.done && <small data-overdue={due.tone === 'overdue' || undefined}>{due.text}</small>}
      </div>
    })}
    <form className={css.todoForm} onSubmit={event => {
      event.preventDefault()
      if (!title.trim()) return
      setAdding(true)
      void apply({ op: 'todo.add', title: title.trim(), due: date === today ? undefined : date }).then(
        () => { setTitle(''); setAdding(false) }, () => { setAdding(false) })
    }}>
      <input className="pa-field" aria-label="加待办" placeholder="加一条待办" value={title} onChange={event => { setTitle(event.target.value) }} />
      <button className="pa-mini" type="submit" aria-label="添加待办" disabled={adding || !title.trim()}>＋</button>
    </form>
  </div>
}

function PhoneTodos(props: BoardWidgetProps) {
  if (!props.data?.todos) return <Empty />
  const open = todosForDay(props.data.todos, props.date, props.today, props.timeZone).filter(todo => !todo.done)
  return <button type="button" className={css.phoneStat} onClick={props.openFullBoard}>
    <strong>{open.length}</strong><span> 未完成</span>{open[0] && <small>{open[0].title}</small>}
  </button>
}

function CardRows({ cards, timeZone, now, agentName }: { cards: readonly Card[]; timeZone: string; now: number; agentName: string }) {
  return <ul className={css.cardRows}>
    {cards.map(card => {
      const status = cardStatus(card)
      const meta = [card.owner && sourceName(card.owner, agentName), card.deadline && whenText(card.deadline, timeZone, now)].filter(Boolean).join(' · ')
      return <li key={card.id}>
        <div><strong>{card.goal}</strong>{card.next && <p>{card.next}</p>}{meta && <small>{meta}</small>}</div>
        <span className={css.cardStatus} data-tone={status.tone}>{status.text}</span>
      </li>
    })}
  </ul>
}

function Things(props: BoardWidgetProps) {
  const cards = things(props)
  return cards.length ? <>
    <CardRows cards={cards} timeZone={props.timeZone} now={props.now} agentName={props.identity.agentName} />
    <button className="pa-link" type="button" onClick={() => { props.openEvents() }}>查看事件 ›</button>
  </> : <Empty text={props.data?.cards ? '没有进行中的事件' : undefined} />
}

function PhoneThings(props: BoardWidgetProps) {
  const cards = things(props)
  if (!props.data?.cards) return <Empty />
  return <button type="button" className={css.phoneStat} onClick={() => { props.openEvents() }}>
    <strong>{cards.length}</strong><span> 件进行中</span>
    {cards.length > 0 && <small>{cards.slice(0, 2).map(card => card.goal).join(' · ')}</small>}
  </button>
}

function ChannelWidget({ data }: BoardWidgetProps) { return <Channels channels={data?.channels} /> }

export const BUILTINS: readonly BoardWidget[] = [
  { id: 'say', title: ({ identity }) => `${identity.agentName}一句话`, defaultSpan: 12, minSpan: 4, component: Summary },
  { id: 'wait', title: '等你', defaultSpan: 12, minSpan: 4, component: props => <Waiting context={props} />,
    meta: props => waiting(props).length ? `${waiting(props).length} 件` : undefined,
    phone: { priority: 0, compact: PhoneWaiting, wide: true } },
  { id: 'heat', title: '过去半年', defaultSpan: 8, minSpan: 4, component: Heatmap,
    meta: ({ data, today, phone }) => !phone && data?.activity ? activityHeat(today, data.activity).total + ' 件' : undefined,
    phone: { priority: 30, compact: PhoneHeat, title: '这周' } },
  { id: 'cal', title: '日历', defaultSpan: 4, minSpan: 4, component: Calendar },
  { id: 'tl', title: '时间线', defaultSpan: 4, minSpan: 4, component: Timeline, phone: { priority: 10, title: '接下来', compact: Next, wide: true } },
  { id: 'todo', title: '待办', defaultSpan: 4, minSpan: 4, component: Todos, phone: { priority: 40, compact: PhoneTodos } },
  { id: 'recent', title: '最近', defaultSpan: 4, minSpan: 4, component: Recent,
    meta: ({ data }) => data?.recent?.length ? '3 天 · ' + data.recent.length + ' 条' : undefined },
  { id: 'things', title: '进行中的事件', defaultSpan: 8, minSpan: 4, component: Things,
    meta: props => things(props).length ? `${things(props).length} 件` : undefined,
    phone: { priority: 20, title: '事件', compact: PhoneThings } },
  { id: 'brief', title: '攒着晨报说', defaultSpan: 4, minSpan: 4, component: Digest,
    meta: ({ data, now, timeZone }) => data?.digest ? [data.digest.length + ' 件', data.nextDigestAt && whenText(data.nextDigestAt, timeZone, now)].filter(Boolean).join(' · ') : undefined },
  { id: 'channels', title: '通道', defaultSpan: 4, minSpan: 4, defaultOn: false, component: ChannelWidget,
    phone: { priority: 50, compact: ChannelWidget } },
  { id: 'mail', title: '邮件速览', defaultSpan: 4, minSpan: 4, defaultOn: false, component: MailOverview },
]
