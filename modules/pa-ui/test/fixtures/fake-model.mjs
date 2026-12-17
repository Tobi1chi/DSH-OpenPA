// 本地假 OpenAI 兼容服务：按用户最后一句话里的关键词选剧本，流式返回。
import { createServer } from 'node:http'

const port = Number(process.argv[2] ?? 0)
const CHUNK_MS = Number(process.env.FAKE_CHUNK_MS ?? 35)
const sleep = ms => new Promise(r => setTimeout(r, ms))
const textOf = c => typeof c === 'string' ? c : (c ?? []).map(p => p.text ?? '').join('\n')

const say = (text, extra = {}) => ({ tool: 'im_send', args: { text, ...extra } })
const today = (n = 0) => new Date(Date.now() + n * 864e5 + 8 * 36e5).toISOString().slice(0, 10)
const SCHEDULE = `明天（周二）你有三件事：

- **09:30** 产品周会，会议室 302
- **14:00** 和林工过一遍硬件清单
- **19:00** 给妈妈打电话

下午两点那场和上次一样是线上，链接在日历里。要不要把打电话提前到午饭后？`

/** 每个剧本是一列“模型回合”；第 n 次请求取第 n 个。 */
const SCRIPTS = [
  [/记一套/, [
    { calls: [
      { tool: 'calendar', args: { action: 'add', title: '站会', start: `${today()}T09:30`, end: `${today()}T09:45`, repeat: 'weekday' } },
      { tool: 'calendar', args: { action: 'add', title: '出差上海', start: today(), end: today(2) } },
      { tool: 'calendar', args: { action: 'add', title: '和林工过清单', start: `${today()}T21:30`, end: `${today()}T22:15`, location: '线上' } },
      { tool: 'todo', args: { action: 'add', title: '回复猎头邮件', due: today(-1) } },
      { tool: 'todo', args: { action: 'add', title: '买电影票', due: today() } },
      { tool: 'watch', args: { at: '+30m', note: '出门带身份证' } },
      { tool: 'open_topic', args: { goal: '订周五去杭州的机票', deadline: '+3d' } },
    ] },
    { calls: [say('都记好了：工作日 9:30 站会、今明两天出差上海，晚上 9 点半和林工过清单。')] }, { text: '完成。' }]],
  [/明天|日程/, [
    { reasoning: '用户想看明天的安排，先查日历再回。', calls: [{ tool: 'bash', args: { command: 'echo 09:30 产品周会', description: '查看日历' } }] },
    { calls: [say(SCHEDULE, { options: ['提前到 12:30', '保持 19:00', '先放着'] })] },
    { text: '已把明天的安排发给用户，等他选打电话的时间。' },
  ]],
  [/提前到|保持 19|先放着/, [
    { calls: [say('好，改好了。')] },
    { text: '完成，无需更多动作。' },
  ]],
  [/多发|连发/, [
    { calls: [say('先说结论：**可以做**，但要换个时间。')] },
    { calls: [{ tool: 'bash', args: { command: 'date', description: '看一下现在几点' } }, { tool: 'bash', args: { command: 'ls', description: '列出文件' } }] },
    { calls: [say('细节如下：\n\n| 方案 | 时间 | 费用 |\n| --- | --- | --- |\n| 高铁 | 4 小时 | 553 元 |\n| 飞机 | 2 小时 | 780 元 |\n\n```bash\necho 代码块也要好看\n```', { topic: '出差' })] },
    { text: '两条都发了。' },
  ]],
  [/直接说|兜底/, [{ reasoning: '没必要用工具。', text: '这一轮我没有调用 `im_send`，所以这段正文应该**照常显示**成气泡。\n\n1. 第一点\n2. 第二点' }]],
  [/失败/, [
    { calls: [say('这条会失败', { to: '不存在的通道' })] },
    { calls: [say('刚才那条没发出去，我换网页再说一遍。')] },
    { text: '已重发。' },
  ]],
  [/飞书/, [{ calls: [say('我发到飞书了，你手机上能看到。', { to: 'feishu' })] }, { text: '发到飞书。' }]],
  [/文件/, [{ calls: [{ tool: 'write', args: { file_path: 'report.md', content: '# 周报\n\n- 完成界面\n- 修了三个问题\n' } }] },
    { calls: [say('周报写好了，放在附件里。', { files: ['report.md'] })] }, { text: '文件已发。' }]],
  [/审批|危险/, [
    { calls: [{ tool: 'bash', args: { command: 'echo ok', description: '下载一个文件', sandbox_permissions: 'danger-full-access', justification: '要把文件存到工作区外面' } }] },
    { calls: [say('命令跑完了。')] }, { text: '好。' }]],
  [/提问|问我/, [
    { calls: [{ tool: 'ask_user_question', args: { questions: [{ id: 'q1', question: '周末去哪里？', header: '周末', multiSelect: false, options: [{ label: '爬山', description: '天气不错' }, { label: '在家', description: '好好休息' }] }] } }] },
    { calls: [say('收到，我按这个安排。')] }, { text: '好。' }]],
  [/子任务/, [
    { calls: [{ tool: 'subagent', args: { description: '浏览器：查机票', prompt: '【子】查一下去杭州的机票' } }] },
    { calls: [say('我让浏览器去查机票了，查到告诉你。')] }, { text: '已派子任务。' }]],
  [/【子】/, [{ calls: [{ tool: 'bash', args: { command: 'sleep 20; echo 机票 780 元', description: '打开航司网站' } }] }, { text: '查到了：周五下午 780 元，国航 CA1702。' }]],
  [/机票.*780|完成/, [{ calls: [say('机票查好了：周五下午国航 CA1702，780 元。', { options: ['订这班', '再看看'] })] }, { text: '等用户选。' }]],
  [/主办方要求补资料/, [{ calls: [say('AAIF 报名还在审核。Luma 要你补公司和职位，我把回信草稿写好了。', { topic: 'c1' })] }, { text: '已提醒。' }]],
  [/收件箱/, [{ calls: [say('刚收到小王的消息：周报他已经交了。')] }, { text: '已转告。' }]],
  [/慢/, [{ reasoning: '想一会儿。'.repeat(20), calls: [say('这是一段比较长的话，用来看流式是不是边到边显示。'.repeat(12))] }, { text: '好。' }]],
  [/代码|编程/, [{ text: '这是编程会话里的普通回复。\n\n```ts\nconst a = 1\n```' }]],
]
const DEFAULT = q => [{ calls: [say(`收到：${q.slice(0, 60)}\n\n需要我接着做点什么？`)] }, { text: '已回复。' }]

createServer(async (req, res) => {
  let body = ''
  for await (const c of req) body += c
  if (req.url?.endsWith('/models')) { res.setHeader('content-type', 'application/json'); res.end(JSON.stringify({ data: [{ id: 'fake-1' }] })); return }
  const json = JSON.parse(body || '{}')
  const messages = json.messages ?? []
  const tools = new Set((json.tools ?? []).map(t => t.function?.name))
  const isReal = m => m.role === 'user' && !/^\s*(<|Time sampled|\{)/.test(textOf(m.content))
  const at = messages.findLastIndex(isReal)
  const q = at < 0 ? '' : textOf(messages[at].content)
  // 找最近一条能命中剧本的用户消息
  const userTexts = messages.map((m, i) => [m, i]).filter(([m]) => isReal(m))
  let script, from = at
  for (const [m, i] of userTexts.reverse()) {
    const t = textOf(m.content)
    const hit = SCRIPTS.find(([re]) => re.test(t))
    if (hit) { script = hit[1]; from = i; break }
    script = DEFAULT(t); from = i; break
  }
  script ??= DEFAULT(q)
  const step = messages.slice(from + 1).filter(m => m.role === 'assistant').length
  let turn = script[Math.min(step, script.length - 1)]
  if (!tools.has('im_send') && turn.calls?.some(c => c.tool === 'im_send')) turn = { text: turn.calls.map(c => c.args.text).join('\n') || '好。' }
  // 组装包里派子任务走 browser
  if (!tools.has('subagent') && tools.has('browser')) turn = { ...turn, calls: turn.calls?.map(c => c.tool === 'subagent' ? { ...c, tool: 'browser' } : c) }
  if (!json.stream) {
    res.setHeader('content-type', 'application/json')
    res.end(JSON.stringify({ id: 'x', object: 'chat.completion', model: json.model, choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: '和助理的对话' } }], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } }))
    return
  }
  res.writeHead(200, { 'content-type': 'text/event-stream' })
  const send = (delta, finish = null) => res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', model: json.model, choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`)
  const pieces = (s, n) => s.match(new RegExp(`[\\s\\S]{1,${n}}`, 'gu')) ?? []
  send({ role: 'assistant', content: '' })
  await sleep(250)
  for (const p of pieces(turn.reasoning ?? '', 6)) { send({ reasoning_content: p }); await sleep(CHUNK_MS) }
  for (const p of pieces(turn.text ?? '', 5)) { send({ content: p }); await sleep(CHUNK_MS) }
  let i = 0
  for (const c of turn.calls ?? []) {
    send({ tool_calls: [{ index: i, id: `call_${Date.now()}_${i}`, type: 'function', function: { name: c.tool, arguments: '' } }] })
    for (const p of pieces(JSON.stringify(c.args), 6)) { send({ tool_calls: [{ index: i, function: { arguments: p } }] }); await sleep(CHUNK_MS) }
    i++
  }
  send({}, turn.calls?.length ? 'tool_calls' : 'stop')
  res.write(`data: ${JSON.stringify({ id: 'x', object: 'chat.completion.chunk', model: json.model, choices: [], usage: { prompt_tokens: 1200, completion_tokens: 80, total_tokens: 1280 } })}\n\n`)
  res.end('data: [DONE]\n\n')
}).listen(port, '127.0.0.1', function () { console.log(`fake model http://127.0.0.1:${this.address().port}/v1`) })
