---
name: g2plot-v3
description: G2Plot v3 可视化组件库，提示词即组件。当用户需要创建、绘制 AntV G2 图表（折线图、柱状图、饼图、面积图、散点图、双轴图、雷达图、热力图、漏斗图、箱线图、K 线图等）时使用本 skill。提供 G2 v5 出码规范、图表选型决策、可运行案例与 v4→v5 防幻觉对照。
---

# G2Plot v3

面向 AI Coding 的可视化组件库：每个图表组件 = 选型规则 + 数据要求 + 可运行案例 + 易错点对照。生成的代码基于 **@antv/g2 ^5**，直接写入用户项目。

## 使用流程

1. 按下方「选型决策树」确定图表类型
2. 阅读 `charts/<chart>.md` 获取该组件的完整提示词
3. 参照 `examples/<chart>/` 中的可运行案例生成代码
4. 生成后对照 `references/v4-to-v5-migration.md` 自查，确认无 v4 / G2Plot v2 幻觉写法
5. 本地内容不足时，调用「AntV 上下文检索服务」兜底（见下节）

## 复合场景

- [模型升级回归评审报告](../../scenarios/model-regression-review.md)：用配对用例判断质量和延迟门槛，结合任务图表、样本矩阵和明细复核回归。
- [图像分类公开权重选型短名单](../../scenarios/model-deployment-shortlist.md)：从同一权重快照按准确率、运算量和参数量预筛真机实测候选。
- [Agent 工作流耗时诊断报告](../../scenarios/agent-workflow-latency-diagnosis.md)：对比慢请求与非慢请求的阶段均值，从耗时增量最大的阶段追查具体运行。
- [双卡排队回放](../../scenarios/gpu-queue-replay.md)：对同一批 GPU 任务回放两种调度规则，比较平均等待、逐项等待和全部完成用时。
- [CI 重跑诊断](../../scenarios/ci-retry-triage.md)：结合追加机器分钟和恢复率定位高成本重跑与持续失败。
- [Hybrid RAG 混合检索策略评测报告](../../scenarios/rag-hybrid-retrieval-eval.md)：按查询类别对比 BM25、Dense 向量与 Hybrid RRF 的 Recall@5、MRR@5、P95 延迟与未命中根因。
- [PID 参数选型与超调边界复核](../../scenarios/pid-step-response-selection.md)：在超调上限内选出调节最快的参数，用阶跃响应和峰值采样复核临界判定。
- [末班车等几分钟？](../../scenarios/last-train-connection.md)：用两次换乘的时间窗口比较发车方案，逐组核对多等一分钟让谁赶上、谁错过。
- [子代理路由 LoRA 微调实验复盘](../../scenarios/lora-routing-guard-tradeoff.md)：串联训练收敛曲线、分维度匹配率/泄露率切换、错误类型计数对照与延迟观测，定位残余失败样本。
- [食堂窗口午餐需求压力诊断](../../scenarios/canteen-queue-peak-diagnosis.md)：按 15 分钟和窗口拆分午餐模拟交易，从全店热力图和各窗口需求压力比找出优先现场核对的窗口与时段。
- [校园网连接质量监控仪表盘](../../scenarios/campus-wifi-quality-dashboard.md)：按星期、时段和 AP 区域拆分模拟断连记录，用热力图和连接成功率找出晚高峰优先排查的区域与时段。
- [前端路由首屏 JS 预算诊断](../../scenarios/bundle-chunk-budget-triage.md)：比较拆包前后的路由首屏成本，沿静态依赖核对超预算页面和延后导出的代价。
- [学生错题诊断与复习优先级分析](../../scenarios/mistake-review-priority.md)：按同题连续答错与近期表现排序，将有限复习时间分配给具体知识点和题号。
- [对象存储与 CDN 回源流量成本优化诊断](../../scenarios/cloud-egress-cache-cost-audit.md)：结合 14 天回源双指标趋势、路径命中率与回源费用四象限及区域费用结构拆解，定位回源异常时段、识别高回源费占比区域并估算未达标路径的月度节省潜力。

## 选型决策树

按用户意图与数据特征选择组件：

| 用户想表达 | 数据特征 | 组件 | 提示词文件 |
|---|---|---|---|
| 开高低收行情、K 线及量价组合 | 时间 + 开盘/最高/最低/收盘价，可选成交量、均值与范围 | stock K 线图 | [charts/stock.md](../../charts/stock.md) |
| 趋势变化、走势 | 时间/有序 x + 数值 y | line 折线图 | [charts/line.md](../../charts/line.md) |
| 多系列趋势对比 | x + y + 系列字段 | line（color 分组） | [charts/line.md](../../charts/line.md) |
| 同一指标按组分面比较 | 一个或两个分类分区 + 各面板同口径数据 | facet 分面图 | [charts/facet.md](../../charts/facet.md) |
| 同图叠加多种异构标记，或异构多图并排/叠层 | view 叠加（柱+线+区间带/参考线）或 spaceFlex/spaceLayer 多视图 | mix 混合图 | [charts/mix.md](../../charts/mix.md) |
| 类别数值对比 | 类别 x + 数值 y | column 柱状图 | [charts/column.md](../../charts/column.md) |
| 指标卡内浏览短序列的数值高低 | 有序类别 + 非负数值，空间紧凑 | tiny-column 迷你柱形图 | [charts/tiny-column.md](../../charts/tiny-column.md) |
| 类别数值对比（横向） | 类别多/名称长 | bar 条形图 | [charts/bar.md](../../charts/bar.md) |
| 每类各占一条环，对比各自数值 | 类别 x + 数值 y（同量纲），希望紧凑表达 | radial-bar 玉珏图 | [charts/radial-bar.md](../../charts/radial-bar.md) |
| 各类分同一个环，表示整体占比 | 类别 + 数值，合计为 100% | pie 饼图 / 环形图 | [charts/pie.md](../../charts/pie.md) |
| 左右镜像比较 | 两个同口径组、相同类别、共用零线；或按正负方向堆叠的态度分布 | bidirectional-bar 对称条形图 | [charts/bidirectional-bar.md](../../charts/bidirectional-bar.md) |
| 趋势 + 累积量 | 时间 x + 数值 y | area 面积图 | [charts/area.md](../../charts/area.md) |
| 指标卡内的单系列趋势和量级 | 有序时间 x + 非负数值 y | tiny-area 迷你面积图 | [charts/tiny-area.md](../../charts/tiny-area.md) |
| 双变量相关性 | 两个数值字段 | scatter 散点图 | [charts/scatter.md](../../charts/scatter.md) |
| 两个量级不同的指标 | 时间 x + 双数值 y | dual-axes 双轴图 | [charts/dual-axes.md](../../charts/dual-axes.md) |
| 多维能力对比 | 多维度数值 | radar 雷达图 | [charts/radar.md](../../charts/radar.md) |
| 密度/频率分布 | 两个类别 + 数值 | heatmap 热力图 | [charts/heatmap.md](../../charts/heatmap.md) |
| 组间分布对比 | 类别 + 每类多个观测值 | box 箱线图 | [charts/box.md](../../charts/box.md) |
| 比较各组的分布形状、偏态或多峰 | 类别 + 每类多个观测值 | violin 小提琴图 | [charts/violin.md](../../charts/violin.md) |
| 组织归属、目录层级、分类路径 | 单根树，每个非根节点只有一个父节点 | tree 树图 | [charts/tree.md](../../charts/tree.md) |
| 按深度对齐的层级数值分配、预算/成本分层占比（冰柱图/矩形分区） | 树根数组，节点含 children 与各层显式数值 | partition 矩形分区图 | [charts/partition.md](../../charts/partition.md) |
| 流程转化 | 阶段 + 数值 | funnel 漏斗图 | [charts/funnel.md](../../charts/funnel.md) |
| 展示高频词、热词权重分布 | 词语文本 + 非负权重数值 | word-cloud 词云图 | [charts/word-cloud.md](../../charts/word-cloud.md) |
| 双向往来、允许成环的多方流转关系 | source/target/value（4~12 个节点，可有回跳/双向边） | chord 弦图 | [charts/chord.md](../../charts/chord.md) |
| 集合交集、重叠与并集关系 | sets 数组 + 各集合/交集 size（2~4 个集合） | venn 韦恩图 | [charts/venn.md](../../charts/venn.md) |

选型拿不准时，读对应 `charts/<chart>.md` 的「何时使用 / 何时不用」小节。

## 复合场景

当需求是一份分析报告、仪表盘或监控视图，需要把多个图表、指标与结论文字组合表达时，读取 `scenarios/` 下的场景提示词，按其中声明的数据口径与组成部分实现：

- [SaaS 试用转付费诊断报告](../../scenarios/saas-trial-conversion.md)：指标卡 + 转化漏斗 + 渠道转化条形 + 动态结论

## 共享规范（生成前必读）

- G2 v5 API 速查：[references/g2-v5-cheatsheet.md](../../references/g2-v5-cheatsheet.md)
- v4 → v5 迁移对照（防幻觉）：[references/v4-to-v5-migration.md](../../references/v4-to-v5-migration.md)
- 数据模式（长表/宽表/时间字段）：[references/data-patterns.md](../../references/data-patterns.md)

## AntV 上下文检索服务

**本地文档优先**：`charts/`、`examples/`、`references/` 已覆盖选型与核心 API，优先读本地内容。当本地无法覆盖所需的 G2 v5 概念、API、用法或示例时（如陌生 mark 类型、复杂 transform、未收录的配置项），再通过 AntV 上下文检索服务获取官方参考文档。

- **Endpoint**：`GET https://sive.antv.antgroup.com/api/v1/context/retrieve`
- **检索方式**：混合检索（FTS + 向量 + RRF 融合）

### 参数

| 参数 | 类型 | 必填 | 说明 |
|---|---|---|---|
| `query` | string | ✅ | 检索关键词，如 `bar chart stacked` |
| `library` | string | ✅ | 库名：`g2` / `g6` / `x6`（本组件库固定用 `g2`） |
| `topK` | number | | 返回结果数，默认 5 |
| `content` | boolean | | 是否返回完整参考文档 markdown，默认 `true` |
| `maxTokens` | number | | 每条结果最大 token 数，默认不限 |

### 示例

```bash
curl "https://sive.antv.antgroup.com/api/v1/context/retrieve?query=bar+chart+stacked&library=g2"
```

检索结果与本地规范冲突时，以本地 `references/g2-v5-cheatsheet.md` 与 `references/v4-to-v5-migration.md` 的铁律为准。

## 生成代码的铁律

1. 只用 G2 v5 API：`import { Chart } from '@antv/g2'`，`new Chart()` + `chart.options(spec)` + `chart.render()`
2. 禁止 v4 语法糖：`.position('x*y')`、`.shape('smooth')`、`chart.source(data)`
3. 禁止 G2Plot v2 写法：`new Line()`、`xField` / `yField` / `seriesField`
4. 数据用长表，数值字段确保 `number` 类型
5. 生成代码自包含：示例数据内联，或明确标注数据来源与字段名
6. 布局用 `autoFit: true`（`new Chart({ container, autoFit: true })`），**不要**写死 `width` / `height`（autoFit 已自适应容器，写死会留白或裁剪），也**不要**手动设置 spec `padding`：保持默认 `auto`，G2 会自动为坐标轴、图例留出空间，手动 padding 容易导致组件被遮挡/裁剪
