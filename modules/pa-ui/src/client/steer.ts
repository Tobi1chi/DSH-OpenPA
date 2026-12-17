/** PA 跑着的时候，发出去的话默认插话（同一轮就能看到），不排到下一轮。 */
import type { Context } from '@deepseek-ai/cordis'
import type { SnapshotStore } from '@deepseek-ai/dsh-client-store'

type Behavior = 'queue' | 'steer'
// 这个键由 dsh-client-ui-settings 声明，这里不依赖它的类型。
const KEY = 'settings.general.item' as never

/**
 * DSH 的「运行中按回车」偏好只有一个界面开关，存在宿主设置里。这里只在 PA 模式期间
 * 把它在浏览器里的实时值改成插话，不写设置；切回编程模式时还原成用户自己的选择。
 */
export function preferSteer(ctx: Context): () => void {
  let store: SnapshotStore<Behavior> | undefined
  let own: Behavior = 'queue'
  let off: (() => void) | undefined
  const hold = () => {
    if (!store) return
    const value = store.getSnapshot()
    if (value === 'steer') return
    own = value
    store.set('steer')
  }
  const attach = () => {
    if (store !== undefined) return
    const entry = ctx.slots.entries(KEY).find(e => e.options.id === 'composer-enter')
    const share = (entry?.inject as (() => { hooks?: { busyEnter?: SnapshotStore<Behavior> } }) | undefined)?.()
    store = share?.hooks?.busyEnter
    if (store === undefined) return
    own = store.getSnapshot()
    off = store.subscribe(hold)
    hold()
  }
  const unwatch = ctx.slots.subscribe(KEY, attach)
  attach()
  return () => { unwatch(); off?.(); store?.set(own) }
}
