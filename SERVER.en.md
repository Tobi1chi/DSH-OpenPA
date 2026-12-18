<div align="center">

<img src="https://raw.githubusercontent.com/Tobi1chi/DSH-OpenPA/main/brand/A-%E9%9D%9B%E8%93%9D%E5%BA%95%E5%A5%B6%E7%99%BD%E7%8C%AB.png" width="56" alt="DSH-OpenPA" />

# pa-app

**Central assembly repository that packages DSH-OpenPA modules into a runnable Personal Assistant on Linux with a web UI and optional IM channels.**

[简体中文](SERVER.md) · **English**

[![Ecosystem](https://img.shields.io/badge/Ecosystem-DSH--OpenPA-4150D6?style=flat-square)](https://github.com/Tobi1chi/DSH-OpenPA)
![Node](https://img.shields.io/badge/Node-%3E%3D24.9-339933?style=flat-square)
![DSH](https://img.shields.io/badge/DSH-0.2.2--rc.5-5B6EE1?style=flat-square)
![Status](https://img.shields.io/badge/Status-Default_Assembly-4150D6?style=flat-square)
![License](https://img.shields.io/badge/License-MIT-blue?style=flat-square)

[Overview](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/README.en.md) · [Module Docs](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/docs/modules/pa-app.md) · [UI Design](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/docs/design/README.md)

</div>

---

## Setup & Installation

Requires Linux and Node.js >= 24.9. See [installation](docs/install.md) for mobile remote access, optional initialization and additional dependencies.

```sh
git clone --recurse-submodules https://github.com/Tobi1chi/DSH-OpenPA.git
cd DSH-OpenPA
npm ci --ignore-scripts
npm run build
test -e .env || cp env.example .env
chmod 600 .env
# Set DEEPSEEK_API_KEY or OPENAI_API_KEY locally before starting
bin/pa start
```

`bin/pa start` prints a web URL with a one-time token. The PA listens on `127.0.0.1` only; forward ports over SSH when accessing from another machine:

```sh
ssh -N -L 8765:127.0.0.1:8765 -L 6087:127.0.0.1:6087 <linux-host>
```

Run `bin/pa doctor` to verify API keys, model connectivity, browser services, and Feishu configuration. See [`env.example`](env.example) for environment variables and [`profile/cordis.patch.yml`](profile/cordis.patch.yml) for the assembly profile patch.

## Integrations

### Browser Automation

```sh
cd /tmp && wget https://dl.google.com/linux/direct/google-chrome-stable_current_amd64.deb
sudo apt install ./google-chrome-stable_current_amd64.deb tigervnc-standalone-server novnc websockify fonts-noto-cjk
bin/pa browser
```

For initial setup, open the [noVNC viewer](http://127.0.0.1:6087/vnc.html?autoconnect=1&resize=scale) to sign into frequently used websites.

Inside the DSH web UI, open browser preview and takeover from the right conversation sidebar. Same-host deployments reuse `pa-browser`'s `viewUrl` origin; otherwise set `pa-ui.browserProxyTarget` to a noVNC origin reachable by the DSH host (e.g., `http://127.0.0.1:6087`).

### Feishu

Write app credentials to `run/data/pa-imgateway/feishu/config.json` (see `modules/pa-imgateway/feishu/README.md` for schema) and run `bin/pa restart`. Message the bot and run the returned pairing command (e.g., `bin/pa pair <code>`).

### Mail

```sh
bin/pa mail add gmail
```

Enter your app password/authorization code when prompted, then run `bin/pa restart`. See `modules/pa-mail/README.md` for other mail providers.

## CLI Reference

| Command | Description |
| --- | --- |
| `bin/pa start` / `stop` / `restart` / `status` | Start, stop, restart, or inspect daemon status |
| `bin/pa url` | Print the active web UI URL |
| `bin/pa logs` | Tail runtime logs (`tail -n 100 -f`) |
| `bin/pa doctor` | Check API keys, models, browser, and Feishu setup |
| `bin/pa browser` | Generate and start systemd user services for Chrome and noVNC |
| `bin/pa autostart` | Enable systemd user service (`pa.service`) at boot |
| `bin/pa pair <code>` / `bin/pa mail …` | Channel pairing and mail account management |
| `bin/pa sense status` | Inspect `pa-sense` connectors and event delivery state |
| `bin/pa login [provider]` / `logout <provider>` | Authenticate model providers (e.g., `openai-codex`); omit argument to list providers |
| `bin/pa dream` | Trigger today's night consolidation job on the running PA (scheduled at `00:10` with missed-run catch-up) |
| `bin/pa digest` | Trigger today's morning digest job on the running PA |

## Models & Runtime Data

- Main handles conversation and review. Recall, Watch and Heartbeat can share a background route. Coding and Browser have dedicated model settings. Check `bin/pa routes` for startup defaults, then inspect the web overrides. See [model settings](docs/config.md#模型分工) and [context tracks](docs/context.md#多模型上下文轨).
- **Notifications & Approvals**: Digest schedule and toggle map to `pa-shell.digestAt` and `pa-shell.digestEnabled`; remaining notification preferences are persisted by the message bus and IM gateway.
- **Provider Routing**: Format models as `provider/model`. Except direct DeepSeek and key-configured `openai`, providers route through DSH's `pi-ai` catalog defaults. For a ChatGPT subscription: run `bin/pa login openai-codex` (choose device-code flow on headless servers and enter the code in a browser), set the model to `openai-codex/gpt-6.1-terra`, and run `bin/pa restart`. Quota is shared with Codex; requests fail directly when exhausted.
- **Data Layout**: All runtime state resides under `run/` (`run/data` for memory, agenda, and messages; `run/home` for DSH sessions). Copy the entire `run/` directory when migrating hosts.

## Updating Modules

```sh
git pull --ff-only
git submodule update --init --recursive
npm ci --ignore-scripts && npm run build && bin/pa restart
```

## License

MIT, see [LICENSE](LICENSE.pa-app).
