# 增加技能

要将一个独立目录的技能装给某个角色，请看[按目标管理本地扩展](management.md)。主 PA 用 `pa skill` 管理获准来源，新开的 Coding 任务通过已有的原生 `skill` 读取正文。

要让 OpenPA 和 Codex 共用一份扩展开发说明，参照仓库的 [openpa-extend](../../.agents/skills/openpa-extend/SKILL.md)。[Shell 的技能挂载器](../../packages/shell/src/extension-skill.ts)复用 DSH 文件系统 provider，只提供该技能的目录和资源。默认 CLI Main 通过 `pa extend` 按需加载，`pa extend --help` 列出可读资源，主工具表保持不变。

[Coding 预设](../../profile/cordis.patch.yml)单独挂载 DSH 的通用 `tool-skill`。即使从项目外启动，Coding 也能看到宿主挂载的技能简介，用 `skill` 传入 `{"name":"openpa-extend"}` 读取正文，按返回的目录找参考和示例。此预设不额外扫描用户目录。注册私有命令不会向 Coding 增加设备工具、参数或操作权限。

技能是一个目录：`SKILL.md` 的 frontmatter 写 `name`（小写字母、数字和连字符）和 `description`，正文写工作步骤，资源放同一目录。DSH 的 `dsh-skill` 汇总各来源的技能，`dsh-skill-filesystem` 扫描本地技能目录（如 `<DSH_HOME>/skills`），模型通过 `dsh-tool-skill` 调用。随 bundle 发布时，可以像 pa-ui 一样注册 provider，让技能指向包内资源，用到时再读正文。

下面是 pa-ui 的 [`src/node/skill.ts`](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/src/node/skill.ts)，在插件 `apply` 中调用。`package.json` 要把 `@deepseek-ai/dsh-skill` 列为 peerDependency，并让 `files` 包含技能目录。

```ts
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
```

`provider` 名称在注册表内唯一，`runtime` 为保留名。不需要随包资源时，也可以用 `ctx.skills.register({ name, description, source, content })` 直接注册内存中的技能。

主会话没有原生 `skill` 工具，用 `pa guide` 列出随插件附带的技能，用 `pa guide '{"name":"phone-rules"}'` 读取正文，不需要单独授权。只提供 `source` 为 `bundled` 且允许模型调用的技能，本机、项目和按目标安装的技能不会出现在这里。例如 pa-remote 附带 `phone-rules`，教 PA 在手机上过滤和去重通知，随插件一起安装和卸载。[实现](../../packages/shell/src/packaged-skills.ts)

安装 bundle 后确认技能出现在技能列表，资源文件已打进包里。技能说明可以指引模型使用已有工具，工具的权限和审批仍由 profile 和工具实现决定。

[pa-ui-extend 技能正文](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/assets/pa-ui-extend/SKILL.md) · [provider 实现](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/src/node/skill.ts)
