/** 解析还没写完的 JSON 对象：能读到哪算哪。 */
export function parsePartial(text: string): Record<string, unknown> {
  try { return object(JSON.parse(text)) } catch { /* 还没写完，往下补全 */ }
  const stack: string[] = []
  let inString = false, escaped = false, keyPosition = false
  /** 最近一个可以安全截断的位置（之后是没写完的键或字面量） */
  let safe = 0
  for (let i = 0; i < text.length; i++) {
    const c = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (c === '\\') escaped = true
      else if (c === '"') { inString = false; if (!keyPosition) safe = i + 1 }
      continue
    }
    if (c === '"') { inString = true; continue }
    if (c === '{') { stack.push('}'); keyPosition = true; safe = i + 1 }
    else if (c === '[') { stack.push(']'); keyPosition = false; safe = i + 1 }
    else if (c === '}' || c === ']') { stack.pop(); keyPosition = false; safe = i + 1 }
    else if (c === ':') keyPosition = false
    else if (c === ',') { safe = i; keyPosition = stack.at(-1) === '}' }
  }
  let head: string
  if (inString && !keyPosition) {
    head = text
    // 末尾残缺的转义（\、\u12）先不要
    const tail = /\\(?:u[0-9a-fA-F]{0,3})?$/.exec(head)
    if (tail && (escaped || tail[0].startsWith('\\u'))) head = head.slice(0, tail.index)
    head += '"'
  } else head = text.slice(0, safe)
  for (const close of reopen(head)) head += close
  try { return object(JSON.parse(head)) } catch { return {} }
}

/** head 里还没闭合的括号，从内到外。 */
function reopen(head: string): string[] {
  const stack: string[] = []
  let inString = false, escaped = false
  for (const c of head) {
    if (inString) { if (escaped) escaped = false; else if (c === '\\') escaped = true; else if (c === '"') inString = false; continue }
    if (c === '"') inString = true
    else if (c === '{') stack.push('}')
    else if (c === '[') stack.push(']')
    else if (c === '}' || c === ']') stack.pop()
  }
  return stack.reverse()
}

function object(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) ? value as Record<string, unknown> : {}
}
