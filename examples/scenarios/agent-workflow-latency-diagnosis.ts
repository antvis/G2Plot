/**
 * Agent 工作流耗时诊断报告
 * 场景：比较串行工作流中慢请求与非慢请求的阶段均值，定位排查起点。
 * 要点：按阶段均值差排序，区分增量份额和累计占比，结合最慢运行核对日志。
 */
import { Chart } from '@antv/g2';

const stages = [
  { key: 'planning', label: '规划' },
  { key: 'retrieval', label: '检索' },
  { key: 'tools', label: '工具执行' },
  { key: 'generation', label: '结果生成' },
] as const;

const slowThresholdMs = 2000;
const timeoutThresholdMs = 3000;

const runs = [
  ...Array.from({ length: 16 }, (_, index) => {
    const sample = index + 1;
    return {
      id: `run-${String(sample).padStart(2, '0')}`,
      planning: 180 + 10 * (sample % 4),
      retrieval: 260 + 20 * (sample % 3),
      tools: 480 + 30 * (sample % 5),
      generation: 420 + 20 * (sample % 4),
    };
  }),
  { id: 'run-17', planning: 210, retrieval: 300, tools: 1280, generation: 450 },
  { id: 'run-18', planning: 220, retrieval: 350, tools: 1630, generation: 500 },
  { id: 'run-19', planning: 220, retrieval: 360, tools: 2010, generation: 610 },
  { id: 'run-20', planning: 230, retrieval: 420, tools: 2250, generation: 700 },
].map((run) => ({
  ...run,
  totalMs: stages.reduce((total, { key }) => total + run[key], 0),
}));

const orderedRuns = [...runs].sort((a, b) => a.totalMs - b.totalMs);
const p95 = orderedRuns[Math.ceil(0.95 * runs.length) - 1].totalMs;
const timeoutCount = runs.filter((run) => run.totalMs >= timeoutThresholdMs).length;
const baseline = runs.filter((run) => run.totalMs < slowThresholdMs);
const slowRuns = runs.filter((run) => run.totalMs >= slowThresholdMs);
const slowestRuns = [...runs]
  .sort((a, b) => b.totalMs - a.totalMs || a.id.localeCompare(b.id))
  .slice(0, 4);
const example = slowestRuns[0];

type Stage = (typeof stages)[number]['key'];
function sum(group: typeof runs, key: Stage | 'totalMs') {
  return group.reduce((total, run) => total + run[key], 0);
}

// 两组样本量不同，先求各自的单次均值。仅在显示时取舍小数。
const slowTotal = sum(slowRuns, 'totalMs');
const hasBothGroups = slowRuns.length > 0 && baseline.length > 0;
const totalDelta = hasBothGroups
  ? slowTotal / slowRuns.length - sum(baseline, 'totalMs') / baseline.length
  : 0;
const comparisons = hasBothGroups
  ? stages.map(({ key, label }) => {
      const baselineMean = sum(baseline, key) / baseline.length;
      const slowSum = sum(slowRuns, key);
      const slowMean = slowSum / slowRuns.length;
      return { key, label, baselineMean, slowMean, slowSum, delta: slowMean - baselineMean };
    }).sort((a, b) => b.delta - a.delta)
  : [];
const lead = comparisons[0];

const formatMs = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 1 }).format;
const formatPercent = new Intl.NumberFormat('zh-CN', {
  style: 'percent',
  maximumFractionDigits: 1,
}).format;
const colors = { baseline: '#547A94', slow: '#CB512D' };
const checks: Record<Stage, string> = {
  planning: '对比规划阶段的模型调用次数与等待时间，确认是否重复规划。',
  retrieval: '对比各次检索的耗时和返回条数，确认是否有慢查询。',
  tools: '找出耗时最长的工具调用，核对是否发生重试，以及外部依赖的响应时间是否增加。',
  generation: '对比首个 Token 等待时间和输出长度，确认耗时增加在哪一步。',
};

const container = document.getElementById('container');
if (!container) throw new Error('Agent 耗时诊断报告需要一个 #container 容器。');

const styles = document.createElement('style');
styles.textContent = `
  .agent-latency-report {
    --muted: #516477;
    --border: #d7e0e7;
    --alert: #a23b1a;
    color: #182c3d;
    background: #fff;
    font: 14px/1.55 system-ui, "Microsoft YaHei", sans-serif;
    font-variant-numeric: tabular-nums;
    max-width: 1100px;
    margin: auto;
    padding: clamp(14px, 3vw, 32px);
    box-sizing: border-box;
  }
  .agent-latency-report * { box-sizing: inherit; }
  .agent-latency-report :is(h1, h2, p) { margin: 0; }
  .agent-latency-report h1 { font-size: 21px; }
  .agent-latency-report h2 { font-size: 16px; }
  .agent-latency-report .detail { color: var(--muted); font-size: 13px; }
  .agent-latency-report :is(header, .summary, .legend, .section-title) {
    display: flex; align-items: baseline; flex-wrap: wrap; gap: 4px 18px;
  }
  .agent-latency-report :is(header, .section-title) { justify-content: space-between; }
  .agent-latency-report .summary {
    margin: 12px 0; border-top: 1px solid var(--border); padding-top: 12px; column-gap: 32px;
  }
  .agent-latency-report .summary strong { margin-left: 6px; font-size: 20px; }
  .agent-latency-report .summary span, .agent-latency-report .detail span { white-space: nowrap; }
  .agent-latency-report .diagnosis {
    border-left: 4px solid ${colors.slow}; padding: 12px 16px; background: #fff5ef;
  }
  .agent-latency-report .diagnosis h2 { font-size: 19px; margin-bottom: 2px; }
  .agent-latency-report .diagnosis strong,
  .agent-latency-report .alert { color: var(--alert); font-weight: 700; }
  .agent-latency-report .evidence {
    display: grid; grid-template-columns: minmax(0, 1.9fr) minmax(270px, 1fr);
    gap: 24px; margin: 22px 0;
  }
  .agent-latency-report .legend { color: var(--muted); font-size: 13px; }
  .agent-latency-report .legend span::before {
    content: ''; display: inline-block; width: 11px; height: 9px; margin-right: 6px;
    background: ${colors.baseline};
  }
  .agent-latency-report .legend span:last-child::before { background: ${colors.slow}; }
  .agent-latency-report .chart-host { height: 230px; margin-block: 6px; }
  .agent-latency-report aside { border-left: 1px solid var(--border); padding-left: 24px; }
  .agent-latency-report aside p { margin-top: 9px; }
  .agent-latency-report aside h2 { margin-bottom: 12px; }
  .agent-latency-report .next-step { border-top: 1px solid var(--border); padding-top: 12px; }
  .agent-latency-report .table-scroll { margin-top: 8px; overflow-x: auto; }
  .agent-latency-report table {
    width: 100%; min-width: 540px; border-collapse: collapse;
    font-size: 13px; text-align: right; white-space: nowrap;
  }
  .agent-latency-report :is(th, td) { border-bottom: 1px solid var(--border); padding: 8px 12px; }
  .agent-latency-report thead { color: var(--muted); background: #f1f5f8; }
  .agent-latency-report th:first-child { text-align: left; }
  .agent-latency-report tbody tr:first-child { background: #fff5ef; }
  .agent-latency-report .mobile-hint { display: none; }
  @media (max-width: 800px) {
    .agent-latency-report .evidence { grid-template-columns: minmax(0, 1fr); gap: 16px; }
    .agent-latency-report aside { border: 0; border-top: 1px solid var(--border); padding: 14px 0 0; }
    .agent-latency-report aside h2 { margin: 0; }
    .agent-latency-report .next-step { border: 0; padding: 0; }
    .agent-latency-report .summary { column-gap: 16px; }
  }
  @media (max-width: 590px) {
    .agent-latency-report h1 { font-size: 19px; }
    .agent-latency-report .diagnosis { padding: 10px 12px; }
    .agent-latency-report .summary { display: grid; grid-template-columns: auto 1fr; }
    .agent-latency-report .summary strong { font-size: 17px; margin-left: 3px; }
    .agent-latency-report .chart-host { height: 212px; }
    .agent-latency-report .mobile-hint { display: inline; }
    .agent-latency-report :is(th, td) { padding: 7px 8px; }
  }
  @media (max-width: 389px) {
    .agent-latency-report .summary .qualifier { display: none; }
    .agent-latency-report .summary { column-gap: 8px; font-size: 12px; }
    .agent-latency-report .summary strong { font-size: 15px; }
    .agent-latency-report .summary .detail { font-size: 12px; }
  }
`;

const report = document.createElement('main');
report.className = 'agent-latency-report';
report.innerHTML = `
  <header>
    <h1>Agent 工作流耗时诊断报告</h1>
    <span class="detail">${runs.length} 次模拟运行 · 四阶段串行</span>
  </header>
  <section class="summary" aria-label="耗时摘要">
    <span><span class="qualifier">端到端 </span>P95 <strong>${formatMs(p95)} ms</strong></span>
    <span>模拟超时率 <strong class="alert">${formatPercent(timeoutCount / runs.length)}</strong>（${timeoutCount}/${runs.length}）</span>
    <span class="detail">慢请求 ≥ ${formatMs(slowThresholdMs)} ms</span>
    <span class="detail">模拟超时 ≥ ${formatMs(timeoutThresholdMs)} ms</span>
  </section>
  ${lead ? `
    <section class="diagnosis">
      <h2>优先排查${lead.label}</h2>
      <p>慢请求平均比非慢请求多用 ${formatMs(totalDelta)} ms，其中${lead.label}多用
        <strong>${formatMs(lead.delta)} ms</strong>，占两组平均耗时差的
        <strong>${formatPercent(lead.delta / totalDelta)}</strong>。</p>
    </section>
    <div class="evidence">
      <section>
        <div class="section-title">
          <h2>各阶段平均耗时（ms）</h2>
          <div class="legend"><span>非慢请求 · ${baseline.length} 条</span><span>慢请求 · ${slowRuns.length} 条</span></div>
        </div>
        <div class="chart-host" role="img"></div>
        <p class="detail">${lead.label}占慢请求累计耗时的 ${formatPercent(lead.slowSum / slowTotal)}
          <span>（${formatMs(lead.slowSum)} / ${formatMs(slowTotal)} ms）</span>。</p>
      </section>
      <aside>
        <h2>先看最慢的一次运行</h2>
        <div class="section-title">
          <strong>${example.id}</strong>
          <span class="alert">${formatMs(example.totalMs)} ms${example.totalMs >= timeoutThresholdMs ? ' · 模拟超时' : ''}</span>
        </div>
        <p>${lead.label}耗时 <strong class="alert">${formatMs(example[lead.key])} ms</strong>，非慢请求均值为 ${formatMs(lead.baselineMean)}&nbsp;ms。</p>
        <p class="next-step"><strong>按 ${example.id} 查调用日志</strong></p>
        <p>${checks[lead.key]}</p>
        <p class="detail">样本只记录阶段耗时，具体原因需查日志验证。</p>
      </aside>
    </div>
  ` : '<p>缺少慢请求或非慢请求，无法比较两组阶段均值。</p>'}
  <section aria-labelledby="agent-latency-run-title">
    <div class="section-title">
      <h2 id="agent-latency-run-title">最慢的四次运行（ms）</h2>
      <span class="detail mobile-hint">横向滚动查看全部阶段</span>
    </div>
    <div class="table-scroll" tabindex="0" role="region" aria-label="分阶段耗时明细">
      <table aria-labelledby="agent-latency-run-title">
        <thead><tr>
          <th scope="col">运行 ID</th><th scope="col">端到端</th>
          ${stages.map(({ label }) => `<th scope="col">${label}</th>`).join('')}
          <th scope="col">状态</th>
        </tr></thead>
        <tbody></tbody>
      </table>
    </div>
  </section>
`;
container.append(styles, report);

const tbody = report.querySelector('tbody')!;
for (const run of slowestRuns) {
  const row = tbody.insertRow();
  const heading = document.createElement('th');
  heading.scope = 'row';
  heading.textContent = run.id;
  row.append(heading);
  row.insertCell().textContent = formatMs(run.totalMs);
  for (const { key } of stages) {
    const cell = row.insertCell();
    cell.textContent = formatMs(run[key]);
    if (run === example && key === lead?.key) cell.className = 'alert';
  }
  const status = row.insertCell();
  const timedOut = run.totalMs >= timeoutThresholdMs;
  status.textContent = timedOut ? '模拟超时' : '未超时';
  status.classList.toggle('alert', timedOut);
}

const chartHost = report.querySelector<HTMLDivElement>('.chart-host');
if (chartHost) {
  const bars = comparisons.flatMap((stage) => [
    { ...stage, group: '非慢请求', mean: stage.baselineMean },
    { ...stage, group: '慢请求', mean: stage.slowMean },
  ]);
  chartHost.setAttribute('aria-label', comparisons.map(({ label, baselineMean, slowMean }) =>
    `${label}平均耗时，非慢请求 ${formatMs(baselineMean)} ms，慢请求 ${formatMs(slowMean)} ms`,
  ).join('。'));
  const chart = new Chart({ container: chartHost, autoFit: true });
  chart.options({
    type: 'interval',
    data: bars,
    transform: [{ type: 'dodgeX', padding: 0.16 }],
    coordinate: { transform: [{ type: 'transpose' }] },
    encode: { x: 'label', y: 'mean', color: 'group' },
    paddingLeft: 62,
    paddingRight: 52,
    paddingTop: 2,
    paddingBottom: 24,
    scale: {
      x: { domain: comparisons.map(({ label }) => label), padding: 0.22 },
      y: { zero: true, nice: true, tickCount: 3 },
      color: { domain: ['非慢请求', '慢请求'], range: [colors.baseline, colors.slow] },
    },
    axis: {
      x: {
        title: false, tick: false, labelAutoHide: false, labelSpacing: 8,
        labelFill: '#243b50', labelOpacity: 1, labelFontSize: 13,
      },
      y: { title: false, tick: false, labelAutoRotate: false, labelFill: '#516477', labelOpacity: 1, grid: true },
    },
    legend: false,
    labels: [{
      text: ({ mean }: { mean: number }) => formatMs(mean),
      position: 'right',
      style: { fill: '#182c3d', fillOpacity: 1, fontSize: 12, textAlign: 'start', dx: 5 },
    }],
    interaction: {
      tooltip: {
        css: {
          '.g2-tooltip': { transition: 'none', padding: '8px 10px' },
          '.g2-tooltip-list-item-marker': { display: 'none' },
          '.g2-tooltip-list-item-value': { 'margin-left': '16px' },
        },
      },
    },
    tooltip: {
      title: 'label',
      items: [
        { field: 'baselineMean', name: '非慢请求均值' },
        { field: 'slowMean', name: '慢请求均值' },
        { field: 'delta', name: '均值差' },
      ].map((item) => ({ ...item, valueFormatter: (value: number) => `${formatMs(value)} ms` })),
    },
  });
  // 窄屏首次悬停时，避免提示框伸出绘图区。
  chart.on('tooltip:show', () => {
    const tip = chartHost.querySelector<HTMLElement>('.g2-tooltip');
    if (!tip) return;
    const { width, height } = tip.getBoundingClientRect();
    const left = Math.min(tip.offsetLeft, chartHost.clientWidth - width);
    const top = Math.min(tip.offsetTop, chartHost.clientHeight - height);
    tip.style.left = `${Math.max(0, left)}px`;
    tip.style.top = `${Math.max(0, top)}px`;
  });
  chart.render();
}
