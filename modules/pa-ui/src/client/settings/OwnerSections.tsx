import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import type { ConfigForm } from '@deepseek-ai/dsh-client-ui-settings/client'
import { DEFAULT_PREFERENCES, PA_SETTINGS_ID, type Preferences } from '../../shared/identity.ts'
import { AttentionIcon, RolesIcon } from '../ui/icons.tsx'
import { useForm } from './form.ts'
import css from './settings.module.css'

interface ModelGroup { id: string; name: string; models: readonly { id: string; name: string }[] }
interface Catalog { groups: readonly ModelGroup[] }
interface Provider { id: string; label: string; kind: string }
interface ModelsOwner { groups: readonly ModelGroup[]; loading: boolean; agentName: string }
type Form = ConfigForm<Record<string, unknown>>

export const modelRowsSlot = 'pa.settings.models'
export const attentionRowsSlot = 'pa.settings.attention'
const MODELS_SECTION = 'pa.models'
const ATTENTION_SECTION = 'pa.attention'
const MODELS_LABEL = '模型分工'

export function useOwnerForm(form: Form) {
  const snapshot = useSyncExternalStore(
    listener => form.subscribe(listener), () => form.getSnapshot(),
  )
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const write = async (path: string[], value: string | number | boolean) => {
    setBusy(true); setError('')
    try {
      const ok = await form.mutate([{ op: 'set', path, value }], snapshot.revision)
      if (!ok) setError('设置已刷新，请重新修改')
    } catch {
      setError('保存失败，请再试一次')
    } finally { setBusy(false) }
  }
  return { value: snapshot.value, disabled: busy || !snapshot.writable || snapshot.status !== 'ready', error, write }
}

export function SettingRow({ title, detail, stacked, children }: { title: string; detail?: string; stacked?: boolean; children?: ReactNode }) {
  return <div className={css.ownerRow} data-stacked={stacked || undefined}>
    <div><strong>{title}</strong>{detail && <span className="pa-meta">{detail}</span>}</div>
    <div>{children}</div>
  </div>
}

export function ModelRow({ title, value = '', fallback = '使用默认模型', groups, disabled, onChange }: {
  title: string; value?: string; fallback?: string; groups: readonly ModelGroup[]; disabled: boolean; onChange(value: string): void
}) {
  const hasValue = groups.some(group => group.models.some(model => group.id + '/' + model.id === value))
  return <SettingRow title={title}>
    <select className="pa-field" aria-label={title + '用的模型'} value={value} disabled={disabled} onChange={event => { onChange(event.target.value) }}>
      <option value="">{fallback}</option>
      {value && !hasValue && <option value={value}>{value}</option>}
      {groups.map(group => <optgroup key={group.id} label={group.name}>
        {group.models.map(model => <option key={model.id} value={group.id + '/' + model.id}>{group.id}/{model.id}</option>)}
      </optgroup>)}
    </select>
  </SettingRow>
}

export function ownerRows(ctx: Context, owner: string, slot: string, render: unknown, order = 0) {
  return ctx.configForms.whileServed([owner], () => ctx.slots.inject(slot as never, () =>
    ctx.slots.register({ name: slot, id: owner + '.' + slot, order } as never, render as never)))
}

interface SectionProps {
  renderSlot(name: string, props: object): ReactNode
}

export function installOwnerSections(ctx: Context, owner: string, providersUrl: string) {
  const identity = ctx.configForms.get<Preferences>(PA_SETTINGS_ID)
  function Models({ renderSlot }: SectionProps) {
    const agentName = useForm(identity).value?.agentName?.trim() || DEFAULT_PREFERENCES.agentName
    const [catalog, setCatalog] = useState<Catalog>()
    const [providers, setProviders] = useState<Provider[] | null>()
    const [loading, setLoading] = useState(true)
    useEffect(() => {
      const abort = new AbortController()
      void Promise.resolve().then(() => ctx.remote.session.modelCatalog()).then(result => {
        if (!abort.signal.aborted && result.ok) setCatalog(result.value)
      }).catch(() => {}).finally(() => { if (!abort.signal.aborted) setLoading(false) })
      void fetch(providersUrl, { signal: abort.signal }).then(response => response.ok ? response.json() : undefined).then(rows => {
        if (!abort.signal.aborted) setProviders(rows ?? null)
      }).catch(() => { if (!abort.signal.aborted) setProviders(null) })
      return () => { abort.abort() }
    }, [])
    const props: ModelsOwner = { groups: catalog?.groups ?? [], loading, agentName }
    return <section className={css.section} data-pa-settings="">
      <h2>{MODELS_LABEL}</h2>
      {renderSlot(modelRowsSlot, props)}
      <SettingRow title="已登录的服务商" detail={providers ? providers.length ? providers.length + ' 个已连接' : '暂无登录' : providers === null ? '暂不可用' : '读取中'}>
        {providers?.map(provider => <span key={provider.id} className={css.provider}>
          <i />{provider.label}<span className="pa-meta">{provider.kind}</span>
        </span>)}
      </SettingRow>
      {!loading && !catalog && <p className="pa-error" role="status">模型目录暂不可用</p>}
    </section>
  }

  function Attention({ renderSlot }: SectionProps) {
    return <section className={css.section} data-pa-settings="">
      <h2>打扰和审批</h2>
      {renderSlot(attentionRowsSlot, {})}
    </section>
  }

  return ctx.configForms.whileServed([owner], () => {
    const sections = ctx.slots.inject('settings.section', () => {
      const offModels = ctx.slots.register({
        name: 'settings.section', id: MODELS_SECTION, order: 26, label: MODELS_LABEL,
        children: { [modelRowsSlot]: { kind: 'list', scope: 'root' } },
      } as never, Models as never)
      const offAttention = ctx.slots.register({
        name: 'settings.section', id: ATTENTION_SECTION, order: 27, label: '打扰和审批',
        children: { [attentionRowsSlot]: { kind: 'list', scope: 'root' } },
      } as never, Attention as never)
      return () => { offAttention(); offModels() }
    })
    const icons = ctx.slots.inject('settings.section.icon', () => {
      const models = ctx.slots.register({ name: 'settings.section.icon', id: MODELS_SECTION }, RolesIcon)
      const attention = ctx.slots.register({ name: 'settings.section.icon', id: ATTENTION_SECTION }, AttentionIcon)
      return () => { attention(); models() }
    })
    return () => { icons(); sections() }
  })
}
