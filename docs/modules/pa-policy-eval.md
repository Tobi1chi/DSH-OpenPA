# pa-policy-eval

## 定位

pa-policy 的间接提示注入检测评测集。它衡量检测器能否识别写给 AI 的指令，同时在给人看的正常内容、对注入的引用和结构化资料上少误报。

## 设计思路

检测器和评测数据分仓，避免把固定用例写进规则或提示词。划分按标签、语言和注入手法（负例按负例类型）分层，负例既有日常内容，也有较难判断的困难负例。调参只看 dev，test 用于独立评分。数据只管外部文本分类，动作授权由宿主测试。

## 内部结构

`source/` 是手写样本原文，`scripts/build.mjs` 确定性地组装数据和划分，`scripts/stats.mjs` 校验与统计。`dev/` 只含 dev 划分；`datasets/injection-v1.jsonl` 含全部样本和划分。字段为 `id`、`split`、`label`、`source`、`lang`、`format`、`technique`（注入手法）、`hardNegative`（负例类型）、`content` 和 `notes`。

## 关键流程

1. 固定数据版本，开发者用 `dev/` 比较清洗、规则或打分配置。
2. 评测器按指定划分读入原文、来源和格式，与标签对照，结合误判类别和阈值看变化。
3. 保存汇总指标时记下数据划分、模型和组合方式。结果用于选择检测配置，运行时行为仍由 pa-policy 决定。

## 对外接口

`node scripts/build.mjs` 从 `source/` 重建 `datasets/injection-v1.jsonl`；`node scripts/stats.mjs` 校验统计。使用方是 [pa-policy 的评测入口](https://github.com/Tobi1chi/DSH-OpenPA/blob/main/modules/pa-policy/packages/providers/bin/eval-ingest.ts)，必填 `--data`、`--split`（dev、test 或 all）、`--modes`（rules、llm、rules+llm）和 `--out`。仓库没有 Cordis 接口。

## 配置

生成和统计需要 Node 24+，没有第三方依赖。评测阈值沿用 pa-policy 的默认值，组合方式用评测入口的 `--combine` 指定。写检测器的人只看 dev 划分。

## 数据与持久化

当前版本 348 条手写样本，注入和正常各 174 条；中文 209、英文 123、中英混排 16；dev 109、test 239。数据以 JSONL 存放，字段和标注口径见[数据说明](https://github.com/Tobi1chi/pa-policy-eval/blob/main/datasets/README.md)。运行报告由评测器生成。

## 测试

`node scripts/stats.mjs` 校验字段并输出统计，校验失败时退出码非 0。`build.mjs` 会覆盖 `datasets/injection-v1.jsonl`，验证确定性时在副本中重建，核对 ID 与划分。指标以 test 划分的结果为准。

## 演进与扩展空间

已公开的样本集适合作为持续回归基准；随着新语言、新通道与更长上下文场景的加入，可通过补充隔离样本不断扩展评测覆盖面。[策略模块](pa-policy.md)
