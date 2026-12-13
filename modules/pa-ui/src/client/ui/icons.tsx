/** PA 导航图标。 */
import type { ReactNode } from 'react'

const Svg = ({ size, children }: { size: number; children: ReactNode }) => (
  <svg aria-hidden="true" width={size} height={size} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">{children}</svg>
)
export const ChatIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><path d="M8 2.1c3.5 0 6.2 2.4 6.2 5.5S11.5 13.1 8 13.1c-.8 0-1.5-.1-2.2-.3-.9.6-2 1-3.2 1 .4-.8.6-1.6.6-2.4A5.1 5.1 0 0 1 1.8 7.6c0-3.1 2.7-5.5 6.2-5.5Z" /></Svg>
)
export const BoardIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><rect x="2" y="2" width="5" height="5" rx="1" /><rect x="9" y="2" width="5" height="5" rx="1" /><rect x="2" y="9" width="5" height="5" rx="1" /><rect x="9" y="9" width="5" height="5" rx="1" /></Svg>
)
export const ThingsIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><rect x="2.5" y="2.5" width="11" height="11" rx="2" /><path d="M5.5 5.5h5m-5 2.5h5m-5 2.5h3" /></Svg>
)
export const PaletteIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><path d="M8 2a6 6 0 1 0 0 12c1 0 1.5-.7 1.2-1.5-.5-1.2-.1-1.8 1.1-1.8h1.2A2.5 2.5 0 0 0 14 8c0-3.3-2.7-6-6-6Z" /><path d="M5 6.5h.01M8 4.5h.01m3 2h.01M4.5 9.5h.01" strokeWidth="1.8" /></Svg>
)
export const ChannelIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><path d="M5 4v4m6-4v4M3.5 8h9m-8 0v1.5a3.5 3.5 0 0 0 7 0V8M8 13v2" /></Svg>
)
export const RolesIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><rect x="6" y="1.5" width="4" height="4" rx=".8" /><path d="M8 5.5v2.7M3.5 10.5V8.2h9v2.3" /><rect x="1.5" y="10.5" width="4" height="4" rx=".8" /><rect x="10.5" y="10.5" width="4" height="4" rx=".8" /></Svg>
)
export const AttentionIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><path d="M2.5 11h11l-1.1-1.3V6.5a4.4 4.4 0 0 0-8.8 0v3.2L2.5 11Zm3.8 2.2a1.8 1.8 0 0 0 3.4 0" /></Svg>
)
export const OpenNewIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><path d="M8.5 3H4a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1V7.5M10 2.5h3.5V6M13.5 2.5 7.6 8.4" /></Svg>
)
export const PointerIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><path d="m3 2 4.4 12 1.8-4.7L14 7.6 3 2Z" /></Svg>
)
export const PauseIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><path d="M6 3.5v9m4-9v9" strokeWidth="1.8" /></Svg>
)
export const PlayIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><path d="M5.5 3.5v9l7-4.5-7-4.5Z" /></Svg>
)
export const VoiceIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><rect x="6" y="2" width="4" height="7" rx="2" /><path d="M4 8.5a4 4 0 0 0 8 0M8 12.5v2M5.5 14.5h5" /></Svg>
)
export const RemoteIcon = ({ size = 16 }: { size?: number }) => (
  <Svg size={size}><rect x="2.5" y="2.5" width="6.5" height="11" rx="1.4" /><path d="M5.75 11.2h.01" strokeWidth="1.8" /><path d="M11 6.2a2.6 2.6 0 0 1 0 3.6M12.8 4.4a5.1 5.1 0 0 1 0 7.2" /></Svg>
)
