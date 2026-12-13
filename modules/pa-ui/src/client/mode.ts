/** PA / 编程 两种模式的切换，以及 PA 模式下主会话的打开。 */
import type { Context } from '@deepseek-ai/cordis'
import type { SessionTarget } from '@deepseek-ai/dsh-api-session-controller/client'
import { createSnapshotStore } from '@deepseek-ai/dsh-client-store'
import type { ConversationController } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { MainPanelId } from '@deepseek-ai/dsh-client-ui-layout/client'
import type { SessionId } from '@deepseek-ai/dsh-session/types'
import type { SubagentAddress } from '@deepseek-ai/dsh-subagent/client'
import { DEFAULT_IDENTITY, type Identity } from '../shared/identity.ts'
import { bootstrap, watchIdentity } from './api.ts'
import { setSourceLabels } from './ui/sources.ts'

export type Mode = 'pa' | 'coding'
export type View = 'chat' | 'board' | 'events'
export const BOARD_PANEL = 'pa-board' as MainPanelId
export const EVENTS_PANEL = 'pa-events' as MainPanelId

export interface PaState {
  mode: Mode
  view: View
  /** 主会话；还不知道时是 undefined */
  mainId: SessionId | undefined
  phase: 'loading' | 'ready' | 'error'
  error: string | undefined
  identity: Identity
  timeZone: string
  boardEditing: boolean
  boardFull: boolean
  boardDate?: string
  eventId?: string
}
export type UsePa = <T>(select: (state: PaState) => T) => T

const KEY = { mode: 'pa-ui.mode', view: 'pa-ui.view', coding: 'pa-ui.coding', main: 'pa-ui.main' }
const load = (key: string): string | null => { try { return localStorage.getItem(key) } catch { return null } }
// 模式只在当前标签页记着：新打开总是 PA，刷新不跳。
const loadMode = (): string | null => { try { return sessionStorage.getItem(KEY.mode) } catch { return null } }
const saveMode = (value: string): void => { try { sessionStorage.setItem(KEY.mode, value) } catch { /* 无痕模式下不记 */ } }
const save = (key: string, value: string): void => { try { localStorage.setItem(key, value) } catch { /* 无痕模式下不记 */ } }
const savedView = load(KEY.view)

type CodingTarget = SessionId | SubagentAddress

export class PaController {
  readonly state = createSnapshotStore<PaState>({
    mode: loadMode() === 'coding' ? 'coding' : 'pa',
    view: savedView === 'chat' || savedView === 'events' ? savedView : 'board',
    mainId: (load(KEY.main) ?? undefined) as SessionId | undefined,
    phase: 'loading',
    error: undefined,
    identity: DEFAULT_IDENTITY,
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    boardEditing: false,
    boardFull: false,
  })
  /** 已经落到 PA 的会话上；在那之前别的会话被打开算启动恢复，之后算用户自己去的 */
  private settled = false
  private attempt = 0
  private uninstall: (() => void) | undefined
  private coding: CodingTarget | undefined
  private hasIdentityEvent = false

  private readonly ctx: Context
  private readonly install: () => () => void

  constructor(ctx: Context, install: () => () => void) {
    this.ctx = ctx
    this.install = install
    try { this.coding = JSON.parse(load(KEY.coding) ?? 'null') ?? undefined } catch { /* 记坏了就当没有 */ }
  }

  start(): () => void {
    const stop = this.ctx.sessions.list.subscribe(() => { this.reconcile() })
    const stopIdentity = watchIdentity(identity => {
      this.hasIdentityEvent = true
      this.setIdentity(identity)
    })
    this.setIdentity(this.state.getSnapshot().identity)
    if (this.state.getSnapshot().mode === 'pa') this.enter()
    return () => {
      stop(); stopIdentity(); this.attempt++; this.uninstall?.(); this.uninstall = undefined
      delete document.documentElement.dataset.paUi
      document.documentElement.style.removeProperty('--pa-accent')
    }
  }

  setMode(mode: Mode): void {
    if (this.state.getSnapshot().mode === mode) return
    if (mode === 'coding') this.leave(true)
    else {
      this.remember()
      this.patch({ mode })
      this.enter()
    }
  }

  openChat(): void {
    this.setView('chat')
    const { mainId, phase } = this.state.getSnapshot()
    if (phase !== 'ready' || mainId === undefined) {
      this.ctx.layout.selectPanel(null)
      void this.openHome()
      return
    }
    if (this.current() === mainId) this.ctx.layout.selectPanel(null)
    else this.ctx.uiWorkspace.openSession(mainId)
  }

  openBoard(editing = false, date?: string): void {
    this.setView('board')
    this.patch({ boardEditing: editing, boardFull: editing || date !== undefined, boardDate: date })
    if (this.state.getSnapshot().mode === 'coding') this.setMode('pa')
    else this.ctx.layout.selectPanel(BOARD_PANEL)
  }

  openEvents(eventId?: string): void {
    this.setView('events')
    this.patch({ eventId })
    this.ctx.layout.selectPanel(EVENTS_PANEL)
  }

  selectEvent(eventId?: string): void { this.patch({ eventId }) }
  selectBoardDate(boardDate?: string): void { this.patch({ boardDate }) }
  setBoardFull(boardFull: boolean): void { this.patch({ boardFull }) }
  setBoardEditing(boardEditing: boolean): void { this.patch({ boardEditing }) }

  private setIdentity(identity: Identity): void {
    document.documentElement.style.setProperty('--pa-accent', identity.accent)
    this.patch({ identity })
  }

  openTask(address: SubagentAddress): void {
    this.setView('chat')
    this.ctx.uiWorkspace.openSession(address)
  }

  async stopTask(id: SessionId): Promise<void> {
    await this.ctx.sessions.scope(id)?.get('conversation')?.cancel()
  }

  /** 子任务的名字；不认识就没有。 */
  taskLabel(id: string): string | undefined {
    const { mainId } = this.state.getSnapshot()
    const catalog = mainId === undefined ? undefined
      : this.ctx.sessions.list.getSnapshot().projectionsBySession[mainId]?.values?.subagentCatalog as readonly { id: string; label: string }[] | undefined
    return catalog?.find(t => t.id === id)?.label
  }

  retry(): void { void this.openHome() }

  /** 把一句话作为用户消息发给主会话；PA 正跑着就插话，同一轮就能看到。 */
  async say(text: string): Promise<void> {
    const { mainId } = this.state.getSnapshot()
    if (mainId === undefined) throw new Error('对话还没打开')
    await this.ctx.sessions.using(mainId, { source: 'controllerOperation' }, async reference => {
      const { session } = await reference.ready
      // IConversation.send 总是排队；发送并插话共用 composer 的会话入口。
      const conversation = this.ctx.sessions.scope(mainId)?.get('conversation') as ConversationController | undefined
      if (!conversation) throw new Error('对话还没打开')
      const outcome = await conversation.sendSession(session, text, [], session.getSnapshot().running ? 'steer' : 'queue')
      if (outcome.kind !== 'success') throw new Error('请再试一次')
    })
  }

  /** 主栏里正开着的会话。 */
  current(): SessionId | undefined {
    const { byId } = this.ctx.sessions.list.getSnapshot()
    return Object.values(byId).find(row => (row.retainedBy.mainView ?? 0) > 0)?.id
  }

  private patch(next: Partial<PaState>): void { this.state.set({ ...this.state.getSnapshot(), ...next }) }

  private setView(view: View): void {
    save(KEY.view, view)
    this.patch({ view })
  }

  private enter(): void {
    saveMode('pa')
    document.documentElement.dataset.paUi = 'pa'
    this.uninstall ??= this.install()
    this.settled = false
    const { view } = this.state.getSnapshot()
    if (view === 'board') this.ctx.layout.selectPanel(BOARD_PANEL)
    if (view === 'events') this.ctx.layout.selectPanel(EVENTS_PANEL)
    void this.openHome()
  }

  private leave(restore: boolean): void {
    saveMode('coding')
    this.attempt++
    this.settled = false
    this.patch({ mode: 'coding' })
    // 用户自己打开了别的会话时 DSH 会把面板换好，这里再换会打断正在新建的会话。
    if (restore) { this.ctx.layout.selectPanel(null); this.restoreCoding() }
    this.uninstall?.()
    this.uninstall = undefined
    document.documentElement.dataset.paUi = 'coding'
  }

  private restoreCoding(): void {
    const target = this.coding
    const id = typeof target === 'string' ? target : target?.childSessionId
    if (target !== undefined && id !== undefined && this.ctx.sessions.list.getSnapshot().byId[id] !== undefined) {
      this.ctx.uiWorkspace.openSession(target)
    } else this.ctx.uiWorkspace.startSession()
  }

  private async openHome(): Promise<void> {
    const attempt = ++this.attempt
    if (this.state.getSnapshot().phase !== 'ready') this.patch({ phase: 'loading', error: undefined })
    try {
      const [home] = await Promise.all([bootstrap(), this.listReady()])
      if (attempt !== this.attempt) return
      setSourceLabels(home.sourceLabels)
      if (!this.hasIdentityEvent) this.setIdentity(home.identity)
      const id = home.sessionId as SessionId
      save(KEY.main, id)
      if (this.ctx.sessions.list.getSnapshot().byId[id] === undefined) {
        await this.ctx.sessions.create({ sessionId: id, cwd: home.cwd })
        if (attempt !== this.attempt) return
      }
      this.patch({ mainId: id, timeZone: home.timeZone })
      this.remember()
      const panel = this.ctx.layout.panelInfo.getSnapshot().activePanelId
      const target: SessionTarget = id
      this.ctx.uiWorkspace.openSession(target)
      if (panel === BOARD_PANEL || panel === EVENTS_PANEL) this.ctx.layout.selectPanel(panel)
      this.settled = true
      this.patch({ phase: 'ready', error: undefined })
    } catch (error) {
      if (attempt !== this.attempt) return
      this.patch({ phase: 'error', error: error instanceof Error ? error.message : String(error) })
    }
  }

  private listReady(): Promise<void> {
    const { list } = this.ctx.sessions
    if (list.getSnapshot().phase === 'ready') return Promise.resolve()
    return new Promise((resolve) => {
      const stop = list.subscribe(() => {
        if (list.getSnapshot().phase !== 'ready') return
        stop()
        resolve()
      })
    })
  }

  /** 记住编程模式里正开着的会话，切回去时还在。 */
  private remember(): void {
    const id = this.current()
    if (id === undefined || this.owns(id)) return
    this.coding = this.ctx.sessions.subagentAddress(id) ?? id
    save(KEY.coding, JSON.stringify(this.coding))
  }

  /** 主会话自己，或它派出去的子任务。 */
  private owns(id: SessionId): boolean {
    const { mainId } = this.state.getSnapshot()
    const { byId } = this.ctx.sessions.list.getSnapshot()
    const seen = new Set<SessionId>()
    for (let at: SessionId | undefined = id; at !== undefined && !seen.has(at);) {
      if (at === mainId) return true
      seen.add(at)
      at = this.ctx.sessions.subagentAddress(at)?.parentSessionId ?? byId[at]?.parentId
    }
    return false
  }

  private reconcile(): void {
    const { mode } = this.state.getSnapshot()
    if (mode !== 'pa') return
    const id = this.current()
    if (id === undefined || this.owns(id)) return
    // 落定之前是 DSH 在恢复上次的编程会话；落定之后是用户自己打开了别的会话（快捷键、链接），带他去编程模式看。
    if (!this.settled) this.remember()
    else this.leave(false)
  }
}
