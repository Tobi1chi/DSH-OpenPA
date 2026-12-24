# 按目标管理本地扩展

用 CLI 模式的主 PA 管理已审核的本地来源。默认关闭。模型侧在本轮的 `shell` 里用 `pa`。宿主进程由 `bin/pa` 管理。操作示例见 [openpa-extend 的安装与撤销流程](../../.agents/skills/openpa-extend/references/management.md)，Main 可直接运行 `pa extend '{"file":"references/management.md"}'`。

## 宿主配置

把审核后的目录、描述文件和程序放在工作区与 PA 数据目录以外，限制为助手只读。宿主设置 `PA_MANAGEMENT_POLICY=/srv/openpa-catalog/policy.json` 后重启。下面的来源均相对该清单解析，不受助手切换工作目录的影响。

```json
{
  "entries": [
    {
      "kind": "skill", "name": "research-skill", "source": "./research-skill", "target": "coding",
      "actions": ["list", "search", "install", "update", "remove"]
    },
    {
      "kind": "mcp", "name": "papers", "source": "./server.json", "target": "coding",
      "actions": ["list", "add", "inspect", "enable", "disable", "remove"]
    }
  ]
}
```

1. `research-skill/SKILL.md` 在 frontmatter 声明同名 `name`、`description`，允许模型读取。参考[技能格式](skills.md)。名称以小写英文字母开头，最多 32 个小写字母、数字和连字符。内置的 `openpa-extend`、`pa-ui-extend` 保留。
2. `server.json` 可写成 `{"transport":"stdio","command":"node","args":["./papers/server.mjs"]}`，服务和依赖由维护者预先准备。工作目录为描述文件所在目录。`node` 使用宿主 Node，也支持已审核的绝对可执行路径。回环服务可用 `{"transport":"streamable-http","url":"http://127.0.0.1:8100/mcp"}`。可选 `serverName` 须与清单一致。只采用受信任的本地服务。不要在路径、参数、URL、技能或包里放凭据。描述文件不接受环境变量表、请求头或凭据模板。
3. 在模型对话中授权具体目标、动作和验收任务。示例可以说「把已批准的 research-skill 和 papers 配给 Coding。派新助手按这个技能完成一次检索，核对结果后汇报。」Main 先查 `pa skill --help`、`pa mcp --help`，叶子命令的 `--help` 给出参数。Skill 的 `search` 只找清单中允许检索的本地名称和来源。`list` 只查这个管理入口保存且获准列出的项目。

同一类和目标下每个名称与来源都须唯一。授权给 Main 时另列 `target: "main"` 的条目，技能读取加 `read`，MCP 调用加 `call`。按需选最少动作。包含 `install` 才能使用已安装技能。MCP 需同时保留 `add`、`enable`，插件需同时保留 `install`、`enable`。清单变动在重新启动后生效。不要把宿主清单、服务程序、插件来源或运行数据目录放进助手的可写范围。保留 DSH 沙箱与审批，权限清单不能隔离有宿主文件写权限的任意程序。

## 何时生效

| 对象 | 主 PA 可执行的子命令 | 结果与撤销 |
| --- | --- | --- |
| `pa skill` | `list`、`search`、`install`、`read`、`update`、`remove` | 安装独立快照。Main 用 `read` 按需读取。Coding 新任务由 DSH 注册技能。更新或移除撤回旧挂载。 |
| `pa mcp` | `list`、`add`、`inspect`、`call`、`enable`、`disable`、`remove` | `add` 只登记。`enable` 会启动服务或建立网络连接。Coding 先做连接和列工具探测，`on-demand` 表示新建助手时再连接。停用会释放挂载，移除还会清除登记。 |
| `pa plugin` | `list`、`install`、`enable`、`disable` | 目标固定为 `host`。安装只复制，启停记录下次启动的装配选择。重启后核对实际加载结果。 |

Skill 和 MCP 命令显式传 `--target coding` 或 `--target main`。Coding 的真实预设和会话头都要匹配。已经在处理的调用、历史里已读的内容和已经发生的外部效果无法靠撤权撤销。新任务中用实际调用和回读验收。MCP 配置文件改变后先移除再登记。审批服务时审核完整程序和它能提供的所有工具、资源及说明，启动握手可能执行程序多次。

## 本地插件

清单中可增加 `{"kind":"plugin","name":"reporter","target":"host","source":"./reporter","actions":["list","install","enable","disable"]}`。来源为独立 DSH bundle，`package.json` 的 `name` 同名，`dsh.bundle.patch` 指向包内可读文件，依赖由宿主提供。技能与插件目录最多 1,024 个普通文件、总计 16 MiB，移除隐藏文件、链接、依赖目录及凭据。安装过程只复制，不运行包管理脚本。

Cordis 插件会在宿主进程执行，只允许维护者可信的代码。启用后启动器复核来源与快照，按 DSH 既有 profile 机制加入装配并保留用户层补丁。`PA_OFF` 可按名排除，校验不通过时跳过并告警。更新先停用，再安装、启用、重启。停用保留副本。业务写操作仍须单独授予[私有命令](commands.md)的叶子权限。

## 作用域与验证

[管理命令](../../packages/shell/src/management.ts)复用 Shell 私有树和 DSH 执行管线。Main 才有管理入口，Fork 无管理权。[角色挂载](../../packages/shell/src/managed-roles.ts)复用 DSH 技能注册表、文件系统解析和 MCP 客户端。已有的 Web 全局 MCP 配置保持原样。Coding 专属配置不会把原生工具和长说明加到 Main 或 Fork。Main 的服务在独立私有作用域，只有主动 `inspect` 或 `call` 才返回细节，调用仍按真实工具名走 DSH 守卫与审批。

[安装记录](../../packages/shell/src/managed-store.ts)位于 `PA_DATA_DIR/pa-managed/bindings.json`，只存名称、目标、相对来源、版本摘要和启用选择。重启时按当前清单重新核对。停用、卸载和授权不足时检查命令退出状态、绑定列表及新任务的实际工具。用独立 profile 验证，仓库回归命令如下。

```bash
node --test packages/shell/test/management.test.ts packages/shell/test/extensions.test.ts
```
