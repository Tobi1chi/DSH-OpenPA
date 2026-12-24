# 在独立 profile 试装，验证后交付

在已按 `docs/install.md` 装好依赖的 DSH-OpenPA 根目录操作。使用 Node 24.15 或项目当前支持的更新版，默认 CLI 验收在 Linux 或 WSL 运行。先看当前改动，保留用户的配置和工作文件。

## 不接外部服务的首轮验证

```bash
node --test packages/shell/test/extensions.test.ts packages/shell/test/extension-bundle.test.ts
```

测试用真实 Shell、Cordis、DSH 和模拟模型，工作目录与数据独立。Home Assistant 模拟插件只提供 `light.study`，初始关灯。无需 HA 服务、密钥或真实设备。复制并改造样例后，给新插件保留相同的授权与卸载用例。

## 试装样例

```bash
export PA_RUN="$(mktemp -d)"
export PA_ENV="$PA_RUN/empty.env"
export PA_TEST_BUNDLE=./ha
mkdir -p "$PA_RUN/home/profiles/pa"
cp -R .agents/skills/openpa-extend/assets/ha "$PA_RUN/home/profiles/pa/"
node bin/pa.mjs setup
node bin/pa.mjs dump | grep -F 'id: openpa-ha-mock'
```

`PA_TEST_BUNDLE` 的相对路径从运行 profile 解析。这里用空配置加独立运行目录，先核对装配。请在干净的进程环境中执行，避免继承真实账号和端点。`setup` 和 `dump` 只验证配置。模型回合和实际执行需单独测试。

默认只能观察灯。测试授权时，在启动隔离实例的同一终端执行 `export PA_EXTENSION_TOOLS=pa_ext_ha_light`。同一 profile 若有 `pa-shell` 用户层覆盖，核实其完整 config 中的 `extensionTools` 数组。授权示例只适用于虚拟设备。

在已经有测试模型的开发实例中，下面是 Main 的 `shell` 内命令。宿主的 `bin/pa` 管理进程，模型侧的 `pa` 需要当前回合的通道。

```bash
pa extend --help
pa sense list
pa sense read '{"ref":"ha:light"}'
pa --help
pa ha --help
pa ha light --help
pa ha light '{"on":true}' --json
pa sense read '{"ref":"ha:light"}'
```

未授权时整棵 `pa ha` 子树隐藏，写入退出码 3，灯仍关闭。授权后根帮助出现 `pa ha`，下一级才出现 `pa ha light`。只允许目标 `light.study`，可省略或显式传入 `entity_id`。授权后收到回执，能从事件引用和当前引用读回亮灯。重复设置同一状态应返回 changed 为 false。实际效果按读回和事件核验。

## 接入与回退

- 临时联调可保留 profile 内的独立 bundle 目录。长期打包按 `docs/extend/README.md` 将包加入工作区和启动器的 bundles，保留自己的 `cordis.patch.yml`。增加新命令只改插件注册与授权配置。
- 停用时先撤掉对应授权，保留其他授权项。临时样例在同一个测试环境执行 `unset PA_TEST_BUNDLE PA_EXTENSION_TOOLS`，重新运行 `node bin/pa.mjs setup` 和上面的 dump，确认样例条目消失。运行中的服务要按既有流程重载插件或在获准后重启。
- 检查 `pa ha --help` 及灯控执行均失效、来源已释放、没有新增事件。保留需要的回执和状态文件，恢复最初的环境和配置。用过的测试目录可移到可恢复位置。
