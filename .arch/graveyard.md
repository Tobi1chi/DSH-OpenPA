<!-- arch-grower：本文件由 .arch/records.json 生成，请勿手改；用 arch verify / open / rescope / legacy 等命令维护 -->
# 废弃分支与踩坑记录 (Graveyard)

- ❌ [节点 core_transform / 自建 router 工具循环与 @pa/app 运行器] 废弃原因：DSH agent loop 已覆盖工具循环、历史、运行时快照与缓存友好的提示组装；自建会导致两套行为分叉，缓存命中近 0
  - GY-01 · 2026-11-28
- ❌ [节点 core_transform / 自建 OpenAI 兼容 fetch 客户端与重试] 废弃原因：llm-pi-ai providers + dsh-llm-retry 已覆盖
  - GY-02 · 2026-11-28
- ❌ [节点 core_transform / @pa/* v1 单体 pnpm 工作区（packages/）] 废弃原因：一次性集成九个包，联调问题多且难定位；改为按模块独立仓库逐个交付，v1 只留作参考
  - GY-03 · 2026-11-28
- ❌ [节点 action_tools / Stagehand v3 作为浏览器主控] 废弃原因：强制内置独立 LLM 循环，形成双层 agent，且可能把页面 DOM 绕过 privacy 端点发给模型
  - GY-04 · 2026-11-28
- ❌ [节点 action_tools / 自建 bash/bash_external 与 BashGuard 启发式] 废弃原因：dsh-tool-bash + dsh-bash-sandbox + dsh-sandbox-local 提供真正的文件隔离与升权流程
  - GY-05 · 2026-11-28
- ❌ [节点 final_output / 自建本地 Web 聊天页与 CLI 适配器] 废弃原因：DSH Web App 已提供会话、审批与定时任务界面
  - GY-06 · 2026-11-28
- ❌ [节点 proactive_triggers / 自建提醒/跟进 SQLite 调度] 废弃原因：dsh-schedule 提供宿主级持久化与跨会话投递
  - GY-07 · 2026-11-28
- ❌ [节点 effect_policy / 会话外异步审批（deny + PENDING，12 小时）] 废弃原因：改为 DSH 审批钩子轮内等待（用户 2026-11-25 选择），少维护一条路径
  - GY-08 · 2026-11-28
- ❌ [节点 pa_memory_store / Kuzu 图库 / Orama 全内存索引] 废弃原因：kuzu 已于 2025.10 归档停更（分支 Ladybug 默认吃 80% 内存易 OOM）；Orama 全内存，V8 堆易膨胀
  - GY-09 · 2026-11-28
- ❌ [节点 pa_memory_store / sqlite-vec 原生扩展] 废弃原因：原生扩展增加跨平台加载与沙箱风险；float32 BLOB 向量在 5k 事实规模测试下够用
  - GY-10 · 2026-11-28
- ❌ [节点 pa_memory_dreaming / dsh-schedule 或插件内 croner 触发夜间 Dreaming] 废弃原因：dsh-schedule 面向会话内提醒，不适合跨会话离线任务；插件常驻调度与会话耦合。改为独立 CLI pa-mem-dream + 外部定时器，可按 store 单独重跑
  - GY-11 · 2026-11-28
- ❌ [节点 final_output / 所有主动消息统一先过注意力预算（10 分钟合并、每小时 6 条、23:00–08:00 只积压），以及在其前面加“立刻/合适时/摘要”三档紧急度判断] 废弃原因：用户决定 2026-11-29：重要的事用户会提前交代，不应再判断一遍；注意力筛选只该用于自动收集或推测的信息
  - GY-12 · 2026-11-29
