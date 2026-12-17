import { useState, type ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { SettingsSectionOwnerProps } from '@deepseek-ai/dsh-client-ui-settings/client'
import { ACCENT_PATTERN, AVATAR_SLOTS, PA_SETTINGS_ID, type AvatarSlot, type Identity, type Preferences } from '../../shared/identity.ts'
import { updateAvatar } from '../api.ts'
import { PHONE_EXTRA, PHONE_MAIN } from '../board/layout.ts'
import type { UseWidgets } from '../board/registry.tsx'
import type { PaController, UsePa } from '../mode.ts'
import { IDENTITY_SECTION } from '../sidebar/Brand.tsx'
import { whenText } from '../today/timeline.ts'
import { useDay } from '../today/useDay.ts'
import { Avatar, AVATAR_LABELS, PixelCatIcon } from '../ui/Avatar.tsx'
import { channelState } from '../ui/Channels.tsx'
import { BoardIcon, ChannelIcon, PaletteIcon, RemoteIcon, VoiceIcon } from '../ui/icons.tsx'
import { channelLabel } from '../ui/sources.ts'
import { useForm, type PreferenceForm } from './form.ts'
import { PhonePairing } from './PhonePairing.tsx'
import { RemoteSection } from './RemoteSection.tsx'
import { VoiceSection } from './VoiceSection.tsx'
import css from './settings.module.css'

interface SectionProps {
  controller: PaController
  usePa: UsePa
  useWidgets: UseWidgets
  form: PreferenceForm
}
type Ops = Parameters<PreferenceForm['mutate']>[0]

function useWrite(form: PreferenceForm) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const run = async (ops: Ops, revision?: number) => {
    setBusy(true)
    setError('')
    try {
      const ok = await form.mutate(ops, revision)
      if (!ok) setError('设置已刷新，请重新修改')
      return ok
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : String(reason))
      return false
    } finally { setBusy(false) }
  }
  return { busy, error, run }
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return <section className={css.section} data-pa-settings=""><h2>{title}</h2>{children}</section>
}

function AvatarSettings({ identity }: { identity: Identity }) {
  const [working, setWorking] = useState<AvatarSlot>()
  const [error, setError] = useState('')
  const change = (slot: AvatarSlot, file?: File) => {
    setWorking(slot)
    setError('')
    void updateAvatar(slot, file).then(
      () => { setWorking(undefined) },
      (reason: unknown) => { setError(reason instanceof Error ? reason.message : String(reason)); setWorking(undefined) },
    )
  }
  return <div className={css.avatarSettings}>
    <div className={css.avatarTitle}><strong>形象</strong></div>
    <div className={css.slotGrid}>
      {AVATAR_SLOTS.map(slot => <div className={css.avatarSlot} key={slot}>
        <strong>{AVATAR_LABELS[slot]}</strong>
        <div role="img" className={css.previews} aria-label={`${AVATAR_LABELS[slot]}预览，32 和 64 像素`}>
          <Avatar identity={identity} slot={slot} /><Avatar identity={identity} slot={slot} size={64} />
        </div>
        <div className={css.avatarActions}>
          <label className="pa-btn" title="正方形 PNG 或 GIF，建议 128 × 128">{working === slot ? '处理中' : '上传'}
            <input type="file" accept="image/png,image/gif" aria-label={`上传${AVATAR_LABELS[slot]}形象`} disabled={working !== undefined}
              onChange={event => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) change(slot, file)
              }} />
          </label>
          {identity.avatars[slot] && <button type="button" className="pa-mini" disabled={working !== undefined}
            onClick={() => { change(slot) }}>恢复默认</button>}
        </div>
      </div>)}
    </div>
    {error && <p className="pa-error" role="alert">{error}</p>}
  </div>
}

function IdentitySection({ usePa, form }: SectionProps) {
  const identity = usePa(s => s.identity)
  const config = useForm(form)
  const values = config.value ?? identity
  const [draft, setDraft] = useState<{ fields: Partial<Pick<Preferences, 'agentName' | 'userTitle' | 'persona'>>; revision?: number }>()
  const { busy, error, run } = useWrite(form)
  const update = (field: 'agentName' | 'userTitle' | 'persona', value: string) => {
    setDraft({ fields: { ...draft?.fields, [field]: value }, revision: draft?.revision ?? config.revision })
  }
  return <Section title={identity.agentName}>
    <AvatarSettings identity={identity} />
    <form className={css.form} onSubmit={event => {
      event.preventDefault()
      if (!draft) return
      void run(Object.entries(draft.fields).map(([field, value]) => ({ op: 'set', path: [field], value: value.trim() })), draft.revision)
        .then(ok => { if (ok || form.getSnapshot().revision !== draft.revision) setDraft(undefined) })
    }}>
      <label className={css.field}><span>名字</span><input className="pa-field" required maxLength={40} value={draft?.fields.agentName ?? values.agentName}
        disabled={busy || !config.writable} onChange={event => { update('agentName', event.target.value) }} /></label>
      <label className={css.field}><span>怎么叫你</span><input className="pa-field" maxLength={40} value={draft?.fields.userTitle ?? values.userTitle}
        disabled={busy || !config.writable} onChange={event => { update('userTitle', event.target.value) }} /></label>
      <label className={css.field}><span>口吻</span><textarea className="pa-field" rows={3} maxLength={500} value={draft?.fields.persona ?? values.persona}
        disabled={busy || !config.writable} onChange={event => { update('persona', event.target.value) }} /></label>
      {error && <p className="pa-error" role="alert">{error}</p>}
      <button type="submit" className="pa-btn" data-primary="" disabled={busy || !draft || !config.writable || !(draft.fields.agentName ?? values.agentName).trim()}>保存</button>
    </form>
  </Section>
}

function BoardSection({ controller, form, usePa, useWidgets, close }: SectionProps & SettingsSectionOwnerProps) {
  const { board, agentName } = usePa(s => s.identity)
  const config = useForm(form)
  const phone = config.value?.board?.phone ?? board.phone
  const widgets = useWidgets().filter(widget => widget.phone)
  const uniquePins = [...new Set(phone.pins)]
  const title = (id: string) => {
    const widget = widgets.find(row => row.id === id)
    return widget?.phone?.title ?? (typeof widget?.title === 'string' ? widget.title : id)
  }
  const { busy, error, run } = useWrite(form)
  const write = (field: 'order' | 'pins', value: 'auto' | 'fixed' | string[]) => {
    void run([{ op: 'set', path: ['board', 'phone', field], value }], config.revision)
  }
  const move = (i: number, direction: -1 | 1) => {
    const pins = [...uniquePins]
    const next = i + direction
    const a = pins[i], b = pins[next]
    if (a !== undefined && b !== undefined) { pins[i] = b; pins[next] = a; write('pins', pins) }
  }
  const disabled = busy || !config.writable || config.status !== 'ready'
  const extras = uniquePins.filter(id => !PHONE_MAIN.has(id) && widgets.some(widget => widget.id === id))
  return <Section title="看板">
    <div className={css.field}><strong>电脑布局</strong><button className="pa-btn" type="button" onClick={() => {
      controller.openBoard(true)
      close()
    }}>去编辑看板</button></div>
    <div className={css.field}><strong>手机首页顺序</strong>
      <fieldset className="pa-segment" aria-label="手机首页顺序">
        <button type="button" aria-pressed={phone.order === 'auto'} disabled={disabled} onClick={() => { write('order', 'auto') }}>{agentName}按急不急排</button>
        <button type="button" aria-pressed={phone.order === 'fixed'} disabled={disabled} onClick={() => { write('order', 'fixed') }}>我自己排</button>
      </fieldset>
    </div>
    <div className={css.field}><strong>置顶</strong>
      <div className={css.pins}>
        {uniquePins.map((id, i) => <div key={id} className={css.pin}>
          <span>{title(id)}</span>
          {phone.order === 'fixed' && <>
            <button type="button" aria-label={`前移${title(id)}`} disabled={disabled || i === 0} onClick={() => { move(i, -1) }}>↑</button>
            <button type="button" aria-label={`后移${title(id)}`} disabled={disabled || i === uniquePins.length - 1} onClick={() => { move(i, 1) }}>↓</button>
          </>}
          <button type="button" aria-label={`取消置顶${title(id)}`} disabled={disabled} onClick={() => { write('pins', uniquePins.filter(pin => pin !== id)) }}>×</button>
        </div>)}
        <select className="pa-field" aria-label="置顶组件" value="" disabled={disabled}
          onChange={event => { if (event.target.value) write('pins', [...uniquePins, event.target.value]) }}>
          <option value="">＋ 置顶</option>
          {widgets.filter(widget => !uniquePins.includes(widget.id)).map(widget =>
            <option key={widget.id} value={widget.id} disabled={!PHONE_MAIN.has(widget.id) && extras.length >= PHONE_EXTRA}>{title(widget.id)}</option>)}
        </select>
      </div>
    </div>
    {error && <p className="pa-error" role="alert">{error}</p>}
  </Section>
}

const COLORS = [['#4655D4', '靛蓝'], ['#1F7A6D', '青绿'], ['#C2571A', '橙'], ['#1C1D1F', '墨']] as const
const LOOK_KEYS = ['accent', 'assistant', 'work'] as const
type LookKey = typeof LOOK_KEYS[number]

function AppearanceSection({ usePa, form }: SectionProps) {
  const identity = usePa(s => s.identity)
  const config = useForm(form)
  const values = config.value ?? identity
  const [draft, setDraft] = useState<{ fields: Partial<Record<LookKey, string>>; revision?: number }>()
  const { busy, error, run } = useWrite(form)
  const disabled = busy || !config.writable
  const accent = draft?.fields.accent ?? values.accent
  const update = (field: LookKey, value: string) => { setDraft({ fields: { ...draft?.fields, [field]: value }, revision: draft?.revision ?? config.revision }) }
  return <Section title="外观">
    <form className={css.form} onSubmit={event => {
      event.preventDefault()
      if (!draft) return
      const ops = LOOK_KEYS.flatMap(field => {
        const value = draft.fields[field]?.trim()
        return value === undefined ? [] : [{ op: 'set' as const, path: field === 'accent' ? ['accent'] : ['modeNames', field], value }]
      })
      void run(ops, draft.revision).then(ok => { if (ok || form.getSnapshot().revision !== draft.revision) setDraft(undefined) })
    }}>
      <div className={css.field}><strong>主题色</strong><div className={css.colors}>
        {COLORS.map(([color, name]) => <button key={color} type="button" className={css.swatch} style={{ backgroundColor: color }}
          aria-label={name} aria-pressed={accent.toUpperCase() === color} disabled={disabled} onClick={() => { update('accent', color) }} />)}
        <input type="color" aria-label="自定主题色" value={ACCENT_PATTERN.test(accent) ? accent : values.accent}
          disabled={disabled} onChange={event => { update('accent', event.target.value) }} />
      </div></div>
      <div className={css.field}><strong>左上角两个界面的名字</strong><div className={css.modeFields}>
        <input className="pa-field" aria-label="助理界面的名字" required maxLength={24} value={draft?.fields.assistant ?? values.modeNames.assistant}
          disabled={disabled} onChange={event => { update('assistant', event.target.value) }} />
        <input className="pa-field" aria-label="编程界面的名字" required maxLength={24} value={draft?.fields.work ?? values.modeNames.work}
          disabled={disabled} onChange={event => { update('work', event.target.value) }} />
      </div></div>
      {error && <p className="pa-error" role="alert">{error}</p>}
      <button type="submit" className="pa-btn" data-primary="" disabled={disabled || !draft
        || !(draft.fields.assistant ?? values.modeNames.assistant).trim()
        || !(draft.fields.work ?? values.modeNames.work).trim()}>保存</button>
    </form>
  </Section>
}

function ChannelSection({ usePa }: SectionProps) {
  const timeZone = usePa(state => state.timeZone)
  const { data, now, loading, error } = useDay(undefined)
  const time = (at: number) => whenText(new Date(at).toISOString(), data?.timeZone ?? timeZone, now)
  const channels = data?.channels
  return <Section title="通道">
    <PhonePairing />
    {error && <p className="pa-error" role="alert">{error}</p>}
    {!error && !channels?.length && <p className="pa-meta">{loading ? '加载中' : channels ? '暂无通道' : '还没接上'}</p>}
    {channels && <ul className={css.channelRows}>{channels.map(channel => {
      const state = channelState(channel)
      const records = [
        channel.lastInboundAt !== undefined && `收到 ${time(channel.lastInboundAt)}`,
        channel.lastOutboundAt !== undefined && `发出 ${time(channel.lastOutboundAt)}`,
      ].filter(Boolean)
      return <li key={channel.id}>
        <strong><i data-online={state.online || undefined} />{channelLabel(channel.id)}</strong>
        <span className="pa-meta">{[state.text, ...records, !records.length && channel.since !== undefined && time(channel.since)].filter(Boolean).join(' · ')}</span>
        {channel.detail && <small className="pa-meta">{channel.detail}</small>}
      </li>
    })}</ul>}
  </Section>
}

export function installSettings(ctx: Context, controller: PaController, useWidgets: UseWidgets, form: PreferenceForm) {
  const share = () => ({ hooks: { pa: controller.state }, controller, useWidgets, form })
  const sections = () => ctx.slots.inject('settings.section', () => {
    const register = (id: string, order: number, label: string, component: unknown) => ctx.slots.register({
      name: 'settings.section', id, order, label, inject: share,
    } as never, component as never)
    const identitySection = () => register(IDENTITY_SECTION, 10, controller.state.getSnapshot().identity.agentName, IdentitySection)
    const board = register(PA_SETTINGS_ID + '.board', 20, '看板', BoardSection)
    const channels = register(PA_SETTINGS_ID + '.channels', 25, '通道', ChannelSection)
    const voice = register(PA_SETTINGS_ID + '.voice', 26, '语音', VoiceSection)
    const remote = register(PA_SETTINGS_ID + '.remote', 28, '远程接入', RemoteSection)
    const look = register(PA_SETTINGS_ID + '.appearance', 30, '外观', AppearanceSection)
    let removeIdentity = identitySection()
    let name = controller.state.getSnapshot().identity.agentName
    const unsubscribe = controller.state.subscribe(() => {
      const next = controller.state.getSnapshot().identity.agentName
      if (name === next) return
      name = next
      removeIdentity()
      removeIdentity = identitySection()
    })
    return () => { unsubscribe(); removeIdentity(); board(); channels(); voice(); remote(); look() }
  })
  const icons = () => ctx.slots.inject('settings.section.icon', () => {
    const entries = [
      [IDENTITY_SECTION, PixelCatIcon], [PA_SETTINGS_ID + '.board', BoardIcon],
      [PA_SETTINGS_ID + '.channels', ChannelIcon], [PA_SETTINGS_ID + '.voice', VoiceIcon],
      [PA_SETTINGS_ID + '.remote', RemoteIcon], [PA_SETTINGS_ID + '.appearance', PaletteIcon],
    ] as const
    const off = entries.map(([id, Icon]) => ctx.slots.register({ name: 'settings.section.icon', id }, Icon))
    return () => { for (const dispose of off) dispose() }
  })
  return ctx.effect(() => ctx.configForms.whileServed([PA_SETTINGS_ID], () => {
    const offSections = sections()
    const offIcons = icons()
    return () => { offIcons(); offSections() }
  }), 'pa-ui: settings')
}
