/**
 * 校园网连接质量监控仪表盘
 * 场景：用一周的模拟校园网断连记录，找出断连最集中的时段和连接成功率最低的 AP 区域
 * 要点：热力图看全校分时段断连分布，条形图比各 AP 区域的连接成功率，明细表给出优先排查建议；
 *       数据为模拟记录，不代表任何学校的真实网络质量
 */
import { Chart } from '@antv/g2';

const DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;
const SLOTS = ['08:00', '10:00', '12:00', '14:00', '16:00', '19:00', '21:00', '23:00'] as const;
const APS = ['宿舍A区AP', '宿舍B区AP', '教学楼AP', '图书馆AP'] as const;

/** 各 AP 区域的断连系数（假设值），宿舍区晚高峰负载高，系数最高。 */
const AP_FACTOR = { 宿舍A区AP: 1.0, 宿舍B区AP: 0.8, 教学楼AP: 0.45, 图书馆AP: 0.35 } as const;

/** 各 AP 区域一周模拟连接成功率（假设值）。 */
const SUCCESS_RATE = { 宿舍A区AP: 0.86, 宿舍B区AP: 0.91, 教学楼AP: 0.97, 图书馆AP: 0.98 } as const;

/** 每天各时段的模拟断连基数（次 / 2 小时），刻画晚间 21:00 前后的尖峰。 */
const BASE = {
  周一: [6, 4, 9, 5, 7, 14, 18, 11],
  周二: [5, 4, 8, 5, 6, 13, 17, 10],
  周三: [7, 5, 10, 6, 8, 15, 19, 12],
  周四: [6, 4, 9, 5, 7, 14, 18, 11],
  周五: [5, 3, 7, 4, 6, 11, 15, 13],
  周六: [3, 3, 5, 4, 5, 9, 14, 12],
  周日: [3, 2, 4, 3, 4, 8, 13, 10],
} satisfies Record<(typeof DAYS)[number], number[]>;

type Ap = (typeof APS)[number];

type DisconnectRecord = {
  day: (typeof DAYS)[number];
  slot: (typeof SLOTS)[number];
  ap: Ap;
  /** 模拟断连次数，由时段基数乘 AP 系数推算，不是真实监测记录 */
  disconnects: number;
};

const buildRecords = (): DisconnectRecord[] =>
  DAYS.flatMap((day) =>
    SLOTS.flatMap((slot, index) =>
      APS.map((ap) => ({
        day,
        slot,
        ap,
        disconnects: Math.round(BASE[day][index] * AP_FACTOR[ap]),
      })),
    ),
  );

export const RECORDS: readonly DisconnectRecord[] = buildRecords();

/** 全校口径：某天某时段所有 AP 区域的合计断连次数。 */
export function slotTotals(records: readonly DisconnectRecord[]) {
  return DAYS.flatMap((day) =>
    SLOTS.map((slot) => ({
      day,
      slot,
      label: day + ' ' + slot,
      total: records
        .filter((row) => row.day === day && row.slot === slot)
        .reduce((sum, row) => sum + row.disconnects, 0),
    })),
  );
}

/** AP 口径：每个区域一周合计断连、峰值时段与模拟连接成功率。 */
export function apSummary(records: readonly DisconnectRecord[]) {
  return APS.map((ap) => {
    const rows = records.filter((row) => row.ap === ap);
    const peak = rows.reduce((best, row) => (row.disconnects > best.disconnects ? row : best), rows[0]);
    return {
      ap,
      total: rows.reduce((sum, row) => sum + row.disconnects, 0),
      peakSlot: peak.day + ' ' + peak.slot,
      peakDisconnects: peak.disconnects,
      successRate: SUCCESS_RATE[ap],
      status: SUCCESS_RATE[ap] < 0.9 ? '低于 90%' : '不低于 90%',
    };
  });
}

const formatInt = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 }).format;
const formatPercent = new Intl.NumberFormat('zh-CN', {
  style: 'percent',
  maximumFractionDigits: 0,
}).format;

const css = `
.campus-wifi { --ink:#1c2733; --muted:#5a6b7a; --paper:#fff; --border:#d7e0e8; --bad:#b3471f; --good:#2f6b4f;
  font:16px/1.55 system-ui,sans-serif; color:var(--ink); background:#eef3f7; padding:clamp(14px,3vw,36px);
  max-width:1280px; margin:0 auto; }
.campus-wifi, .campus-wifi * { box-sizing:border-box; }
.campus-wifi header { padding:4px 0 12px; }
.campus-wifi h1 { margin:4px 0 8px; font-size:clamp(25px,4vw,40px); line-height:1.18; }
.campus-wifi h2 { margin:0 0 8px; font-size:19px; }
.campus-wifi p { margin:4px 0 8px; }
.campus-wifi .eyebrow { font-weight:750; color:var(--good); letter-spacing:.06em; }
.campus-wifi .caption { color:var(--muted); font-size:.9rem; }
.campus-wifi .metrics, .campus-wifi .charts { display:grid; gap:12px; margin:12px 0; }
.campus-wifi .metrics { grid-template-columns:repeat(4,minmax(0,1fr)); }
.campus-wifi .charts { grid-template-columns:minmax(0,1.25fr) minmax(0,1fr); }
.campus-wifi .panel { min-width:0; border:1px solid var(--border); padding:14px; background:var(--paper); border-radius:12px; }
.campus-wifi .figure-chart { height:320px; min-width:0; }
.campus-wifi .metric-label { font-size:.875rem; color:var(--muted); }
.campus-wifi .metric-value { font-size:clamp(20px,2.4vw,28px); line-height:1.2; font-weight:750; overflow-wrap:anywhere; margin-top:4px; }
.campus-wifi .metric-note { font-size:.8125rem; color:var(--muted); margin-top:2px; }
.campus-wifi .advice { border-left:4px solid var(--bad); background:#fdf3ee; padding:12px 16px; }
.campus-wifi .advice h2 { font-size:18px; margin-bottom:4px; }
.campus-wifi .table-scroll { overflow:auto; }
.campus-wifi table { border-collapse:collapse; width:100%; font-size:.875rem; }
.campus-wifi caption { text-align:left; color:var(--muted); margin-bottom:10px; }
.campus-wifi th, .campus-wifi td { border-bottom:1px solid var(--border); padding:8px; text-align:left; }
.campus-wifi thead th { background:#f4f8fb; white-space:nowrap; }
.campus-wifi tbody th { white-space:nowrap; }
.campus-wifi td.number { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
.campus-wifi .bad { color:var(--bad); font-weight:750; }
.campus-wifi .good { color:var(--good); font-weight:750; }
.campus-wifi .chart-warning { color:#843c16; font-weight:700; }
.campus-wifi .table-scroll:focus-visible { outline:3px solid var(--good); outline-offset:2px; }
@media (max-width:900px) { .campus-wifi .charts { grid-template-columns:1fr; } .campus-wifi .metrics { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width:520px) { .campus-wifi .metrics { grid-template-columns:1fr; } .campus-wifi .panel { padding:9px; } }
`;

function element<K extends keyof HTMLElementTagNameMap>(tag: K, className = '', text?: string) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function summaryCard(label: string, value: string, note: string) {
  const panel = element('div', 'panel');
  panel.append(element('div', 'metric-label', label), element('div', 'metric-value', value), element('div', 'metric-note', note));
  return panel;
}

function chartPanel(title: string, description: string) {
  const figure = element('section', 'panel');
  const container = element('div', 'figure-chart');
  container.setAttribute('role', 'img');
  container.setAttribute('aria-label', title + '；' + description + '；下方表格提供等价数值');
  figure.append(element('h2', '', title), element('p', 'caption', description), container);
  return { figure, container };
}

function advicePanel(worst: ReturnType<typeof apSummary>[number]) {
  const panel = element('section', 'advice');
  panel.append(
    element('h2', '', '优先排查' + worst.ap),
    element('p', '', '它一周模拟断连 ' + formatInt(worst.total) + ' 次，为四个区域最高，峰值出现在 ' +
      worst.peakSlot + '（' + formatInt(worst.peakDisconnects) + ' 次 / 2 小时），模拟连接成功率只有 ' +
      formatPercent(worst.successRate) + '。'),
    element('p', '', '断连集中在晚间 19:00—23:00，尤其是 21:00 前后。建议先核对该区域晚高峰的 AP 负载、信道干扰与保活策略，再决定是否增补 AP 或调整漫游阈值。'),
    element('p', 'caption', '数据为模拟断连记录，不是真实监测数据；成功率为假设值。'),
  );
  return panel;
}

function detailPanel(summaries: ReturnType<typeof apSummary>) {
  const panel = element('section', 'panel');
  panel.append(element('h2', '', '各 AP 区域连接质量明细'));
  const scroll = element('div', 'table-scroll');
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', '各 AP 区域连接质量明细，可横向滚动');
  const table = element('table');
  table.append(element('caption', '', '断连次数为模拟记录合计；连接成功率为假设值，低于 90% 的区域优先排查'));
  const head = table.createTHead().insertRow();
  for (const label of ['AP 区域', '一周模拟断连（次）', '断连峰值时段', '峰值断连（次 / 2 小时）', '模拟连接成功率']) {
    const th = element('th', '', label);
    th.scope = 'col';
    head.append(th);
  }
  const tbody = table.createTBody();
  for (const item of summaries) {
    const tr = tbody.insertRow();
    const label = element('th', '', item.ap);
    label.scope = 'row';
    tr.append(label);
    tr.append(element('td', 'number', formatInt(item.total)));
    tr.append(element('td', '', item.peakSlot));
    tr.append(element('td', 'number', formatInt(item.peakDisconnects)));
    tr.append(element('td', item.successRate < 0.9 ? 'number bad' : 'number good', formatPercent(item.successRate)));
  }
  scroll.append(table);
  panel.append(scroll);
  return panel;
}

export function mount(container: HTMLElement) {
  const summaries = apSummary(RECORDS).sort((a, b) => a.successRate - b.successRate);
  const worst = summaries[0];
  const heat = slotTotals(RECORDS);
  const peakSlot = heat.reduce((best, item) => (item.total > best.total ? item : best), heat[0]);
  const totalDisconnects = RECORDS.reduce((sum, row) => sum + row.disconnects, 0);

  const root = element('article', 'campus-wifi');
  const styles = element('style', '', css);
  const header = element('header');
  header.append(
    element('p', 'eyebrow', '校园网 · 一周模拟监测 · 模拟数据'),
    element('h1', '', '校园网什么时候最容易掉线？'),
    element('p', '', '用一周的模拟断连记录，按天、时段和 AP 区域拆开看：断连最集中的是哪天几点，哪个区域的连接成功率最低。'),
    element('p', 'caption', '断连次数由时段基数与 AP 系数推算；连接成功率为假设值，不代表真实网络质量'),
  );
  const metrics = element('div', 'metrics');
  metrics.append(
    summaryCard('断连最高时段', peakSlot.day + ' ' + peakSlot.slot, '全校合计 ' + formatInt(peakSlot.total) + ' 次 / 2 小时'),
    summaryCard('成功率最低的区域', worst.ap, '模拟连接成功率 ' + formatPercent(worst.successRate) + '；建议优先排查'),
    summaryCard('一周模拟断连', formatInt(totalDisconnects) + ' 次', '7 天 × 8 个时段 × 4 个 AP 区域'),
    summaryCard('晚高峰占比', formatPercent(
      RECORDS.filter((row) => ['19:00', '21:00', '23:00'].includes(row.slot))
        .reduce((sum, row) => sum + row.disconnects, 0) / totalDisconnects,
    ), '19:00—23:00 三个时段的断连占全周比例'),
  );
  const charts = element('div', 'charts');
  const heatPanel = chartPanel('全校分时段断连（次 / 2 小时）', '行是星期，列是时段；颜色越深表示全校合计断连次数越多');
  const barPanel = chartPanel('各 AP 区域连接成功率', '模拟连接成功率，虚线为 90% 排查阈值');
  charts.append(heatPanel.figure, barPanel.figure);
  root.append(styles, header, metrics, charts, advicePanel(worst), detailPanel(summaries));
  container.append(root);

  const heatChart = new Chart({ container: heatPanel.container, autoFit: true });
  heatChart.options({
    type: 'cell',
    data: heat,
    encode: { x: 'slot', y: 'day', color: 'total' },
    scale: {
      x: { domain: [...SLOTS] },
      y: { domain: [...DAYS] },
      color: { type: 'sequential', palette: 'YlOrRd' },
    },
    style: { inset: 2, radius: 2 },
    axis: { x: { title: false }, y: { title: false } },
    legend: false,
    labels: [{
      text: (d: { total: number }) => formatInt(d.total),
      style: {
        fontSize: 11,
        fill: (d: { total: number }) => (d.total > 34 ? '#fff' : '#333'),
      },
    }],
    tooltip: {
      title: 'label',
      items: [{ field: 'total', name: '全校合计（次）', valueFormatter: (v: number) => formatInt(v) }],
    },
  });

  const barChart = new Chart({ container: barPanel.container, autoFit: true });
  barChart.options({
    type: 'view',
    coordinate: { transform: [{ type: 'transpose' }] },
    axis: { x: { title: false, labelAutoHide: false }, y: { title: '连接成功率' } },
    children: [
      {
        type: 'interval',
        data: [...summaries],
        encode: { x: 'ap', y: 'successRate', color: 'status' },
        scale: {
          x: { domain: summaries.map((item) => item.ap) },
          y: { domain: [0, 1], nice: false },
          color: { domain: ['低于 90%', '不低于 90%'], range: ['#b3471f', '#2f6b4f'] },
        },
        style: { radius: 4 },
        tooltip: {
          title: 'ap',
          items: [
            { field: 'successRate', name: '模拟连接成功率', valueFormatter: (v: number) => formatPercent(v) },
            { field: 'total', name: '一周模拟断连（次）', valueFormatter: (v: number) => formatInt(v) },
            { field: 'peakSlot', name: '断连峰值时段' },
          ],
        },
      },
      {
        type: 'line',
        data: summaries.map((item) => ({ ap: item.ap, limit: 0.9 })),
        encode: { x: 'ap', y: 'limit' },
        style: { stroke: '#5a6b7a', lineDash: [4, 4] },
        tooltip: false,
      },
    ],
    legend: false,
  });

  let destroyed = false;
  const ready = Promise.all([heatChart.render(), barChart.render()]).then(() => {
    if (!destroyed) root.dataset.ready = 'true';
  }).catch((error: unknown) => {
    if (destroyed) return;
    root.dataset.ready = 'error';
    header.append(element('p', 'chart-warning', '图表未能渲染；仍可在明细表核对各区域连接质量'));
    throw error;
  });

  return {
    ready,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      heatChart.destroy();
      barChart.destroy();
      root.remove();
    },
  };
}

const container = typeof document === 'undefined' ? null : document.getElementById('container');
if (container) {
  mount(container).ready.catch(() => undefined);
}
