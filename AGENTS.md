# Working on DSH-OpenPA

The root contains the OpenPA server, profile, documentation and architecture graph. Core plugins and the web UI live under modules/. Git submodules pin pa-mem, pa-voice, pa-imgateway and pa-remote. Mobile and evaluation projects remain separate.

## Read order

1. Read the [README](README.md) for the repository map and [architecture](docs/architecture.md) for the data and approval boundaries.
2. Read [install](docs/install.md) and [configuration](docs/config.md) before editing a deployment.
3. Open the relevant [module note](docs/modules/README.md), then inspect that repository's README, schemas, profile patch, and source. The [architecture records](.arch/ground_truth.md) explain design choices and their [open items](.arch/open_items.md).
4. Use the [extension guides](docs/extend/README.md) for supported Cordis interfaces. The runnable UI example ships with the [pa-ui-extend skill](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-ui/assets/pa-ui-extend/SKILL.md).

## Install through pa-app

Follow the [checkout layout](docs/install.md#安装) and the [pa-app README](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md). From the root, run `git submodule update --init --recursive`, `npm ci --ignore-scripts` and `npm run build`. Once the human has configured credentials locally, use `bin/pa start`. The shipped patch `profile/cordis.patch.yml` loads as a bundle layer of `@pa-app/shell`; the runtime profile's own `cordis.patch.yml` is the user layer where DSH saves web settings; startup keeps it, except that it resets a full copy left by older launchers once. Change shipped defaults in `profile/cordis.patch.yml`; a user-layer entry for the same id replaces that entry's whole `config`. Edit core modules in place. Publish submodule commits before updating the corresponding gitlinks. Run `node scripts/arch/build.mjs` from the root to refresh both architecture snapshots.

## Where changes go

| Change | Repository |
| --- | --- |
| Public navigation, installation notes, architecture and extension guides | [DSH-OpenPA](README.md) |
| Architecture graph and event catalog (`.arch/graph.json`, `.arch/dashboard.html`, `.arch/events.md`): generated from code by `node scripts/arch/build.mjs`; edit stages, purposes, event origins and reserve items in `arch/manifest.yml` | [pa-app](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md) |
| Bundle list, tool allowlists, default agent personas, install/startup, dream/digest scheduling | [pa-app](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md) |
| Built-in board, events, chat, browser view, UI preferences and extension interfaces | [pa-ui](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-ui) |
| Agent routing, topics/cards, reminders, notification caps and feedback records | [pa-agentmsg](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-agentmsg) |
| Email ingestion and send approval | [pa-mail](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-mail) |
| Chrome tools, action gates and takeover | [pa-browser](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-browser) |
| Calendar and todo data | [pa-agenda](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-agenda) |
| Source discovery, read contracts and mail/calendar connectors | [pa-sense](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-sense) |
| Journaling, recall, dreaming and corrections | [pa-mem](https://github.com/Tobi1chi/pa-mem) |
| Memory benchmark harness and datasets | [pa-mem-bench](https://github.com/Tobi1chi/pa-mem-bench) |
| External content inspection and audit | [pa-policy](https://github.com/Tobi1chi/DSH-OpenPA/tree/main/modules/pa-policy) |
| Held-out content inspection evaluation | [pa-policy-eval](https://github.com/Tobi1chi/pa-policy-eval) |
| Realtime voice transport, providers and delegation | [pa-voice](https://github.com/Tobi1chi/pa-voice) |
| Shared IM routing, binding, approval and adapter contract | [pa-imgateway](https://github.com/Tobi1chi/pa-imgateway) |
| Remote transport and paired device APIs | [pa-remote](https://github.com/Tobi1chi/pa-remote) |
| Platform-specific behavior | [Feishu](https://github.com/Tobi1chi/pa-imgateway/tree/main/feishu), [Telegram](https://github.com/Tobi1chi/pa-imgateway/tree/main/telegram), [WeCom](https://github.com/Tobi1chi/pa-imgateway/tree/main/wecom), [Weixin](https://github.com/Tobi1chi/pa-imgateway/tree/main/weixin) |

Keep new capabilities in a Cordis plugin and wire them through services, slots, or skills. Preserve the host's approval path. See [development and tests](docs/contributing.md).

## Human-only steps

- Enter API keys, app secrets and mail authorization codes locally. The human completes provider login, IM pairing, QR scans and browser sign-in.
- The human runs privileged package installation (`sudo`/`apt`), approves outward actions, and takes over payment.
- Never commit secrets or include them in logs, output, docs or screenshots. Keep raw mail, transcripts, browser profiles, session state and memory stores on the host. Send only the necessary context to the configured inference provider. Use synthetic fixtures for public examples.
