<div align="center">

<img src="https://raw.githubusercontent.com/Tobi1chi/DSH-OpenPA/main/brand/A-%E9%9D%9B%E8%93%9D%E5%BA%95%E5%A5%B6%E7%99%BD%E7%8C%AB.png" width="56" alt="DSH-OpenPA" />

# pa-ui

**`@pa-ui/dsh` — Replaces the default DSH (0.2.2-rc.5) web landing view with the PA board, with sidebar switching between Assistant and Work.**

[简体中文](README.md) · **English**

[![Ecosystem](https://img.shields.io/badge/Ecosystem-DSH--OpenPA-4150D6?style=flat-square)](https://github.com/Tobi1chi/DSH-OpenPA)
![Node](https://img.shields.io/badge/Node-%3E%3D24.9-339933?style=flat-square)
![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5-5B6EE1?style=flat-square)
![Status](https://img.shields.io/badge/Status-Default_Assembly-4150D6?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

[Overview](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/README.en.md) · [App Assembly](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.en.md) · [Module Docs](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/docs/modules/pa-ui.md)

</div>

---

## Interface Preview

<table>
  <tr>
    <td width="50%" align="center">
      <img src="https://raw.githubusercontent.com/Tobi1chi/DSH-OpenPA/main/docs/design/screenshots/01-%E7%9C%8B%E6%9D%BF.png" alt="PA Board Light Theme" />
      <br /><sub>Light Theme · PA Board</sub>
    </td>
    <td width="50%" align="center">
      <img src="https://raw.githubusercontent.com/Tobi1chi/DSH-OpenPA/main/docs/design/screenshots/14-%E6%B7%B1%E8%89%B2.png" alt="PA Board Dark Theme" />
      <br /><sub>Dark Theme · PA Board</sub>
    </td>
  </tr>
</table>

## Installation

```bash
npm install --ignore-scripts   # Only needed when rebuilding
npm run build                  # Outputs to lib/, prebuilt artifacts are tracked in repo
dsh plugin --profile <p> add ./
```

When placed inside an upper assembly repository, build using the parent `node_modules`:

```bash
npm run build --prefix modules/pa-ui
```

## Configuration

Add the following block to your profile's `cordis.patch.yml`:

```yaml
- id: pa-ui
  config:
    mainSessionId: pa-main      # Main agent session ID
    dataDir: /path/to/pa        # Workspace fallback created under <dataDir>/workspace/ if main session is absent
    timeZone: Asia/Shanghai     # Optional; falls back to agenda service, then system timezone
    browserProxyTarget: http://127.0.0.1:6087 # Optional; defaults to pa-browser viewUrl origin
```

- **Locale**: Defaults to Simplified Chinese (`locale.preference: zh`) on install; user overrides in Settings take precedence.
- **Live Preferences & Avatars**: Name, form of address, tone, mode labels, accent color, and board layout are persisted to `pa-ui` config and apply immediately. Idle, busy, and waiting avatars are stored under `dataDir/avatars/`.

## Service Dependencies & Fallbacks

| UI Section | Upstream Service | Behavior When Unavailable |
| --- | --- | --- |
| Agenda & Todos | `paAgenda` | Displays "还没接上" (Not connected) |
| Events, Reminders, Heatmap, Recent Activity, Digest | `paAgentmsg` | Displays "还没接上" (Not connected) |
| Event-linked Emails & Mail Preview | `paMailSource` | Linked emails render as plain text |
| Browser Preview & Takeover | `paBrowser` | Hides the browser panel |
| Channel Status | `paImGateway.status()` | Displays "还没接上" (Not connected) |

- **Auth & Email Links**: `/pa-ui/*` and `/pa-ui/browser/websockify` are protected by DSH web authentication. The Events page only opens emails referenced by cards, with direct links to original Gmail messages when available.
- **Browser Preview & Takeover**: "View Browser" in the chat sidebar or events opens `/pa-ui/browser`. It starts in read-only mode and supports human takeover in a new tab. Takeover waits for automated actions to pause at a step boundary and resumes when handed back or when the takeover tab closes. `browserProxyTarget` must point to a noVNC origin **reachable from the DSH host**, serving `/core/rfb.js` and `/websockify` (same-host setups can use the default `http://127.0.0.1:6087`).

## Chat Rendering Behavior

- **`im_send` Bubbles & Options**: `im_send` represents PA's user-facing speech, streaming into chat bubbles as parameters arrive; `options` render as interactive buttons and deactivate after the user sends another message.
- **Hidden Non-`im_send` Output**: Plain model output without `im_send` is hidden by default. When a user sends a web message and the turn produces no `im_send`, a compact expandable row ("这轮没有回你，点开看它写了什么") is shown.
- **Collapsed Internals**: Other tool calls, inbox deliveries, memory operations, and subagent notices collapse into a muted single-line expandable row.
- **Mid-run Steers**: Messages sent while PA is running are injected as steers and seen in the same turn.
- **Proactive Cause**: The "cause" badge on proactive messages prefers the reason recorded by `paAgentmsg` for that `im_send` call.

## Development & Extensions

```bash
npm run check                  # Typecheck, unit tests, and build
```

- **Fixtures**: `test/fixtures/` includes a fake model (`fake-model.mjs <port>`) and fake service plugins. Unset real keys such as `DEEPSEEK_API_KEY` before starting a test DSH instance so DSH does not query external model catalogs on boot.
- **Demo Triggers**: Fake services supply closed events, agenda/email references, 26-week activity, morning digest, and browser preview. The main session auto-seeds one demo proactive message with a cause (skipped if already present). With `FAKE_CONTROL_PORT` enabled, `POST /proactive` opens the main session and triggers the same demo.
- **Extension Skill**: Agents can read the bundled [`pa-ui-extend`](assets/pa-ui-extend/SKILL.md) skill for examples of registering board widgets, phone views, chat rail items, and custom settings sections.

## License

MIT, see [LICENSE](LICENSE).
