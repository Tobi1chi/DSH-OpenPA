<div align="center">

<img src="https://raw.githubusercontent.com/Tobi1chi/DSH-OpenPA/main/brand/A-%E9%9D%9B%E8%93%9D%E5%BA%95%E5%A5%B6%E7%99%BD%E7%8C%AB.png" width="56" alt="DSH-OpenPA" />

# pa-ui

**`@pa-ui/dsh` — 将 DSH（0.2.2-rc.5）网页默认入口改造为 PA 看板，支持在「助理」与原「Work」界面间切换。**

**简体中文** · [English](README.en.md)

[![Ecosystem](https://img.shields.io/badge/Ecosystem-DSH--OpenPA-4150D6?style=flat-square)](https://github.com/Tobi1chi/DSH-OpenPA)
![Node](https://img.shields.io/badge/Node-%3E%3D24.9-339933?style=flat-square)
![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5-5B6EE1?style=flat-square)
![Status](https://img.shields.io/badge/Status-Default_Assembly-4150D6?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

[文档总览](https://github.com/Tobi1chi/DSH-OpenPA) · [发行组装](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md) · [模块文档](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/docs/modules/pa-ui.md)

</div>

---

## 界面预览

<table>
  <tr>
    <td width="50%" align="center">
      <img src="https://raw.githubusercontent.com/Tobi1chi/DSH-OpenPA/main/docs/design/screenshots/01-%E7%9C%8B%E6%9D%BF.png" alt="PA 看板浅色主题" />
      <br /><sub>浅色主题 · PA 看板</sub>
    </td>
    <td width="50%" align="center">
      <img src="https://raw.githubusercontent.com/Tobi1chi/DSH-OpenPA/main/docs/design/screenshots/14-%E6%B7%B1%E8%89%B2.png" alt="PA 看板深色主题" />
      <br /><sub>深色主题 · PA 看板</sub>
    </td>
  </tr>
</table>

## 安装

```bash
npm install --ignore-scripts   # 仅需重新构建时执行
npm run build                  # 产物在 lib/，仓库已内置预构建产物
dsh plugin --profile <p> add ./
```

若作为子模块放进上层组装仓库，可复用上层的 `node_modules` 构建：

```bash
npm run build --prefix modules/pa-ui
```

## 配置

在 profile 的 `cordis.patch.yml` 中配置：

```yaml
- id: pa-ui
  config:
    mainSessionId: pa-main      # 主 agent 会话 ID
    dataDir: /path/to/pa        # 主会话不存在时，在此目录下的 workspace/ 创建
    timeZone: Asia/Shanghai     # 省略时依次回退至日程服务与系统时区
    browserProxyTarget: http://127.0.0.1:6087 # 可省略，默认取 pa-browser 的 viewUrl origin
```

- **默认语言**：安装后默认中文（`locale.preference: zh`），在设置页更改过语言后以用户设置为准。
- **即时配置与头像**：设置中的名字、称呼、口吻、双模式名称、主题色及看板布局会写入 `pa-ui` 配置并立即生效；待机、忙碌、等你三张头像保存在 `dataDir/avatars/`。

## 服务依赖与降级

| 展示内容 | 上游服务 | 服务缺席时行为 |
| --- | --- | --- |
| 日程、待办 | `paAgenda` | 显示「还没接上」 |
| 事件、提醒、热力图、最近活动、晨报待看 | `paAgentmsg` | 显示「还没接上」 |
| 事件关联邮件、邮件速览 | `paMailSource` | 关联邮件仅显示为纯文字 |
| 浏览器预览和接管 | `paBrowser` | 隐藏浏览器面板 |
| 通道状态 | `paImGateway` 的 `status()` | 显示「还没接上」 |

- **鉴权与邮件跳转**：`/pa-ui/*` 与 `/pa-ui/browser/websockify` 沿用 DSH 网页登录校验。事件页仅允许打开卡片已引用的邮件；若存在 Gmail 链接，可直接跳转原信。
- **浏览器预览与接管**：对话侧栏与事件中的「看浏览器」会打开 `/pa-ui/browser`。默认只读，可在新标签页发起接管；接管会等待浏览器动作停在步骤边界，交还或关闭接管连接后恢复自动操作。`browserProxyTarget` 必须指向 **DSH 宿主可达**的 noVNC origin，且需提供 `/core/rfb.js` 与 `/websockify`；同机部署可直接沿用默认 `http://127.0.0.1:6087`。

## 对话渲染规则

- **`im_send` 气泡与按钮**：`im_send` 代表 PA 对用户的发言，参数随流式到达实时渲染为气泡；`options` 渲染为交互按钮，用户后续再发消息后旧按钮自动失效。
- **空回复折叠**：未使用 `im_send` 的纯正文默认不直接展示；当用户从网页发言而整轮未调用 `im_send` 时，显示一行「这轮没有回你，点开看它写了什么」。
- **过程折叠**：其余工具调用、收件箱、记忆与子任务通知收敛为淡色单行，支持点击展开。
- **运行中插话**：PA 运行期间发送的消息作为插话（steer）注入，同一轮即可被模型看见。
- **主动消息起因**：主动消息的「起因」优先读取 `paAgentmsg` 为该次 `im_send` 记录的理由。

## 开发与扩展

```bash
npm run check                  # 执行类型检查、单元测试与构建
```

- **假服务调试**：`test/fixtures/` 提供假模型（`fake-model.mjs <端口>`）及假服务插件。启动测试用 DSH 前，请先从环境变量移除 `DEEPSEEK_API_KEY` 等真实密钥，避免 DSH 启动时向真实接口拉取模型列表。
- **演示数据**：假服务自带关闭事件、日程与邮件引用、26 周活动、晨报与浏览器预览；主会话会自动补入一条带起因的演示消息（已存在则跳过）。启用 `FAKE_CONTROL_PORT` 后，还可通过 `POST /proactive` 打开主会话并触发该演示消息。
- **扩展技能**：Agent 可调用随包附带的 [`pa-ui-extend`](assets/pa-ui-extend/SKILL.md) 技能，获取看板组件、手机视图、对话侧栏与设置表单的注册示例。

## 许可

MIT，见 [LICENSE](LICENSE)。
