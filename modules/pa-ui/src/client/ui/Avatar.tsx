import { useState } from 'react'
import type { AvatarSlot, Identity } from '../../shared/identity.ts'

export const AVATAR_LABELS: Record<AvatarSlot, string> = { idle: '平时', busy: '在忙', waiting: '等你' }
export const STATUS_LABELS: Record<AvatarSlot, string> = { idle: '在线', busy: '正在跑', waiting: '在等你' }

export function Avatar({ identity, slot = 'idle', size = 32 }: {
  identity: Identity; slot?: AvatarSlot; size?: 32 | 64
}) {
  const [broken, setBroken] = useState<string>()
  const src = identity.avatars[slot]
  if (src && src !== broken) return <img src={src} alt="" width={size} height={size} data-pa-avatar="" onError={() => { setBroken(src) }} />
  return (
    <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" data-pa-avatar="">
      <PixelCat />
    </svg>
  )
}

export function PixelCatIcon({ size = 16 }: { size?: number }) {
  return <svg width={size} height={size} viewBox="0 0 32 32" aria-hidden="true"><PixelCat /></svg>
}

function PixelCat() {
  return <g shapeRendering="crispEdges">
    <path fill="var(--pa-accent)" d="M4 2h4v2h2v2h2v2h8V6h2V4h2V2h4v8h2v14h-2v2h-2v2H6v-2H4v-2H2V10h2z" />
    <path fill="#F4A6B8" d="M6 4h2v2H6zm18 0h2v2h-2zM14 20h4v2h-4z" />
    <path fill="#FFF" d="M8 14h4v4H8zm12 0h4v4h-4z" />
    <path fill="#1C1D1F" d="M10 16h2v2h-2zm10 0h2v2h-2z" />
  </g>
}
