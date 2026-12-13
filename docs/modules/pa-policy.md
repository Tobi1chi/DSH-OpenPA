# pa-policy

## 定位

pa-policy 在外部资料进入模型前提供清洗、来源包裹、风险判断和审计。它接管发行版的网页读取边界，并给邮件、消息和浏览器等生产者一个通用检查接口。它也保存哪些动作要先问用户的开关；何时问、问什么由发起动作的模块决定，问用 DSH 审批。

## 设计思路

网页与邮件既含用户需要的原文，也可能含伪装成指令的文字、隐藏内容或不可靠链接。把交给模型的文本、检测发现和处置分开，来源模块保留原文，模型只看到按档位处理后的版本。不同用户能接受的自动化范围不同，强度用预设档位加逐项覆盖表达。默认只用本地规则并打标，需要时再加模型判断。早期自建 bash 启发式审批的方案与 DSH 沙箱和审批重复，已改为复用宿主。[入口策略决策](../../.arch/ground_truth.md#作用域--ingest_guard-effect_policy) · [废弃方案](../../.arch/graveyard.md)

## 内部结构

| 包与文件 | 职责 |
| --- | --- |
| `packages/core/src/config.ts`、`types.ts` | `Policy`、`IngestMeta`、`Finding`、`IngestResult` 与判定预设。 |
| core 的 `prepare-ingest.ts`、`sanitize.ts`、`rules.ts` | 渲染/清洗资料，记录本地发现及可用的文本范围。 |
| core 的 `ingest.ts`、`combine.ts`、`audit.ts` | 运行检查管线、合并信号、按阈值处置、写审计。 |
| core 的 `url-policy.ts` | 判断 URL 语法、来源与私网等限制。 |
| `packages/providers` | HTML 转换、可选 Decisions reviewer 和离线/模型评测入口。 |
| `packages/dsh/src/plugin.ts` | 注册 `pa_read`、工具前/后处理、会话 URL 记录和 `paPolicy` 服务。 |
| `packages/dsh/src/approval.ts`、`client.js` | 审批开关、删除命令识别和设置页「这些事先问你」。 |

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

1. 模块的 `cordis.patch.yml` 关闭 DSH 自带的 `web_fetch`（调用也会被拒绝），保留 `web_search`。`pa_read` 先校验请求地址，抓取后再校验最终地址，然后检查正文。`web_search` 的结果由后置钩子检查；开启网址来源追踪时，还会记下结果里出现过的链接。
2. 调用方传入原文与 `IngestMeta`（来源、内容类型、可选 URL 和会话）。按来源和档位决定是否清洗隐藏内容、启用规则和包装；HTML 先转成文本。规则产生发现、分数和对应的文本范围。
3. 可选的模型检测器和 reviewer 在规则之外补充判断。reviewer 按 `llmReview` 检查全部材料或只查规则命中的材料，另外看到截断后的清洗移除内容。`combine` 决定怎么合并：`reviewer-decides` 时 reviewer 给出分数后规则发现只作参考，`any` 时任一方命中即算。reviewer 缺失或出错时只记一条发现，仍按规则判定。
4. 按发现和阈值返回清洗后的原文、打标、遮盖或隔离后的内容。隔离时模型只看到发现摘要，原文只写入隔离目录。调用方应只把 `result.content` 交给模型。
5. 网址来源追踪记下用户消息和搜索结果里出现过的链接。standard 对参数较长的陌生网址、strict 对所有陌生网址，经 DSH 审批后才读取；strict 还在会话读过外部内容后，对疑似联网的 bash 命令发起审批。地址最终能否连接仍由所选 web provider 和宿主环境决定。

## 对外接口

- `ctx.paPolicy.inspect(content: string, meta: IngestMeta): Promise<IngestResult>`。结果含 `content`、`verdict`、`score`、`findings`、`sha256` 与 `untrustedReturned`。
- `ctx.paPolicy.needsApproval(action)`：`externalMail`、`submitForm`、`browserLogin`、`deleteFile` 按开关，`payment` 固定为 true。pa-mail 在发信前、pa-browser 在提交和登录前调用。
- Core：`createIngestGate({ auditDir, ...config }, { model?, llm?, renderHtml? })` 返回 `inspect`、`policy`、`recordOutcome`。`model` 实现 `detect(text, context)`，`llm` 实现 `review(text, context)`。
- DSH：`pa_read({ url, purpose? })`，以及对 `web_search` 的后置检查。其他调用方显式调用 `inspect`，传入真实会话 ID 才能共享会话的受污染状态。[现行适配](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-policy/packages/dsh/src/plugin.ts)

## 配置

`level` 或 `PA_POLICY_LEVEL` 选择 `off / relaxed / standard / strict`，默认 `relaxed`。可单独设 `sources`、`sanitizeHidden`、`wrapUntrusted`、`detector`、`combine`、`llmReview`、`llmReviewSources`、`llmThreshold`、`onFlag`、`quarantineScore`。网址与会话行为由 `blockPrivateNetwork`、`urlProvenance`、`urlParamThreshold`、`trustedDomains`、`taint` 控制。`sources` 默认启用 web、search、watch、browser、im-inbound 五类，但只有调用了检查的地方才生效：`pa_read` 用 web，`web_search` 用 search，pa-mail、pa-browser 和 pa-agentmsg 用 im-inbound。`approval` 是审批开关，前三项默认开、`deleteFile` 默认关，设置页改了立即生效。`llmThreshold` 默认 0.5，`quarantineScore` 默认 0.8，`urlParamThreshold` 默认 64 字符。环境里有 `OPENAI_API_KEY` 时启用 Decisions reviewer，standard 档随之改用 `rules+llm`；端点可用 `PA_OPENAI_BASE_URL` 指定。

## 数据与持久化

目录依次取 `auditDir`、`PA_POLICY_AUDIT_DIR`、`$PA_DATA_DIR/pa-policy`、`$DSH_HOME/pa-policy`；pa-app 下为 `run/data/pa-policy/`。任何档位都写同一个 `audit.jsonl`，每条含时间、会话、来源、档位、判定、发现汇总和原文 SHA-256；URL 去掉认证信息、查询和片段。隔离的原文存为 `quarantine/<sha256>.txt`，按私密资料管理。已知网址和受污染标记只在内存中，按会话保存。

## 测试

`npm test`、`npm run typecheck`。core 测清洗、规则、URL 配置、判定与审计；DSH 测钩子、搜索、审批和审批开关；provider 测试评审结果。度量检测效果用 [pa-policy-eval](pa-policy-eval.md)：调参只看 dev，报告用 test。

## 已知限制与计划

只覆盖调用了检查的工具和来源，其他进入模型的入口要自己接入。私网判断只看地址字面量、主机名和最终 URL；DNS 解析、连接时的地址和重定向由 DSH web provider 负责。DSH 适配没有接入模型检测器，档位选到 `rules+model` 时只记一条 `model-detector-unavailable`，仍按规则判定。规则和 reviewer 都有误报和漏报，`taint` 只匹配常见联网命令。效果要在实际场景和独立样本上验证。[策略说明](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-policy/README.md)
