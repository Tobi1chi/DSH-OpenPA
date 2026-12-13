import { useCallback, useEffect, useState } from 'react'
import { createRemotePair, readRemoteStatus, revokeRemoteDevice, type RemotePairPayload, type RemoteStatus } from '../api.ts'
import css from './settings.module.css'

function formatCode(code: string): string {
  return code.length === 8 ? `${code.slice(0, 4)} ${code.slice(4)}` : code
}

function formatCountdown(expiresAt: number, now: number): string {
  const left = Math.max(0, Math.floor((expiresAt - now) / 1000))
  const m = Math.floor(left / 60)
  const s = left % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

export function PhonePairing() {
  const [status, setStatus] = useState<RemoteStatus | null>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [pair, setPair] = useState<RemotePairPayload | null>(null)
  const [selectedLan, setSelectedLan] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState('')
  const [now, setNow] = useState(() => Date.now())

  const refresh = useCallback(async () => {
    try {
      const next = await readRemoteStatus()
      setStatus(next)
      setUnavailable(!next.mounted)
      setSelectedLan(prev => prev || next.lanUrls[0] || '')
    } catch (reason) {
      const message = reason instanceof Error ? reason.message : String(reason)
      if (message.includes('404')) {
        setUnavailable(true)
        setStatus(null)
      } else {
        setError(message)
      }
    }
  }, [])

  useEffect(() => {
    void refresh()
  }, [refresh])

  useEffect(() => {
    if (!pair) return
    const timer = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= pair.expiresAt) setPair(null)
    }, 1000)
    // Poll device list while QR is open so newly paired phone shows up right away.
    const poll = window.setInterval(() => { void refresh() }, 3000)
    return () => {
      window.clearInterval(timer)
      window.clearInterval(poll)
    }
  }, [pair, refresh])

  const generate = async (lanOverride?: string) => {
    setBusy(true)
    setError('')
    try {
      const created = await createRemotePair(lanOverride ?? (selectedLan || undefined))
      setPair(created)
      setNow(Date.now())
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const revoke = async (deviceId: string) => {
    setBusy(true)
    setError('')
    try {
      await revokeRemoteDevice(deviceId)
      await refresh()
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const copyText = (label: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(label)
      window.setTimeout(() => setCopied(''), 2000)
    })
  }

  if (unavailable) {
    return <div className={css.phoneBox}>
      <div className={css.phoneHeader}>
        <div>
          <strong>手机配对（PA Remote）</strong>
          <span className="pa-meta">未加载 `pa-remote` 插件，启用后即可扫码直连或经零知识中继配对。</span>
        </div>
      </div>
    </div>
  }

  const onlineSet = new Set(status?.onlineDevices ?? [])
  const qrDataUrl = pair ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pair.qrSvg)}` : ''

  return <div className={css.phoneBox}>
    <div className={css.phoneHeader}>
      <div>
        <strong>手机配对（PA Remote）</strong>
        <span className="pa-meta">
          {status?.sidecarReady
            ? [
                '无需 Tailscale',
                status.lanUrls.length > 0 ? '局域网直连就绪' : null,
                status.relayUrl ? (status.relayConnected ? '零知识中继在线' : '零知识中继重连中') : null,
                status.fingerprint ? `指纹 ${status.fingerprint}` : null,
              ].filter(Boolean).join(' · ')
            : status?.sidecarError ?? '正在读取远程边缘状态…'}
        </span>
      </div>
      <button type="button" className="pa-btn" data-primary="" disabled={busy} onClick={() => { void generate() }}>
        {pair ? '刷新二维码' : '添加手机'}
      </button>
    </div>

    {error && <p className="pa-error" role="alert">{error}</p>}

    {pair && <div className={css.qrCard}>
      <div className={css.qrImageWrap}>
        <img className={css.qrImage} src={qrDataUrl} alt="PA 手机配对二维码" width={196} height={196} />
      </div>
      <div className={css.qrMeta}>
        <div className={css.qrCodeRow}>
          <span className="pa-meta">一次性配对码</span>
          <strong className={css.qrCodeText}>{formatCode(pair.code)}</strong>
          <span className="pa-meta">剩余 {formatCountdown(pair.expiresAt, now)}</span>
        </div>
        <p className="pa-meta">打开手机上的 pa-mobile 扫码即可配对（Noise IK 端到端加密，局域网优先，自动回退零知识中继）。</p>
        {pair.lanUrls.length > 1 && <label className={css.qrLanSelect}>
          <span className="pa-meta">局域网地址</span>
          <select className="pa-field" value={selectedLan || pair.lanUrl || ''} onChange={event => {
            const next = event.target.value
            setSelectedLan(next)
            void generate(next)
          }}>
            {pair.lanUrls.map(url => <option key={url} value={url}>{url}</option>)}
          </select>
        </label>}
        <div className={css.qrActions}>
          <button type="button" className="pa-mini" onClick={() => copyText('code', pair.code)}>
            {copied === 'code' ? '已复制配对码' : '复制配对码'}
          </button>
          <button type="button" className="pa-mini" onClick={() => copyText('url', pair.pairUrl)}>
            {copied === 'url' ? '已复制链接' : '复制配对链接'}
          </button>
          <button type="button" className="pa-mini" onClick={() => setPair(null)}>收起</button>
        </div>
      </div>
    </div>}

    {status && status.devices.length > 0 && <ul className={css.deviceRows}>
      {status.devices.map(device => {
        const online = onlineSet.has(device.id)
        return <li key={device.id}>
          <div>
            <strong><i data-online={online || undefined} />{device.name}</strong>
            <span className="pa-meta">{device.platform} · {online ? '在线' : '离线'}</span>
          </div>
          <button type="button" className="pa-mini" disabled={busy} onClick={() => { void revoke(device.id) }}>解除配对</button>
        </li>
      })}
    </ul>}
  </div>
}
