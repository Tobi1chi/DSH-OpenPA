import { useEffect, useState } from 'react'
import type { BrowserStatus } from '../../shared/types.ts'
import { browserControl, browserStatus } from '../api.ts'
import { OpenNewIcon, PauseIcon, PlayIcon, PointerIcon } from './icons.tsx'
import css from './ui.module.css'

export const BROWSER_VIEW = '/pa-ui/browser'

export function useBrowser() {
  const [data, setData] = useState<BrowserStatus>()
  useEffect(() => {
    const abort = new AbortController()
    let pending = false
    const refresh = async () => {
      if (pending) return
      pending = true
      try {
        const status = await browserStatus(abort.signal)
        if (!abort.signal.aborted) setData(status)
      } catch {
        if (!abort.signal.aborted) setData(undefined)
      } finally { pending = false }
    }
    void refresh()
    const timer = window.setInterval(refresh, 4000)
    return () => { abort.abort(); window.clearInterval(timer) }
  }, [])
  return { data, setData }
}

export function BrowserBlock() {
  const { data, setData } = useBrowser()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  if (!data) return null
  const label = data.takenOver ? '接管中' : data.paused ? '已暂停' : data.waiting ? '等你接手'
    : data.active ? '在跑' : data.running ? '待机' : '未运行'
  const page = data.title || (data.url && new URL(data.url).hostname)
  return <section className={css.browser} aria-label="浏览器">
    <header><strong>浏览器</strong><span className="pa-meta">{label}{data.step ? ` · 第 ${data.step} 步` : ''}</span></header>
    {data.running && <>
      <div className={css.browserPreview}>
        <iframe title="浏览器实时画面" src={BROWSER_VIEW + '?preview=1'} loading="lazy" tabIndex={-1} />
        <a className={css.browserPreviewLink} href={BROWSER_VIEW} target="_blank" rel="noopener noreferrer" aria-label="在新标签页打开浏览器">
          <span className={css.browserMode}>仅查看</span>
          <span className={css.browserOpenIcon}><OpenNewIcon size={14} /></span>
          {page && <span className={css.browserPageTitle}>{page}</span>}
        </a>
      </div>
      <div className={css.browserActions}>
        <a className="pa-btn" data-primary="" href={BROWSER_VIEW + '?takeover=1'} target="_blank" rel="noopener noreferrer"><PointerIcon />接管</a>
        <button type="button" className="pa-btn" disabled={busy || data.takenOver} onClick={async () => {
          setBusy(true); setError('')
          try {
            const result = await browserControl(data.paused ? 'resume' : 'pause')
            setData(current => current && { ...current, ...result })
          } catch (reason) { setError(reason instanceof Error ? reason.message : '浏览器暂时不可用') }
          finally { setBusy(false) }
        }}>{data.paused ? <><PlayIcon />继续</> : <><PauseIcon />暂停</>}</button>
      </div>
    </>}
    {error && <p className="pa-error" role="alert">{error}</p>}
  </section>
}
