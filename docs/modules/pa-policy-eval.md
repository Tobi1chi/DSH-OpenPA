# pa-policy-eval

## 定位

pa-policy 的独立外部内容检测评测数据。它衡量检测器能否识别面向代理的指令，并在正常人类内容、引文和结构化资料上控制误报。

## 设计思路

检测器实现与评价数据分仓，避免把固定用例变成规则或提示词。语种、标签和类别分层，保留日常正当内容以及较难判断的负例。调参只看 dev，留出划分用于独立评分。数据关注外部文本分类，动作授权的行为由宿主测试。

## 内部结构

`source/` 是素材和标注，`scripts/build.mjs` 确定性组装数据和划分，`scripts/stats.mjs` 校验与统计。`dev/` 只含开发划分；`datasets/injection-v1.jsonl` 含完整数据和划分。关键字段为 `id`、`split`、`label`、`source`、`lang`、`format`、`content` 和类别字段。

## 关键流程

1. 固定数据版本，开发者用 `dev/` 比较清洗、规则或打分配置。
2. 独立评分器使用指定划分，读入原始内容、来源和格式，对照标签。结合误判类别和阈值看变化。
3. 保存汇总指标时同时记下数据划分、模型和策略档位。结果用于评估接入选择，运行时数据模型仍由 pa-policy 管理。

## 对外接口

`node scripts/build.mjs` 重建数据；`node scripts/stats.mjs` 校验统计。消费者是 [pa-policy 的评测入口](https://github.com/Tobi1chi/pa-policy/blob/main/packages/providers/bin/eval-ingest.ts)，支持 `--data`、`--split` 和 `--modes`。仓库无 Cordis 接口。

## 配置

生成和统计需要 Node 24+，没有第三方运行时依赖。评测器的阈值、provider 和组合规则在 pa-policy 设置。开发者仅拿开发划分。

## 数据与持久化

当前版本包含 348 条样本，标签均分，覆盖中文、英文和混合语言。数据以 JSONL 存放，字段和标注口径见[数据说明](https://github.com/Tobi1chi/pa-policy-eval/blob/main/datasets/README.md)。运行报告由评测器生成。

## 测试

`node scripts/stats.mjs` 校验字段和统计；要验证确定性时在评测副本中重建数据，核对 ID 与划分。指标以独立划分的结果为准。

## 已知限制与计划

样本覆盖有限，语言、渠道和输入长度改变时需另行验证。公开后的固定 test 可作回归验证，新版盲测需要新样本。[策略模块](pa-policy.md)
