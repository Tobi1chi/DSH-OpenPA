import type { ChannelStatus } from '../../shared/types.ts'
import { channelLabel } from './sources.ts'
import css from './ui.module.css'

const STATES: Record<string, string> = {
  connected: '已连接', reconnecting: '重连中', connecting: '连接中',
  'needs-login': '待登录', failed: '已断开', disconnected: '已断开',
  starting: '启动中', stopped: '已停止', unavailable: '不可用',
}

export function channelState(channel: ChannelStatus): { online: boolean; text: string } {
  const online = channel.state === 'connected' && channel.bound !== false
  const text = channel.state === 'connected' && !online ? '待绑定' : STATES[channel.state] ?? channel.state
  return { online, text }
}

export function Channels({ channels }: { channels: ChannelStatus[] | null | undefined }) {
  if (!channels?.length) return <span className={css.channelStatus}>{channels ? '暂无通道' : '还没接上'}</span>
  return <ul className={css.channelList}>
    {channels.map(channel => {
      const { online, text } = channelState(channel)
      return <li key={channel.id} title={channel.detail}>
        <i data-online={online || undefined} /><span>{channelLabel(channel.id)}</span><small>{text}</small>
      </li>
    })}
  </ul>
}
