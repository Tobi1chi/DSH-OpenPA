# 安装

## 要求

常驻 Linux 主机，Node.js 24.9 或更新版本，以及 npm 和 Git。发行版通过 npm 安装 DeepSeek Harness `0.2.2-rc.5`。浏览器和开机启动使用用户级 systemd。单用网页对话时可先跳过 Chrome、邮箱和 IM 配置。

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

手机配对和远程连接需要 Go 1.26 或更新版本。在目标主机上运行 `npm run build:sidecar --prefix modules/pa-remote`，更新远程模块后重新构建。微信和企微按需在各自的适配器目录安装依赖，见[网关说明](https://github.com/Tobi1chi/pa-imgateway)。

用户在主机上编辑新建的 `.env`，填入 `DEEPSEEK_API_KEY`。代码也允许仅设置 `OPENAI_API_KEY` 启动，此时主 PA 的默认模型会改用 OpenAI，部分记忆相关调用仍需按[记忆模块](modules/pa-mem.md)配置。已有 `.env` 时保留现有文件。

## 第一次启动

```sh
bin/pa doctor
bin/pa start
```

`doctor` 检查 DeepSeek 和 OpenAI key，并向 DeepSeek、OpenAI、向量和重排端点各发一次测试请求，再查浏览器和飞书配置。它不检查经 `bin/pa login` 登录的服务商。打开 `start` 打印的本地网址，链接带登录口令，不要外传。跨设备访问时，把网页端口（默认 `8765`）经 SSH 本地转发到主机的回环接口，再用客户端打开同一链接。浏览器查看器的端口默认 `6087`，需独立打开查看器时一并转发。转发示例见 [pa-app 安装说明](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/SERVER.md)。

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

启动链接、日志、配对列表和展开后的配置只在本机查看。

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
