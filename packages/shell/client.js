window.__ModuleLoader__.load({
  id: '@pa-app/shell',
  factory: require => {
    const { createElement: h } = require('react')
    const { attentionRowsSlot, installOwnerSections, modelRowsSlot, ModelRow, ownerRows, SettingRow, useOwnerForm } = require('@pa-ui/dsh')
    const id = 'pa-shell'
    const inject = ['slots', 'configForms', 'remote', 'remote.session']

    function apply(ctx) {
      const form = ctx.configForms.get(id)
      function Dream({ groups, loading }) {
        const { value, disabled, error, write } = useOwnerForm(form)
        return h('div', null, h(ModelRow, {
          title: '夜间整理', value: value?.dreamModel, fallback: '未配置', groups,
          disabled: disabled || loading, onChange: model => write(['dreamModel'], model),
        }), h('p', null, '记忆更正和遗忘要求白天记入日记，夜间整理成功后更新。'), ...[['toolMode', '工具入口', 'cli']].map(([key, title, mode]) =>
          h(SettingRow, { title, key }, h('select', { className: 'pa-field', value: value?.[key] || 'legacy', disabled,
            onChange: event => write([key], event.target.value) },
            h('option', { value: 'legacy' }, '原有方式'), h('option', { value: mode }, mode + '（实验）')))),
          h(SettingRow, { title: 'Shell 解释器' }, h('input', { className: 'pa-field', disabled, placeholder: '/bin/bash',
            defaultValue: value?.shellPath, key: value?.shellPath, onBlur: event => {
              const path = event.target.value.trim()
              if (path !== (value?.shellPath || '')) write(['shellPath'], path || undefined)
            } })),
          error && h('p', { className: 'pa-error', role: 'alert' }, error))
      }
      function Digest() {
        const { value, disabled, error, write } = useOwnerForm(form)
        const enabled = value?.digestEnabled !== false
        return h('div', null, h(SettingRow, { title: '晨报' },
          h('input', { type: 'time', className: 'pa-field', 'aria-label': '晨报时间', value: value?.digestAt || '08:00',
            disabled, onChange: event => { if (event.target.value) void write(['digestAt'], event.target.value) } }),
          h('label', null, h('input', { type: 'checkbox', role: 'switch', checked: enabled, disabled,
            onChange: event => write(['digestEnabled'], event.target.checked) }), enabled ? '已开启' : '已关闭'),
        ), error && h('p', { className: 'pa-error', role: 'alert' }, error))
      }
      ctx.effect(() => installOwnerSections(ctx, id, '/pa-shell/providers'))
      ctx.effect(() => ownerRows(ctx, id, modelRowsSlot, Dream, 30))
      ctx.effect(() => ownerRows(ctx, id, attentionRowsSlot, Digest, 0))
    }
    return { apply, inject }
  },
})
