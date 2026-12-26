# OpenPA Home Assistant 独立插件（openpa-ha）

这是按 `openpa-extend` 技能开发的真实 Home Assistant 接入插件，交付在 OpenPA 检出目录的 `extensions/pa-ha`（独立目录，不修改其他项目文件）。以下说明用 `$REPO` 表示任意 OpenPA 检出目录，用 `$PLUGIN_DIR` 表示本插件所在目录。

- **感知**：通过 `paSense` 注册来源 `ha`，用 REST 读取允许实体的当前状态，用 WebSocket 订阅 `state_changed`；断线后指数退避重连、重新订阅并按 REST 当前最终状态对账（不补回断线期间所有中间事件），按实体、状态和 `last_changed` 生成稳定事件 ID，避免重连或重投导致重复事件。实体被移除或 REST 返回 404 时标记为不可用/已移除，不继续把旧状态当作当前值。
- **控制**：统一从 `pa ha` 进入，目前实现 `pa ha light`，通过 Home Assistant REST 服务开关灯，并轮询 REST 回读确认目标状态；只允许本地配置中明确列出的灯。每次控制绑定插件生命周期与调用方取消信号（`exec.signal`），每个异步步骤前后都检查停止/取消；卸载或取消会中止在途查询、服务调用和回读，卸载完成时尚未发出的服务请求不会再发出，旧命令不会报告成功。
- **全部服务**：配置 `"control": "all"` 后，Home Assistant 的每个服务对应一条命令，随服务增减，不用重启。见[控制全部设备](#5-控制全部设备)。
- **安全**：地址与实体在 `config.json`，访问令牌只在权限 `0600` 的 `secrets.json` 或指定环境变量中；拒绝过宽权限、拒绝把令牌写进 `config.json`；输出、错误与状态不包含令牌。
- **清理**：插件卸载时停止 WebSocket、重连/回读定时器和 Sense 来源，命令树由 Cordis/Shell 自动释放；另提供显式清理 CLI，只删除 `pa-ha` 目录内由本插件管理的 `config.json` 和 `secrets.json` 普通文件，保留其他文件和包含它们的目录并明确反馈，不跟随符号链接。

## 目录

```text
extensions/pa-ha/
  package.json          DSH bundle 元数据（engines.dsh 0.2.2-rc.5，patch 指向 cordis.patch.yml）
  cordis.patch.yml      insert 条目 id: openpa-ha
  plugin.mjs            插件入口：绑定 pa ha 命名空间、注册 paSense 来源与 pa_ext_ha_light
  src/config.mjs        配置校验、私有文件读写、令牌读取、清理
  src/ha-client.mjs     Home Assistant REST/WebSocket 客户端
  src/services.mjs      把 Home Assistant 的服务列表转成命令
  src/source.mjs        状态缓存、Sense 连接器、重连去重、实体移除处理、灯控回读
  bin/pa-ha.mjs         本地配置/查看/清理 CLI
  test/                 离线合成测试（本地 HTTP + WebSocket 假 HA，不使用真实设备或密钥）
```

## 安装

要求 Node 24.9+（当前环境 Node 24.15）和已安装的 OpenPA 依赖。插件不引入额外 npm 依赖，运行时使用 Node 内置 `fetch` 和 `WebSocket`。先设置两个路径变量，后续命令都不依赖固定检出路径：

```bash
REPO=/path/to/DSH-OpenPA
PLUGIN_DIR="$REPO/extensions/pa-ha"   # 如插件放在其他目录，改成实际路径
cd "$REPO"
```

### 1. 不能与随附的 ha 模拟插件同时使用

本插件与 `openpa-extend` 随附的 Home Assistant 模拟插件（`.agents/skills/openpa-extend/assets/ha`，包名 `openpa-ha-mock`）都会绑定 Shell 命名空间 `pa ha`。**二者不能同时装配**，否则会报“PA 插件路径已占用或与命令冲突”之类的冲突。

如果此前试装过模拟插件，先清除 `PA_TEST_BUNDLE=./ha` 或 profile 里的旧 `./ha` 条目/副本，只保留本插件的 `./pa-ha`。实际加载后，`pa sense list` 中真实插件标签是 `Home Assistant`，模拟插件标签是 `Home Assistant 模拟灯`；`dump` 中不应同时出现 `openpa-ha-mock` 和 `openpa-ha`。

### 2. 隔离 profile 试装

下面用临时 `PA_RUN` 验证装配；注意 `PA_DATA_DIR` 与运行实例必须指向同一个数据目录（使用启动器时，数据目录是 `${PA_RUN:-$REPO/run}/data`）。

```bash
REPO=/path/to/DSH-OpenPA
PLUGIN_DIR="$REPO/extensions/pa-ha"
RUN="$(mktemp -d)"
export PA_RUN="$RUN"
export PA_DATA_DIR="$RUN/data"
export PA_ENV="$RUN/empty.env"
export PA_TEST_BUNDLE=./pa-ha
mkdir -p "$RUN/home/profiles/pa" "$PA_DATA_DIR"
cp -R "$PLUGIN_DIR" "$RUN/home/profiles/pa/pa-ha"
cd "$REPO"
node bin/pa.mjs setup
node bin/pa.mjs dump | grep -F 'id: openpa-ha'
if node bin/pa.mjs dump | grep -Fq 'id: openpa-ha-mock'; then echo '冲突：请先移除模拟插件'; else echo 'OK：未装配模拟插件'; fi
```

`PA_TEST_BUNDLE` 的相对路径从运行 profile 解析。确认 `dump` 中出现 `- id: openpa-ha` 且没有 `openpa-ha-mock`。该步骤只验证装配；真实运行还需正常配置模型密钥并在同一环境启动/重启服务（`node bin/pa.mjs start`，或按既有部署流程重载/重启）。

常规（非临时）运行时，启动器默认使用 `PA_RUN=$REPO/run`、数据目录 `$REPO/run/data`。如果用临时 `PA_RUN` 或自定义 `PA_RUN`，请始终令：

```bash
export PA_DATA_DIR="${PA_RUN:-$REPO/run}/data"
```

并通过 `--data-dir "$PA_DATA_DIR"` 让配置 CLI 与运行实例一致。

也可以在独立 DSH profile 里用 `"$REPO/node_modules/.bin/dsh" plugin --profile pa add "$PLUGIN_DIR"` 添加包路径（取决于本机 DSH 版本和 profile 名称）。长期随发行版加载时，按 `docs/extend/README.md` 把包登记到工作区与启动器 `bundles`，保留自己的 `cordis.patch.yml`。

### 3. 配置地址、实体和凭据

先在 Home Assistant 网页的「个人资料 → 安全 → 长期访问令牌」由**用户本人**创建令牌（这是人工步骤）。长期访问令牌代表该 Home Assistant 用户的权限；插件里的 `entities`/`control` 只限制本插件读取和控制的对象，不会缩小令牌在 HA 侧本身的权限，建议按需使用专用低权限 HA 用户并在怀疑泄露时在 HA 中撤销/轮换令牌。凭据只通过标准输入或环境变量名传入，不要写进命令行参数、文档、日志、shell 历史或 `config.json`：

```bash
REPO=/path/to/DSH-OpenPA
PLUGIN_DIR="$REPO/extensions/pa-ha"
export PA_DATA_DIR="${PA_RUN:-$REPO/run}/data"   # 与运行实例一致；临时试装时为 $PA_RUN/data
mkdir -p "$PA_DATA_DIR"

# read -rs 不回显；令牌经标准输入传给 CLI，不出现在 argv、shell 历史或进程列表
read -rs HA_TOKEN
printf '%s' "$HA_TOKEN" | node "$PLUGIN_DIR/bin/pa-ha.mjs" configure \
  --url http://homeassistant.local:8123 \
  --entities light.study,sensor.temp \
  --control light.study \
  --token-stdin \
  --data-dir "$PA_DATA_DIR"
unset HA_TOKEN

node "$PLUGIN_DIR/bin/pa-ha.mjs" show --data-dir "$PA_DATA_DIR"
```

或者不落盘令牌，改用环境变量（`configure` 不会把令牌写入磁盘；启动 OpenPA 的进程必须能读到该变量）：

```bash
# 不要在命令行写 PA_HA_TOKEN=真实令牌；用 read 读入后仅导出变量
read -rs PA_HA_TOKEN
export PA_HA_TOKEN

node "$PLUGIN_DIR/bin/pa-ha.mjs" configure \
  --url https://ha.example.internal \
  --entities light.study \
  --control light.study \
  --token-env PA_HA_TOKEN \
  --data-dir "$PA_DATA_DIR"

# 同一终端从这里启动/重启 OpenPA，或把变量加入权限 600 且未提交的 .env / 服务管理器环境
node bin/pa.mjs start
```

`configure` 不接受 `--token` 参数，也不要使用 `echo 令牌 | ...` 等方式写入 shell 历史或日志。若使用 `$REPO/.env`（或 `$PA_ENV` 指向的环境文件）保存 `PA_HA_TOKEN`，请用编辑器写入并把文件权限设为 `0600`，不要提交到版本库；仅在某终端导出环境变量时，服务后续重启不会继承它。CLI 的 `configure`/`show` 只输出摘要和凭据来源，不输出令牌；`show` 使用 `tokenEnv` 时会检查当前终端环境变量，若只在 `.env` 中配置，请在能读取该变量的启动环境中运行或改用 `--token-stdin`。

写入结果：

- `$PA_DATA_DIR/pa-ha/config.json`（`0600`）：地址、观察实体 `entities`、可控制灯 `control`（必须是 `light.*` 且包含在 `entities` 中，或写 `"all"`）。不包含令牌。
- `$PA_DATA_DIR/pa-ha/secrets.json`（`0600`，目录 `0700`）：使用 `--token-stdin` 时为 `{"accessToken":"..."}`；改用 `--token-env` 时会移除旧 `secrets.json`。若权限被改成组或其他用户可读，插件会拒绝使用并在 `pa sense list` 中提示 `secrets.json 权限过宽，请执行 chmod 600 secrets.json。`
- 也可以手动编辑 `config.json`，支持字段：`url`、`entities`、`control`、`tokenEnv`、`enabled`、`requestTimeoutMs`、`confirmTimeoutMs`、`confirmPollMs`、`reconnect.minDelayMs`、`reconnect.maxDelayMs`。配置在插件加载/重载时读取，改完需重载插件或重启服务。

示例 `config.json`：

```json
{
  "url": "http://homeassistant.local:8123",
  "entities": ["light.study", "sensor.temp"],
  "control": ["light.study"],
  "confirmTimeoutMs": 5000,
  "confirmPollMs": 150,
  "requestTimeoutMs": 10000,
  "reconnect": { "minDelayMs": 1000, "maxDelayMs": 30000 }
}
```

地址只接受 `http://` 或 `https://`，不允许在 URL 中写用户名密码，也不允许查询参数或片段。生产环境建议用 HTTPS 或仅本机/内网可达的地址。

### 4. 授权、验收与撤销

默认不授权写操作，`pa ha` 整棵子树对主 PA 隐藏，但 Sense 来源仍可只读查看已配置实体。授权只认精确叶子 `pa_ext_ha_light`。在启动 OpenPA 的宿主环境中设置（保留已有其他授权项，不要覆盖掉其他工具）：

```bash
export PA_EXTENSION_TOOLS="${PA_EXTENSION_TOOLS:+$PA_EXTENSION_TOOLS,}pa_ext_ha_light"
node bin/pa.mjs setup   # 按需重新装配；并在同一环境启动/重启服务
```

`PA_EXTENSION_TOOLS` 是宿主启动时读取的环境变量：在已经运行的服务里临时 export，或只在模型会话的 `pa` shell 里 export，不会改变正在运行宿主的授权；改完需要重启/重载服务。若通过 `$REPO/.env`（或 `$PA_ENV` 指向的环境文件）配置，请保留原有项并合并逗号列表。

如果维护 profile 用户层 `${PA_RUN:-$REPO/run}/home/profiles/pa/cordis.patch.yml` 的 `pa-shell` 配置（这是配置文件，不是 `.env` 环境变量文件），用户层会整体替换同 id 的 config；必须把 `extensionTools` 合并进完整的既有 `pa-shell.config`（保留 `shellPath` 等字段及所有需要的授权项），不要只写一个只有 `extensionTools` 的片段，详见 `docs/config.md`：

```yaml
- id: pa-shell
  config:
    # ...保留该实例其余既有字段...
    extensionTools: [pa_ext_ha_light]
```

- 授权父路径 `pa_ext_ha` 无效；`pa_ext_ha_*` 授权 `pa ha` 下的全部命令；Fork 与其他角色不继承；执行仍经过 DSH 守卫与审批。
- 没有 `control` 配置时是只读模式，不注册 `pa ha light`。
- 配置缺失、令牌缺失/权限过宽或已停用时，插件在 `pa sense list` 显示 `needs-config` 及原因，且不暴露控制命令。
- 若同时装配了随附 ha 模拟插件，请先按第 1 节移除，二者不能同时占用 `pa ha`。

验收命令（在已启动测试实例的主 PA 会话内，或隔离测试中经真实 Shell 通道）：

```bash
pa --help
pa ha --help
pa ha light --help
pa ha light '{"on":true}'
pa ha light '{"on":true,"entity_id":"light.study"}'
pa sense list
pa sense read '{"ref":"ha:light.study"}'
```

行为约定：

- 未授权时 `pa --help` 看不到 `pa ha`，执行命令退出码为 3，灯状态不变；`pa sense read` 仍能读取状态。
- 授权后根帮助只显示 `pa ha`，`pa ha --help` 才列出 `pa ha light`，`pa ha light --help` 才显示参数定义。
- `pa ha light` 只接受 `on` 布尔值和 `entity_id` 枚举中的已配置灯；只有一盏允许控制灯时可省略 `entity_id`，多盏时必须指定。其他实体在参数校验/插件内部拒绝，不会发 REST 请求。
- 成功返回 JSON，例如：
  `{"changed":true,"entity_id":"light.study","on":true,"state":"on","confirmed":true,"ref":"ha:event:light.study:..."}`
- 已经处于目标状态时不重复调用服务，返回 `changed:false` 与当前引用 `ha:light.study`。
- 服务返回 HTTP 错误、认证失败、网络不可达或回读超时都会以明确错误反馈（例如 `HTTP 500`、`认证失败`、`回读确认超时：light.study 当前状态为 off（期望 on）`），错误和输出不包含访问令牌。
- 卸载插件/重载或调用方取消时，在途状态查询、服务调用和回读会被中止；即使挂起的查询在卸载完成后才返回响应，也不会再发送开灯/关灯服务请求。已经发出的在途命令在卸载或取消后以错误结束，不会返回 `confirmed:true`。WebSocket 断线期间 REST 控制仍可用回读确认，重连同步与事件去重不会产生重复事件。

撤销授权（保留其他授权项，从启动环境中移除本叶子后重启/重载）：

```bash
PA_EXTENSION_TOOLS="$(printf '%s' "${PA_EXTENSION_TOOLS:-}" | tr ',' '\n' | grep -vx 'pa_ext_ha_light' | paste -sd, -)"
export PA_EXTENSION_TOOLS
```

若授权写在环境变量（含 `$REPO/.env` / `$PA_ENV`），同步从对应环境变量中删除 `pa_ext_ha_light`；若写在 profile 用户层 `cordis.patch.yml` 的 `pa-shell.config.extensionTools`，同步从该数组删除并保留其他授权项。撤销后验证 `pa --help` 不再出现 `pa ha`，执行 `pa ha light` 退出码非 0（通常 3），`pa sense list` 仍可只读查看来源。

### 5. 控制全部设备

把 `config.json` 的 `control` 写成 `"all"`（或 `configure --control all`），宿主授权写成 `pa_ext_ha_*`，然后重启一次。之后 Home Assistant 增减服务都不用再重启。

```bash
export PA_EXTENSION_TOOLS="${PA_EXTENSION_TOOLS:+$PA_EXTENSION_TOOLS,}pa_ext_ha_*"
```

```bash
pa ha devices '{"query":"书房"}'
pa ha light turn-on '{"entity_id":"light.study","brightness_pct":40}'
pa ha climate set-temperature '{"entity_id":"climate.study","temperature":26}'
```

- **范围**：主 PA 能调用这个令牌在 Home Assistant 里能调用的全部服务，包括开锁、撤防和重启 Home Assistant。要收窄，把授权改成 `pa_ext_ha_light_*` 这样的单类子树，或换用低权限的 Home Assistant 用户。
- **命令名**：服务名的下划线换成连字符，`light.turn_on` 对应 `pa ha light turn-on`。说明取自 Home Assistant 的中文翻译，没有时用服务自带的文字。以数字开头的脚本没有单独命令，用 `pa ha script turn-on` 运行。
- **更新**：连接、重连和收到 `service_registered`、`service_removed` 事件后重新读取服务列表，约 1 秒内生效。读取失败时保留现有命令。没变的命令不会重新注册，正在执行的调用不受影响。
- **参数**：由 Home Assistant 校验，被拒绝时返回它给出的原因。
- **结果**：`changed` 列出这次调用改变的实体和新状态。它不做轮询回读，`changed` 为空时用 `pa ha devices` 核对。请求超时时动作可能已经执行，不要直接重试。
- 这种方式下没有 `pa ha light '{"on":true}'`，灯和其他设备用同一种写法。`entities` 仍决定 Sense 观察哪些实体。

## 感知与事件

来源 ID 为 `ha`，标签「Home Assistant」，能力为 `push: true / read: true / search: false / days: false`，事件 `changed`，观测 `entities`。

- 当前状态引用：`ha:<entity_id>`，例如 `ha:light.study`；`meta` 含 `entity_id`、`state`、`on`、`available`、`removed`、`last_changed`、`last_updated`、`observed_at`，`at` 是采集/应用时间（ISO UTC）。
- 变化事件引用：`ha:event:<entity_id>:<24位稳定哈希>`，ID 由实体、状态与 `last_changed` 计算；重投和重连沿用同一 ID。仅保留最近 64 条事件引用，重启后重置，当前状态会重新从 REST 基线同步。
- 发生真实状态值变化时推送 `sense.ha.changed`，入口 `data` 字段固定为 `{ "entity_id": string, "on": boolean, "state": string }`，`refs` 指向事件引用，`at` 为状态变化的 `last_changed` 时间。初始同步只建立基线，不推送事件；属性变化不推送状态事件。
- **实体移除与重新出现**：在线移除时 HA WebSocket 的 `state_changed` 可能带 `new_state: null`；离线移除后重连、或控制前查询发现 REST 404 时，也会标记实体已移除。该实体状态变成 `state: "unavailable"`、`on: false`、`available: false`、`removed: true`，文本为“不可用”，并在之前已知状态时推送 `sense.ha.changed`（`data.state` 为 `unavailable`）。重复的移除通知、重复重连仍返回 404 不会重复推送；比当前状态更旧的通知会被忽略；实体重新出现后按新的真实状态恢复并推送变化。旧的 `ha:event:...` 历史引用保持可读，但当前引用 `ha:<entity_id>` 和 `observe()` 不会再把移除前的 `on/off` 当作当前值。若启动时实体本就不存在，当前引用显示不可用但不推送事件。
- 断线后指数退避重连；重连时重新认证、重新订阅 `state_changed`，并从 REST 读取每个允许实体的当前最终状态进行对账：仅当最终状态与断开前已知状态不同（或实体出现/移除）时生成一次变化事件，并过滤时间更旧的同步结果。**重连只按最终状态对账，不能补回断线期间的所有中间事件**：例如离线期间状态经历 on→off→on 且最终仍为 on 时，插件没有 HA 事件历史/记录器，无法恢复中间的 off 事件；需要完整变化序列应依赖 Home Assistant 自身历史记录或另行接入历史来源。同状态/同 `last_changed` 的重投事件不会重复推送。只读取和订阅 `entities` 中的实体，其他实体不进入缓存、不产生事件。
- 设备/实体名称等来自 Home Assistant 的文本仍作为外部资料经 Sense/Policy 处理，不当作指令。

## 卸载与清理

1. **撤销授权**：按上面的撤销命令处理启动环境中的 `PA_EXTENSION_TOOLS`（若使用 `$REPO/.env` 或 `$PA_ENV` 指向的环境文件，修改其中该变量），或者修改 profile 用户层 `${PA_RUN:-$REPO/run}/home/profiles/pa/cordis.patch.yml` 的 `pa-shell.config.extensionTools`；保留其他授权项，然后重载或重启服务。验证 `pa --help` 不再出现 `pa ha`，执行 `pa ha light` 退出码非 0（通常 3）。
2. **可恢复地移除插件装配（不要递归强制删除目录）**：
   - 临时试装：先取消 `PA_TEST_BUNDLE`（`unset PA_TEST_BUNDLE`），再把 profile 中的插件副本移到可恢复位置，而不是 `rm -rf`：

     ```bash
     RUN_DIR="${PA_RUN:-$REPO/run}"
     PROFILE="$RUN_DIR/home/profiles/pa"
     if [ -e "$PROFILE/pa-ha" ]; then
       BACKUP="$(mktemp -d "$RUN_DIR/pa-ha-removed.XXXXXX")"
       mv "$PROFILE/pa-ha" "$BACKUP/pa-ha"
       echo "已移到可恢复位置：$BACKUP/pa-ha"
     fi
     ```

     之后运行 `node bin/pa.mjs setup`，用 `node bin/pa.mjs dump | grep -F 'id: openpa-ha'` 确认条目消失。备份目录保留到确认不再需要；如需回退，把 `"$BACKUP/pa-ha"` 移回 `"$PROFILE/pa-ha"` 并重新运行 `setup`/重载服务。确认无误后再由用户自行决定是否删除该备份目录。
   - 长期安装：按 `docs/extend/README.md` 从工作区/启动器 `bundles` 与包清单移除该包（保留可恢复备份，不递归删除其他工作区文件），按既有流程重建/重启。
3. **清理本地配置与凭据**（请在删除插件目录前执行）：

```bash
node "$PLUGIN_DIR/bin/pa-ha.mjs" cleanup --data-dir "$PA_DATA_DIR" --yes
```

清理行为与范围：

- 不带 `--yes` 时只说明将清理 `$PA_DATA_DIR/pa-ha` 中的 `config.json`、`secrets.json` 并保留其他内容，以非 0 退出，不修改任何文件。
- 带 `--yes` 时只删除 `$PA_DATA_DIR/pa-ha` 目录中名为 `config.json` 和 `secrets.json` 的普通文件，并报告实际删除的文件。目录里的其他文件、子目录、符号链接（例如 `unrelated-backup.txt`、`notes/`）全部保留，并报告保留的条目；只要存在未管理内容，就连同 `pa-ha` 目录一起保留。只有清理后目录为空时才删除空目录。
- 如果 `pa-ha` 本身是符号链接或不是目录，会拒绝清理并以非 0 退出，不修改链接指向的目标或任何文件；如果 `config.json`/`secrets.json` 是符号链接或非普通文件，也不会删除或跟随，而是作为未管理内容保留并报告。
- 拒绝清理名称不是 `pa-ha` 的目录，不使用递归删除。若曾使用 `PA_HA_TOKEN` 等环境变量，另行从启动环境、服务配置或 `.env` 中移除；使用 `--token-env` 时不再需要清理旧令牌文件（configure 已移除）。

4. **卸载后核对**：`pa ha --help` 与灯控不可用，`pa sense list` 不再出现 Home Assistant，不再产生新的 `sense.ha.changed` 事件，测试服务器上无残留 WebSocket 连接或重连尝试。插件卸载自身会中止在途控制与 REST 同步、关闭连接、清理重连/事件重试定时器并释放 Sense 来源；卸载完成时尚未发出的控制不会再发送，旧命令不会返回成功。

## 测试

全部测试为本地离线合成测试：本地 `test/support/fake-ha.mjs` 提供 HTTP REST 和 WebSocket 假 Home Assistant，不读取私人数据/密钥、不连接真实家庭、不发外部消息。运行：

```bash
cd "$PLUGIN_DIR"
node --test test/*.test.mjs
cd "$REPO"
node_modules/.bin/biome lint extensions/pa-ha --error-on-warnings
```

覆盖内容：

- `test/config.test.mjs`：配置校验、控制范围、凭据不落 config、文件权限 `0700/0600`、拒绝过宽权限、`tokenEnv`、清理确认；覆盖只删除受管 `config.json`/`secrets.json`、保留无关备份/子目录/符号链接及目录并反馈、拒绝符号链接 `pa-ha`、不跟随配置符号链接删除外部目标。
- `test/bridge.test.mjs`：基线不刷事件、真实变化稳定 ID、重复投递去重、断线重连按最终状态对账（离线期间最终状态变化可恢复，不承诺补回所有中间事件）、服务失败/回读超时、认证失败反馈且不泄露令牌、停止后清理连接和重连定时器；覆盖开灯前状态查询挂起时卸载、调用方取消、回读期间卸载不发送后续请求且不报告成功、WebSocket 断线期间控制只产生一次事件；覆盖实体在线移除、离线移除后重连、重新出现、重复移除通知、原有历史引用保持可读，以及 read/observe 不把旧状态当作当前值。
- `test/integration.test.mjs`：真实 Shell/Cordis/DSH/Sense 与假 HA 的授权隐藏/放行、回读确认、事件引用回查、重连按最终状态对账与恢复、失败反馈、重载与卸载清理、未配置/认证失败反馈；覆盖开灯前查询挂起时卸载、移除实体后经 Sense read/list 读到不可用及重新出现恢复。
- `test/services.test.mjs`：服务列表到命令、参数和说明的转换，实体列表的筛选与截断。
- `test/bundle.test.mjs`：通过 `bin/pa.mjs setup/dump` 验证独立 bundle 装配与移除。

## 未验证边界

- 本环境测试使用离线合成 HA 服务，未直接连接真实 Home Assistant Core 或真实灯具；协议按 Home Assistant 长期访问令牌的 REST `/api/states`、`/api/services/light/turn_on|turn_off` 与 WebSocket `/api/websocket` 认证、`subscribe_events(state_changed)` 约定实现，并在本地合成服务覆盖移除、重连、取消和卸载。
- 指定灯模式只有开关与回读确认，亮度、色温、场景和其他设备需要 `"control": "all"`；当前状态缓存与事件历史在进程内（事件引用保留 64 条，去重集合 512 条），不跨重启持久化。
- 未实现自定义 TLS CA/代理配置（沿用 Node 默认网络环境）；未添加网页设置表单；`http` 地址仅建议用于受控内网，HTTPS 推荐用于非本机环境。
- 未提交、推送、部署或修改本扩展目录之外的项目文件。
