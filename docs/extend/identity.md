# 身份、头像和颜色

网页设置的第一页以代理名字为标题，在这里改名字（`agentName`）、怎么叫你（`userTitle`）和口吻（`persona`）。「外观」页改两个界面的名字（`modeNames.assistant`、`modeNames.work`）和主题色（`accent`）。主 PA 的基础人设在发行 profile（pa-app 的 `profile/cordis.patch.yml`）。部署时可在运行目录放 `persona.md`，或用 `PA_PERSONA_FILE` 指定文件，补充主 PA 的口吻。网页填写的口吻另作一段加进主会话的系统提示词。

头像有「平时」「在忙」「等你」三个状态，在第一页的「形象」下分别上传。每张须是边长不超过 1024 像素的正方形 PNG 或 GIF，不超过 2 MB，建议 128×128。上传走需登录的 `/pa-ui/avatar`，文件存在 PA 数据目录（`PA_DATA_DIR`）下的 `avatars/`。可以用项目的 [A 版头像](../../brand/A-靛蓝底奶白猫.png)，也可以上传自己的图片。

看板组件从 props 的 `identity` 和 `avatarSlot` 读当前代理的身份和头像状态。状态取值和前端应用主题色的代码如下。

```ts
export const AVATAR_SLOTS = ['idle', 'busy', 'waiting'] as const
```

```ts
private setIdentity(identity: Identity): void {
  document.documentElement.style.setProperty('--pa-accent', identity.accent)
  this.patch({ identity })
}
```

自定义样式用 `var(--pa-accent)` 取主题色，文字和背景用 `--pa-ink`、`--pa-paper`、`--pa-panel`，浅色和深色主题会自动切换。

[身份契约](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/src/shared/identity.ts) · [主题与界面状态](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/src/client/mode.ts) · [头像上传](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/src/node/avatar.ts)
