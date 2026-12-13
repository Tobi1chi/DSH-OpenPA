import { useLayoutEffect, type RefObject } from 'react'

const ROW = '[data-slot="conversation.chat.flow"] > [data-chat-turn]'

/** Keep DSH's row anchors and skip filtered turns in its scroll and paging calculations. */
export function useTurnVisibility(root: RefObject<HTMLElement>, matches: ReadonlySet<number> | null) {
  useLayoutEffect(() => {
    const element = root.current
    if (!element || !matches) return
    const owned = new Set<HTMLElement>()
    const release = (row: HTMLElement) => {
      if (owned.delete(row) && row.getAttribute('hidden') === '' && !row.hasAttribute('data-turn-process-hidden')) row.removeAttribute('hidden')
      row.removeAttribute('data-pa-filtered')
    }
    const sync = () => {
      for (const row of owned) if (!element.contains(row)) owned.delete(row)
      for (const row of element.querySelectorAll<HTMLElement>(ROW)) {
        if (matches.has(Number(row.dataset.chatTurn))) {
          if (row.hasAttribute('data-pa-filtered')) release(row)
          continue
        }
        if (!row.hasAttribute('data-pa-filtered')) row.setAttribute('data-pa-filtered', '')
        if (!row.hasAttribute('hidden')) {
          owned.add(row)
          row.setAttribute('hidden', '')
        }
      }
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(element, { subtree: true, childList: true, attributes: true, attributeFilter: ['hidden', 'data-chat-turn'] })
    return () => {
      observer.disconnect()
      for (const row of element.querySelectorAll<HTMLElement>('[data-pa-filtered]')) release(row)
    }
  }, [root, matches])
}

/** rc.5 supplies its default placeholder inside the resident Composer Bar. Only replace the editable copy. */
export function useComposerCopy(root: RefObject<HTMLElement>, label: string, enabled: boolean) {
  useLayoutEffect(() => {
    const element = root.current
    if (!element || !enabled) return
    const originals = new Map<HTMLElement, Map<string, string | null>>()
    const texts = new Map<Text, string>()
    const restoreInput = (input: HTMLElement, attributes: Map<string, string | null>) => {
      for (const [key, original] of attributes) if (input.getAttribute(key) === label) {
        if (original === null) input.removeAttribute(key)
        else input.setAttribute(key, original)
      }
      originals.delete(input)
    }
    const restoreText = (node: Text, original: string) => {
      if (node.data === label) node.data = original
      texts.delete(node)
    }
    const sync = () => {
      const input = element.querySelector<HTMLElement>('[data-composer-input][contenteditable="true"]')
      const placeholder = input?.closest('[data-input-scroll]')?.querySelector('[data-composer-placeholder]')?.firstChild
      for (const [old, attributes] of originals) if (old !== input) restoreInput(old, attributes)
      for (const [old, original] of texts) if (old !== placeholder) restoreText(old, original)
      if (!input) return
      const attributes = originals.get(input) ?? new Map()
      for (const key of ['aria-label', 'aria-placeholder', 'data-placeholder']) {
        const current = input.getAttribute(key)
        if (current === label) continue
        attributes.set(key, current)
        input.setAttribute(key, label)
      }
      originals.set(input, attributes)
      if (placeholder instanceof Text && placeholder.data !== label) {
        texts.set(placeholder, placeholder.data)
        placeholder.data = label
      }
    }
    sync()
    const observer = new MutationObserver(sync)
    observer.observe(element, { subtree: true, childList: true, characterData: true, attributes: true,
      attributeFilter: ['contenteditable', 'aria-label', 'data-placeholder'] })
    return () => {
      observer.disconnect()
      for (const [input, attributes] of originals) restoreInput(input, attributes)
      for (const [text, original] of texts) restoreText(text, original)
    }
  }, [root, label, enabled])
}
