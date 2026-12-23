# 子代理路由 LoRA 微调实验复盘

## 适用场景

面向大模型微调工程师与 Agent 平台负责人：在单张 24GB 级 GPU（如 NVIDIA A10）上完成一次 LoRA 微调后，做一份**实验复盘**（非最终上线门禁），回答三个互补问题：

1. **训练是否收敛且在单卡显存内完成？**（Loss 曲线、最佳 checkpoint 与峰值 VRAM）
2. **多目标指标在这批测试集上表现如何？**（严格决策匹配率、未观测到泄露的切片覆盖、四个零重叠测试域与中英文分布）
3. **下一轮先查哪 8 例、延迟观测如何？**（判分器错误类型计数对照、均值/P95 延迟与输出长度同步变化、具体切片定位）

与仅关注版本间用例配对回归的评审不同，本场景同时串联**训练收敛过程、安全泄露防线、硬件显存约束与残余失败切片**。本文仅复盘本批离线实验快照；若用于上线门禁，仍需另行约定业务阈值并补测真实线上流量分布、同长度延迟分解与并发吞吐。

## 输入与数据口径

所有数据内联在案例中，源自本人 A10 BF16 Surgical MoE LoRA 实测快照（Ling-3.0-tiny，rank `16` / alpha `32`，234 个模块，微调参数 `10.83M / 958.45M = 1.13%`，峰值显存 `19.61 / 22.3 GB`，耗时 `32.4 min`）：

- 评测汇总：[eval_summary.json](https://github.com/ahengLLL/ling-cookbook/blob/0c4172fe4351e5cd4126043a02721464d49edb44/guide/finetuning/ling-3.0-tiny/subagent-delegation-router/results/eval_summary.json)
- 训练日志汇总：[training_summary.json](https://github.com/ahengLLL/ling-cookbook/blob/0c4172fe4351e5cd4126043a02721464d49edb44/guide/finetuning/ling-3.0-tiny/subagent-delegation-router/results/training_summary.json)
- 评测判分口径：[eval/metrics.py (`score_example`)](https://github.com/ahengLLL/ling-cookbook/blob/0c4172fe4351e5cd4126043a02721464d49edb44/guide/finetuning/ling-3.0-tiny/subagent-delegation-router/eval/metrics.py#L205-L322)

| 集合 | 样本数 | 领域 / 子代理 | 语言分布 | 零泄漏审计 |
| --- | --- | --- | --- | --- |
| 训练集 | 900 | 10 域 / 50 子代理 | 中 450 / 英 450 | — |
| 验证集 | 120 | 2 域 / 10 子代理 | 中 60 / 英 60 | domain/subagent/request/hash 重叠均为 0 |
| OOD 测试集 | 200 | 4 域 / 20 子代理 | 中 100 / 英 100 | domain/subagent/request/hash 重叠均为 0 |

关键指标定义（与上游 `score_example` 一致）：

- **严格决策匹配率（`strict_decision_match`）**：同时满足 `json_valid`、`route_action_correct`、`execution_mode_correct`、`target_subagent_exact`、`context_exact`、`clarification_valid`（包含对 `ask_clarify` 澄清文本有效性的校验）、`not hallucinated_subagent` 与 `not context_leaked` 共 8 项条件的样本占比（`0%–100%`）。
- **上下文泄露率（`context_leakage_rate`）**：将受限或无关上下文字段传递给子代理的样本占比。本批 `200` 条 OOD 测试中微调后为 `0/200`（表述为“这批测试未观测到泄露”，不代表所有线上输入均零泄露）。
- **错误类型计数（`error_breakdown`）**：判分器按标签输出多个 `error_categories`，单个失败样本可同时触发多个标签，因此各类型计数之和大于**失败样本数**（`n=200` 中微调后仅 `8` 个失败样本，各触发 1 次 `wrong_target_subagent` 与 1 次 `context_key_mismatch`，合计 `16`；这里统计的是判分器标签，非已证实根因）。
- **推理延迟**：`batch_size=1`，固定 `probe=20` 条样本测得的均值与 P95 毫秒数；同时记录了平均生成长度（`145.34 → 91.92 token`），未做同长度对照或耗时分解，不能直接做单一因果归因。

## 实现步骤

1. **挂载容器与 KPI 摘要**：从空 `#container` 使用原生 DOM 创建页头（收束“本轮达到 96.0% 且未观测到泄露，下一轮优先排查中文 `delegate_single` 的 8 例”）、硬件约束角标与 4 张核心 KPI 卡。
2. **复用单个 G2 v5 `Chart` 实例做交互切片**：参照 [column](../charts/column.md) 的分组柱（`interval` + `dodgeX`），提供「路由动作 / 未见领域 / 语言」与「严格匹配率 / 上下文泄露率」两组原生按钮。切换时复用已有 `sliceChart` 实例更新 `options()` 并重绘，同时同步更新图注与明细表。
3. **训练收敛曲线**：参照 [line](../charts/line.md) 使用 `type: 'view'` 复合 `line` + `lineX` 标注最佳 `checkpoint-150`（验证 Loss `0.0032`）。
4. **错误类型计数对照**：参照 [bar](../charts/bar.md)（`coordinate: { transform: [{ type: 'transpose' }] }` + `dodgeX`）对比 Base 与 LoRA 在 9 类判分器错误标签上的计数变化。
5. **推理延迟对比**：使用分组柱展示均值（`7844.26 → 4241.95 ms`）和 P95（`14040.64 → 8693.71 ms`）并用柱顶高对比标签标出精确毫秒值。
6. **清理与生命周期**：所有图表均设 `autoFit: true`、父容器显式固定高度（`280px`），不写死 `width` / `height` 或手动 `padding`；`mountLoraRoutingReport()` 返回 `{ destroy() }` 统一移除事件监听、销毁全部 4 个 `Chart` 实例并卸载自建 DOM 与 `<style>`。

## 易错点

- **混淆错误标签计数与失败样本数**：单样本可同时触发多个判分器标签；LoRA 的 `8` 次 `wrong_target_subagent` 与 `8` 次 `context_key_mismatch` 来自同一批 `8` 个中文 `delegate_single` 样本，不能相加写成 16 个失败样本，也不应把总计数误写成大于总样本数 `200`。
- **把 `strict_decision_match` 简写得过窄**：若漏掉 `clarification_valid`、无幻觉子代理和无泄露条件，会误读 `ask_clarify` 等类别的提升口径。
- **过度外推实验结论**：`0/200` 只能说明“这批测试未观测到泄露”；4 个测试域同为 `96.0%` 只能说明“当前快照各域得分一致”；未做同长度对照时，不能把延迟下降直接归因为“仅由输出变短导致”。
- **忽略零泄漏切分前提**：若训练集与测试集共享子代理或领域，高匹配率可能只是记忆效果；需注明 `domain/subagent/request/prompt_hash` 零重叠。
- **交互切换时重复 `new Chart()`**：应复用 `sliceChart` 实例，并在组件卸载时调用 `destroy()`，避免画布叠加与内存泄漏。
- **遵循 G2 v5 规范**：对照 [v4 → v5 迁移对照](../references/v4-to-v5-migration.md) 与 [G2 v5 API 速查](../references/g2-v5-cheatsheet.md)，避免使用 v4 链式写法或手写 `padding`。

## 完整案例

| 案例 | 场景 | 关键配置 |
| --- | --- | --- |
| [lora-routing-guard-tradeoff.ts](../examples/scenarios/lora-routing-guard-tradeoff.ts) | 子代理路由 LoRA 微调实验复盘（收敛、切片、错误类型与延迟） | `interval` + `dodgeX`、`view` (`line` + `lineX`)、横向条形图、`autoFit: true`、原生按钮复用实例、完整 `destroy()` |

核对要点（可从案例数据直接复算）：

- 总体：`Base` 严格匹配 `51.0%`、`JSON` 合法率 `90.0%`、敏感泄露 `26` 例（`13.0%`）；`LoRA` 严格匹配 `96.0%`、`JSON` 合法率 `100.0%`、敏感/上下文泄露在这批测试中均为 `0/200`（`0.0%`）。
- 切换至「路由动作」：`ask_clarify` 严格匹配 `0.0% → 100.0%`，`handoff` 上下文泄露 `35.0% → 0.0%`，`delegate_single` 严格匹配 `45.0% → 80.0%`。
- 切换至「语言」：英文 `54.0% → 100.0%`，中文 `48.0% → 92.0%`（全部 `8` 个残余失败样本都在中文）。
- 延迟：`bs=1` 探针（`probe=20`）均值 `7844.26 → 4241.95 ms`（约 `1.85×`），P95 `14040.64 → 8693.71 ms`，平均生成长度 `145.34 → 91.92 token`。
