import { useEffect, useRef, useState } from 'react'
import type { CardMail } from '../../shared/types.ts'
import { readCardMail } from '../api.ts'
import { whenText } from '../today/timeline.ts'
import css from './events.module.css'

export function MailDrawer({ cardId, reference, zone, now, close }: {
  cardId: string; reference: string; zone: string; now: number; close(): void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [messages, setMessages] = useState<CardMail[]>()
  const [error, setError] = useState('')
  const [pending, setPending] = useState(false)
  useEffect(() => {
    dialog.current?.showModal()
    const abort = new AbortController()
    void readCardMail(cardId, reference, 0, abort.signal).then(setMessages, (reason: unknown) => {
      if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason))
    })
    return () => { abort.abort() }
  }, [cardId, reference])
  return <dialog ref={dialog} aria-label="邮件" className={css.drawer} onCancel={close}
    onPointerDown={event => { if (event.target === event.currentTarget) close() }}>
    <div className={css.drawerBody}>
      <header><h2>邮件</h2><button type="button" className="pa-mini" aria-label="关闭邮件" onClick={close}>×</button></header>
      {error && <p className="pa-error" role="alert">{error}</p>}
      {!messages && !error && <p className="pa-meta">加载中</p>}
      {messages?.map(message => <article key={message.id}>
        <h3>{message.subject || '无主题'}</h3>
        <p className="pa-meta">{message.from.name ? `${message.from.name} <${message.from.address}>` : message.from.address} · {whenText(message.date, zone, now)}</p>
        {message.webUrl && <a className="pa-btn" href={message.webUrl} target="_blank" rel="noopener noreferrer">在 Gmail 里打开</a>}
        <p className={css.mailText}>{message.text}</p>
        {message.nextOffset !== undefined && <button type="button" className="pa-mini" disabled={pending} onClick={async () => {
          setError(''); setPending(true)
          try {
            const page = await readCardMail(cardId, reference, message.nextOffset, undefined, message.id)
            const more = page[0]
            if (more) setMessages(current => current?.map(row => row.id === more.id ? { ...more, text: row.text + more.text } : row))
          } catch (reason) { setError(reason instanceof Error ? reason.message : String(reason)) }
          finally { setPending(false) }
        }}>继续读正文</button>}
      </article>)}
    </div>
  </dialog>
}
