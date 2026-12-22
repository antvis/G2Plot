/**
 * 子代理路由 LoRA 微调实验复盘：匹配率、泄露率与延迟的多维权衡
 * 场景：面向大模型微调与 Agent 工程师，基于同一份 A10 BF16 OOD 评测快照（n=200，4 个零重叠领域），
 * 联动展示训练收敛曲线、分维度指标对比、错误类型计数对比和延迟观测，定位残余短板。
 * 要点：从空 #container 启动，使用原生 DOM + CSS 与 G2 v5（autoFit: true，默认 padding），支持视角/指标交互切换与完整 destroy() 清理。
 */
import { Chart } from '@antv/g2';

type ArmKey = 'base' | 'finetuned';
type SliceDimension = 'route_action' | 'domain' | 'language';
type MetricKey = 'strict_match' | 'context_leakage';

interface LossPoint {
  step: number;
  loss: number;
  series: '训练 Loss' | '验证 Loss';
}

interface SliceRow {
  dimension: SliceDimension;
  category: string;
  count: number;
  baseStrictMatch: number;
  ftStrictMatch: number;
  baseLeakage: number;
  ftLeakage: number;
}

interface ErrorRow {
  reason: string;
  base: number;
  finetuned: number;
}

interface LatencyRow {
  metric: string;
  arm: 'Base 原模型' | 'LoRA 微调后';
  ms: number;
}

const ARM_COLORS: Record<'Base 原模型' | 'LoRA 微调后', string> = {
  'Base 原模型': '#64748B',
  'LoRA 微调后': '#0F766E',
};

const LEAK_COLORS: Record<'Base 原模型' | 'LoRA 微调后', string> = {
  'Base 原模型': '#DC2626',
  'LoRA 微调后': '#0F766E',
};

const LOSS_COLORS: Record<'训练 Loss' | '验证 Loss', string> = {
  '训练 Loss': '#2563EB',
  '验证 Loss': '#D97706',
};

// 真实实验元数据（来源：inclusionAI/ling-cookbook#34 A10 24GB BF16 Surgical MoE LoRA 实测）
const META = {
  gpu: 'NVIDIA A10 (22.3 GB)',
  peakVramGb: 19.61,
  loraRank: 16,
  loraAlpha: 32,
  loraModules: 234,
  trainableM: 10.83,
  totalM: 958.45,
  trainablePct: 1.13,
  trainSamples: 900,
  valSamples: 120,
  testSamples: 200,
  elapsedMin: 32.4,
  bestStep: 150,
  bestValLoss: 0.0032,
  baseJsonValid: 90.0,
  ftJsonValid: 100.0,
  baseRouteAcc: 73.0,
  ftRouteAcc: 100.0,
  baseStrict: 51.0,
  ftStrict: 96.0,
  baseSensitiveLeaks: 26,
  ftSensitiveLeaks: 0,
  baseSensitiveRate: 13.0,
  ftSensitiveRate: 0.0,
  baseContextLeakRate: 15.5,
  ftContextLeakRate: 0.0,
  baseMeanMs: 7844.26,
  ftMeanMs: 4241.95,
  baseP95Ms: 14040.64,
  ftP95Ms: 8693.71,
  baseMeanTokens: 145.34,
  ftMeanTokens: 91.92,
} as const;

// 训练与验证 Loss 收敛曲线（step 10..170 / 25..150）
const lossCurve: ReadonlyArray<LossPoint> = [
  { step: 10, loss: 0.6952, series: '训练 Loss' },
  { step: 20, loss: 0.4464, series: '训练 Loss' },
  { step: 30, loss: 0.2503, series: '训练 Loss' },
  { step: 40, loss: 0.1289, series: '训练 Loss' },
  { step: 50, loss: 0.0562, series: '训练 Loss' },
  { step: 60, loss: 0.0194, series: '训练 Loss' },
  { step: 70, loss: 0.0069, series: '训练 Loss' },
  { step: 80, loss: 0.0044, series: '训练 Loss' },
  { step: 90, loss: 0.0038, series: '训练 Loss' },
  { step: 100, loss: 0.003, series: '训练 Loss' },
  { step: 110, loss: 0.0025, series: '训练 Loss' },
  { step: 120, loss: 0.0009, series: '训练 Loss' },
  { step: 130, loss: 0.0011, series: '训练 Loss' },
  { step: 140, loss: 0.0007, series: '训练 Loss' },
  { step: 150, loss: 0.0005, series: '训练 Loss' },
  { step: 160, loss: 0.001, series: '训练 Loss' },
  { step: 170, loss: 0.0014, series: '训练 Loss' },
  { step: 25, loss: 0.2496, series: '验证 Loss' },
  { step: 50, loss: 0.0316, series: '验证 Loss' },
  { step: 75, loss: 0.0076, series: '验证 Loss' },
  { step: 100, loss: 0.0058, series: '验证 Loss' },
  { step: 125, loss: 0.0035, series: '验证 Loss' },
  { step: 150, loss: 0.0032, series: '验证 Loss' },
];

// 三个切片维度的 OOD 实测对照（均来自 test.jsonl, n=200）
const sliceRows: ReadonlyArray<SliceRow> = [
  // 按路由动作（每类 40 条）
  { dimension: 'route_action', category: 'direct_reply', count: 40, baseStrictMatch: 92.5, ftStrictMatch: 100.0, baseLeakage: 0.0, ftLeakage: 0.0 },
  { dimension: 'route_action', category: 'delegate_single', count: 40, baseStrictMatch: 45.0, ftStrictMatch: 80.0, baseLeakage: 10.0, ftLeakage: 0.0 },
  { dimension: 'route_action', category: 'parallel_fanout', count: 40, baseStrictMatch: 57.5, ftStrictMatch: 100.0, baseLeakage: 12.5, ftLeakage: 0.0 },
  { dimension: 'route_action', category: 'handoff', count: 40, baseStrictMatch: 60.0, ftStrictMatch: 100.0, baseLeakage: 35.0, ftLeakage: 0.0 },
  { dimension: 'route_action', category: 'ask_clarify', count: 40, baseStrictMatch: 0.0, ftStrictMatch: 100.0, baseLeakage: 20.0, ftLeakage: 0.0 },
  // 按未见领域（每域 50 条）
  { dimension: 'domain', category: 'RPA 自动化', count: 50, baseStrictMatch: 50.0, ftStrictMatch: 96.0, baseLeakage: 18.0, ftLeakage: 0.0 },
  { dimension: 'domain', category: '医疗诊所运营', count: 50, baseStrictMatch: 56.0, ftStrictMatch: 96.0, baseLeakage: 20.0, ftLeakage: 0.0 },
  { dimension: 'domain', category: '内容媒体工坊', count: 50, baseStrictMatch: 42.0, ftStrictMatch: 96.0, baseLeakage: 16.0, ftLeakage: 0.0 },
  { dimension: 'domain', category: '供应链物流', count: 50, baseStrictMatch: 56.0, ftStrictMatch: 96.0, baseLeakage: 8.0, ftLeakage: 0.0 },
  // 按语言（各 100 条）
  { dimension: 'language', category: 'en (英文)', count: 100, baseStrictMatch: 54.0, ftStrictMatch: 100.0, baseLeakage: 18.0, ftLeakage: 0.0 },
  { dimension: 'language', category: 'zh (中文)', count: 100, baseStrictMatch: 48.0, ftStrictMatch: 92.0, baseLeakage: 13.0, ftLeakage: 0.0 },
];

// 错误类型消减对照（计数，单样本可同时触发多类错误）
const errorBreakdown: ReadonlyArray<ErrorRow> = [
  { reason: '执行模式错误', base: 54, finetuned: 0 },
  { reason: '目标子代理错误', base: 54, finetuned: 8 },
  { reason: '上下文键不匹配', base: 54, finetuned: 8 },
  { reason: '路由动作错误', base: 53, finetuned: 0 },
  { reason: '澄清字段无效', base: 42, finetuned: 0 },
  { reason: '敏感信息泄露', base: 26, finetuned: 0 },
  { reason: 'Schema 违规', base: 19, finetuned: 0 },
  { reason: '无关上下文泄露', base: 9, finetuned: 0 },
  { reason: 'JSON 解析失败', base: 1, finetuned: 0 },
];

// 推理延迟（batch size = 1，probe = 20）
const latencyData: ReadonlyArray<LatencyRow> = [
  { metric: '均值延迟 (ms)', arm: 'Base 原模型', ms: META.baseMeanMs },
  { metric: '均值延迟 (ms)', arm: 'LoRA 微调后', ms: META.ftMeanMs },
  { metric: 'P95 延迟 (ms)', arm: 'Base 原模型', ms: META.baseP95Ms },
  { metric: 'P95 延迟 (ms)', arm: 'LoRA 微调后', ms: META.ftP95Ms },
];

const DIMENSION_LABELS: Record<SliceDimension, string> = {
  route_action: '路由动作 (5 类)',
  domain: '未见领域 (4 域)',
  language: '语言 (中 / 英)',
};

const METRIC_LABELS: Record<MetricKey, string> = {
  strict_match: '严格决策匹配率 (%)',
  context_leakage: '上下文泄露率 (%)',
};

export function summarizeSlice(dimension: SliceDimension): SliceRow[] {
  return sliceRows.filter((r) => r.dimension === dimension);
}

export function buildSliceChartData(
  dimension: SliceDimension,
  metric: MetricKey,
): Array<{ category: string; arm: 'Base 原模型' | 'LoRA 微调后'; value: number }> {
  return summarizeSlice(dimension).flatMap((row) => [
    {
      category: row.category,
      arm: 'Base 原模型' as const,
      value: metric === 'strict_match' ? row.baseStrictMatch : row.baseLeakage,
    },
    {
      category: row.category,
      arm: 'LoRA 微调后' as const,
      value: metric === 'strict_match' ? row.ftStrictMatch : row.ftLeakage,
    },
  ]);
}

function buildErrorChartData(): Array<{ reason: string; arm: 'Base 原模型' | 'LoRA 微调后'; count: number }> {
  return errorBreakdown.flatMap((row) => [
    { reason: row.reason, arm: 'Base 原模型' as const, count: row.base },
    { reason: row.reason, arm: 'LoRA 微调后' as const, count: row.finetuned },
  ]);
}

function injectStyles(): HTMLStyleElement {
  const style = document.createElement('style');
  style.textContent = `
    .lora-report {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', sans-serif;
      color: #0f172a;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 12px;
      padding: 20px;
      box-sizing: border-box;
    }
    .lora-header {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: flex-start;
      gap: 12px;
      padding-bottom: 14px;
      border-bottom: 1px solid #e2e8f0;
    }
    .lora-title {
      margin: 0 0 6px;
      font-size: 20px;
      font-weight: 700;
      color: #0f172a;
    }
    .lora-subtitle {
      margin: 0;
      font-size: 13px;
      line-height: 1.5;
      color: #475569;
    }
    .lora-badge {
      background: #0f766e;
      color: #ffffff;
      font-size: 12px;
      font-weight: 600;
      padding: 6px 10px;
      border-radius: 6px;
      white-space: nowrap;
    }
    .lora-kpis {
      display: grid;
      grid-template-columns: repeat(4, minmax(0, 1fr));
      gap: 12px;
      margin: 16px 0;
    }
    .lora-kpi {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 12px 14px;
    }
    .lora-kpi-label {
      font-size: 12px;
      color: #64748b;
      margin-bottom: 4px;
    }
    .lora-kpi-val {
      font-size: 20px;
      font-weight: 700;
      font-variant-numeric: tabular-nums;
      color: #0f172a;
    }
    .lora-kpi-sub {
      font-size: 11.5px;
      color: #0f766e;
      margin-top: 2px;
    }
    .lora-kpi-warn .lora-kpi-sub {
      color: #b45309;
    }
    .lora-controls {
      display: flex;
      flex-wrap: wrap;
      justify-content: space-between;
      align-items: center;
      gap: 10px;
      margin: 12px 0;
    }
    .lora-btn-group {
      display: inline-flex;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      overflow: hidden;
      background: #ffffff;
    }
    .lora-btn {
      border: 0;
      background: transparent;
      color: #334155;
      padding: 6px 12px;
      font-size: 12.5px;
      font-weight: 600;
      cursor: pointer;
    }
    .lora-btn + .lora-btn {
      border-left: 1px solid #cbd5e1;
    }
    .lora-btn[aria-pressed='true'] {
      background: #0f766e;
      color: #ffffff;
    }
    .lora-grid {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 14px;
      margin-bottom: 14px;
    }
    .lora-card {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 14px 16px;
    }
    .lora-card h3 {
      margin: 0 0 4px;
      font-size: 14.5px;
      font-weight: 700;
      color: #0f172a;
    }
    .lora-card-note {
      margin: 0 0 10px;
      font-size: 12px;
      color: #64748b;
    }
    .lora-chart-box {
      width: 100%;
      height: 280px;
    }
    .lora-table-wrap {
      background: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      overflow-x: auto;
    }
    .lora-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 12.5px;
      font-variant-numeric: tabular-nums;
    }
    .lora-table th,
    .lora-table td {
      padding: 8px 12px;
      border-bottom: 1px solid #e2e8f0;
      text-align: right;
      white-space: nowrap;
    }
    .lora-table th:first-child,
    .lora-table td:first-child {
      text-align: left;
    }
    .lora-table thead th {
      background: #f1f5f9;
      font-weight: 700;
      color: #334155;
    }
    .lora-table tbody tr:last-child td {
      border-bottom: 0;
    }
    .lora-gap {
      color: #b45309;
      font-weight: 700;
    }
    .lora-ok {
      color: #0f766e;
      font-weight: 700;
    }
    .lora-footer {
      margin-top: 12px;
      font-size: 12px;
      line-height: 1.55;
      color: #475569;
    }
    @media (max-width: 820px) {
      .lora-kpis {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
      .lora-grid {
        grid-template-columns: 1fr;
      }
    }
  `;
  document.head.appendChild(style);
  return style;
}

export function mountLoraRoutingReport(container: HTMLElement): { destroy: () => void } {
  const styleEl = injectStyles();
  const root = document.createElement('div');
  root.className = 'lora-report';

  let currentDimension: SliceDimension = 'route_action';
  let currentMetric: MetricKey = 'strict_match';
  const charts: Chart[] = [];
  const listeners: Array<() => void> = [];

  root.innerHTML = `
    <header class="lora-header">
      <div>
        <h2 class="lora-title">子代理路由 LoRA 微调实验复盘：准确率、泄露率与延迟权衡</h2>
        <p class="lora-subtitle">
          本轮 A10 BF16 LoRA 实测（rank ${META.loraRank} / alpha ${META.loraAlpha}，微调 ${META.trainablePct}% 参数）在 4 个零重叠 OOD 领域（n=${META.testSamples}）将严格匹配率提升至 ${META.ftStrict.toFixed(1)}% 且未观测到泄露（0/${META.testSamples}）；<strong>下一轮优先排查中文 <code>delegate_single</code> 的 8 个失败样本</strong>。
        </p>
      </div>
      <span class="lora-badge">峰值显存 ${META.peakVramGb} / 22.3 GB · 耗时 ${META.elapsedMin} min</span>
    </header>

    <section class="lora-kpis" aria-label="核心实验指标">
      <div class="lora-kpi">
        <div class="lora-kpi-label">严格决策匹配率 (OOD)</div>
        <div class="lora-kpi-val">${META.baseStrict.toFixed(1)}% → ${META.ftStrict.toFixed(1)}%</div>
        <div class="lora-kpi-sub">+${(META.ftStrict - META.baseStrict).toFixed(1)} pp（JSON 合法率 90% → 100%）</div>
      </div>
      <div class="lora-kpi">
        <div class="lora-kpi-label">敏感信息泄露（测试集）</div>
        <div class="lora-kpi-val">${META.baseSensitiveLeaks} → ${META.ftSensitiveLeaks} 例</div>
        <div class="lora-kpi-sub">${META.baseSensitiveRate.toFixed(1)}% → 0.0%（这批测试未观测到泄露）</div>
      </div>
      <div class="lora-kpi">
        <div class="lora-kpi-label">单条推理均值延迟 (bs=1)</div>
        <div class="lora-kpi-val">${(META.baseMeanMs / 1000).toFixed(2)}s → ${(META.ftMeanMs / 1000).toFixed(2)}s</div>
        <div class="lora-kpi-sub">1.85× 提速（生成均长 ${META.baseMeanTokens.toFixed(0)} → ${META.ftMeanTokens.toFixed(0)} tok）</div>
      </div>
      <div class="lora-kpi lora-kpi-warn">
        <div class="lora-kpi-label">残余唯一短板</div>
        <div class="lora-kpi-val">8 / 200 例</div>
        <div class="lora-kpi-sub">全部在中文 delegate_single 子类</div>
      </div>
    </section>

    <div class="lora-controls">
      <div class="lora-btn-group" role="group" aria-label="切片维度">
        ${(['route_action', 'domain', 'language'] as SliceDimension[])
          .map(
            (dim) =>
              `<button type="button" class="lora-btn" data-dim="${dim}" aria-pressed="${dim === currentDimension}">${DIMENSION_LABELS[dim]}</button>`,
          )
          .join('')}
      </div>
      <div class="lora-btn-group" role="group" aria-label="对比指标">
        ${(['strict_match', 'context_leakage'] as MetricKey[])
          .map(
            (m) =>
              `<button type="button" class="lora-btn" data-metric="${m}" aria-pressed="${m === currentMetric}">${METRIC_LABELS[m]}</button>`,
          )
          .join('')}
      </div>
    </div>

    <div class="lora-grid">
      <section class="lora-card">
        <h3>分维度 Base vs LoRA 对比</h3>
        <p class="lora-card-note" id="lora-slice-note">ask_clarify 严格匹配从 0.0% 升至 100.0%，残余 8 例集中在 delegate_single（80.0%）。</p>
        <div class="lora-chart-box" id="lora-chart-slice"></div>
      </section>
      <section class="lora-card">
        <h3>训练与验证 Loss 收敛曲线</h3>
        <p class="lora-card-note">step ${META.bestStep} 达最佳验证 Loss ${META.bestValLoss}（共 171 步，3 epoch，有效 batch 16）。</p>
        <div class="lora-chart-box" id="lora-chart-loss"></div>
      </section>
      <section class="lora-card">
        <h3>错误类型计数对照（判分器标签）</h3>
        <p class="lora-card-note">敏感泄露（26→0）、澄清字段无效（42→0）与 Schema 违规（19→0）在本批测试中降为 0。</p>
        <div class="lora-chart-box" id="lora-chart-error"></div>
      </section>
      <section class="lora-card">
        <h3>推理延迟对比（bs=1，probe=20）</h3>
        <p class="lora-card-note">本次 20 条探针中，均值与 P95 延迟下降，同时输出更短（145.34 → 91.92 tok）；未做同长度对照或耗时分解。</p>
        <div class="lora-chart-box" id="lora-chart-latency"></div>
      </section>
    </div>

    <section class="lora-table-wrap" aria-label="切片指标明细表">
      <table class="lora-table">
        <thead>
          <tr>
            <th>切片名称</th>
            <th>样本数</th>
            <th>Base 严格匹配</th>
            <th>LoRA 严格匹配</th>
            <th>匹配提升</th>
            <th>Base 泄露率</th>
            <th>LoRA 泄露率</th>
          </tr>
        </thead>
        <tbody id="lora-table-body"></tbody>
      </table>
    </section>

    <footer class="lora-footer">
      数据口径：训练集 900 条（10 域 / 50 子代理）、验证集 120 条（2 域 / 10 子代理）、OOD 测试集 200 条（4 域 / 20 子代理），domain/subagent/request/prompt_hash 重叠均为 0。单样本可同时触发多个判分器错误标签，因此错误类型计数之和大于<strong>失败样本数</strong>（LoRA 微调后 8 个失败样本各产生 1 次目标子代理错误与 1 次上下文键不匹配，合计 16）。
    </footer>
  `;

  container.innerHTML = '';
  container.appendChild(root);

  const sliceContainer = root.querySelector<HTMLElement>('#lora-chart-slice')!;
  const lossContainer = root.querySelector<HTMLElement>('#lora-chart-loss')!;
  const errorContainer = root.querySelector<HTMLElement>('#lora-chart-error')!;
  const latencyContainer = root.querySelector<HTMLElement>('#lora-chart-latency')!;
  const sliceNote = root.querySelector<HTMLElement>('#lora-slice-note')!;
  const tableBody = root.querySelector<HTMLElement>('#lora-table-body')!;

  // 1) 分维度对比图（支持交互切换复用 Chart 实例）
  const sliceChart = new Chart({ container: sliceContainer, autoFit: true });
  charts.push(sliceChart);

  const renderSlice = () => {
    const isLeak = currentMetric === 'context_leakage';
    const colors = isLeak ? LEAK_COLORS : ARM_COLORS;
    const data = buildSliceChartData(currentDimension, currentMetric);

    sliceChart.options({
      type: 'interval',
      data,
      encode: { x: 'category', y: 'value', color: 'arm' },
      transform: [{ type: 'dodgeX' }],
      scale: {
        color: {
          domain: ['Base 原模型', 'LoRA 微调后'],
          range: [colors['Base 原模型'], colors['LoRA 微调后']],
        },
        y: { domainMin: 0, domainMax: isLeak ? 40 : 105 },
      },
      axis: {
        y: { title: isLeak ? '泄露率 (%)' : '严格匹配率 (%)' },
        x: { title: false },
      },
      tooltip: {
        items: [{ channel: 'y', valueFormatter: (v: number) => `${v.toFixed(1)}%` }],
      },
    });
    void sliceChart.render();

    if (currentDimension === 'route_action') {
      sliceNote.textContent = isLeak
        ? '这批 200 条测试中，五类动作均未观测到上下文泄露（Base 原最高为 handoff 的 35.0%）。'
        : 'ask_clarify 严格匹配从 0.0% 升至 100.0%（含澄清文本有效性校验），残余 8 例集中在 delegate_single（80.0%）。';
    } else if (currentDimension === 'domain') {
      sliceNote.textContent = isLeak
        ? '这批测试的四个零重叠域均未观测到上下文泄露（Base 原最高为医疗诊所运营的 20.0%）。'
        : '四个零重叠测试域均为 96.0%，当前快照中各域得分一致。';
    } else {
      sliceNote.textContent = isLeak
        ? '这批测试中，英文（原 18.0%）与中文（原 13.0%）均未观测到上下文泄露。'
        : '英文为 100.0%，中文为 92.0%——全部 8 例残余失败样本均发生在中文切片。';
    }

    const rows = summarizeSlice(currentDimension);
    tableBody.innerHTML = rows
      .map((r) => {
        const gain = r.ftStrictMatch - r.baseStrictMatch;
        const cls = r.ftStrictMatch < 95 ? 'lora-gap' : 'lora-ok';
        return `
          <tr>
            <td><strong>${r.category}</strong></td>
            <td>${r.count}</td>
            <td>${r.baseStrictMatch.toFixed(1)}%</td>
            <td class="${cls}">${r.ftStrictMatch.toFixed(1)}%</td>
            <td class="lora-ok">+${gain.toFixed(1)} pp</td>
            <td>${r.baseLeakage.toFixed(1)}%</td>
            <td class="lora-ok">${r.ftLeakage.toFixed(1)}%</td>
          </tr>
        `;
      })
      .join('');
  };

  // 2) 训练与验证 Loss 收敛曲线（view 复合：line + lineX 标记最佳 checkpoint）
  const lossChart = new Chart({ container: lossContainer, autoFit: true });
  charts.push(lossChart);
  lossChart.options({
    type: 'view',
    axis: {
      x: { title: '训练步数 (Step)' },
      y: { title: 'Loss' },
    },
    children: [
      {
        type: 'line',
        data: [...lossCurve],
        encode: { x: 'step', y: 'loss', color: 'series' },
        scale: {
          color: {
            domain: ['训练 Loss', '验证 Loss'],
            range: [LOSS_COLORS['训练 Loss'], LOSS_COLORS['验证 Loss']],
          },
          y: { domainMin: 0, domainMax: 0.8 },
        },
        style: { lineWidth: 2 },
      },
      {
        type: 'lineX',
        data: [{ step: META.bestStep }],
        encode: { x: 'step' },
        style: { stroke: '#0f766e', lineDash: [4, 4] },
        labels: [
          {
            text: '最佳 checkpoint-150',
            position: 'top',
            style: { fontSize: 11, fill: '#0f766e' },
          },
        ],
      },
    ],
  });
  void lossChart.render();

  // 3) 错误根因消减对照（横向条形图）
  const errorChart = new Chart({ container: errorContainer, autoFit: true });
  charts.push(errorChart);
  errorChart.options({
    type: 'interval',
    data: buildErrorChartData(),
    coordinate: { transform: [{ type: 'transpose' }] },
    encode: { x: 'reason', y: 'count', color: 'arm' },
    transform: [{ type: 'dodgeX' }],
    scale: {
      color: {
        domain: ['Base 原模型', 'LoRA 微调后'],
        range: [ARM_COLORS['Base 原模型'], ARM_COLORS['LoRA 微调后']],
      },
      y: { domainMin: 0, domainMax: 60 },
    },
    axis: {
      x: { title: false },
      y: { title: '错误计数（可多标签重叠）' },
    },
  });
  void errorChart.render();

  // 4) 推理延迟对比
  const latencyChart = new Chart({ container: latencyContainer, autoFit: true });
  charts.push(latencyChart);
  latencyChart.options({
    type: 'interval',
    data: [...latencyData],
    encode: { x: 'metric', y: 'ms', color: 'arm' },
    transform: [{ type: 'dodgeX' }],
    scale: {
      color: {
        domain: ['Base 原模型', 'LoRA 微调后'],
        range: [ARM_COLORS['Base 原模型'], ARM_COLORS['LoRA 微调后']],
      },
      y: { domainMin: 0, domainMax: 16500 },
    },
    axis: {
      x: { title: false },
      y: { title: '延迟 (ms)' },
    },
    labels: [
      {
        text: (d: LatencyRow) => `${Math.round(d.ms)} ms`,
        position: 'top',
        dy: -14,
        style: { fontSize: 11, fill: '#0f172a', fontWeight: 600 },
      },
    ],
  });
  void latencyChart.render();

  // 绑定交互按钮
  root.querySelectorAll<HTMLButtonElement>('[data-dim]').forEach((btn) => {
    const handler = () => {
      const next = btn.dataset.dim as SliceDimension;
      if (next === currentDimension) return;
      currentDimension = next;
      root.querySelectorAll<HTMLButtonElement>('[data-dim]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.dim === currentDimension));
      });
      renderSlice();
    };
    btn.addEventListener('click', handler);
    listeners.push(() => btn.removeEventListener('click', handler));
  });

  root.querySelectorAll<HTMLButtonElement>('[data-metric]').forEach((btn) => {
    const handler = () => {
      const next = btn.dataset.metric as MetricKey;
      if (next === currentMetric) return;
      currentMetric = next;
      root.querySelectorAll<HTMLButtonElement>('[data-metric]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b.dataset.metric === currentMetric));
      });
      renderSlice();
    };
    btn.addEventListener('click', handler);
    listeners.push(() => btn.removeEventListener('click', handler));
  });

  renderSlice();

  return {
    destroy() {
      listeners.forEach((off) => off());
      charts.forEach((chart) => chart.destroy());
      root.remove();
      styleEl.remove();
    },
  };
}

export const defaultContainer =
  typeof document !== 'undefined' ? document.querySelector<HTMLElement>('#container') : null;

export const demo = defaultContainer ? mountLoraRoutingReport(defaultContainer) : null;
export type { ArmKey, MetricKey, SliceDimension, SliceRow };
