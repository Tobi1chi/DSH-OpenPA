import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import type { Context } from '@deepseek-ai/cordis'
import { BUNDLED_SKILL_RANK, type SkillCandidate, type SkillSummary } from '@deepseek-ai/dsh-skill'

export function installExtensionSkill(ctx: Context): void {
  const directory = fileURLToPath(new URL('../assets/pa-ui-extend/', import.meta.url))
  const locator = new URL('../assets/pa-ui-extend/SKILL.md', import.meta.url)
  const summary = {
    name: 'pa-ui-extend',
    description: '为 PA 网页添加自定义看板组件、手机视图、对话侧栏和设置项。',
    invocation: { modelInvocable: true, userInvocable: true },
    source: 'bundled',
    provider: 'pa-ui',
    path: fileURLToPath(locator),
    resourceBase: { kind: 'directory', path: directory },
  } satisfies SkillSummary
  const candidate: SkillCandidate = { ...summary, rank: BUNDLED_SKILL_RANK, locator }
  ctx.inject(['skills'], child => {
    child.skills.registerProvider(() => ({
      name: summary.provider,
      async list() { return [candidate] },
      async get(_candidate, { signal }) {
        const raw = await readFile(locator, { encoding: 'utf8', signal })
        const content = raw.replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim()
        return { ...summary, content }
      },
    }))
  })
}
