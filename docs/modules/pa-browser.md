# pa-browser

## 定位

pa-browser 给主 PA 增加可以并行的网页事务。每次 `browser` 调用由 DSH 启动后台子助理。它使用 Linux 主机上的普通 Chrome，能读取页面、按步骤操作，在验证码、密码、付款或页面异常时把控制交给用户。

## 设计思路

常驻 Chrome 保留经用户登录的站点会话，任务用独立窗口减少工作互相覆盖。工具保持与 DSH 模型、生命周期和审批统一。早期考虑过带独立模型循环的 Stagehand，另一个循环会使上下文、模型路径和接管边界分叉，因此采用普通 Chrome、CDP 和 DSH 预设。无桌面主机用虚拟显示和 noVNC 提供人能看到、能接管的同一会话。[架构取舍](../../.arch/graveyard.md)

## 内部结构

- `packages/core/src/index.ts` 实现 `Browser`、`Session`、`Step`。任务根据会话 ID 选择 Chrome 窗口和当前目标，顺序执行步骤。
- core 的 `cdp.ts`、`snapshot.ts`、`dom.ts` 管 Chrome 连接和控件快照，`native.ts` 通过 agent-browser 执行浏览器命令，`front.ts` 管理前台选择。
- core 的 `control.ts` 管理暂停和接管的执行租约，`policy.ts` 含页面状态、控件和支付类操作的判定。
- `packages/dsh/src/plugin.ts`、`preset.ts` 注册 DSH 工具、浏览器预设、实时模型选择和内容/审批接入。`packages/dsh/bin/` 生成和运行 Chrome、TigerVNC、noVNC 的用户服务。

## 关键流程

1. 主 PA 用 DSH 的 spawn 工具启动 `browser` 预设。子助理得到显式任务描述，然后用 `browser_open` 和 `browser_read` 识别目标。阅读以可访问树、页面内容和稳定程度有限的控件引用为主，可按关键词或偏移读取。
2. `browser_do` 接受一组 `Step`，按序操作并对当前窗口、页面和控件做检查。检测到支付操作或需要凭证等情况时停止相关步骤。已经写出且结果不明的操作应先回站点查结果。
3. 识别出登录或表单提交且网关规则启用时，插件通过 DSH 请求批准。等待时释放步骤执行占用，之后重新进入执行。拒绝或等待期间发生接管时停止原步骤；发生接管时工具会要求先重读页面。
4. `browser_handoff` 返回任务卡点及查看入口。主 PA 请求用户在网页或 noVNC 接手。Web 代理默认只读，接管模式等待持有的步骤租约退出后放行用户输入。交还后可调用 `send_message` 让原子助理重读当前页面，再决定下一步。
5. 子助理通过 DSH 回主 PA。用户登录资料由 Chrome 维持，空闲任务窗口按配置回收。在同一账号上并行执行多个写操作可能互相干扰，应按任务拆分读与写。

[接管和审批时序](../architecture.md#流程三浏览器事务接管与审批)

## 对外接口

- `paBrowser.status(): Promise<BrowserStatus>` 给网页查询是否在运行、当前任务、是否等待/接管，查看地址通过单独的 `paBrowser.viewUrl: string` 提供。
- `paBrowser.control(action: "pause" | "resume" | "takeOver" | "handBack")` 返回暂停和接管结果。
- `browser_open({ url, newWindow? })`、`browser_read({ find?, limit?, from? })`、`browser_do({ steps })`、`browser_window({ action, id? })`、`browser_handoff({ reason })`、`browser_screenshot({})`。
- 适配层在正文路径使用 `paPolicy.inspect`，当前调用用 `im-inbound` 来源标签。表单和登录分别问 `paImGateway.requiresApproval`，真正的审批调用 DSH `approval.request`。[工具实现](https://github.com/Tobi1chi/pa-browser/blob/main/packages/dsh/src/plugin.ts)

## 配置

插件读 `dataDir`、`direct`、`idleHours`、`model`。`direct` 允许普通会话直接获得工具，仍受该会话工具配置约束；`idleHours` 默认 24，0 关闭回收；`model` 可即时改。宿主 `config.json` 配显示、尺寸、`rfbPort`、`viewPort`、`cdpPort`、Chrome/VNC 可执行程序、`novncDir`、`viewUrl`、`askFirst`、`chromeArgs`。宿主与插件的数据目录须对应。[宿主配置](https://github.com/Tobi1chi/pa-browser/blob/main/README.md#配置)

## 数据与持久化

默认 `run/data/pa-browser/` 下的 `profile/` 保存 Chrome 用户资料，`windows.json` 保存任务到窗口的映射，`blocked.jsonl` 记录拦截，`shots/` 存工具截图。Chrome 用户目录包含登录会话，不能随源码提交。窗口状态依赖运行中的 Chrome，恢复任务时要重新确认窗口和页面。

## 测试

`npm test`、`npm run typecheck`。仓库有策略判断、宿主配置、插件审批和 Chrome 集成用例。真实 Chrome 场景还需验证站点登录、跨窗口行为和用户接管。[集成用例](https://github.com/Tobi1chi/pa-browser/blob/main/packages/core/test/browser.integration.test.ts)

## 已知限制与计划

可读性取决于页面的结构。画布、闭合 Shadow DOM 和缺少名称的控件可能要接手。支付识别覆盖内置规则可见的情形，付款仍由人做。跨网站的登录、认证和恢复由平台决定。独立网页监视、自动积累站点适配器和 Mac 桥属于早期方案或扩展方向，当前发行未接入。[设计原稿](https://github.com/Tobi1chi/pa-browser/blob/main/DESIGN.md)
