# PA-Mobile 作为边缘节点

跨设备会话、全业务 P2P 切换、文件传输和第三方应用接入见[统一通信 Hub 规格](communication-hub.md)和[当前实施与验收记录](hub-rollout.md)。

> **分期设计**。主机已接入的手机聊天和观测分别见[委派入口](../delegation.md#入口和派工)与[感知分流](../flows.md#流程一新邮件如何出现)。下面的设备与扩展条目包含规划目标。

2026-12-13 一期实施规格。以下条目描述验收目标，开发和真机验证进度分别记录。

手机同时承担交互、感知和设备网关。蓝牙眼镜、ESP32 等设备连接手机即可，由手机汇总后经 pa-remote 与主机通信。节点提供计算与存储，设备提供数据，Connector 描述可用能力。手机本身也可以是设备。

## 在手机上执行

Sense Runtime 放在 pa-mobile 仓库 Android 原生层，独立于 Flutter 界面。PA 下发采集逻辑，手机按用户授权在本地执行，采样频率和上传频率分开。脚本引擎候选为 QuickJS。

- `observe` 按需读取当前状态。首批目标包括当前通知、手机状态、GPS 和硬件传感器。
- `watch` 采用 Home Assistant 的触发、条件、动作模型。定时是触发类型。例如每 15 分钟检查位置，距离上次上报点超过 500 米才上传。
- 本地动作、上报状态和唤醒 PA 相互独立。只有显式唤醒或已有订阅命中才交给 pa-agentmsg 唤醒；语义订阅留待后续。

## 数据与权限

pa-sense 维护带时间的状态和变化摘要，供心跳读取，明细按需查询。观察事实与模型推断分开。手机持久化任务和必要状态，断网期间继续判断，重连后补传仍有效的结果。用户可检查、停用任务和撤销授权。

先接手机内置能力，保留 BLE 设备扩展口。实现前确认 Android 后台调度、电量预算、数据保留期限和脚本资源限制。

## 1A 程序与存储

Android 独立 Gradle 模块。PA 在授权能力内编写异步 JavaScript，支持多文件、公共函数库和程序调用。程序带 ID、入口、版本、权限声明和启用状态。支持部署、列出、读源码、运行、启停、查看日志、回滚和删除。更新失败保留可用版本。

程序长期保存，按事件加载，执行结束释放资源。提供键值存储、Runtime 专属目录内的文件与目录、SQLite 数据库、受授权的 HTTP(S) 请求。系统文件、配对凭证和其他应用私有数据不属于程序空间。限制执行时间、内存、网络响应和日志容量。取消或撤权后停止后续读写。

## 1B 实体、事件与服务

每个实体提供标识、状态、属性、观测时间、来源和可用性。区分系统事件、采样变化和程序推断。按硬件、系统版本与授权动态列举。不可用、过期或权限不足时明确报告原因。

| 类型 | 一期能力 |
| --- | --- |
| 系统 | 电量、温度、健康、充电方式、屏幕、锁屏、网络、Wi-Fi、蓝牙、各通道音量、输出设备、勿扰、存储、时区 |
| 活动 | 当前可见通知及新增、更新、移除，前台应用、应用用时、屏幕时间、步数、定位及精度、速度、海拔、活动识别 |
| 传感器 | 动态发现，单读与限时连续采样。包括加速度、陀螺仪、重力、磁场、光照、距离、气压、旋转向量及可用的温湿度计 |
| 事件 | 系统和活动变化，运行时启动、连接和断开，程序可发出自定义事件、写入 derived 虚拟实体 |
| 执行 | 发布和移除通知、振动、音频、本地 TTS、音量、亮度、手电筒、打开应用或链接、媒体控制、勿扰 |

Android 宿主核验每次调用的实际授权。系统禁止后台操作时返回原因，用户可在前台完成。摄像头、持续录音、短信、直接拨号、通用 UI 自动化、任意 npm 安装和跨平台移植不在一期范围。

## 1C 自动化

触发支持指定时刻、间隔、状态变化、数值越界、事件、启动与手动运行，状态支持 from、to、for。条件支持状态、数值、时间窗口、与或非和 JS。可顺序执行 service.call、script.run、sense.report、agent.wake、event.emit、state.set、delay。并发模式为 single、restart、queued、parallel。

示例为本地监听通知，按应用和关键词过滤，匹配后只上报必要字段并附订阅 ID。运行时恢复任务时按原定时刻和有效期处理，避免重复触发一次性动作。低频任务允许系统调度延迟，连续采集需符合前台服务约束。

## 1D 传输与外网

手机端的[同步协议](https://github.com/Tobi1chi/pa-mobile/blob/main/docs/edge-sync.md)定义命令、状态、回执与重连处理。

复用已配对的 pa-remote 设备身份和加密通道。节点声明能力，宿主下发有唯一 ID 和期限的命令，手机回传执行结果与错误。离线时在本地继续执行，重连按 ID 去重、确认和清理，过期动作不得补执行。保留旧手机采集入口。公网走 Cloudflare Worker 中继，局域网保持直连；不暴露 DSH 管理端口。公网验收分别检查未授权拒绝、跨网配对和已配对消息往返，媒体另验。

## 1E 主机协作

PA 使用 node、observe、service、script 和扩展后的 watch 五个入口。支持发现能力、查询当前值与历史、限时采样、调用服务、管理程序和自动化。单节点任务贴近数据执行，跨节点由主机协调。保留已有定时、Topic 和结构化 watch。在手机上过滤和去重通知的写法见 pa-remote 附带的 `phone-rules` 技能，主 PA 用 `pa guide` 读取。pa-sense 为心跳提供当前状态与变化摘要，保留按需查明细的能力。原始通知等外部内容作为数据处理。

## 1F 手机管理和验收

Flutter 提供节点与同步状态、实体详情与历史、自动化启停和记录、程序源码与版本、手动运行及日志、分项读写授权与全局暂停。用户亲自授予 Android 权限。

| 场景 | 通过条件 |
| --- | --- |
| 日常心跳 | 连续空闲十分钟后得到带时间的状态摘要，未变化的数据不重复发送 |
| 快递通知 | 无关通知留在手机，命中后仅唤醒一次 |
| 出行 | PA 部署程序，按位移阈值选择性上报，重连后无重复 |
| 断网提醒 | 已部署任务在手机离线时振动并本地朗读，暂停后不再触发 |
| 自主扩展 | PA 从原始样本生成带来源的虚拟实体，再创建订阅并验证触发 |

## 主机调用示例

主 PA 先用 `node` 查询已同步的设备。多台设备同时存在时传入具体 ID。以下参数在两个合成配对的本地 HTTP 联调中已验证，`p1` 是示例设备。手机端的传感器、服务和权限仍取决于实际设备。

```js
node({action:"list"})
node({action:"capabilities", node:"p1"})
observe({node:"p1", action:"read", entity:"phone.battery"})
observe({node:"p1", action:"read", entity:"phone.live_activities"})
service({node:"p1", name:"phone.vibrate", params:{pattern:[0,100]}})
script({node:"p1", action:"deploy", id:"probe", code:"export async function main(){return 42}"})
watch({node:"p1", action:"deploy", id:"power", permissions:["phone.battery","wake"],
  automation:{trigger:{type:"numeric_state",entity:"phone.battery",below:20},
    actions:[{type:"agent.wake",reason:"电量偏低"}]}})
node({node:"p1", action:"result", commandId:"替换为下发时得到的编号"})
```

主机命令有效期 60 秒。最近 90 秒内有同步的手机，工具最多等待 24 秒。其余情况立即返回排队状态。只有收到手机回执才返回 completed 或 failed。pending 时继续查询原编号，expired_or_unknown 时先核实设备状态，避免重复触发。重连沿用原命令 ID。配对撤销或令牌轮换时清理原设备的命令、回执和本地感知记录。

通过 `mobile-edge` 来源查询上报明细。主机每小时有同步时清理超过七天的观测和到期超过一天的命令。心跳附最近 12 个实体的时间与引用，超过 30 分钟的状态标为过期。手机每约 20 分钟续报相同状态时，`data.freshnessOnly` 只推进对应实体的最后观测时间，保留原始变化时间和内容，不触发订阅。普通上报只在命中订阅时唤醒；显式 wake 的补发窗口为十分钟。授权撤销前已执行成功的命令可返回 `ok: true, redacted: true`，表示已完成且不含返回值。

`phone.live_activities` 是手机当前的行程与实时卡片，包括打车、车票、航班和导航。未过期时，心跳附带其可见文字，完整字段按引用读取。手机没有及时应答时，读取结果附带 `last`，内含最近一次上报的引用、时间、是否过期和内容，状态仍为 pending 或 failed。它是独立实体，不会命中只订阅 `phone.notifications` 的 Watch。

## 主机排障

在部署根目录用 Node 运行只读查询，`--data-dir` 指向 PA 数据目录。默认看过去 48 小时，各类明细最多返回 20 条。可按需调到 336 小时、500 条。

```sh
node modules/pa-remote/bin/pa-mobile-status.ts --data-dir run/data --hours 48 --limit 20
```

诊断从共享的 `pa-imgateway/app/app.sqlite` 读取。旧库缺少相应表时返回 null。输出使用设备序号，不读取配对密钥、命令参数、返回正文、通知正文或聊天正文。成功握手和重连分别触发连接记录维护，常规同步时按小时检查传输与命令诊断的清理期限，保留窗口为 14 天。撤销配对或轮换令牌会清理关联历史。

| 现象 | 排查方法 |
|---|---|
| 不知道是否升级 | 看 `latestClient` 的 runtime、version、build 与 path。旧客户端未声明时为 null。 |
| 手机一直离线 | 先查 `connections`。openedAt 是认证时刻，lastIn 在线时最多每分钟更新一次，关闭时写入最后收到帧的时间。host_stop 为服务正常停止，host_restart 为重启时发现未闭合的连接，此时 endedAt 是发现时刻。未收到 hello 时没有已认证设备，网关仅写固定警告。 |
| 分不清停进程还是断网 | 查 `phoneEvents`，对照系统退出原因、服务/Worker 启动、退避、LAN 与 relay 失败、网络恢复。手机本地最近 64 条在下次握手补传，离线期间主机无法直接获知进程状态。 |
| 感知晚到 | 查 `transfers`。sampledAt → queuedAt → sentAt 是手机采样、排队和发送。receivedAt → forwardedAt 是主机收到到交给 pa-sense。转发成功不等于 PA 已开口。分位数只统计 forwarded，重试沿用首次收到的批次计时。跨机时差会影响 sendToHost 和 sampleToHost，负值保留供诊断。 |
| 命令等不到回执 | 查 `commands`。createdAt、offeredAt、acknowledgedAt、receiptAt 使用主机时钟。receivedAt、startedAt、finishedAt 使用手机时钟。offers 是主机装入同步响应的次数。提前领取确认和最终回执独立，前者丢失时以最终回执补足手机时钟。 |

超过命令期限后，`expired_not_offered` 表示主机未下发，`expired_unconfirmed` 表示已下发但没有手机领取证据，`missing_receipt` 表示已领取但未收到最终结果，`expired_on_device` 表示手机明确拒绝执行过期命令。迟到的最终回执会更新状态并标记 late。遇到 unknown 或缺少最终回执时先查实际设备状态，避免重复动作。旧命令参数和实际结果的清理期限保持不变。

部署先更新主机的 pa-imgateway/app 与 pa-remote，再更新手机。新版网关将等待 hello 超时和暂时读不到助手信息映射为 1013。旧网关可能发送 4401，导致手机误清配对。
