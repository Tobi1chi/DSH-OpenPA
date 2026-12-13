/** PA 的气泡与气泡下面那行（时间、复制）。 */
import type { ReactNode } from 'react'
import { IconCheckOutlineRegular, IconCopyOutlineRegular, Tooltip, useClipboardCopy } from '@deepseek-ai/dsh-client-ui-primitives'
import { channelLabel } from './classify.ts'
import { messageTime } from '../ui/time.ts'
import ui from '../ui/ui.module.css'
import css from './chat.module.css'

export function ChannelTag({ channel, prefix = '' }: { channel: string; prefix?: string }) {
  return <span className={css.channel} title={`${prefix}${channelLabel(channel)}`}>{prefix}{channelLabel(channel)}</span>
}

export function CopyButton({ text }: { text: string }) {
  const { copied, onCopy } = useClipboardCopy(text)
  const label = copied ? '已复制' : '复制'
  return (
    <Tooltip label={label} side="bottom">
      <button type="button" className={ui.icon} data-small="" aria-label={label} onClick={onCopy}>
        {copied ? <IconCheckOutlineRegular /> : <IconCopyOutlineRegular />}
      </button>
    </Tooltip>
  )
}

export function Meta({ text, time, side, children }: { text: string; time?: number | undefined; side: 'left' | 'right'; children?: ReactNode }) {
  const stamp = time === undefined ? null : <span className={css.time}>{messageTime(time)}</span>
  return (
    <div className={css.meta} data-side={side}>
      {children}
      <span className={css.reveal}>
        {side === 'right' && stamp}
        {text !== '' && <CopyButton text={text} />}
        {side === 'left' && stamp}
      </span>
    </div>
  )
}

export function Bubble({ children, tone }: { children: ReactNode; tone?: 'failed' | undefined }) {
  return <div className={css.bubble} data-tone={tone}>{children}</div>
}
