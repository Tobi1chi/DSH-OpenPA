export const browserPage = `<!doctype html><html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PA 浏览器</title><style>
*{box-sizing:border-box}body{margin:0;min-height:100dvh;display:grid;grid-template-rows:auto 1fr;background:#151618;color:#f5f5f4;font:14px system-ui}
header{display:flex;align-items:center;gap:12px;padding:10px 16px;background:#242629}
button{margin-left:auto;white-space:nowrap;border:1px solid #666;border-radius:8px;padding:7px 14px;background:#f5f5f4;color:#1c1d1f;font:inherit;cursor:pointer}
button:disabled{opacity:.55;cursor:default}#message{color:#ddd;overflow-wrap:anywhere}#screen{position:relative;min-height:0;overflow:hidden;display:grid;place-items:center}
#screen img{display:block;max-width:100%;max-height:100%;object-fit:contain}body.preview{height:100dvh;min-height:0;grid-template-rows:1fr}body.preview header{display:none}
body.preview #screen[data-status]:not([data-status=''])::after{content:attr(data-status);color:#eee;position:absolute;inset:0;display:grid;place-items:center;font-size:11px}
</style></head><body><header><strong>浏览器</strong><span id="message" role="status">连接中…</span>
<button type="button" id="toggle" disabled>接管</button></header><div id="screen"></div>
<script src="/pa-ui/browser/view.js" type="module"></script></body></html>`

export const browserScript = String.raw`
const base = '/pa-ui/browser'
const params = new URLSearchParams(location.search)
const preview = params.has('preview')
const screen = document.querySelector('#screen')
const message = document.querySelector('#message')
const toggle = document.querySelector('#toggle')
document.body.classList.toggle('preview', preview)
let client, token, agentName, demo, connected, controlReady, transitioning, renderId = 0
const status = text => { message.textContent = text; screen.dataset.status = text === '仅查看' ? '' : text }
const action = async (action, token) => {
  const response = await fetch(base + '/control', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action, token }),
  })
  const result = await response.json()
  if (!response.ok) throw new Error(result.error)
  return result
}
async function render() {
  const id = ++renderId
  client?.disconnect()
  client = undefined
  screen.replaceChildren()
  if (demo) {
    const img = new Image()
    img.src = demo
    img.alt = '浏览器实时画面预览'
    screen.append(img)
    connected = true
    status(token ? '接管中' : '仅查看')
    return
  }
  connected = false
  status('连接中…')
  const { default: RFB } = await import(base + '/assets/core/rfb.js')
  if (id !== renderId) return
  const url = new URL(base + '/websockify', location.href)
  url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:'
  if (token) url.searchParams.set('control', token)
  const viewer = client = new RFB(screen, url.href, { shared: true, wsProtocols: ['binary'] })
  viewer.viewOnly = !token
  viewer.scaleViewport = true
  viewer.addEventListener('connect', () => {
    if (id !== renderId) return
    connected = true
    toggle.disabled = preview || !controlReady || transitioning
    status(token ? '接管中' : '仅查看')
    if (!token && !toggle.disabled && params.has('takeover')) toggle.focus()
  })
  viewer.addEventListener('disconnect', () => {
    if (id !== renderId) return
    connected = false
    toggle.disabled = true
    const hadControl = Boolean(token)
    token = undefined
    toggle.textContent = '接管'
    if (hadControl) void render().catch(error => status(error.message))
    else status('浏览器画面已断开')
  })
  viewer.addEventListener('securityfailure', () => status('noVNC 验证失败'))
}
toggle.onclick = async () => {
  transitioning = toggle.disabled = true
  try {
    if (token) {
      await action('handBack', token)
      token = undefined
    } else {
      status('等待浏览器暂停…')
      token = (await action('takeOver')).token
    }
    toggle.textContent = token ? '还给' + agentName : '接管'
    await render()
  } catch (error) { status(error.message) }
  finally { transitioning = false; toggle.disabled = !connected }
}
window.addEventListener('pagehide', () => {
  if (token) void fetch(base + '/control', { method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'handBack', token }), keepalive: true }).catch(() => {})
})
try {
  const response = await fetch(base + '/status')
  if (!response.ok) throw new Error('浏览器还没接上')
  const state = await response.json()
  demo = state.previewImage
  agentName = state.agentName
  controlReady = state.running
  if (!state.running && !demo) throw new Error('浏览器未运行')
  await render()
  if (demo && !preview) {
    toggle.disabled = false
    if (params.has('takeover')) toggle.focus()
  }
} catch (error) { status(error.message) }
`
