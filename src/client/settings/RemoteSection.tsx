import { useCallback, useEffect, useState } from 'react'
import {
  createRemotePair,
  readRemoteStatus,
  remoteRtcClose,
  remoteRtcOffer,
  revokeRemoteBrowserLease,
  revokeRemoteDevice,
  updateRemoteConfig,
  type RemotePairPayload,
  type RemoteStatus,
} from '../api.ts'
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

function maskRoom(roomId: string): string {
  return roomId.length > 16 ? `${roomId.slice(0, 8)}…${roomId.slice(-8)}` : roomId
}

const TTL_OPTIONS = [
  [180_000, '3 分钟'],
  [300_000, '5 分钟（默认）'],
  [600_000, '10 分钟'],
  [900_000, '15 分钟'],
] as const

export function RemoteSection() {
  const [snapshot, setSnapshot] = useState<RemoteStatus>()
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [hint, setHint] = useState('')
  const [copied, setCopied] = useState('')
  const [probing, setProbing] = useState(false)

  // Pairing QR state
  const [pair, setPair] = useState<RemotePairPayload | null>(null)
  const [selectedLan, setSelectedLan] = useState('')
  const [now, setNow] = useState(() => Date.now())

  // Editable config draft
  const [lanListen, setLanListen] = useState(':8790')
  const [relayUrl, setRelayUrl] = useState('')
  const [relayToken, setRelayToken] = useState('')
  const [clearToken, setClearToken] = useState(false)
  const [pairTtlMs, setPairTtlMs] = useState(300_000)
  const [dirty, setDirty] = useState(false)

  const syncForm = useCallback((data: RemoteStatus) => {
    setLanListen(data.config.lanListen)
    setRelayUrl(data.config.relayUrl)
    setPairTtlMs(data.config.pairTtlMs)
    setRelayToken('')
    setClearToken(false)
    setDirty(false)
    setSelectedLan(prev => prev || data.lanUrls[0] || '')
  }, [])

  const refresh = useCallback(async (resetForm = false) => {
    setError('')
    try {
      const data = await readRemoteStatus()
      setSnapshot(data)
      if (resetForm || !dirty) syncForm(data)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setLoading(false)
    }
  }, [dirty, syncForm])

  useEffect(() => {
    void refresh(true)
  }, [refresh])

  useEffect(() => {
    if (!pair) return
    const timer = window.setInterval(() => {
      const t = Date.now()
      setNow(t)
      if (t >= pair.expiresAt) setPair(null)
    }, 1000)
    const poll = window.setInterval(() => { void refresh(false) }, 3000)
    return () => {
      window.clearInterval(timer)
      window.clearInterval(poll)
    }
  }, [pair, refresh])

  const generateQr = async (lanOverride?: string) => {
    setBusy(true)
    setError('')
    setHint('')
    try {
      const created = await createRemotePair(lanOverride ?? (selectedLan || undefined))
      setPair(created)
      setNow(Date.now())
      await refresh(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const revokeDevice = async (deviceId: string) => {
    setBusy(true)
    setError('')
    setHint('')
    try {
      const res = await revokeRemoteDevice(deviceId)
      setHint(res.kicked > 0 ? '已解除配对并立即断开该设备的活跃连接与租约' : '已解除配对')
      await refresh(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const revokeLease = async (taskId: string, leaseToken: string) => {
    setBusy(true)
    setError('')
    setHint('')
    try {
      await revokeRemoteBrowserLease({ taskId, leaseToken, reason: 'desktop-settings-revoked' })
      setHint(`已收回任务 ${taskId} 的手机浏览器控制权`)
      await refresh(false)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const saveConfig = async (event: React.FormEvent) => {
    event.preventDefault()
    setBusy(true)
    setError('')
    setHint('')
    try {
      const res = await updateRemoteConfig({
        lanListen: lanListen.trim(),
        relayUrl: relayUrl.trim(),
        ...(clearToken ? { clearRelayAccessToken: true } : relayToken.trim() ? { relayAccessToken: relayToken.trim() } : {}),
        pairTtlMs,
      })
      setSnapshot(res.snapshot)
      syncForm(res.snapshot)
      setHint(res.restarted ? '配置已保存，Go sidecar 已热重启生效' : '配置已写入 config.json（0600）')
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      setBusy(false)
    }
  }

  const copyText = (key: string, text: string) => {
    void navigator.clipboard?.writeText(text).then(() => {
      setCopied(key)
      window.setTimeout(() => setCopied(''), 2000)
    })
  }

  const probeWebRTC = async () => {
    setProbing(true)
    setError('')
    setHint('')
    const pc = new RTCPeerConnection()
    let sessionId = ''
    try {
      const dc = pc.createDataChannel('pa-probe')
      const pongPromise = new Promise<number>((resolve, reject) => {
        const timeout = window.setTimeout(() => reject(new Error('WebRTC 探针超时（5s）')), 5000)
        let sentAt = 0
        dc.onopen = () => {
          sentAt = performance.now()
          dc.send(`ping:${Date.now()}`)
        }
        dc.onmessage = event => {
          if (typeof event.data === 'string' && event.data.startsWith('pong:')) {
            window.clearTimeout(timeout)
            resolve(Math.max(1, Math.round(performance.now() - sentAt)))
          }
        }
        dc.onerror = () => {
          window.clearTimeout(timeout)
          reject(new Error('WebRTC DataChannel 握手失败'))
        }
      })

      const offer = await pc.createOffer()
      await pc.setLocalDescription(offer)
      await new Promise<void>(resolve => {
        if (pc.iceGatheringState === 'complete') return resolve()
        const timer = window.setTimeout(resolve, 1500)
        pc.onicegatheringstatechange = () => {
          if (pc.iceGatheringState === 'complete') {
            window.clearTimeout(timer)
            resolve()
          }
        }
      })

      const answer = await remoteRtcOffer({ kind: 'probe', sdp: pc.localDescription?.sdp ?? offer.sdp ?? '' })
      sessionId = answer.sessionId
      await pc.setRemoteDescription({ type: 'answer', sdp: answer.sdp })
      const rtt = await pongPromise
      setHint(`WebRTC P2P 连通性自测通过（DTLS + DataChannel · RTT ${rtt} ms）`)
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
    } finally {
      pc.close()
      if (sessionId) void remoteRtcClose(sessionId).catch(() => {})
      setProbing(false)
    }
  }

  const onlineSet = new Set(snapshot?.onlineDevices ?? [])
  const qrDataUrl = pair ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(pair.qrSvg)}` : ''

  return (
    <section className={css.section} data-pa-settings="">
      <h2>远程接入（PA Remote）</h2>
      {loading && <p className="pa-meta">加载中…</p>}
      {error && <p className="pa-error" role="alert">{error}</p>}
      {hint && <p className={css.remoteHint} role="status">{hint}</p>}

      {snapshot && (
        <>
          <div className={css.ownerRow}>
            <div>
              <strong>边缘通道状态</strong>
              <span className="pa-meta">
                {snapshot.mounted
                  ? (snapshot.sidecarReady
                    ? [
                        'Go Sidecar 运行中',
                        snapshot.lanUrls.length ? `局域网直连就绪（${snapshot.lanUrls.length}）` : '未检测到局域网 IP',
                        snapshot.relayUrl ? (snapshot.relayConnected ? '零知识中继在线' : '零知识中继重连中') : '未配置跨网中继（仅局域网）',
                      ].join(' · ')
                    : snapshot.sidecarError ?? 'Go sidecar 未就绪')
                  : '尚未加载 pa-remote 插件（可先编辑下方配置，启动后生效）'}
              </span>
            </div>
            <div>
              {snapshot.mounted && (
                <button type="button" className="pa-btn" data-primary="" disabled={busy} onClick={() => { void generateQr() }}>
                  {pair ? '刷新二维码' : '添加手机'}
                </button>
              )}
              {snapshot.mounted && snapshot.sidecarReady && (
                <button type="button" className="pa-btn" disabled={busy || probing} onClick={() => { void probeWebRTC() }}>
                  {probing ? '测试 WebRTC…' : '测 WebRTC'}
                </button>
              )}
              <button type="button" className="pa-btn" disabled={busy} onClick={() => { void refresh(false) }}>刷新</button>
            </div>
          </div>

          <div className={css.remoteMetrics}>
            <div className={css.remoteStat}>
              <span className="pa-meta">在线会话</span>
              <strong>{snapshot.activeSessions}</strong>
            </div>
            <div className={css.remoteStat}>
              <span className="pa-meta">已配对手机</span>
              <strong>{snapshot.devices.length}</strong>
            </div>
            <div className={css.remoteStat}>
              <span className="pa-meta">浏览器写权租约</span>
              <strong>{snapshot.activeLeases.length}</strong>
            </div>
            <div className={css.remoteStat}>
              <span className="pa-meta">活跃语音通道</span>
              <strong>{snapshot.activeVoice}</strong>
            </div>
          </div>

          {snapshot.sidecarReady && (
            <div className={css.ownerRow} data-stacked="">
              <div>
                <strong>主机密码学身份与安全边界</strong>
                <span className="pa-meta">无需 Tailscale · Noise IK 端到端加密 · SDP-over-Noise 防 MITM · 中继零知识盲转运</span>
              </div>
              <div className={css.remoteTags}>
                <span className={css.provider}><i />公钥指纹 {snapshot.fingerprint}</span>
                {snapshot.roomId && (
                  <button type="button" className="pa-mini" onClick={() => copyText('room', snapshot.roomId)}>
                    {copied === 'room' ? '已复制房间 ID' : `匿名房间 ${maskRoom(snapshot.roomId)}`}
                  </button>
                )}
                {snapshot.lanUrls.map(url => (
                  <span key={url} className={css.provider}><i />{url}</span>
                ))}
              </div>
            </div>
          )}

          {pair && (
            <div className={css.qrCard}>
              <div className={css.qrImageWrap}>
                <img className={css.qrImage} src={qrDataUrl} alt="PA 手机配对二维码" width={196} height={196} />
              </div>
              <div className={css.qrMeta}>
                <div className={css.qrCodeRow}>
                  <span className="pa-meta">一次性配对码</span>
                  <strong className={css.qrCodeText}>{formatCode(pair.code)}</strong>
                  <span className="pa-meta">剩余 {formatCountdown(pair.expiresAt, now)}</span>
                </div>
                <p className="pa-meta">用手机端 pa-mobile 扫码即可配对：同局域网走钉扎 TLS + Noise IK 直连，离家自动回退零知识中继。</p>
                {pair.lanUrls.length > 1 && (
                  <label className={css.qrLanSelect}>
                    <span className="pa-meta">局域网地址</span>
                    <select
                      className="pa-field"
                      value={selectedLan || pair.lanUrl || ''}
                      onChange={event => {
                        const next = event.target.value
                        setSelectedLan(next)
                        void generateQr(next)
                      }}
                    >
                      {pair.lanUrls.map(url => <option key={url} value={url}>{url}</option>)}
                    </select>
                  </label>
                )}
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
            </div>
          )}

          <div className={css.ownerRow} data-stacked="">
            <div>
              <strong>已配对手机（统一身份表）</strong>
              <span className="pa-meta">
                {snapshot.devices.length
                  ? '解除配对会同步注销令牌、断开控制面并撤销浏览器写权租约'
                  : '暂无已配对手机，点击上方「添加手机」生成配对二维码'}
              </span>
            </div>
            {snapshot.devices.length > 0 && (
              <ul className={css.deviceRows} style={{ width: '100%' }}>
                {snapshot.devices.map(device => {
                  const online = onlineSet.has(device.id)
                  const seen = device.lastSeen ? new Date(device.lastSeen).toLocaleString() : '从未连接'
                  return (
                    <li key={device.id}>
                      <div>
                        <strong><i data-online={online || undefined} />{device.name}</strong>
                        <span className="pa-meta">{device.platform} · {online ? '在线' : '离线'} · 最近连接 {seen}</span>
                      </div>
                      <button type="button" className="pa-mini" disabled={busy} onClick={() => { void revokeDevice(device.id) }}>
                        解除配对
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>

          {snapshot.activeLeases.length > 0 && (
            <div className={css.ownerRow} data-stacked="">
              <div>
                <strong>活跃浏览器接管租约（GT-04）</strong>
                <span className="pa-meta">仅持有租约的设备可向对应窗口发送触摸、键入或验证码，断线自动收回</span>
              </div>
              <ul className={css.deviceRows} style={{ width: '100%' }}>
                {snapshot.activeLeases.map(lease => (
                  <li key={lease.leaseToken}>
                    <div>
                      <strong><i data-online="" />任务 {lease.taskId} · 窗口 {lease.windowId}</strong>
                      <span className="pa-meta">设备 {lease.deviceId}</span>
                    </div>
                    <button
                      type="button"
                      className="pa-mini"
                      disabled={busy}
                      onClick={() => { void revokeLease(lease.taskId, lease.leaseToken) }}
                    >
                      收回控制权
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <form className={css.form} onSubmit={(event) => { void saveConfig(event) }}>
            <div className={css.field}>
              <div>
                <strong>局域网边缘监听地址</strong>
                <div className="pa-meta">手机与主机在同一 Wi-Fi 时直连此地址（默认 :8790）</div>
              </div>
              <input
                className="pa-field"
                aria-label="局域网边缘监听地址"
                placeholder=":8790"
                value={lanListen}
                disabled={busy}
                onChange={event => { setLanListen(event.target.value); setDirty(true) }}
              />
            </div>

            <div className={css.field}>
              <div>
                <strong>零知识云端中继地址（选填）</strong>
                <div className="pa-meta">推荐绑定 Cloudflare Worker 自定义域名（避开 workers.dev），或自建 pa-remote-relay；留空则仅局域网可用</div>
              </div>
              <input
                className="pa-field"
                aria-label="零知识云端中继地址"
                placeholder="https://relay.yourdomain.com"
                value={relayUrl}
                disabled={busy}
                onChange={event => { setRelayUrl(event.target.value); setDirty(true) }}
              />
            </div>

            <div className={css.field}>
              <div>
                <strong>中继防刷访问令牌（选填）</strong>
                <div className="pa-meta">
                  {snapshot.config.hasRelayAccessToken && !clearToken
                    ? '已安全保存（不回显明文）；留空保持不变，输入新值可覆盖'
                    : '与 Worker 的 RELAY_ACCESS_TOKEN 一致，仅防匿名白嫖，与端到端业务密钥完全隔离'}
                </div>
              </div>
              <div className={css.tokenControls}>
                <input
                  className="pa-field"
                  type="password"
                  autoComplete="new-password"
                  aria-label="中继防刷访问令牌"
                  placeholder={snapshot.config.hasRelayAccessToken && !clearToken ? '已保存（留空不变）' : '留空不校验'}
                  value={relayToken}
                  disabled={busy || clearToken}
                  onChange={event => { setRelayToken(event.target.value); setDirty(true) }}
                />
                {snapshot.config.hasRelayAccessToken && (
                  <button
                    type="button"
                    className="pa-mini"
                    disabled={busy}
                    onClick={() => { setClearToken(v => !v); setRelayToken(''); setDirty(true) }}
                  >
                    {clearToken ? '撤销清除' : '清除令牌'}
                  </button>
                )}
              </div>
            </div>

            <div className={css.field}>
              <div>
                <strong>配对码有效期</strong>
                <div className="pa-meta">每个 8 位一次性配对码的过期时间</div>
              </div>
              <select
                className="pa-field"
                aria-label="配对码有效期"
                value={pairTtlMs}
                disabled={busy}
                onChange={event => { setPairTtlMs(Number(event.target.value)); setDirty(true) }}
              >
                {TTL_OPTIONS.map(([ms, label]) => <option key={ms} value={ms}>{label}</option>)}
              </select>
            </div>

            <button type="submit" className="pa-btn" data-primary="" disabled={busy || !dirty}>
              {busy ? '保存中…' : snapshot.mounted ? '保存并热重启' : '保存配置'}
            </button>
          </form>
        </>
      )}
    </section>
  )
}
