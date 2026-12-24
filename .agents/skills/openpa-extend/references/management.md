# 给指定角色装技能或接入 MCP

已有工作流程、工具服务或本地 DSH 包时，先用这条路径。确认用户授权的来源、目标、操作和验收任务。宿主在 `PA_MANAGEMENT_POLICY` 中列出可用范围。需要新来源时交给宿主维护者审核，配置见仓库 `docs/extend/management.md`。

## 给 Coding 装一套能力

主 PA 在自己的 `shell` 中运行。把示例来源和名称换成已获准的值。

```bash
pa skill --help
pa mcp --help
pa skill list --target coding
pa mcp list --target coding
pa skill search research --target coding
pa skill install ./research-skill --target coding
pa mcp add ./server.json --target coding
```

核对 `add` 返回的名称和目标。它只登记配置。用户授权启动该服务后继续。

```bash
pa mcp enable papers --target coding
pa mcp inspect papers --target coding
```

`on-demand` 表示新任务开始时建立连接。用 `coding` 派一个新助手，让它自行从原生技能目录用 `skill` 读正文，再调用原生 MCP 工具完成验收任务。给它任务和验收条件，保留实际工具结果，核对动态返回值和交付物。复用旧助手不能验证新绑定。重启验证时只查状态，再派新任务。

## 更新、停用和移除

```bash
pa skill update research-skill --target coding
pa mcp disable papers --target coding
pa mcp remove papers --target coding
pa skill remove research-skill --target coding
```

按需求选择动作。停用保留登记，移除后查列表并用新任务复核。更新技能后也要新建任务。服务描述变更时先移除再添加、启用。

## 其他目标

- 经独立授权，Main 自己用 `--target main` 安装，按需执行 `pa skill read research-skill --target main`、`pa mcp inspect papers --target main` 和 `pa mcp call papers lookup '{"id":"A"}' --target main`。仅给 Coding 的项目保持在 Coding 内使用。
- 受信任的宿主插件用 `pa plugin list`、`pa plugin install ./reporter`、`pa plugin enable reporter` 或 `pa plugin disable reporter`。启停都在下次宿主重启后生效，操作前确认重启时机。另查插件自身命令和授权。
- 如果命令隐藏或返回拒绝，核对当前角色、`--target` 和获准动作。不要改授权、直接运行服务或用其他角色代办。
