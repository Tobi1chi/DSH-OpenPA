import { useEffect, useRef, useState } from 'react'
import type { CardSourceItem } from '../../shared/types.ts'
import { readCardSource } from '../api.ts'
import { whenText } from '../today/timeline.ts'
import { sourceName } from '../ui/sources.ts'
import css from './events.module.css'

function itemUrl(meta: Record<string, unknown> | undefined): string | undefined {
  const raw = typeof meta?.webUrl === 'string' ? meta.webUrl : typeof meta?.url === 'string' ? meta.url : undefined
  return raw && /^https?:\/\//i.test(raw) && URL.canParse(raw) ? raw : undefined
}

export function SourceDrawer({ cardId, reference, agentName, zone, now, close }: {
  cardId: string; reference: string; agentName: string; zone: string; now: number; close(): void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  const [items, setItems] = useState<CardSourceItem[]>()
  const [error, setError] = useState('')
  const heading = sourceName(reference, agentName)
  useEffect(() => {
    dialog.current?.showModal()
    const abort = new AbortController()
    void readCardSource(cardId, reference, abort.signal).then(setItems, (reason: unknown) => {
      if (!abort.signal.aborted) setError(reason instanceof Error ? reason.message : String(reason))
    })
    return () => { abort.abort() }
  }, [cardId, reference])
  return <dialog ref={dialog} aria-label={heading} className={css.drawer} onCancel={close}
    onPointerDown={event => { if (event.target === event.currentTarget) close() }}>
    <div className={css.drawerBody}>
      <header><h2>{heading}</h2><button type="button" className="pa-mini" aria-label={`关闭${heading}`} onClick={close}>×</button></header>
      {error && <p className="pa-error" role="alert">{error}</p>}
      {!items && !error && <p className="pa-meta">加载中</p>}
      {items?.map(item => {
        const href = itemUrl(item.meta)
        const stamp = item.at ? whenText(item.at, zone, now) : undefined
        const sub = [item.kind, stamp, item.ref].filter(Boolean).join(' · ')
        return <article key={item.ref}>
          <h3>{item.title || item.ref}</h3>
          {sub && <p className="pa-meta">{sub}</p>}
          {href && <a className="pa-btn" href={href} target="_blank" rel="noopener noreferrer">打开原链接</a>}
          <p className={css.mailText}>{item.text}</p>
        </article>
      })}
    </div>
  </dialog>
}
