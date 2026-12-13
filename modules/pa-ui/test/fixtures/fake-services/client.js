window.__ModuleLoader__.load({
  id: '@pa-ui/fake-services',
  factory: require => {
    const { createElement: h } = require('react')
    const { attentionRowsSlot, installOwnerSections, modelRowsSlot, ModelRow, ownerRows, SettingRow, useOwnerForm } = require('@pa-ui/dsh')
    const id = 'pa-ui-fake-services'
    const inject = ['slots', 'configForms', 'remote', 'remote.session']

    function apply(ctx) {
      const form = ctx.configForms.get(id)
      function Models({ groups, loading, agentName }) {
        const { value, disabled, error, write } = useOwnerForm(form)
        return h('div', null, ...['主 PA', '信息', '浏览器', '夜间整理'].map(role => h(ModelRow, {
          key: role, title: role === '主 PA' ? agentName : role, value: value?.roleModels?.[role], fallback: '使用演示模型',
          groups, disabled: disabled || loading, onChange: model => write(['roleModels', role], model),
        })), error && h('p', { className: 'pa-error', role: 'alert' }, error))
      }
      function Attention() {
        const { value, disabled, error, write } = useOwnerForm(form)
        const time = (label, path, current) => h('input', { type: 'time', className: 'pa-field', 'aria-label': label,
          value: current, disabled, onChange: event => { if (event.target.value) void write(path, event.target.value) } })
        const toggle = (label, path, checked, fixed = false) => h('label', { key: label },
          h('input', { type: 'checkbox', checked, disabled: fixed || disabled, onChange: event => write(path, event.target.checked) }), label)
        return h('div', null,
          h(SettingRow, { title: '晨报', detail: '飞书 · 明早' }, time('晨报时间', ['digestAt'], value?.digestAt ?? '08:00'),
            toggle('开启晨报', ['digestEnabled'], value?.digestEnabled ?? true)),
          h(SettingRow, { title: '免打扰' }, time('免打扰开始', ['quietHours', 'start'], value?.quietHours?.start ?? '23:30'), '到',
            time('免打扰结束', ['quietHours', 'end'], value?.quietHours?.end ?? '07:30'),
            toggle('开启免打扰', ['quietHours', 'enabled'], value?.quietHours?.enabled ?? true)),
          h(SettingRow, { title: '主动找你' }, h('div', { className: 'pa-segment', role: 'group' },
            ...[[2, '少'], [5, '适中'], [10, '多']].map(([cap, label]) => h('button', {
              key: cap, type: 'button', 'aria-pressed': value?.dailyNotifyCap === cap, disabled,
              onClick: () => write(['dailyNotifyCap'], cap),
            }, label)))),
          h(SettingRow, { title: '这些事先问你', stacked: true }, toggle('付款（固定）', [], true, true),
            ...[['externalMail', '对外发邮件'], ['submitForm', '提交网页表单'], ['browserLogin', '浏览器登录'], ['deleteFile', '删除文件']]
              .map(([key, label]) => toggle(label, ['approval', key], value?.approval?.[key] ?? key !== 'deleteFile'))),
          error && h('p', { className: 'pa-error', role: 'alert' }, error))
      }
      ctx.effect(() => installOwnerSections(ctx, id, '/pa-ui-fixture/providers'))
      ctx.effect(() => ownerRows(ctx, id, modelRowsSlot, Models))
      ctx.effect(() => ownerRows(ctx, id, attentionRowsSlot, Attention))
    }
    return { apply, inject }
  },
})
