# 安装

**推荐用 [OpenPA 冷启动 Skill](../.agents/skills/openpa-cold-start/SKILL.md) 安装。** 将链接交给可访问目标主机的 Coding Agent，描述想要的助理。它可以帮你安装或接续已有实例、配置 Persona，并在首次启动前按需导入记忆。下面是手动安装和各步骤的细节。

## 要求

常驻 Linux 主机（Windows 用户请在 WSL 中安装，不支持原生 Windows），Node.js 24.9 或更新版本，以及 npm 和 Git。发行版通过 npm 安装 DeepSeek Harness `0.2.2-rc.5`。浏览器和开机启动使用用户级 systemd。单用网页对话时可先跳过 Chrome、邮箱和 IM 配置。

## 安装

主仓用 Git 子模块固定 pa-mem、pa-voice、pa-imgateway 和 pa-remote 的版本。已有检出可在根目录运行 `git submodule update --init --recursive`。

```sh
git clone --recurse-submodules https://github.com/Tobi1chi/DSH-OpenPA.git
cd DSH-OpenPA
npm ci --ignore-scripts
npm run build
test -e .env || cp env.example .env
chmod 600 .env
```

手机配对和远程连接需要 rustup 和系统 C 编译器。Linux 和 macOS 主机只需一个 `pa-remote-sidecar` 二进制。浏览器画面需要带 x11grab 和 libx264 的 FFmpeg。在目标主机上运行 `npm run build:sidecar --prefix modules/pa-remote`，更新远程模块后重新构建。首次运行离线检查前在 `modules/pa-remote/iroh` 下运行 `cargo fetch --locked`。详见 [Iroh 引导与回退](../modules/pa-remote/docs/hub-v2.md)。微信和企微的依赖包含在根目录安装中，见[网关说明](https://github.com/Tobi1chi/pa-imgateway)。

用户在主机上编辑新建的 `.env`，填入 `DEEPSEEK_API_KEY`。代码也允许仅设置 `OPENAI_API_KEY` 启动，此时主 PA 的默认模型会改用 OpenAI，部分记忆相关调用仍需按[记忆模块](modules/pa-mem.md)配置。已有 `.env` 时保留现有文件。

## 可选的冷启动先验

本节介绍如何为新实例注入初始人格与先验记忆；快速了解仓库架构与代码导航可直接阅读 [AGENTS.md](../AGENTS.md) 和[架构入口](architecture.md)。

推荐让 Coding Agent 阅读 [OpenPA 冷启动 Skill](../.agents/skills/openpa-cold-start/SKILL.md) 一站式完成安装、Persona 与记忆初始化；只需定制身份与基础性格时，直接写入运行目录的 `persona.md` 即可。

要让 PA 从第一轮对话起就带着共同经历醒来，可参照[合成样例](../.agents/skills/openpa-cold-start/assets/priors.example.json) 在私有目录准备一份 JSON，并在目标主机使用与启动一致的 `PA_RUN` 和 `PA_ENV` 执行：

```sh
bin/pa memory-import --help
bin/pa memory-import --dry-run /private/path/priors.json
bin/pa memory-import /private/path/priors.json
```

参数 `-` 支持从标准输入读取。试导（`--dry-run`）使用临时内存库快速校验格式、证据与 L2 预算；正式导入在全新实例首次启动前执行（自动初始化缺失的库，或写入 `bin/pa memory-init` 创建的空库），一次性事务写入 L0 原文、可选 L1 条目与 L2/user、L2/self，校验通过后以 `reopened:true` 确认重开核对。源文件作为独立副本由你妥善保管。

## 第一次启动

```sh
bin/pa doctor
bin/pa start
```

`doctor` 检查 DeepSeek 和 OpenAI key，向 DeepSeek、OpenAI、向量和重排端点发起连通性测试，并核对浏览器与飞书配置（通过 `bin/pa login` 登录的服务商可在运行中用 `bin/pa routes` 核对）。打开 `start` 打印的本地网址即可进入工作台（链接包含个人登录凭据，请仅限本人使用）。跨设备访问时，将网页端口（默认 `8765`）经 SSH 本地转发到主机回环接口后即可使用同一链接；需独立打开浏览器查看器时一并转发 `6087`。转发示例见 [pa-app 安装说明](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md)。

- 邮箱。用户运行 `bin/pa mail add gmail`，输入账号和应用授权码。其他邮箱及自定义服务器见[邮件模块](modules/pa-mail.md)。
- 飞书或 Telegram。用户填写[通道配置](config.md#通道)，重启 PA，私聊机器人取得配对码，在主机执行 `bin/pa pair <配对码>`。
- 浏览器。用户按[浏览器安装说明](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-browser/README.md)安装官方 Chrome、TigerVNC、noVNC、websockify 和所需字体，然后运行 `bin/pa browser`，在查看器里亲自登录网站。
- 自启。需要开机运行时用 `bin/pa autostart` 安装用户服务。主机开机后无人登录时，用户服务能否运行取决于 systemd 的 linger 设置，由用户自行确认。

## 命令

在主仓根目录运行。

| 命令 | 用途 |
| --- | --- |
| `bin/pa start`、`stop`、`restart`、`status` | 启动、停止、重启和检查进程 |
| `bin/pa url`、`logs` | 查看启动网址和跟踪本机日志 |
| `bin/pa doctor` | 查 key、模型连通、向量与重排、浏览器和飞书配置 |
| `bin/pa browser`、`autostart` | 生成并启动浏览器用户服务、开机自启用户服务 |
| `bin/pa pair [码]` | 配对 IM，省略码时列出待配对项 |
| `bin/pa mail …`、`sense status` | 管理邮箱和检查感知来源 |
| `bin/pa login [服务商] [方式]`、`logout <服务商>` | PA 运行时登录或退出模型服务商，省略服务商时列出可登录项 |
| `bin/pa dream`、`digest` | 请求运行中的 PA 执行今天对应的任务 |
| `bin/pa setup`、`dump` | 生成运行 profile、查看 DSH 展开后的配置 |
| `bin/pa routes` | 核对启动模型和提供商路由，当前网页覆盖另查设置 |
| `bin/pa memory-init`、`memory-import` | 创建空记忆库、为停机的新实例[导入先验](#可选的冷启动先验) |

启动链接、日志、配对列表与展开配置均在本机安全查看。

## 更新与迁移

在主仓根目录更新发行版本。先提交或保存本地工作，包括子模块的改动。

```sh
git pull --ff-only
git submodule update --init --recursive
npm ci --ignore-scripts
npm run build
bin/pa restart
```

从旧版迁移时请新建检出，保留旧目录用于回退。启动器每次重写运行 profile 的 `package.json` 和 `cordis.yml`，但保留网页设置所在的用户层 `cordis.patch.yml`，见[设置](config.md)。旧版启动器整份复制的发行配置会在首次启动时换成空的用户层。迁移时先停机，再备份完整 `run/`，其中 `run/data` 存模块数据，`run/home` 存 DSH 会话与配置。另行保管 `.env` 和放在运行目录之外的本地配置。改过 `PA_RUN` 或 `PA_ENV` 时，以设置的路径为准。
