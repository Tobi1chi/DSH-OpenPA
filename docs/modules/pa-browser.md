# pa-browser

## 定位

pa-browser 给主 PA 增加可以并行的网页事务。每次 `browser` 调用由 DSH 启动后台子助理。它使用 Linux 主机上的普通 Chrome，能读取页面、按步骤操作，在验证码、密码、付款或页面异常时把控制交给用户。

## 设计思路

常驻 Chrome 保留经用户登录的站点会话，任务用独立窗口减少工作互相覆盖。工具保持与 DSH 模型、生命周期和审批统一。早期考虑过带独立模型循环的 Stagehand，另一个循环会使上下文、模型路径和接管边界分叉，因此采用普通 Chrome、CDP 和 DSH 预设。无桌面主机用虚拟显示和 noVNC 提供人能看到、能接管的同一会话。[架构取舍](../../.arch/graveyard.md)

## 内部结构

- `packages/core/src/index.ts` 实现 `Browser`、`Session`、`Step`。任务根据会话 ID 选择 Chrome 窗口和当前目标，顺序执行步骤。
- core 的 `cdp.ts`、`snapshot.ts`、`dom.ts` 管 Chrome 连接和控件快照，`native.ts` 通过 agent-browser 执行浏览器命令，`front.ts` 管理前台选择。
- core 的 `control.ts` 管理暂停和接管的执行租约，`policy.ts` 含页面状态、控件和支付类操作的判定，`config.ts` 读宿主 `config.json`。
- `packages/dsh/cordis.patch.yml` 定义 `browser` 预设和 spawn 型 `browser` 工具。`plugin.ts` 注册六个浏览器工具、`paBrowser` 服务、实时模型选择和内容检查/审批接入，`preset.ts` 把预设内的工具限制为这六个。`packages/dsh/bin/` 生成和运行显示器（TigerVNC）、Chrome、noVNC 三个 systemd 用户服务。

## 关键流程

1. 主 PA 用 DSH 的 spawn 工具启动 `browser` 预设。子助理得到显式任务描述，然后用 `browser_open` 和 `browser_read` 识别目标。阅读以可访问树、页面内容和稳定程度有限的控件引用为主，可按关键词或偏移读取。
2. `browser_do` 接受一组 `Step`，按序操作并对当前窗口、页面和控件做检查。检测到支付操作或需要凭证等情况时停止相关步骤。已经写出且结果不明的操作应先回站点查结果。
3. 识别出登录或表单提交，且 pa-policy 的 `browserLogin` 或 `submitForm` 开关启用时，插件通过 DSH 请求批准；没有加载 pa-policy 时一律询问。等待时释放步骤执行占用，之后重新进入执行。拒绝或等待期间发生接管时停止原步骤；发生接管时工具会要求先重读页面。
4. `browser_handoff` 返回任务卡点及查看入口。主 PA 请求用户在网页或 noVNC 接手。pa-ui 的网页代理默认只读；接管时等当前步骤到达边界、释放租约后才放行用户输入。交还后主 PA 可用 `send_message` 叫回原来的子助理，先重读当前页面再决定下一步。
5. 子助理通过 DSH 回主 PA。用户登录资料由 Chrome 维持，空闲任务窗口按配置回收。在同一账号上并行执行多个写操作可能互相干扰，应按任务拆分读与写。

[接管和审批时序](../flows.md#流程三浏览器事务接管与审批)

## 对外接口

- `paBrowser.status(): Promise<BrowserStatus>` 给网页查询是否在运行、当前网址和标题、步数、是否等待、暂停或接管；查看地址由 `paBrowser.viewUrl: string` 提供。
- `paBrowser.control(action: "pause" | "resume" | "takeOver" | "handBack")` 返回暂停和接管结果。
- `browser_open({ url, newWindow? })`、`browser_read({ find?, limit?, from? })`、`browser_do({ steps })`、`browser_window({ action, id? })`、`browser_handoff({ reason })`、`browser_screenshot({})`。
- 工具返回的网页文字在 `paPolicy` 存在时经 `paPolicy.inspect` 检查，来源标签为 `im-inbound`。表单和登录前问 `paPolicy.needsApproval` 要不要审批，审批本身调用 DSH `approval.request`。[工具实现](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-browser/packages/dsh/src/plugin.ts)

## 配置

插件读 `dataDir`（默认 `$PA_DATA_DIR/pa-browser`）、`direct`（默认 false）、`idleHours`、`model`。`direct` 允许普通会话直接获得工具，仍受该会话工具配置约束；`idleHours` 默认 24，0 关闭回收；`model` 可即时改。宿主 `config.json` 配显示号、窗口尺寸、`rfbPort`、`viewPort`、`cdpPort`（默认 47831）、Chrome/Xtigervnc/websockify 可执行程序、`novncDir`、`viewUrl`、`askFirst`（点击前要先问用户的按钮关键词，付款规则始终生效）、`chromeArgs`。宿主与插件的数据目录须对应。[宿主配置](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-browser/README.md#配置)

## 数据与持久化

数据目录（pa-app 装配下为 `run/data/pa-browser/`）下的 `profile/` 保存 Chrome 用户资料，`windows.json` 保存任务到窗口的映射，`blocked.jsonl` 记录拦截，`shots/` 存工具截图。Chrome 用户目录包含登录会话，不能随源码提交。窗口状态依赖运行中的 Chrome，恢复任务时要重新确认窗口和页面。

运行中的 Chrome 仍可通过已打开的文件写入被改名的旧目录。若部署时会轮换整个程序目录，把浏览器数据放在版本目录外，保留 `run/data/pa-browser` 到该目录的符号链接。安装服务时会解析这个链接，准备、启动和停止命令都使用它指向的真实路径。

首次迁移前确认没有进行中的网页操作，正常停止 `pa-browser-chrome.service`，确认 Chrome 已退出后再移动资料、建立链接并运行 `bin/pa browser`。后续更新只替换程序文件，单独备份符号链接指向的实际目录。

## 测试

`npm test`、`npm run typecheck`。core 测试覆盖网址检查、空闲回收、支付与页面状态判定、弹窗、凭证输入、读页和控件定位、接管与交还；DSH 测试覆盖工具注册、`paPolicy` 接入、预设工具范围和 systemd 服务文件。有界面 Chrome 的集成用例需设 `PA_BROWSER_IT=1` 才运行。真实站点的登录、跨窗口行为和用户接管仍需手动验证。[集成用例](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-browser/packages/core/test/browser.integration.test.ts)

## 演进与扩展空间

基于常驻 Chrome 与独立任务窗口，大多数标准网页均可流畅读取与操作；遇到画布、自定义控件、登录验证或支付环节时，可通过 `browser_handoff` 无缝交由用户亲自接管并交还续跑。后续演进方向包括持续网页盯梢、常用站点适配器沉淀与桌面扩展桥接。[设计原稿](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-browser/DESIGN.md)
