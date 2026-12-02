# pa-policy

## 定位

pa-policy 在外部资料进入模型前提供清洗、来源包裹、风险判断和审计。它接管发行版的网页读取边界，并给邮件、消息和浏览器等生产者一个通用检查接口。真正写入、提交和外发的授权由各工具及 DSH 审批负责。

## 设计思路

网页与邮件既含用户需要的原文，也可能含伪装成指令的文字、隐藏内容或不可靠链接。将展示文本、产生的发现和处置过程分开，可让来源模块保留原文，模型只看到运行时允许交付的版本。不同用户的自动化范围不同，强度用预设和覆盖项表达。默认选择本地规则与标记，在需要时才启用额外模型信号。早期把所有外部行为塞给 Shell 启发式审批的思路会重复 DSH 沙箱和审批，该部分复用宿主。[入口策略决策](../../.arch/ground_truth.md#作用域--ingest_guard-effect_policy) · [废弃方案](../../.arch/graveyard.md)

## 内部结构

| 包与文件 | 职责 |
| --- | --- |
| `packages/core/src/config.ts`、`types.ts` | `Policy`、`IngestMeta`、`Finding`、`IngestResult` 与判定预设。 |
| core 的 `prepare-ingest.ts`、`sanitize.ts`、`rules.ts` | 渲染/清洗资料，记录本地发现及可用的文本范围。 |
| core 的 `ingest.ts`、`combine.ts`、`audit.ts` | 运行检查管线、合并信号、按阈值处置、写审计。 |
| core 的 `url-policy.ts` | 判断 URL 语法、来源与私网等限制。 |
| `packages/providers` | HTML 转换、可选 Decisions reviewer 和离线/模型评测入口。 |
| `packages/dsh/src/plugin.ts` | 注册 `pa_read`、工具前/后处理、会话 URL 记录和 `paPolicy` 服务。 |

## 关键流程

```mermaid
flowchart LR
  Source["网页、搜索与其他已接入文本"] --> Prepare["渲染与清洗"]
  Prepare --> Local["本地规则"]
  Prepare --> Model["可选检测器或 reviewer"]
  Local --> Decide["合并信号并处置"]
  Model --> Decide
  Decide --> Output["交给模型的文本或隔离提示"]
  Decide --> Audit["审计和可选隔离原文"]
```

1. 发行模块 patch 关闭 DSH 的原 `web_fetch`，保留搜索 provider 与 `web_search`。`pa_read` 对请求和最终地址做适用的校验，再处理响应。对 `web_search` 用后置钩子检查结果，并记录会话已见过的可用链接。
2. 生产者传入原文与 `IngestMeta`，含来源、内容类型、可选 URL 和会话。先按来源和预设决定是否渲染 HTML、清洗隐藏内容、启用规则和包装。规则产生发现、分数和可用文本范围。
3. 可选 provider 为本地发现补充判断。reviewer 可按配置检查全部或部分材料，另看裁剪过的清洗移除内容。`reviewer-decides` 与 `any` 决定如何组合信号。reviewer 缺失或报错时，管线记录状况并可依赖本地发现。
4. 根据发现和阈值返回原定清洗结果、打标、遮盖或隔离后的内容。隔离状态保留必要的摘要信息，原始文本只落到隔离目录。生产者应把 `result.content` 交给模型。
5. 需要时启用会话来源追踪。严格预设可对相关的新地址与疑似网络 Shell 命令发起审批；地址是否可连接仍受选定 web provider 和宿主环境控制。

## 对外接口

- `ctx.paPolicy.inspect(content: string, meta: IngestMeta): Promise<IngestResult>`。结果含 `content`、`verdict`、`score`、`findings`、`sha256` 与 `untrustedReturned`。
- Core：`createIngestGate(config, { model?, llm?, renderHtml? })` 返回 `inspect`、`policy`、`recordOutcome`。适配登记的 provider 钩子可用 `detect(text, context)` 或 `review(text, context)`。
- DSH：`pa_read({ url, purpose? })`，以及对 `web_search` 的后置检查。其他生产者显式调用 `inspect`，传实际会话 ID 才能关联会话状态。[现行适配](https://github.com/Tobi1chi/pa-policy/blob/main/packages/dsh/src/plugin.ts)

## 配置

`level` 或 `PA_POLICY_LEVEL` 选择 `off / relaxed / standard / strict`，默认 `relaxed`。可单独设 `sources`、`sanitizeHidden`、`wrapUntrusted`、`detector`、`combine`、`llmReview`、`llmReviewSources`、`llmThreshold`、`onFlag`、`quarantineScore`。网址与会话行为由 `blockPrivateNetwork`、`urlProvenance`、`urlParamThreshold`、`trustedDomains`、`taint` 控制。默认来源集包括 web、search、watch、browser、im-inbound，是否产生事件取决于发起方。可选 Decisions reviewer 使用 `OPENAI_API_KEY`，端点可用 `PA_OPENAI_BASE_URL` 指定。

## 数据与持久化

默认在 `run/data/pa-policy/`，可用 `auditDir` 或 `PA_POLICY_AUDIT_DIR` 覆盖。每个档位写 `audit.jsonl`，含来源、检测摘要、结果和原文摘要值；URL 审计去掉认证字段、查询和片段。隔离可在 `quarantine/` 保存原文，按私有资料管理。已知地址与受污染标记是适配层的运行状态。

## 测试

`npm test`、`npm run typecheck`。core 测清洗、规则、URL 配置、判定与审计；DSH 测钩子、搜索和审批；provider 测试评审结果。度量检测效果时用 [pa-policy-eval](pa-policy-eval.md) 的独立划分，开发和留出验证分开。

## 已知限制与计划

防护覆盖已接入的工具文本与来源，其他模型入口需要自己的接入点。私网判断以静态地址/主机名和最终 URL 为主，DNS、连接时地址判定与重定向受 DSH provider 影响。规则与可选判断器都有误报和漏报，`taint` 仅覆盖常见网络命令。运行结果还需要结合使用场景和独立样本验证。[策略说明](https://github.com/Tobi1chi/pa-policy/blob/main/README.md)
