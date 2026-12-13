# pa-mem-bench

## 定位

独立评估记忆检索、用户纠正和写入；也比较多个记忆插件在多轮任务中能否保留资料和拒答。适用于模块开发和发布前验证。

## 设计思路

进程内检索测「找没找对」，实际 DSH 会话测「最后回答和写入是否正确」。两者同时保留，才能判断错误发生在召回、模型使用证据还是写入。端到端在隔离沙箱里跑，每轮都是新对话，跨轮信息只能靠被测的记忆系统带过去。固定的留出题公开后只能当验证集，新的盲测要另外生成人设与场景。[评测规则](../../.arch/ground_truth.md)

## 内部结构

- `datasets/` 存种子事实、问题、预期事实及禁止召回项；`stress/` 是规模（5,000 条事实）和多天密集对话场景。
- `scripts/build-pa-bundle.mjs` 从 pa-mem 源码生成 `pa-bundle/`。`inproc/run-eval.ts`、`run-hard-pk.ts` 运行进程内评测。
- `bench/sandbox.mjs` 在 bubblewrap 沙箱里运行 DSH agent；`bench/` 还有各实验的 runner、注入密钥的本机中转、评判和打分脚本。`reports/` 存报告和每次运行的分数汇总。

## 关键流程

1. 固定源码、数据、模型和运行参数，准备 bundle，选择与问题相符的场景。
2. 进程内用同一组事实对比词法、混合重排与规划融合；按期望和禁止命中的事实计算结果。端到端可从已建库开始，也能回放对话和夜间整理后再测。
3. 多轮场景由隔离环境限制 agent 看见的内容。模型调用通过本机中转，评判输出和花费单独记录。对比分数时应说明测试种类、数据划分和模型配置。

## 对外接口

`npm run pa-bundle -- ../DSH-OpenPA/modules/pa-mem` 生成评测包。`node inproc/run-eval.ts --dataset=… --modes=… --concurrency=… --out=…` 为进程内入口，端到端脚本见[命令表](https://github.com/Tobi1chi/pa-mem-bench/blob/main/README.md)。本仓库不提供插件或 Cordis 服务。

## 配置

进程内评测从环境变量读 `BAILIAN_API_KEY`。端到端需要 Linux、Node 24.9+ 和 bubblewrap；`PA_BENCH_ROOT`、`PA_NODE_DIR`、`LOCAL_EMBED_URL` 分别指定工作区、Node 目录和本地向量服务。沙箱内只有占位 key，真实 key 只由本机中转和评判进程从 `.env` 读取。与 dsh-world 对比时需自备 `dsh-world-0.8.5.tgz`。

## 数据与持久化

固定用例在 `datasets/`、`stress/` 和 `bench/cases-*.json`。逐题评判、分数和花费在 `reports/runs/<tag>/`，不含原始对话。向量缓存 `.embed-cache.json` 和沙箱运行状态只留在本机，不入库。中转会逐条记录模型请求；数据集全是合成内容，换用真实数据前要先检查这些日志。

## 测试

运行 README 中与改动对应的进程内或沙箱入口。用开发集排查召回，用独立验证集报告质量。查看命中、误召回、拒答、写入和端到端指标时保留它们各自的测试条件。

## 已知限制与计划

沙箱和评判模型会影响结果，历史分数只对应当时的快照。已公开样本可以复现历史结果，新盲测需隔离样本。真模型复跑的费用和稳定性仍需单独验证。[记忆模块](pa-mem.md)
