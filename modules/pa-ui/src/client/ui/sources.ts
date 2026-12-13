const NAMES: Record<string, string> = {
  calendar: '日程', agenda: '日程', 'pa-agenda': '日程', reminder: '提醒', schedule: '定时任务',
  mail: '邮件', email: '邮件', 'pa-mail': '邮件', rss: 'RSS 订阅', browser: '浏览器', 'pa-browser': '浏览器', web: '网页', voice: '语音',
  feishu: '飞书', lark: '飞书', telegram: 'Telegram', discord: 'Discord', whatsapp: 'WhatsApp',
  imessage: 'iMessage', wechat: '微信', weixin: '微信', wecom: '企业微信', qq: 'QQ', slack: 'Slack', sms: '短信',
  info: '信息', 'pa-shell': '定时任务', 'pa-sense': '信息', '用户': '你', user: '你', system: '系统', webhook: '外部通知',
}

let dynamicLabels: Record<string, string> = {}

export function setSourceLabels(labels: Record<string, string> | undefined): void {
  if (!labels) return
  const next: Record<string, string> = {}
  for (const [key, value] of Object.entries(labels)) {
    const id = key.trim().toLowerCase()
    const label = value.trim()
    if (id && label) next[id] = label
  }
  dynamicLabels = next
}

export function clearSourceLabels(): void {
  dynamicLabels = {}
}

function lookup(key: string): string | undefined {
  if (Object.hasOwn(NAMES, key)) return NAMES[key]
  if (Object.hasOwn(dynamicLabels, key)) return dynamicLabels[key]
  return undefined
}

export function sourceName(id: string, agentName: string): string {
  const parts = id.toLowerCase().split(/[:/]/)
  const root = parts[0] ?? ''
  if (root === 'pa' || root === 'main' || root === '主pa' || root === '主 pa') return agentName
  if (root === 'pa-sense' && parts[1]) return lookup(parts[1]) ?? NAMES['pa-sense'] ?? '信息'
  return lookup(root) ?? id
}

export const channelLabel = (id: string): string => sourceName(id, id)
