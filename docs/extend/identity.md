# 身份、头像和颜色

在网页设置中的代理名页更新 `agentName`、`userTitle` 和 `persona`。在「外观」设置 `modeNames.assistant`、`modeNames.work` 和 `accent`。主 PA 的基础人设在发行 profile，额外的部署口吻可用 `run/persona.md` 或 `PA_PERSONA_FILE`。网页口吻作为主会话提示词的另一段读取。

头像有三个状态。选尺寸一致的正方形 PNG/GIF，在网页分别上传到「待机」「忙碌」「等你」。内置上传走已认证的 `/pa-ui/avatar`，代理 dataDir 下的 `avatars/` 保存文件。可用项目 [A 版头像](../../brand/A-靛蓝底奶白猫.png)，也可上传自己的图片。

扩展组件从看板 props 的 `identity`、`avatarSlot` 读取当前代理。下列片段取自实际状态枚举和前端应用主题色的位置。

```ts
export const AVATAR_SLOTS = ['idle', 'busy', 'waiting'] as const
```

```ts
private setIdentity(identity: Identity): void {
  document.documentElement.style.setProperty('--pa-accent', identity.accent)
  this.patch({ identity })
}
```

自定义样式用 `var(--pa-accent)`，正文与背景可用 `--pa-ink`、`--pa-paper`、`--pa-panel`，让浅色和深色主题保持一致。

[身份契约](https://github.com/Tobi1chi/pa-ui/blob/main/src/shared/identity.ts) · [主题与界面状态](https://github.com/Tobi1chi/pa-ui/blob/main/src/client/mode.ts) · [头像上传](https://github.com/Tobi1chi/pa-ui/blob/main/src/node/avatar.ts)
