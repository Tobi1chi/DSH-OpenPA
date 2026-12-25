# Working on DSH-OpenPA

One persistent personal agent (`pa-main`) handles the conversation, delegates and reviews results. DeepSeek Harness (DSH) runs model loops, tools, approvals and child sessions. OpenPA assembles Cordis plugins for work state, attention, memory and delivery.

## Read by question

Start with the [architecture](docs/architecture.md) through the maturity table, then pick one row. [README](README.md) introduces the product. [Design choices](docs/philosophy.md) explains the trade-offs and dates older plans. Most guides are in Chinese. Paths start at the repository root.

| Question | First source and nearest check |
| --- | --- |
| Install a Skill or MCP for Coding, or manage a local bundle | Read the [targeted installation guide](docs/extend/management.md) and the [Main workflow](.agents/skills/openpa-extend/references/management.md). Run `node --test packages/shell/test/management.test.ts`. |
| Build a new OpenPA capability | Start with [$openpa-extend](.agents/skills/openpa-extend/SKILL.md). Bind a namespace for each plugin and register commands relative to it. For Sense and `pa ha light`, adapt the [mock Home Assistant plugin](.agents/skills/openpa-extend/assets/ha/plugin.mjs). Run `node --test packages/shell/test/extensions.test.ts packages/shell/test/extension-bundle.test.ts`. |
| [What actually loads?](docs/modules/pa-app.md) | `bin/pa.mjs` → `setup`, `profile/cordis.patch.yml` → roles, tool allowlists and presets. Main always uses the `pa` CLI. Native Windows is unsupported, so use WSL. The text-only `im_send` shortcut shares gateway delivery with the CLI. Web settings in `run/home/profiles/pa/cordis.patch.yml` replace a same-id entry's **whole config**. See `packages/shell/test/profile.test.ts`. |
| [Main + Fork, models, cache](docs/context.md) | `packages/fork/src/{plugin,project}.ts` → `route/create/run` and sanitized completed turns. `packages/shell/src/cli.ts` → `llm/stream`. Check `packages/shell/test/branches.test.ts`. Cross-model context reuse operates on messages, with no KV transfer. |
| [Coding Worker, Browser, Inline / Spill](docs/delegation.md) | DSH `spawn` gets an explicit task and `cwd`, with fresh history. `send_message` addresses a worker by name. The guide opens with two `rg` commands for `node_modules/@deepseek-ai/`. Find `notifySettlement`, Bash per-stream byte caps and `spill-policy` token limits separately. |
| [Message Bus, Topic, Watch](docs/modules/pa-agentmsg.md) | Under `modules/pa-agentmsg/packages/` read `core/src/{index,forum,watch}.ts` for batches, shared discussion and event decisions. `dsh/src/plugin.ts` binds workers by session ID. `dsh/test/dsh.test.ts` covers steering. Following a Topic alone does not schedule work. |
| [Heartbeat, observations and timers](docs/architecture.md#空闲心跳与事件订阅) | Compare `idle-main` in `modules/pa-agentmsg/packages/core/src/idle.ts` with [event filtering and timed reminders](docs/flows.md). Check `w-0`, `observation` and explicit subscriptions in `core/src/index.ts`. |
| [Mobile input or missing reply](docs/delegation.md#入口和派工) | `modules/pa-remote/src/core/` handles transport and edge reports. Under `modules/pa-imgateway/` check `app/test/gateway.test.ts`, `gateway/packages/core/src/inbound.ts` and `gateway/packages/dsh/src/im-send.ts`. Distinguish activation, completion and confirmed delivery. Inspect CLI `paActions`. |
| [Recall, journal, L0–L2, Dreaming](docs/modules/pa-mem.md) | Under `modules/pa-mem/packages/` use `dsh/src/{parallel,recall,dream}.ts`, `core/src/layers.ts` and `dsh/test/dream.test.ts`. `packages/shell/src/dream.ts` drives the fork. |
| [Other paths](docs/flows.md) | The [module index](docs/modules/README.md) pairs source and tests for sensing, mail, agenda, policy, takeover, voice, UI and channels. |

## Change and verify

- [Install](docs/install.md) from the root with `git submodule update --init --recursive`, `npm ci --ignore-scripts` and `npm run build`. After [local setup](docs/config.md), use `bin/pa start`. The host CLI and an agent's in-shell `pa` are separate.
- Edit shipped defaults in `profile/cordis.patch.yml`, loaded by `@pa-app/shell`. Startup preserves the user layer except for a one-time reset of a legacy full copy. Check active grants before inferring deployed behavior.
- Keep capabilities in Cordis plugins. See [extensions](docs/extend/README.md) and the [UI example](modules/pa-ui/assets/pa-ui-extend/SKILL.md). Preserve host approval paths. Publish submodule changes (pa-mem, pa-voice, pa-imgateway, pa-remote) before updating gitlinks. Mobile and evaluation projects live separately.
- Start with [targeted checks](docs/contributing.md). `npm run check` covers lint, types, tests and build. Integration is separate.
- Update the owning guide when contracts change. Edit `arch/manifest.yml` and source, then run `node scripts/arch/build.mjs`. Never hand-edit generated graphs, dashboard or event catalogs.

## Human-only steps

Humans enter credentials locally, sign in, pair devices, scan QR codes, perform privileged installation, approve outward actions and handle payments. Never expose secrets in logs, output, docs, screenshots or commits. Keep mail, transcripts, browser profiles, sessions and memory stores on the host. Send only necessary context to configured inference providers. Use synthetic fixtures.
