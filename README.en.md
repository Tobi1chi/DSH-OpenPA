<div align="center">

<img src="brand/A-靛蓝底奶白猫.png" width="96" alt="DSH-OpenPA" />

# DSH-OpenPA

**Always-on Personal Agent built on DeepSeek Harness (Symbiosis System · Docs & Ecosystem Hub)**

[简体中文](README.md) · **English**

![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5-4150D6?style=flat-square)
![Node](https://img.shields.io/badge/Node-%3E%3D24.9-339933?style=flat-square)
![Modules](https://img.shields.io/badge/Modules-17-5B6EE1?style=flat-square)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[Symbiosis](#symbiosis) · [Architecture Map](https://raw.githack.com/Tobi1chi/DSH-OpenPA/main/.arch/dashboard.html) · [UI Preview](#ui-preview) · [Capabilities](#what-it-does-today) · [Quick Start](#installation) · [Modules](#modules) · [Docs](#documentation)

</div>

> This repository contains the server, web UI, core plugins and docs. Git submodules pin pa-mem, pa-voice, pa-imgateway and pa-remote. See [the server guide](SERVER.en.md).

---

## Symbiosis

PA runs continuously on a Linux host—watching what matters and asking you before taking consequential actions.

- **Clear division of work**: PA remembers exact words, tracks deadlines, checks progress, organizes context, and runs delegated tasks. You make judgment calls, handle relationships, correct facts, sign in to platforms, and approve outward actions.
- **Quiet by default**: It archives mail and tracks threads silently, surfacing through the web UI or a paired IM channel only when useful and backed by evidence.
- **Local source of truth**: Raw mail, transcripts, memories, schedules, and browser profiles remain on your host; cloud inference endpoints only receive task-relevant context.

```mermaid
flowchart LR
  Sources["External Sources<br/>pa-sense · pa-mail · pa-agenda"] --> Policy["Ingest Gate<br/>pa-policy"]
  Policy --> Bus["Attention Hub & Message Bus<br/>pa-agentmsg"]
  Bus --> PA["Main PA · Memory & Dreaming<br/>DSH · pa-mem"]
  PA --> Browser["Resident Chrome Takeover<br/>pa-browser"]
  PA --> Gate["Approvals & Daily Budget<br/>DSH Approval · Quiet Follow-up"]
  Gate --> Surface["Web Board / Feishu / Telegram<br/>pa-ui · pa-imgateway"]
```

---

## UI Preview

<table>
  <tr>
    <td width="72%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/design/screenshots/14-%E6%B7%B1%E8%89%B2.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/design/screenshots/01-%E7%9C%8B%E6%9D%BF.png">
        <img src="docs/design/screenshots/01-%E7%9C%8B%E6%9D%BF.png" alt="Desktop Board (auto light/dark)" width="100%">
      </picture>
      <p align="center"><sub>Desktop Board · Today focus, pending decisions, activity heatmap, and calendar (auto light/dark)</sub></p>
    </td>
    <td width="28%" valign="top">
      <img src="docs/design/screenshots/15-%E6%89%8B%E6%9C%BA%E7%9C%8B%E6%9D%BF.png" alt="Mobile Board" width="100%">
      <p align="center"><sub>Mobile Board · Pinned cards at a glance</sub></p>
    </td>
  </tr>
</table>

<table>
  <tr>
    <td width="50%" valign="top">
      <img src="docs/design/screenshots/06-%E5%AF%B9%E8%AF%9D.png" alt="Chat and Live Browser Takeover" width="100%">
      <p align="center"><sub>Main Chat + Status Card & Live Browser Takeover Rail</sub></p>
    </td>
    <td width="50%" valign="top">
      <img src="docs/design/screenshots/05-%E4%BA%8B%E4%BB%B6-%E9%82%AE%E4%BB%B6.png" alt="Events and Mail Source" width="100%">
      <p align="center"><sub>Event Timeline + Original Mail Drawer</sub></p>
    </td>
  </tr>
</table>

<details>
<summary>More Settings Screenshots (Identity · Model Roles · Quiet Hours & Approvals)</summary>
<br />
<table>
  <tr>
    <td width="33%" valign="top">
      <img src="docs/design/screenshots/08-%E8%AE%BE%E7%BD%AE-%E7%8C%AB%E7%8C%AB.png" alt="Identity & Appearance" width="100%">
      <p align="center"><sub>Persona, Name, Avatar & Tone</sub></p>
    </td>
    <td width="33%" valign="top">
      <img src="docs/design/screenshots/11-%E8%AE%BE%E7%BD%AE-%E6%A8%A1%E5%9E%8B%E5%88%86%E5%B7%A5.png" alt="Model Roles" width="100%">
      <p align="center"><sub>Role-based Model Routing</sub></p>
    </td>
    <td width="33%" valign="top">
      <img src="docs/design/screenshots/12-%E8%AE%BE%E7%BD%AE-%E6%89%93%E6%89%B0%E5%92%8C%E5%AE%A1%E6%89%B9.png" alt="Notifications & Approvals" width="100%">
      <p align="center"><sub>Morning Digest, Quiet Hours & Approvals</sub></p>
    </td>
  </tr>
</table>
</details>

> Screenshots use synthetic data. See [UI Design](docs/design/README.md) (in Chinese) for all 18 screens and design guidelines.

---

## What It Does Today

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>Chat, Board & Agenda</strong><br/>
      Talk in the web UI, inspect status cards on the daily board, update local calendar/todos, and set explicit reminders (<code>pa-ui</code> · <code>pa-agenda</code> · <code>pa-agentmsg</code>).
    </td>
    <td width="50%" valign="top">
      <strong>Mail Triage & Morning Digest</strong><br/>
      Archive and search mail read-only, surface items needing immediate attention, fold useful updates into the morning digest, and draft replies sent only after approval (<code>pa-mail</code> · <code>pa-sense</code>).
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <strong>Nightly Dreaming & Feedback</strong><br/>
      Consolidate transcripts and follow-ups during the nightly idle window; review memories next day, correct errors, or ask PA to forget items (<code>pa-mem</code>).
    </td>
    <td width="50%" valign="top">
      <strong>Browser Takeover, Multi-Channel & Safety</strong><br/>
      Run web tasks in a resident Chrome via noVNC with instant human takeover; logins/submissions default to approval and payments are human-only. Web, Feishu, and Telegram share one main session. WeCom/Weixin are standalone adapters, voice supports live calls, and smart-glasses integration remains planned.
    </td>
  </tr>
</table>

---

## Installation

Requires an always-on Linux host and **Node.js >= 24.9**. Install DeepSeek Harness `0.2.2-rc.5` and the assembled modules via [pa-app](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md):

```sh
git clone --recurse-submodules https://github.com/Tobi1chi/DSH-OpenPA.git
cd DSH-OpenPA
npm ci --ignore-scripts
npm run build

# Configure .env and start
cp env.example .env && chmod 600 .env   # set DEEPSEEK_API_KEY
bin/pa doctor
bin/pa start
```

> See [Installation Guide](docs/install.md) (in Chinese) and [pa-app README](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.en.md) for SSH port forwarding, mail setup, Chrome/noVNC installation, and systemd autostart.

---

## Modules

### Core Distribution (Assembled by `pa-app`)

| Repository | Responsibility | Status | Module Docs |
| --- | --- | --- | --- |
| [pa-app](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md) | Release profile, install scripts, CLI launcher & daily jobs | `Default Assembly` | [pa-app](docs/modules/pa-app.md) |
| [pa-ui](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-ui) | Board, events, chat, settings & browser view | `Default Assembly` | [pa-ui](docs/modules/pa-ui.md) |
| [pa-agentmsg](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-agentmsg) | Inter-agent bus, status cards, reminders & notification budget | `Default Assembly` | [pa-agentmsg](docs/modules/pa-agentmsg.md) |
| [pa-sense](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-sense) | Read-only source contracts, sensing gateway & built-in connectors | `Default Assembly` | [pa-sense](docs/modules/pa-sense.md) |
| [pa-mail](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-mail) | IMAP archive, search, drafts & approved SMTP delivery | `Default Assembly` | [pa-mail](docs/modules/pa-mail.md) |
| [pa-agenda](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-agenda) | Local calendar and todos | `Default Assembly` | [pa-agenda](docs/modules/pa-agenda.md) |
| [pa-mem](https://github.com/Tobi1chi/pa-mem) | Long-term memory, recall, nightly Dreaming & corrections | `Default Assembly` | [pa-mem](docs/modules/pa-mem.md) |
| [pa-policy](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-policy) | External content ingest gate & audit | `Default Assembly` | [pa-policy](docs/modules/pa-policy.md) |
| [pa-browser](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-browser) | Chrome sub-agent, web actions & human takeover | `Default Assembly` | [pa-browser](docs/modules/pa-browser.md) |
| [pa-imgateway](https://github.com/Tobi1chi/pa-imgateway) | IM pairing, routing, queues & approval responses | `Default Assembly` | [pa-imgateway](docs/modules/pa-imgateway.md) |
| [pa-remote](https://github.com/Tobi1chi/pa-remote) | Device pairing and encrypted transport | Git submodule | [Guide](https://github.com/Tobi1chi/pa-remote#readme) |
| [Mobile adapter](https://github.com/Tobi1chi/pa-imgateway/tree/main/app) | Phone channel | Bundled | [Protocol](https://github.com/Tobi1chi/pa-imgateway/blob/main/app/docs/protocol-notes.md) |

### Channel Adapters & Multimodal Extensions

| Repository | Responsibility | Status | Module Docs |
| --- | --- | --- | --- |
| [pa-imgateway-feishu](https://github.com/Tobi1chi/pa-imgateway/tree/main/feishu) | Feishu and Lark bot adapter | `Optional · Config-enabled` | [Feishu](docs/modules/pa-imgateway-feishu.md) |
| [pa-imgateway-telegram](https://github.com/Tobi1chi/pa-imgateway/tree/main/telegram) | Telegram Bot adapter | `Optional · Config-enabled` | [Telegram](docs/modules/pa-imgateway-telegram.md) |
| [pa-imgateway-wecom](https://github.com/Tobi1chi/pa-imgateway/tree/main/wecom) | WeCom intelligent bot adapter | `Standalone · Mock-verified` | [WeCom](docs/modules/pa-imgateway-wecom.md) |
| [pa-imgateway-weixin](https://github.com/Tobi1chi/pa-imgateway/tree/main/weixin) | Weixin ClawBot adapter | `Standalone · Unverified on device` | [Weixin](docs/modules/pa-imgateway-weixin.md) |
| [pa-voice](https://github.com/Tobi1chi/pa-voice) | Voice calls and delegation | Git submodule | [Voice](docs/modules/pa-voice.md) |

### Benchmarks & Evaluation

| Repository | Responsibility | Status | Module Docs |
| --- | --- | --- | --- |
| [pa-mem-bench](https://github.com/Tobi1chi/pa-mem-bench) | Chinese personal-memory datasets & comparison harness | `Benchmark` | [Memory Bench](docs/modules/pa-mem-bench.md) |
| [pa-policy-eval](https://github.com/Tobi1chi/pa-policy-eval) | Held-out bilingual prompt-injection eval set | `Eval Dataset` | [Policy Eval](docs/modules/pa-policy-eval.md) |

---

## Documentation

Most detailed docs under `docs/` are currently written in Simplified Chinese; see [llms.txt](llms.txt) for an English machine-readable index.

| Category | Links |
| --- | --- |
| **Setup & UI** | [Install](docs/install.md) · [Configuration](docs/config.md) · [UI Design](docs/design/README.md) |
| **Architecture & Extensions** | [Architecture](docs/architecture.md) · [Module Index](docs/modules/README.md) · [Extensions](docs/extend/README.md) · [Contributing](docs/contributing.md) |
| **Agent & Specs** | [AGENTS.md](AGENTS.md) · [llms.txt](llms.txt) · [Architecture Decisions](.arch/ground_truth.md) |

## License

This repository is licensed under the [MIT](LICENSE) License. See each implementation repository for its own license and third-party notices.
