# Hybrid RAG 混合检索策略评测报告

## 适用场景

面向构建企业知识库问答系统的 AI 应用工程师，帮助团队评估是否启用 **BM25 + Dense 向量 + RRF 混合融合（Hybrid RRF）**，以及在启用后仍未命中的查询应优先优化切片策略还是重排预算。

报告先通过 4 张核心 KPI 指标卡展示全量或指定查询类别下的 `Recall@5`、`MRR@5`、`P95 延迟` 与未命中总数，再用两张分组柱状图对比各类别检索效果及未命中根因分布，最后通过明细表定位混合策略仍未命中与单路互补的具体查询。

## 输入与数据口径

示例内置 36 条代表性企业知识库评测查询（覆盖 `精确报错码/API`、`语义改写`、`跨文档多跳`、`长尾专有名词` 4 类，每类 9 条）× 3 种检索策略（`BM25`、`Dense 向量`、`Hybrid RRF`），共 108 条自包含评测记录。

| 指标 | 统计范围与计算方式 | 全量示例口径 |
|---|---|---|
| `Recall@5` | 单条查询在 Top-5 结果中命中标准答案文档记 `1`，否则记 `0`；组内取算术均值（百分比展示） | `Hybrid RRF` 31 / 36 = `86.1%`（`BM25` 55.6%、`Dense` 61.1%，较最佳单路 +25.0 pts） |
| `MRR@5` | Top-5 内首次命中位次 `rank` 的倒数 `1 / rank`，未命中记 `0`；组内取算术均值 | `Hybrid RRF` 0.613（`BM25` 0.358、`Dense` 0.278） |
| `P95 延迟` | 同策略查询耗时（ms）升序排列，用最近秩法取第 `ceil(0.95 × N)` 条 | `Hybrid RRF` 71 ms（`BM25` 25 ms、`Dense` 54 ms） |
| 未命中根因 | 对 `rank = 0` 记录归类为 `关键词未命中`、`语义漂移`、`切片截断`、`Top-5 截断` | 未命中数：`Hybrid` 5 / 36、`BM25` 16 / 36、`Dense` 14 / 36 |

颜色语义在所有图表与指标卡中保持一致：`BM25` 使用石板灰（`#64748B`）、`Dense 向量` 使用钴蓝（`#2563EB`）、`Hybrid RRF` 使用深青（`#0F766E`）。

## 实现步骤

1. 在支持 `@antv/g2` v5 的页面中提供空的 `<div id="container"></div>`，加载 [TypeScript 示例](../examples/scenarios/rag-hybrid-retrieval-eval.ts)。脚本使用原生 DOM、CSS 与 `Chart` 完成渲染，不依赖外部数据源或前端框架。
2. 顶部控件提供「查询类别（全部 4 类 / 单类）」、「主对比指标（Recall@5 / MRR@5）」与「重置筛选」按钮；筛选变更时复用既有 `Chart` 实例重绘，不重复新建容器。
3. 图 1 使用 [分组柱状图](../charts/column.md)（`type: 'interval'` + `transform: [{ type: 'dodgeX' }]`）按查询类别并排对比三种策略的 `Recall@5` 或 `MRR@5`。
4. 图 2 同样使用分组柱状图对比三种策略在 4 类未命中根因上的计数分布，直观区分「混合融合已补齐的单路盲区」与「仍需切片优化的共同失败」。
5. 底部明细表列出当前筛选下至少一种策略未命中的查询，并将混合策略仍未命中的查询置顶；窄屏下通过外层横向滚动容器保持表头完整。
6. 示例导出 `destroy()` 方法，在卸载时解绑监听、调用 `chart1.destroy()` 与 `chart2.destroy()` 并清空 `#container`。配置参见 [G2 v5 API 速查](../references/g2-v5-cheatsheet.md)。

## 易错点

- **指标切换时必须同步纵轴定义域与标题**：`Recall@5` 为百分比（`0~100`），`MRR@5` 为小数（`0~1`），切换指标时需同步更新 `scale.y.domainMax` 与 `axis.y.title`。
- **交互重绘要复用 `Chart` 实例**：筛选变化时直接对已有 `chart1` / `chart2` 调用 `chart.options(...)` 与 `chart.render()`，避免每次筛选 `new Chart()` 造成 Canvas 堆叠或内存泄漏。
- **P95 不能直接求平均**：各策略 P95 延迟需按当前筛选范围的原始查询耗时数组重新排序取第 `ceil(0.95 × N)` 条。

## 完整案例

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [rag-hybrid-retrieval-eval.ts](../examples/scenarios/rag-hybrid-retrieval-eval.ts) | Hybrid RAG 混合检索策略（BM25 / Dense / Hybrid RRF）多维度评测报告 | G2 v5 `interval` + `dodgeX` 双图联动、类别与指标交互筛选、Chart 实例复用与 `destroy()` 清理、自适应明细表 |
