import { MarkdownText, type MarkdownLabels } from '@deepseek-ai/dsh-client-ui-primitives'

const LABELS: MarkdownLabels = {
  code: { copyLabel: '复制', copiedLabel: '已复制', toolbarLabels: { codeLabel: '代码', wrapLabel: '自动换行', unwrapLabel: '不换行' } },
  footnotes: '脚注',
}

export function Markdown({ text, streaming = false }: { text: string; streaming?: boolean }) {
  return <div data-md=""><MarkdownText text={text} streaming={streaming} labels={LABELS} /></div>
}
