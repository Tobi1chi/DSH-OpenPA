<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="brand/banner-dark.svg">
  <source media="(prefers-color-scheme: light)" srcset="brand/banner-light.svg">
  <img src="brand/banner-light.svg" width="100%" alt="DSH-OpenPA — Open Personal Agent Platform" />
</picture>

**An open personal agent platform that co-evolves with you — experience, think and build together**

[简体中文](README.md) · **English**

![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5-4150D6?style=flat-square)
![Node](https://img.shields.io/badge/Node-%3E%3D24.9-339933?style=flat-square)
[![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

[Cold-start skill](#wake-up-your-pa-with-the-cold-start-skill) · [Build together](#plug-your-world-into-one-cognitive-substrate) · [UI preview](#ui-preview) · [Paradigm shift](#paradigm-shift-from-single-task-tools-to-long-term-cognitive-symbiosis) · [Installation](#installation) · [Docs](#documentation)

</div>

## Wake up your PA with the cold-start skill

Hand the [OpenPA cold-start skill](.agents/skills/openpa-cold-start/SKILL.md) to a coding agent with access to your target host (or point it to the local file if you have cloned this repository), and describe in one sentence how you want to work together:

> Use the OpenPA cold-start skill to build an engineering and research partner who remembers my project arc and challenges my assumptions with evidence. Start with web chat and seed its initial memory from the project notes I choose.

Or start from a companion you already have in mind:

> Use the OpenPA cold-start skill to wake up a creative partner shaped by my character notes and past drafts, complete with a custom workbench board and state avatars.

Installation, model routing, persona setup, initial memory seeding and visual customization all flow through one guided path. Start from a single spark, bring your core context in before first launch so your PA wakes up in your world on day one, and keep evolving it at your own pace. [Manual installation](#installation).

## Plug your world into one cognitive substrate

You spend two weeks chasing noise in a microphone you built. Six months later, you remember the flat trace on the oscilloscope. Your PA pulls up the lab notes from the day you finally ruled out the power supply—your very first suspect. When the next board arrives, that shared history immediately gives you a head start.

**Together with your coding agent, you can give your PA new senses, signature skills and bespoke interfaces.** Better yet, every extension creates **compounding cognition**: any data source, tool or workbench card you wire in connects directly to the same long-term memory, background Watch perception, nightly Dream reflection and multi-agent delegation network. You are growing a personal operating system shaped around your own mind.

### From a serial log to a personal lab

1. **Bring an experiment into view.** Share a sample log with your coding agent and follow the [source connector guide](docs/extend/sources.md) to turn each disconnect into a structured, readable event. Right away, you can ask: *"What happened just before the last dropout?"*
2. **Investigate in parallel.** Connect live data and use [Watch](docs/modules/pa-agentmsg.md#结构化订阅) to spot recurrences continuously. Recall surfaces earlier lab evidence while Coding inspects firmware changes and you plan the next controlled experiment with Main.
3. **Shape your own workbench.** Start from the [working widget example](modules/pa-ui/assets/pa-ui-extend/example) to build a dedicated experiment card combining firmware versions, waveforms and reproduction steps. Turn proven procedures into a [reusable skill](docs/extend/skills.md) ready for the next board.

### What else can grow on the same substrate?

| Direction | Where to plug in | What compounding cognition unlocks |
| --- | --- | --- |
| **Creative partner** | Connect storyboards, worldbuilding and drafts as [readable sources](docs/extend/sources.md) | Preserve the reasoning behind every revision. Months later when writing the ending, surface a clue cut from the first draft with fresh perspective. |
| **Personal research lab** | Organize hypotheses and evidence in a [Topic](docs/delegation.md#四种编号四种操作) | Have one worker reproduce a result while another hunts for counterexamples. Turn disagreements into living research notes that carry across days. |
| **Wearables & hardware** | Extend the [mobile edge](docs/design/mobile-edge.md) or [add a channel](docs/extend/channels.md) | Push next-step prompts to smart glasses, put a physical trigger button on your bench and continue the thread by voice after leaving your desk. |
| **Long-term learning engine** | Build a [board or chat rail](docs/extend/slots.md) from mistakes and self-explanations | Capture the exact moment your mental model shifted. Next time a similar problem appears, have your PA open with a counterexample that tests true understanding. |

For a new device or service, ask Main to run `pa extend` in its shell, or use `$openpa-extend` in Codex in this checkout. The [mock Home Assistant plugin](.agents/skills/openpa-extend/assets/ha) lets you test `pa ha light`, permissions, Sense readback and removal offline.

[Extension skill](.agents/skills/openpa-extend/SKILL.md) · [Extension guide](docs/extend/README.md) · [UI extension skill](modules/pa-ui/assets/pa-ui-extend/SKILL.md) · [Module map](docs/modules/README.md)

## UI Preview

<table>
  <tr>
    <td width="72%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/design/screenshots/14-%E6%B7%B1%E8%89%B2.png">
        <source media="(prefers-color-scheme: light)" srcset="docs/design/screenshots/01-%E7%9C%8B%E6%9D%BF.png">
        <img src="docs/design/screenshots/01-%E7%9C%8B%E6%9D%BF.png" alt="Desktop Board (auto light/dark)" width="100%">
      </picture>
      <p align="center"><sub>Desktop Board · Today focus, pending decisions, activity heatmap and calendar (auto light/dark)</sub></p>
    </td>
    <td width="28%" valign="top">
      <img src="docs/design/screenshots/15-%E6%89%8B%E6%9C%BA%E7%9C%8B%E6%9D%BF.png" alt="Mobile Board" width="100%">
      <p align="center"><sub>Mobile Board · Pinned cards at a glance</sub></p>
    </td>
  </tr>
</table>

Screenshots showcase the workbench with synthetic data. [Explore the full gallery: chat, events, approvals and settings](docs/design/README.md).

## Paradigm shift: from single-task tools to long-term cognitive symbiosis

Most agents are built around single-shot tasks: send a prompt, run a few tools, close the session. OpenPA is built for something different — **cognitive symbiosis**.

When you have long preferred design A, yet today's measurements favor B, a genuinely useful PA remembers your preference, presents the new evidence and counterexamples, explains why its own view shifted and hands the final decision back to you. You share one history while cultivating independent perspectives. [Design philosophy](docs/philosophy.md).

Built on [DeepSeek Harness (DSH)](https://github.com/deepseek-ai/deepseek-harness) for the model loop, tools, sessions and approvals, OpenPA weaves multi-channel conversation, parallel cognition, async execution and multi-day memory into one persistent personal agent:

| Paradigm breakthrough | What it unlocks | Architecture & code |
| --- | --- | --- |
| **One Main × parallel forks** | Stay in fluid conversation with one Main while Recall, Watch and Heartbeat project relevant context to reason and verify independently in the background. | [Context tracks](docs/context.md) · [Branch tests](packages/shell/test/branches.test.ts) |
| **Fluid delegation × mid-flight steering** | Coding and Browser execute cleanly in dedicated sessions. Refine requirements mid-task—Main relays updates by worker name, coordinates evidence in a Topic and verifies the result. | [Delegation](docs/delegation.md) · [Collaboration checks](docs/design/watch-trace-rollout.md) |
| **Continuous awareness × calm judgment** | Watch filters incoming signals and Heartbeat enables idle exploration, while Main decides when to speak with evidence and delivers explicit reminders right on schedule. | [Event flows](docs/flows.md) · [Experiments](docs/design/symbiosis-agent-2026-12-17.md) |
| **Shared history × distinct evolution** | L0 experiences and L1 facts stay traceable to the source; nightly Dream separately refines its understanding of you and of itself, carrying fresh insight into tomorrow. | [Memory cycles](docs/context.md#跨过一次换日) · [Validation](docs/design/daily-memory-rollout.md) |

### Foreground conversation, parallel recall and independent execution run side by side

From your phone, you say: *"Yesterday's export issue is back—look into it and hold the release."* Main keeps talking through the impact with you, spins up Recall to verify yesterday's compatibility agreement and delegates Coding to reproduce the bug in the repo. Three cognitive tracks move in parallel and converge as needed:

- **Fork for shared continuity.** Branches start from the daily snapshot, recent turns or the completed visible history of the current cycle, keeping exploratory reasoning in their own sessions and returning verified references and conclusions to Main.
- **Delegate for focused execution.** Coding and Browser start from a crisp task brief and work independently. When you switch to the web UI and add *"also support the legacy format,"* Main delivers the update straight to the named worker or lets workers exchange reproductions in a shared Topic, then reviews changes and tests before reporting back—leaving live progress cards ready for tomorrow. [Follow a full delegation](docs/delegation.md).

### Multi-model context tracks: make continuous background thinking practical

Frontier models shine at complex judgment, while continuous awareness thrives on fast, economical models. OpenPA uses **dual-track context projection** to route the same conversation history to the right model for each cognitive role:

- **Foreground track (Model A).** Branches that call for Main's full reasoning depth inherit completed visible history directly and reuse the conversation prefix—working seamlessly in single-model setups too.
- **Shared background track (Model B).** Main adapts and projects selected history onto a nimble background model B. Once prepared, Recall, Watch and Heartbeat share that projected context track to run verification, monitoring and reflection continuously in parallel.

Automatic format adaptation and context curation let foreground deep thinking and background continuous cognition reinforce each other while staying grounded in the same history. [Model routes](docs/context.md#多模型上下文轨) · [Projection](packages/fork/src/project.ts) · [Routing](packages/fork/src/plugin.ts) · [Cache experiments](docs/design/cache-recall-2026-12-17.md).

### Built on DSH, aimed at lifelong personal intelligence

[DSH subagents](https://github.com/deepseek-ai/deepseek-harness/blob/master/packages/subagent/subagent-fork-in-process/README.md) provide history-inheriting Forks and fresh Spawns, and [OpenClaw](https://docs.openclaw.ai/tools/subagents) also explores isolated children and per-task models. OpenPA takes the next step on top of DSH: **turning those primitives into one continuous personal agent that stays with you across months and years**—seamless across devices, steerable mid-flight, traceable to original evidence tomorrow and ready to grant full memory and collaboration to every new device, archive or tool you connect.

```mermaid
flowchart TD
  S["Mail, devices & custom sources"] --> B["Message bus<br/>Subscriptions, reminders, progress"]
  B <-->|Continuous triage| W["Watch"]
  B <--> M["Main<br/>Judge, synthesize, reply"]
  U["You · Web / App / IM / Voice"] <--> M
  M <-->|Fluid delegation| C["Coding / Browser"]
  M <-->|History & parallel recall| L["3-layer memory<br/>L0 events · L1 facts · L2 views"]
  L <-->|Nightly reflection| D["Dream"]
```

[Full architecture](docs/architecture.md) · [End-to-end flows](docs/flows.md) · [Data & approvals](docs/flows.md#审批与信任边界)

## Installation

The fastest path is letting your coding agent run the [cold-start skill](.agents/skills/openpa-cold-start/SKILL.md). To install manually on an always-on Linux host with Git, npm and Node.js ≥ 24.9, start with web chat and add mail, Chrome, mobile and voice whenever you are ready:

```sh
git clone --recurse-submodules https://github.com/Tobi1chi/DSH-OpenPA.git
cd DSH-OpenPA
npm ci --ignore-scripts
npm run build
test -e .env || cp env.example .env
chmod 600 .env
```

Configure your local model credentials following the [server guide](SERVER.en.md) and [installation guide](docs/install.md), then run `bin/pa doctor` and `bin/pa start` (keep the generated sign-in URL private for your own access). Build the Rust sidecar when you are ready for encrypted mobile remote access. [Configuration & model routing](docs/config.md).

## Modules

- **Runtime & interaction:** DeepSeek Harness (DSH) powers the model loop, tools, sessions and approvals; `pa-app` composes Cordis plugins; `pa-ui` serves the web workbench; `pa-remote` and `pa-imgateway` connect mobile devices and IM.
- **Judgment & action:** `pa-agentmsg` manages the message bus, Topics, reminders and status cards; `paFork` drives multi-model context branches; Coding and `pa-browser` run as DSH subagents; `pa-policy` provides content checks and approval controls.
- **Information & memory:** `pa-mail` and `pa-agenda` own mail and calendar records; `pa-sense` provides a unified perception layer; `pa-mem` maintains traceable three-layer memory and nightly Dream consolidation.

See the [full module index](docs/modules/README.md) for activation details, the four Git submodules and benchmarks, or explore dependencies in the [interactive architecture map](https://raw.githack.com/Tobi1chi/DSH-OpenPA/main/.arch/dashboard.html).

## Documentation

Detailed guides are primarily in Chinese; [llms.txt](llms.txt) provides a concise English reading map.

| Start here | Go deeper |
| --- | --- |
| [Architecture](docs/architecture.md) | [Delegation & long output](docs/delegation.md) · [Context & model routes](docs/context.md) · [End-to-end flows](docs/flows.md) |
| [Design philosophy](docs/philosophy.md) | [Decision records](.arch/ground_truth.md) · [Open items](.arch/open_items.md) |
| [Agent navigation](AGENTS.md) | [Machine index](llms.txt) · [Extension guides](docs/extend/README.md) · [Contributing](docs/contributing.md) |

## License

[MIT](LICENSE). Each submodule carries its own license and third-party notices.
