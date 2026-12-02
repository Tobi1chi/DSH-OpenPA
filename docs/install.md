# 安装

## 要求

常驻 Linux 主机，Node.js 24.9 或更新版本，以及 npm、Git 和 rsync。发行版通过 npm 安装 DeepSeek Harness `0.2.2-rc.5`。浏览器和开机启动使用用户级 systemd。单用网页对话时可先跳过 Chrome、邮箱和 IM 配置。

## 安装

以 `~/pa` 作为示例工作目录。把下列实现仓库检出为兄弟目录，再在 `pa-app` 中按[发行仓库说明](https://github.com/Tobi1chi/pa-app/blob/main/README.md)组装。

```text
~/pa/
  pa-app/
  pa-agentmsg/
  pa-mem/
  pa-browser/
  pa-mail/
  pa-policy/
  pa-agenda/
  pa-ui/
  pa-sense/
  pa-imgateway/
    gateway/       ← pa-imgateway
    feishu/        ← pa-imgateway-feishu
    telegram/      ← pa-imgateway-telegram
```

克隆地址见[仓库表](../README.md#模块)。[pa-sense](https://github.com/Tobi1chi/pa-sense) 仍待发布。完整安装目前需要已有的 `pa-sense` 源码检出。飞书和 Telegram 的源码用于组装，运行时按配置加载。微信、企业微信、语音和评测仓库独立使用。

```sh
cd ~/pa/pa-app
node scripts/sync.mjs
npm install --ignore-scripts
npm run build
test -e .env || cp env.example .env
chmod 600 .env
```

用户在主机上编辑新建的 `.env`，填入 `DEEPSEEK_API_KEY`。代码也允许仅设置 `OPENAI_API_KEY` 启动，此时主 PA 的默认模型会改用 OpenAI，部分记忆相关调用仍需按[记忆模块](modules/pa-mem.md)配置。已有 `.env` 时保留现有文件。

## 第一次启动

```sh
bin/pa doctor
bin/pa start
```

`doctor` 会用已配置的模型和端点做连通性检查。打开 `start` 打印的本地网址，首次链接含登录口令，请留在本机。跨设备访问时，把网页端口（默认 `8765`）经 SSH 本地转发到主机的回环接口，再用客户端打开同一链接。浏览器查看器的端口默认 `6087`，需独立打开查看器时一并转发。转发示例见 [pa-app 安装说明](https://github.com/Tobi1chi/pa-app/blob/main/README.md)。

- 邮箱。用户运行 `bin/pa mail add gmail`，输入账号和应用授权码。其他邮箱及自定义服务器见[邮件模块](modules/pa-mail.md)。
- 飞书或 Telegram。用户填写[通道配置](config.md#通道)，重启 PA，私聊机器人取得配对码，在主机执行 `bin/pa pair <配对码>`。
- 浏览器。用户按[浏览器安装说明](https://github.com/Tobi1chi/pa-browser/blob/main/README.md)安装官方 Chrome、TigerVNC、noVNC、websockify 和所需字体，然后运行 `bin/pa browser`，在查看器里亲自登录网站。
- 自启。需要开机运行时用 `bin/pa autostart` 安装用户服务。主机无交互登录的场景由用户确认其 systemd 用户服务能在开机时运行。

## 命令

在 `pa-app` 中运行。

| 命令 | 用途 |
| --- | --- |
| `bin/pa start`、`stop`、`restart`、`status` | 启动、停止、重启和检查进程 |
| `bin/pa url`、`logs` | 查看启动网址和跟踪本机日志 |
| `bin/pa doctor` | 查模型凭证、连接、浏览器和飞书配置 |
| `bin/pa browser`、`autostart` | 生成并启动浏览器及开机自启用户服务 |
| `bin/pa pair [码]` | 配对 IM，省略码时列出待配对项 |
| `bin/pa mail …`、`sense status` | 管理邮箱和检查感知来源 |
| `bin/pa login [服务商] [方式]`、`logout <服务商>` | 在 PA 已运行时管理模型服务商登录，省略服务商时列出登录选项 |
| `bin/pa dream`、`digest` | 请求运行中的 PA 执行今天对应的任务 |
| `bin/pa setup`、`dump` | 生成 profile 和查看 DSH 展开后的配置 |

启动链接、日志、配对列表和展开后的配置只在本机查看。

## 更新与迁移

更新所需的源码检出，再从 `pa-app` 执行。

```sh
node scripts/sync.mjs
npm install --ignore-scripts
npm run build
bin/pa restart
```

`sync.mjs` 用 rsync 镜像模块源码，保留改动时应改原仓库。启动器会重写运行 profile，重启前按[设置说明](config.md)保留需要长期使用的网页配置。迁移时先停机，再备份完整 `run/`，其中 `run/data` 存模块数据，`run/home` 存 DSH 会话与配置。另行保管 `.env` 和放在运行目录之外的本地配置。改过 `PA_RUN` 或 `PA_ENV` 时，以设置的路径为准。
