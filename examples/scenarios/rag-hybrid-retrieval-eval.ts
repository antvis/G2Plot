/**
 * Hybrid RAG 混合检索策略评测报告
 * 场景：面向 AI 应用工程师，对比 BM25、Dense 向量与 Hybrid RRF 三种检索策略在 4 类查询上的 Recall@5、MRR@5 与 P95 延迟，并拆解召回失败根因。
 * 要点：从空 #container 启动，组合 KPI 指标卡、G2 v5 分组柱状图、失败根因/延迟对照图与可筛选明细表，支持交互切换与 Chart 实例安全销毁。
 */
import { Chart } from '@antv/g2';

type StrategyKey = 'bm25' | 'dense' | 'hybrid';
type QueryCategory = '精确报错码/API' | '语义改写' | '跨文档多跳' | '长尾专有名词';
type MetricKey = 'recallAt5' | 'mrrAt5';
type FailureReason = 'none' | 'lexical_miss' | 'semantic_drift' | 'chunk_split' | 'rank_cutoff';

interface QueryEvalRow {
  queryId: string;
  category: QueryCategory;
  strategy: StrategyKey;
  recallAt5: number; // 0 | 1（Top-5 是否命中标准答案文档）
  mrrAt5: number; // 0 | 1/rank（Top-5 首个命中倒数排名）
  latencyMs: number;
  failureReason: FailureReason;
}

const STRATEGIES: ReadonlyArray<{ key: StrategyKey; label: string; color: string }> = [
  { key: 'bm25', label: 'BM25', color: '#64748B' },
  { key: 'dense', label: 'Dense 向量', color: '#2563EB' },
  { key: 'hybrid', label: 'Hybrid RRF', color: '#0F766E' },
];

const CATEGORIES: ReadonlyArray<QueryCategory> = [
  '精确报错码/API',
  '语义改写',
  '跨文档多跳',
  '长尾专有名词',
];

const FAILURE_LABELS: Record<Exclude<FailureReason, 'none'>, string> = {
  lexical_miss: '关键词未命中',
  semantic_drift: '语义漂移',
  chunk_split: '切片截断',
  rank_cutoff: 'Top-5 截断',
};

// 36 条代表性评测查询 × 3 种策略 = 108 条确定性自包含评测记录
const baseQueries: ReadonlyArray<{
  id: string;
  category: QueryCategory;
  bm25Rank: number; // 0 表示 Top-5 未命中，1..5 表示命中位次
  denseRank: number;
  hybridRank: number;
  bm25Ms: number;
  denseMs: number;
  hybridMs: number;
  bm25Fail: FailureReason;
  denseFail: FailureReason;
  hybridFail: FailureReason;
}> = [
  // 1. 精确报错码/API (9)
  { id: 'Q-01', category: '精确报错码/API', bm25Rank: 1, denseRank: 4, hybridRank: 1, bm25Ms: 18, denseMs: 42, hybridMs: 56, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-02', category: '精确报错码/API', bm25Rank: 1, denseRank: 0, hybridRank: 1, bm25Ms: 16, denseMs: 44, hybridMs: 54, bm25Fail: 'none', denseFail: 'semantic_drift', hybridFail: 'none' },
  { id: 'Q-03', category: '精确报错码/API', bm25Rank: 2, denseRank: 0, hybridRank: 1, bm25Ms: 19, denseMs: 45, hybridMs: 58, bm25Fail: 'none', denseFail: 'semantic_drift', hybridFail: 'none' },
  { id: 'Q-04', category: '精确报错码/API', bm25Rank: 1, denseRank: 3, hybridRank: 1, bm25Ms: 17, denseMs: 41, hybridMs: 53, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-05', category: '精确报错码/API', bm25Rank: 1, denseRank: 0, hybridRank: 2, bm25Ms: 21, denseMs: 46, hybridMs: 60, bm25Fail: 'none', denseFail: 'lexical_miss', hybridFail: 'none' },
  { id: 'Q-06', category: '精确报错码/API', bm25Rank: 2, denseRank: 2, hybridRank: 1, bm25Ms: 18, denseMs: 43, hybridMs: 55, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-07', category: '精确报错码/API', bm25Rank: 0, denseRank: 4, hybridRank: 3, bm25Ms: 20, denseMs: 48, hybridMs: 62, bm25Fail: 'lexical_miss', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-08', category: '精确报错码/API', bm25Rank: 1, denseRank: 5, hybridRank: 1, bm25Ms: 17, denseMs: 44, hybridMs: 57, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-09', category: '精确报错码/API', bm25Rank: 0, denseRank: 0, hybridRank: 0, bm25Ms: 22, denseMs: 49, hybridMs: 63, bm25Fail: 'chunk_split', denseFail: 'chunk_split', hybridFail: 'chunk_split' },

  // 2. 语义改写 (9)
  { id: 'Q-10', category: '语义改写', bm25Rank: 0, denseRank: 1, hybridRank: 1, bm25Ms: 19, denseMs: 43, hybridMs: 58, bm25Fail: 'lexical_miss', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-11', category: '语义改写', bm25Rank: 0, denseRank: 1, hybridRank: 2, bm25Ms: 20, denseMs: 45, hybridMs: 59, bm25Fail: 'lexical_miss', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-12', category: '语义改写', bm25Rank: 4, denseRank: 1, hybridRank: 1, bm25Ms: 18, denseMs: 42, hybridMs: 55, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-13', category: '语义改写', bm25Rank: 0, denseRank: 2, hybridRank: 2, bm25Ms: 21, denseMs: 47, hybridMs: 61, bm25Fail: 'lexical_miss', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-14', category: '语义改写', bm25Rank: 0, denseRank: 2, hybridRank: 1, bm25Ms: 19, denseMs: 44, hybridMs: 57, bm25Fail: 'lexical_miss', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-15', category: '语义改写', bm25Rank: 3, denseRank: 1, hybridRank: 1, bm25Ms: 18, denseMs: 41, hybridMs: 54, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-16', category: '语义改写', bm25Rank: 0, denseRank: 3, hybridRank: 3, bm25Ms: 22, denseMs: 46, hybridMs: 62, bm25Fail: 'lexical_miss', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-17', category: '语义改写', bm25Rank: 5, denseRank: 2, hybridRank: 2, bm25Ms: 17, denseMs: 43, hybridMs: 56, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-18', category: '语义改写', bm25Rank: 0, denseRank: 0, hybridRank: 0, bm25Ms: 23, denseMs: 50, hybridMs: 64, bm25Fail: 'lexical_miss', denseFail: 'semantic_drift', hybridFail: 'semantic_drift' },

  // 3. 跨文档多跳 (9)
  { id: 'Q-19', category: '跨文档多跳', bm25Rank: 0, denseRank: 3, hybridRank: 2, bm25Ms: 24, denseMs: 51, hybridMs: 67, bm25Fail: 'lexical_miss', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-20', category: '跨文档多跳', bm25Rank: 4, denseRank: 4, hybridRank: 2, bm25Ms: 22, denseMs: 49, hybridMs: 65, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-21', category: '跨文档多跳', bm25Rank: 0, denseRank: 0, hybridRank: 4, bm25Ms: 25, denseMs: 52, hybridMs: 69, bm25Fail: 'rank_cutoff', denseFail: 'rank_cutoff', hybridFail: 'none' },
  { id: 'Q-22', category: '跨文档多跳', bm25Rank: 0, denseRank: 2, hybridRank: 1, bm25Ms: 21, denseMs: 48, hybridMs: 64, bm25Fail: 'lexical_miss', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-23', category: '跨文档多跳', bm25Rank: 5, denseRank: 0, hybridRank: 3, bm25Ms: 23, denseMs: 50, hybridMs: 66, bm25Fail: 'none', denseFail: 'semantic_drift', hybridFail: 'none' },
  { id: 'Q-24', category: '跨文档多跳', bm25Rank: 0, denseRank: 0, hybridRank: 0, bm25Ms: 26, denseMs: 54, hybridMs: 71, bm25Fail: 'chunk_split', denseFail: 'chunk_split', hybridFail: 'chunk_split' },
  { id: 'Q-25', category: '跨文档多跳', bm25Rank: 0, denseRank: 5, hybridRank: 3, bm25Ms: 24, denseMs: 51, hybridMs: 68, bm25Fail: 'rank_cutoff', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-26', category: '跨文档多跳', bm25Rank: 0, denseRank: 0, hybridRank: 0, bm25Ms: 25, denseMs: 55, hybridMs: 72, bm25Fail: 'rank_cutoff', denseFail: 'rank_cutoff', hybridFail: 'rank_cutoff' },
  { id: 'Q-27', category: '跨文档多跳', bm25Rank: 3, denseRank: 3, hybridRank: 2, bm25Ms: 22, denseMs: 49, hybridMs: 63, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },

  // 4. 长尾专有名词 (9)
  { id: 'Q-28', category: '长尾专有名词', bm25Rank: 1, denseRank: 0, hybridRank: 1, bm25Ms: 18, denseMs: 45, hybridMs: 58, bm25Fail: 'none', denseFail: 'semantic_drift', hybridFail: 'none' },
  { id: 'Q-29', category: '长尾专有名词', bm25Rank: 2, denseRank: 0, hybridRank: 1, bm25Ms: 19, denseMs: 44, hybridMs: 57, bm25Fail: 'none', denseFail: 'semantic_drift', hybridFail: 'none' },
  { id: 'Q-30', category: '长尾专有名词', bm25Rank: 1, denseRank: 4, hybridRank: 1, bm25Ms: 17, denseMs: 43, hybridMs: 55, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-31', category: '长尾专有名词', bm25Rank: 2, denseRank: 0, hybridRank: 2, bm25Ms: 20, denseMs: 46, hybridMs: 60, bm25Fail: 'none', denseFail: 'semantic_drift', hybridFail: 'none' },
  { id: 'Q-32', category: '长尾专有名词', bm25Rank: 1, denseRank: 5, hybridRank: 1, bm25Ms: 18, denseMs: 42, hybridMs: 54, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-33', category: '长尾专有名词', bm25Rank: 0, denseRank: 3, hybridRank: 2, bm25Ms: 21, denseMs: 47, hybridMs: 61, bm25Fail: 'lexical_miss', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-34', category: '长尾专有名词', bm25Rank: 1, denseRank: 0, hybridRank: 2, bm25Ms: 19, denseMs: 45, hybridMs: 59, bm25Fail: 'none', denseFail: 'lexical_miss', hybridFail: 'none' },
  { id: 'Q-35', category: '长尾专有名词', bm25Rank: 3, denseRank: 4, hybridRank: 2, bm25Ms: 20, denseMs: 44, hybridMs: 57, bm25Fail: 'none', denseFail: 'none', hybridFail: 'none' },
  { id: 'Q-36', category: '长尾专有名词', bm25Rank: 0, denseRank: 0, hybridRank: 0, bm25Ms: 23, denseMs: 49, hybridMs: 65, bm25Fail: 'chunk_split', denseFail: 'semantic_drift', hybridFail: 'chunk_split' },
];

function rankToMrr(rank: number): number {
  return rank > 0 ? Number((1 / rank).toFixed(4)) : 0;
}

const evalRows: QueryEvalRow[] = baseQueries.flatMap((q) => [
  {
    queryId: q.id,
    category: q.category,
    strategy: 'bm25',
    recallAt5: q.bm25Rank > 0 ? 1 : 0,
    mrrAt5: rankToMrr(q.bm25Rank),
    latencyMs: q.bm25Ms,
    failureReason: q.bm25Fail,
  },
  {
    queryId: q.id,
    category: q.category,
    strategy: 'dense',
    recallAt5: q.denseRank > 0 ? 1 : 0,
    mrrAt5: rankToMrr(q.denseRank),
    latencyMs: q.denseMs,
    failureReason: q.denseFail,
  },
  {
    queryId: q.id,
    category: q.category,
    strategy: 'hybrid',
    recallAt5: q.hybridRank > 0 ? 1 : 0,
    mrrAt5: rankToMrr(q.hybridRank),
    latencyMs: q.hybridMs,
    failureReason: q.hybridFail,
  },
]);

function mean(nums: number[]): number {
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : 0;
}

function percentile95(nums: number[]): number {
  if (!nums.length) return 0;
  const sorted = [...nums].sort((a, b) => a - b);
  return sorted[Math.ceil(0.95 * sorted.length) - 1];
}

const fmtPct = (v: number) => `${(v * 100).toFixed(1)}%`;
const fmtNum = (v: number) => v.toFixed(3);

const container = document.getElementById('container');
if (!container) throw new Error('Hybrid RAG 检索评测报告需要一个 #container 容器。');
const hostContainer = container;

const styleEl = document.createElement('style');
styleEl.textContent = `
  .rag-eval-report {
    --ink: #0f172a;
    --muted: #475569;
    --border: #cbd5e1;
    --paper: #f8fafc;
    --accent: #0f766e;
    color: var(--ink);
    background: #fff;
    font: 14px/1.55 system-ui, "Microsoft YaHei", sans-serif;
    font-variant-numeric: tabular-nums;
    max-width: 1120px;
    margin: auto;
    padding: clamp(14px, 3vw, 28px);
    box-sizing: border-box;
  }
  .rag-eval-report * { box-sizing: inherit; }
  .rag-eval-report :is(h1, h2, h3, p) { margin: 0; }
  .rag-eval-report h1 { font-size: 22px; }
  .rag-eval-report h2 { font-size: 16px; margin-bottom: 4px; }
  .rag-eval-report .sub { color: var(--muted); font-size: 13px; }
  .rag-eval-report .controls {
    display: flex; flex-wrap: wrap; align-items: center; gap: 10px 16px;
    margin: 14px 0; padding: 12px 14px; background: var(--paper); border: 1px solid var(--border);
  }
  .rag-eval-report label { font-size: 13px; color: var(--muted); display: flex; align-items: center; gap: 6px; }
  .rag-eval-report select, .rag-eval-report button {
    min-height: 34px; padding: 4px 10px; border: 1px solid var(--ink); background: #fff;
    color: var(--ink); font: inherit; font-size: 13px; cursor: pointer;
  }
  .rag-eval-report button:disabled { border-color: var(--border); color: var(--muted); cursor: default; }
  .rag-eval-report .kpis {
    display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 12px; margin-bottom: 18px;
  }
  .rag-eval-report .kpi {
    border: 1px solid var(--border); padding: 12px 14px; background: var(--paper);
  }
  .rag-eval-report .kpi-label { font-size: 12px; color: var(--muted); }
  .rag-eval-report .kpi-val { font-size: 22px; font-weight: 700; margin-top: 2px; }
  .rag-eval-report .charts {
    display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 18px; margin-bottom: 18px;
  }
  .rag-eval-report .card { border: 1px solid var(--border); padding: 14px; min-width: 0; }
  .rag-eval-report .chart-host { height: 240px; margin-top: 8px; }
  .rag-eval-report .table-scroll { overflow-x: auto; margin-top: 8px; }
  .rag-eval-report table {
    width: 100%; min-width: 620px; border-collapse: collapse; font-size: 13px; white-space: nowrap;
  }
  .rag-eval-report :is(th, td) {
    border-bottom: 1px solid var(--border); padding: 8px 10px; text-align: left;
  }
  .rag-eval-report thead { background: var(--paper); color: var(--muted); }
  @media (max-width: 780px) {
    .rag-eval-report .kpis { grid-template-columns: repeat(2, minmax(0, 1fr)); }
    .rag-eval-report .charts { grid-template-columns: minmax(0, 1fr); }
  }
`;

container.innerHTML = '';
container.appendChild(styleEl);

const root = document.createElement('section');
root.className = 'rag-eval-report';
root.innerHTML = `
  <header>
    <h1>Hybrid RAG 混合检索策略评测报告</h1>
    <p class="sub">基于 36 条企业知识库典型查询（4 类场景 × 3 种检索策略，共 108 条自包含评测记录），对比 Recall@5、MRR@5 与 P95 延迟</p>
  </header>
  <div class="controls">
    <label>查询类别
      <select id="rag-cat-select">
        <option value="all">全部 4 类（36 条查询）</option>
        ${CATEGORIES.map((c) => `<option value="${c}">${c}</option>`).join('')}
      </select>
    </label>
    <label>主对比指标
      <select id="rag-metric-select">
        <option value="recallAt5">Recall@5（Top-5 命中率）</option>
        <option value="mrrAt5">MRR@5（首命中倒数排名）</option>
      </select>
    </label>
    <button type="button" id="rag-reset-btn" disabled>重置筛选</button>
    <span class="sub" id="rag-status" role="status"></span>
  </div>
  <div class="kpis" id="rag-kpis"></div>
  <div class="charts">
    <div class="card">
      <h2 id="rag-chart1-title"></h2>
      <p class="sub">按查询类别拆解 BM25、Dense 向量与 Hybrid RRF 表现</p>
      <div class="chart-host" id="rag-chart-1"></div>
    </div>
    <div class="card">
      <h2>未命中根因分布对照</h2>
      <p class="sub" id="rag-chart2-sub"></p>
      <div class="chart-host" id="rag-chart-2"></div>
    </div>
  </div>
  <div class="card">
    <h2 id="rag-table-title"></h2>
    <p class="sub">展示当前筛选下至少有一种策略未命中的查询（按混合策略仍未命中优先），辅助定位切片或重排优化方向</p>
    <div class="table-scroll">
      <table>
        <thead>
          <tr>
            <th>查询 ID</th>
            <th>查询类别</th>
            <th>BM25 命中</th>
            <th>Dense 命中</th>
            <th>Hybrid RRF 命中</th>
            <th>Hybrid 延迟</th>
            <th>Hybrid 未命中原因</th>
          </tr>
        </thead>
        <tbody id="rag-tbody"></tbody>
      </table>
    </div>
  </div>
`;
container.appendChild(root);

const catSelect = root.querySelector('#rag-cat-select') as HTMLSelectElement;
const metricSelect = root.querySelector('#rag-metric-select') as HTMLSelectElement;
const resetBtn = root.querySelector('#rag-reset-btn') as HTMLButtonElement;
const statusEl = root.querySelector('#rag-status') as HTMLElement;
const kpisEl = root.querySelector('#rag-kpis') as HTMLElement;
const chart1TitleEl = root.querySelector('#rag-chart1-title') as HTMLElement;
const chart2SubEl = root.querySelector('#rag-chart2-sub') as HTMLElement;
const tableTitleEl = root.querySelector('#rag-table-title') as HTMLElement;
const tbodyEl = root.querySelector('#rag-tbody') as HTMLElement;

const chart1Host = root.querySelector('#rag-chart-1') as HTMLElement;
const chart2Host = root.querySelector('#rag-chart-2') as HTMLElement;

const chart1 = new Chart({ container: chart1Host, autoFit: true });
const chart2 = new Chart({ container: chart2Host, autoFit: true });

function renderAll() {
  const selectedCat = catSelect.value as 'all' | QueryCategory;
  const selectedMetric = metricSelect.value as MetricKey;
  resetBtn.disabled = selectedCat === 'all' && selectedMetric === 'recallAt5';

  const scopedRows = evalRows.filter((r) => selectedCat === 'all' || r.category === selectedCat);
  const scopedQueries = baseQueries.filter(
    (q) => selectedCat === 'all' || q.category === selectedCat,
  );
  statusEl.textContent = `当前范围：${scopedQueries.length} 条查询（${scopedRows.length} 条策略记录）`;

  const byStrategy = STRATEGIES.map((s) => {
    const rows = scopedRows.filter((r) => r.strategy === s.key);
    return {
      ...s,
      recall: mean(rows.map((r) => r.recallAt5)),
      mrr: mean(rows.map((r) => r.mrrAt5)),
      p95: percentile95(rows.map((r) => r.latencyMs)),
      misses: rows.filter((r) => r.recallAt5 === 0).length,
    };
  });
  const [bm25Stat, denseStat, hybridStat] = byStrategy;
  const bestSingleRecall = Math.max(bm25Stat.recall, denseStat.recall);
  const gainPts = (hybridStat.recall - bestSingleRecall) * 100;

  kpisEl.innerHTML = `
    <div class="kpi"><div class="kpi-label">Hybrid RRF Recall@5</div><div class="kpi-val">${fmtPct(hybridStat.recall)}</div><div class="sub">较最佳单路 +${gainPts.toFixed(1)} pts</div></div>
    <div class="kpi"><div class="kpi-label">Hybrid RRF MRR@5</div><div class="kpi-val">${fmtNum(hybridStat.mrr)}</div><div class="sub">BM25 ${fmtNum(bm25Stat.mrr)} / Dense ${fmtNum(denseStat.mrr)}</div></div>
    <div class="kpi"><div class="kpi-label">Hybrid P95 延迟</div><div class="kpi-val">${hybridStat.p95} ms</div><div class="sub">BM25 ${bm25Stat.p95} ms / Dense ${denseStat.p95} ms</div></div>
    <div class="kpi"><div class="kpi-label">Hybrid 未命中数</div><div class="kpi-val">${hybridStat.misses} / ${scopedQueries.length}</div><div class="sub">BM25 ${bm25Stat.misses} / Dense ${denseStat.misses}</div></div>
  `;

  const activeCats = selectedCat === 'all' ? CATEGORIES : [selectedCat];
  const metricLabel = selectedMetric === 'recallAt5' ? 'Recall@5' : 'MRR@5';
  chart1TitleEl.textContent = `各类别查询的 ${metricLabel} 对比`;

  const chart1Data = activeCats.flatMap((cat) =>
    STRATEGIES.map((s) => {
      const rows = scopedRows.filter((r) => r.category === cat && r.strategy === s.key);
      const val = mean(rows.map((r) => r[selectedMetric]));
      return {
        category: cat,
        strategy: s.label,
        value: selectedMetric === 'recallAt5' ? Number((val * 100).toFixed(1)) : Number(val.toFixed(3)),
      };
    }),
  );

  chart1.options({
    type: 'interval',
    data: chart1Data,
    encode: { x: 'category', y: 'value', color: 'strategy' },
    transform: [{ type: 'dodgeX' }],
    scale: {
      color: { range: STRATEGIES.map((s) => s.color) },
      y: { domainMin: 0, domainMax: selectedMetric === 'recallAt5' ? 100 : 1 },
    },
    axis: {
      x: { title: '查询类别' },
      y: { title: selectedMetric === 'recallAt5' ? 'Recall@5 (%)' : 'MRR@5' },
    },
    legend: { color: { position: 'top' } },
  });
  void chart1.render();

  // Chart 2: Failure reasons count across strategies (shows why Hybrid reduces misses)
  const failReasons: Array<Exclude<FailureReason, 'none'>> = [
    'lexical_miss',
    'semantic_drift',
    'chunk_split',
    'rank_cutoff',
  ];
  const chart2Data = failReasons.flatMap((reason) =>
    STRATEGIES.map((s) => ({
      reason: FAILURE_LABELS[reason],
      strategy: s.label,
      count: scopedRows.filter((r) => r.strategy === s.key && r.failureReason === reason).length,
    })),
  );
  chart2SubEl.textContent = `未命中次数按根因拆解（BM25 ${bm25Stat.misses} 次、Dense ${denseStat.misses} 次、Hybrid ${hybridStat.misses} 次）`;

  chart2.options({
    type: 'interval',
    data: chart2Data,
    encode: { x: 'reason', y: 'count', color: 'strategy' },
    transform: [{ type: 'dodgeX' }],
    scale: { color: { range: STRATEGIES.map((s) => s.color) } },
    axis: { x: { title: '未命中根因' }, y: { title: '查询条数' } },
    legend: { color: { position: 'top' } },
  });
  void chart2.render();

  const missQueries = [...scopedQueries]
    .filter((q) => q.bm25Rank === 0 || q.denseRank === 0 || q.hybridRank === 0)
    .sort((a, b) => Number(a.hybridRank > 0) - Number(b.hybridRank > 0) || a.id.localeCompare(b.id));

  tableTitleEl.textContent = `未命中与单路补齐明细（${missQueries.length} / ${scopedQueries.length} 条）`;
  tbodyEl.innerHTML = missQueries
    .map(
      (q) => `
      <tr>
        <td>${q.id}</td>
        <td>${q.category}</td>
        <td>${q.bm25Rank > 0 ? `Top-${q.bm25Rank}` : '未命中'}</td>
        <td>${q.denseRank > 0 ? `Top-${q.denseRank}` : '未命中'}</td>
        <td>${q.hybridRank > 0 ? `Top-${q.hybridRank}` : '未命中'}</td>
        <td>${q.hybridMs} ms</td>
        <td>${q.hybridFail === 'none' ? '已由混合融合补齐' : FAILURE_LABELS[q.hybridFail]}</td>
      </tr>`,
    )
    .join('');
}

const onFilterChange = () => renderAll();
const onReset = () => {
  catSelect.value = 'all';
  metricSelect.value = 'recallAt5';
  renderAll();
};

catSelect.addEventListener('change', onFilterChange);
metricSelect.addEventListener('change', onFilterChange);
resetBtn.addEventListener('click', onReset);

renderAll();

export function destroy() {
  catSelect.removeEventListener('change', onFilterChange);
  metricSelect.removeEventListener('change', onFilterChange);
  resetBtn.removeEventListener('click', onReset);
  chart1.destroy();
  chart2.destroy();
  hostContainer.innerHTML = '';
}
