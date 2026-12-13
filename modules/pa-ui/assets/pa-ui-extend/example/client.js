window.__ModuleLoader__.load({
  id: 'pa-ui-example-widget',
  factory: require => {
    const { createElement: h, useState, useSyncExternalStore } = require('react')
    const inject = ['slots', 'configForms']

    function apply(ctx) {
      const form = ctx.configForms.get('pa-example')
      const subscribe = listener => form.subscribe(listener)
      const snapshot = () => form.getSnapshot()
      const useForm = () => useSyncExternalStore(subscribe, snapshot)

      function Note() {
        const { value } = useForm()
        return h('p', { className: 'pa-meta' }, value?.note || '暂无备忘')
      }
      const widget = {
        id: 'pa-example.note', title: '备忘', defaultSpan: 4, minSpan: 4, component: Note,
        phone: { priority: 70, compact: Note },
      }
      const entry = Object.assign(props => h(props.phone ? widget.phone.compact : widget.component, props), { widget })
      ctx.slots.inject('pa.board.widget', () => ctx.slots.register({ name: 'pa.board.widget', id: widget.id }, entry))

      function Settings() {
        const { value, revision, writable } = useForm()
        const [draft, setDraft] = useState()
        const [status, setStatus] = useState('')
        return h('form', { onSubmit: async event => {
          event.preventDefault()
          if (!draft) return
          setStatus('保存中')
          try {
            const saved = await form.mutate([{ op: 'set', path: ['note'], value: draft.note }], draft.revision)
            setDraft(undefined)
            setStatus(saved ? '已保存' : '设置已刷新，请重新修改')
          } catch {
            setStatus('保存失败')
          }
        } },
        h('label', null, '备忘内容 ', h('input', { className: 'pa-field', disabled: !writable || status === '保存中',
          value: draft?.note ?? value?.note ?? '', onChange: event => setDraft({ note: event.target.value, revision: draft?.revision ?? revision }) })),
        h('button', { className: 'pa-btn', disabled: !writable || !draft || status === '保存中' }, '保存'),
        h('p', { role: 'status', className: 'pa-meta' }, status))
      }
      ctx.effect(() => ctx.configForms.whileServed(['pa-example'], () => ctx.slots.inject('settings.section', () =>
        ctx.slots.register({ name: 'settings.section', id: 'pa-example.note', label: '备忘', order: 40 }, Settings))))
    }

    return { apply, inject }
  },
})
