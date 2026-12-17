import { useCallback, useEffect, useState } from 'react'
import { launchVoice, readVoice, updateVoiceHotword, type VoiceSnapshot } from '../api.ts'
import css from './settings.module.css'

export function VoiceSection() {
  const [snapshot, setSnapshot] = useState<VoiceSnapshot>()
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [word, setWord] = useState('')
  const [busy, setBusy] = useState(false)
  const [opening, setOpening] = useState(false)
  const [hint, setHint] = useState('')

  const refresh = useCallback(() => {
    setLoading(true)
    setError('')
    void readVoice().then(
      (data) => { setSnapshot(data); setLoading(false) },
      (reason: unknown) => { setError(reason instanceof Error ? reason.message : String(reason)); setLoading(false) },
    )
  }, [])

  useEffect(() => { refresh() }, [refresh])

  async function openVoice() {
    const tab = window.open('about:blank', '_blank')
    if (!tab) {
      setError('浏览器拦截了语音页面，请允许打开新窗口')
      return
    }
    tab.opener = null
    setError('')
    setOpening(true)
    try {
      const { url } = await launchVoice()
      tab.location.replace(url)
    } catch (reason) {
      tab.close()
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setOpening(false)
    }
  }

  const mutateWord = (action: 'add' | 'remove', target: string) => {
    const trimmed = target.trim()
    if (!trimmed) return
    setBusy(true)
    setError('')
    setHint('')
    void updateVoiceHotword(action, trimmed).then(
      ({ hotwords, synced }) => {
        setSnapshot(prev => prev ? { ...prev, hotwords } : prev)
        if (action === 'add') setWord('')
        setHint(synced ? '已保存并同步到 FunASR 热词表' : '已保存到本地热词表')
        setBusy(false)
      },
      (reason: unknown) => {
        setError(reason instanceof Error ? reason.message : String(reason))
        setBusy(false)
      },
    )
  }

  return (
    <section className={css.section} data-pa-settings="">
      <h2>语音网关</h2>
      {loading && <p className="pa-meta">加载中…</p>}
      {error && <p className="pa-error" role="alert">{error}</p>}

      {snapshot && (
        <>
          <div className={css.ownerRow}>
            <div>
              <strong>网关状态</strong>
              <span className="pa-meta">
                {snapshot.mounted
                  ? (snapshot.active ? '通话进行中' : snapshot.canLaunch ? '已就绪，等待通话' : '语音通话暂不可用')
                  : '尚未加载 pa-voice 插件（仅可管理本地热词）'}
              </span>
            </div>
            <div>
              {snapshot.canLaunch && (
                <button type="button" className="pa-btn" data-primary="" disabled={opening || snapshot.active} onClick={() => { void openVoice() }}>
                  {opening ? '打开中…' : '打开语音通话页'}
                </button>
              )}
              <button type="button" className="pa-btn" disabled={busy} onClick={refresh}>刷新</button>
            </div>
          </div>

          <div className={css.ownerRow} data-stacked="">
            <div>
              <strong>已注册语音适配器</strong>
              <span className="pa-meta">
                {snapshot.providers.length
                  ? '通过 Voice Gateway ProviderRegistry 挂载'
                  : snapshot.configuredProviders.length
                    ? `已在 config.json 配置：${snapshot.configuredProviders.join('、')}`
                    : '暂无已注册适配器'}
              </span>
            </div>
            {snapshot.providers.length > 0 && (
              <div>
                {snapshot.providers.map(id => (
                  <span key={id} className={css.provider}><i />{id}</span>
                ))}
              </div>
            )}
          </div>

          <div className={css.ownerRow} data-stacked="">
            <div>
              <strong>ASR 专有名词热词（hotwords.json）</strong>
              <span className="pa-meta">
                {snapshot.funasrConfigured ? '已配置 FunASR' : '添加人名或专有名词以提高语音识别准确率'}
              </span>
            </div>
            <div className={css.pins}>
              {snapshot.hotwords.length === 0 && <span className="pa-meta">暂无热词</span>}
              {snapshot.hotwords.map(item => (
                <span key={item} className={css.pin}>
                  {item}
                  <button type="button" aria-label={`移除热词 ${item}`} disabled={busy} onClick={() => { mutateWord('remove', item) }}>×</button>
                </span>
              ))}
            </div>
            <form className={css.modeFields} onSubmit={(event) => { event.preventDefault(); mutateWord('add', word) }}>
              <input
                className="pa-field"
                style={{ width: '220px' }}
                aria-label="新增热词"
                placeholder="请输入人名或专有名词"
                value={word}
                disabled={busy}
                onChange={event => { setWord(event.target.value) }}
              />
              <button type="submit" className="pa-btn" disabled={busy || !word.trim()}>添加热词</button>
              {hint && <span className="pa-meta">{hint}</span>}
            </form>
          </div>

          <div className={css.ownerRow} data-stacked="">
            <div>
              <strong>已挂载 DIY 快工具（tools.json）</strong>
              <span className="pa-meta">
                {snapshot.tools.length ? `共 ${snapshot.tools.length} 个客户端快工具` : '暂未配置 tools.json'}
              </span>
            </div>
            {snapshot.tools.length > 0 && (
              <ul className={css.channelRows} style={{ width: '100%' }}>
                {snapshot.tools.map(tool => (
                  <li key={tool.name}>
                    <strong>{tool.name} <span className="pa-meta">({tool.kind}{tool.timeoutMs ? ` · ${tool.timeoutMs}ms` : ''})</span></strong>
                    <span className="pa-meta">{tool.description}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </section>
  )
}
