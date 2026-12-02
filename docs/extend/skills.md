# 增加技能

用 `SKILL.md` 放技能名、描述和工作步骤，资源放同一目录。由 DSH 的 `dsh-skill` 发现和调用。随 bundle 发布时，可以像 pa-ui 一样注册 provider，候选项指向随包资源，按需读取内容。

下面取自 pa-ui Node 入口。该文件先构造 `SkillSummary` 和 `SkillCandidate`，设置 `invocation.modelInvocable`、`invocation.userInvocable`、`source: 'bundled'`、`resourceBase` 及 `BUNDLED_SKILL_RANK`。其中 `locator` 是 `SKILL.md` 的文件 URL，`readFile` 来自 `node:fs/promises`。

```ts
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
```

安装 bundle 后确认技能可见且资源已打包。技能说明可以指引模型使用已有工具，工具的权限和审批仍由 profile 和工具实现处理。

[pa-ui-extend 技能正文](https://github.com/Tobi1chi/pa-ui/blob/main/assets/pa-ui-extend/SKILL.md) · [provider 实现](https://github.com/Tobi1chi/pa-ui/blob/main/src/node/skill.ts)
