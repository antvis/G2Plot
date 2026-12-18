/**
 * 食堂窗口排队高峰诊断
 * 场景：帮学生决定午餐几点去、帮食堂决定哪个窗口该加开人手
 * 要点：热力图看全店时段分布，条形图比各窗口峰值，明细表给错峰建议；
 *       全店与窗口口径不同（合计 vs 单窗口），颜色含义固定
 */
import { Chart } from '@antv/g2';

const DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;
const SLOTS = ['11:30', '11:45', '12:00', '12:15', '12:30', '12:45', '13:00'] as const;
const WINDOWS = ['一窗口', '二窗口', '三窗口', '四窗口', '面档', '自选'] as const;

/** 各窗口单时段服务能力（笔 / 15 分钟）。四窗口服务能力最低，自选最高。 */
const CAPACITY = { 一窗口: 52, 二窗口: 50, 三窗口: 46, 四窗口: 26, 面档: 36, 自选: 58 } as const;

/** 各窗口的受欢迎程度（0~1），用于把全店需求分配到窗口。 */
const POPULARITY = { 一窗口: 0.2, 二窗口: 0.18, 三窗口: 0.16, 四窗口: 0.12, 面档: 0.14, 自选: 0.2 } as const;

/** 全店每时段的需求基数（笔 / 15 分钟），刻画 12:00—12:15 的尖峰。 */
const DEMAND = {
  周一: [180, 236, 268, 250, 214, 176, 128],
  周二: [176, 228, 262, 244, 208, 172, 122],
  周三: [186, 242, 276, 258, 220, 180, 132],
  周四: [172, 224, 256, 240, 204, 168, 120],
  周五: [168, 216, 248, 236, 204, 170, 126],
  周六: [98, 132, 152, 148, 132, 112, 88],
  周日: [92, 124, 144, 140, 126, 108, 84],
} satisfies Record<(typeof DAYS)[number], number[]>;

type Window = (typeof WINDOWS)[number];

type VisitRecord = {
  day: (typeof DAYS)[number];
  slot: (typeof SLOTS)[number];
  window: Window;
  served: number;
  capacity: number;
  load: number;
};

const buildRecords = (): VisitRecord[] =>
  DAYS.flatMap((day) =>
    SLOTS.flatMap((slot, index) => {
      const demand = DEMAND[day][index];
      return WINDOWS.map((window) => {
        const capacity = CAPACITY[window];
        const served = Math.round(demand * POPULARITY[window]);
        return { day, slot, window, served, capacity, load: served / capacity };
      });
    }),
  );

export const RECORDS: readonly VisitRecord[] = buildRecords();

/** 全店口径：某天某时段所有窗口的合计交易笔数。 */
export function slotTotals(records: readonly VisitRecord[]) {
  return DAYS.flatMap((day) =>
    SLOTS.map((slot) => ({
      day,
      slot,
      label: day + ' ' + slot,
      total: records
        .filter((row) => row.day === day && row.slot === slot)
        .reduce((sum, row) => sum + row.served, 0),
    })),
  );
}

/** 窗口口径：每个窗口在午餐时段内的合计与单时段峰值。 */
export function windowSummary(records: readonly VisitRecord[]) {
  return WINDOWS.map((window) => {
    const rows = records.filter((row) => row.window === window);
    const bySlot = SLOTS.map((slot) => ({
      slot,
      served: rows.filter((row) => row.slot === slot).reduce((sum, row) => sum + row.served, 0),
      load: Math.max(...rows.filter((row) => row.slot === slot).map((row) => row.load)),
    }));
    const peak = bySlot.reduce((best, item) => (item.load > best.load ? item : best), bySlot[0]);
    const total = rows.reduce((sum, row) => sum + row.served, 0);
    const overSlots = bySlot.filter((item) => item.load > 1).length;
    return {
      window,
      capacity: CAPACITY[window],
      total,
      peakSlot: peak.slot,
      peakLoad: peak.load,
      overSlots,
      status: peak.load > 1 ? '超载' : '未超载',
      bySlot,
    };
  });
}

/** 超载时段：单窗口需求超过服务能力的那 15 分钟。 */
export function overloadSlots(records: readonly VisitRecord[]) {
  return records.filter((row) => row.load > 1);
}

const formatInt = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 }).format;
const formatPercent = new Intl.NumberFormat('zh-CN', {
  style: 'percent',
  maximumFractionDigits: 0,
}).format;

const css = `
.canteen-peak { --ink:#1f2a1c; --muted:#55614f; --paper:#fff; --border:#d9e0d2; --busy:#b3471f; --calm:#2f6b4f;
  font:16px/1.55 system-ui,sans-serif; color:var(--ink); background:#f3f5ee; padding:clamp(14px,3vw,36px);
  max-width:1280px; margin:0 auto; }
.canteen-peak, .canteen-peak * { box-sizing:border-box; }
.canteen-peak header { padding:4px 0 12px; }
.canteen-peak h1 { margin:4px 0 8px; font-size:clamp(25px,4vw,40px); line-height:1.18; }
.canteen-peak h2 { margin:0 0 8px; font-size:19px; }
.canteen-peak p { margin:4px 0 8px; }
.canteen-peak .eyebrow { font-weight:750; color:var(--calm); letter-spacing:.06em; }
.canteen-peak .caption { color:var(--muted); font-size:.9rem; }
.canteen-peak .metrics, .canteen-peak .charts { display:grid; gap:12px; margin:12px 0; }
.canteen-peak .metrics { grid-template-columns:repeat(4,minmax(0,1fr)); }
.canteen-peak .charts { grid-template-columns:minmax(0,1.25fr) minmax(0,1fr); }
.canteen-peak .panel { min-width:0; border:1px solid var(--border); padding:14px; background:var(--paper); border-radius:12px; }
.canteen-peak .figure-chart { height:320px; min-width:0; }
.canteen-peak .metric-label { font-size:.875rem; color:var(--muted); }
.canteen-peak .metric-value { font-size:clamp(20px,2.4vw,28px); line-height:1.2; font-weight:750; overflow-wrap:anywhere; margin-top:4px; }
.canteen-peak .metric-note { font-size:.8125rem; color:var(--muted); margin-top:2px; }
.canteen-peak .advice { border-left:4px solid var(--busy); background:#fdf3ee; padding:12px 16px; }
.canteen-peak .advice h2 { font-size:18px; margin-bottom:4px; }
.canteen-peak .advice strong { color:var(--busy); }
.canteen-peak .table-scroll { overflow:auto; }
.canteen-peak table { border-collapse:collapse; width:100%; font-size:.875rem; }
.canteen-peak caption { text-align:left; color:var(--muted); margin-bottom:10px; }
.canteen-peak th, .canteen-peak td { border-bottom:1px solid var(--border); padding:8px; text-align:left; }
.canteen-peak thead th { background:#f7f9f4; white-space:nowrap; }
.canteen-peak tbody th { white-space:nowrap; }
.canteen-peak td.number { text-align:right; font-variant-numeric:tabular-nums; white-space:nowrap; }
.canteen-peak .over { color:var(--busy); font-weight:750; }
.canteen-peak .ok { color:var(--calm); font-weight:750; }
.canteen-peak .chart-warning { color:#843c16; font-weight:700; }
.canteen-peak .table-scroll:focus-visible { outline:3px solid var(--calm); outline-offset:2px; }
@media (max-width:900px) { .canteen-peak .charts { grid-template-columns:1fr; } .canteen-peak .metrics { grid-template-columns:repeat(2,minmax(0,1fr)); } }
@media (max-width:520px) { .canteen-peak .metrics { grid-template-columns:1fr; } .canteen-peak .panel { padding:9px; } }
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

function advicePanel(busiest: ReturnType<typeof windowSummary>[number], overloaded: number, busySlots: string[]) {
  const panel = element('section', 'advice');
  const first = busySlots[0];
  const last = busySlots[busySlots.length - 1];
  panel.append(
    element('h2', '', '先加开' + busiest.window),
    element('p', '', busiest.window + '在 ' + busiest.peakSlot + ' 达到 ' + formatPercent(busiest.peakLoad) +
      ' 负荷，全时段合计 ' + formatInt(busiest.total) + ' 笔，有 ' + busiest.overSlots + ' 个 15 分钟超过服务能力（' +
      busiest.capacity + ' 笔）。'),
    element('p', '', '全时段共 ' + overloaded + ' 个「窗口 × 15 分钟」超载，集中在 ' + first + '—' + last + '。' +
      '能错开上课时间的话，' + first + ' 之前或 ' + last + ' 之后去，排队会明显变短。'),
    element('p', 'caption', '数据是按服务能力和需求分配模拟的交易笔数，不是真实排队时长；实际决策仍需现场核对。'),
  );
  return panel;
}

function detailPanel(summaries: ReturnType<typeof windowSummary>) {
  const panel = element('section', 'panel');
  panel.append(element('h2', '', '各窗口负荷明细'));
  const scroll = element('div', 'table-scroll');
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', '各窗口分时段负荷，可横向滚动');
  const table = element('table');
  table.append(element('caption', '', '负荷 = 该时段实际交易笔数 ÷ 窗口服务能力；超过 100% 表示排队会变长'));
  const head = table.createTHead().insertRow();
  for (const label of ['窗口', '服务能力（笔 / 15 分钟）', '午餐合计（笔）', '高峰时段', '高峰负荷', '超载时段数']) {
    const th = element('th', '', label);
    th.scope = 'col';
    head.append(th);
  }
  const tbody = table.createTBody();
  for (const item of summaries) {
    const tr = tbody.insertRow();
    const label = element('th', '', item.window);
    label.scope = 'row';
    tr.append(label);
    tr.append(element('td', 'number', formatInt(item.capacity)));
    tr.append(element('td', 'number', formatInt(item.total)));
    tr.append(element('td', '', item.peakSlot));
    tr.append(element('td', item.peakLoad > 1 ? 'number over' : 'number ok', formatPercent(item.peakLoad)));
    tr.append(element('td', item.overSlots ? 'number over' : 'number ok', formatInt(item.overSlots)));
  }
  scroll.append(table);
  panel.append(scroll);
  return panel;
}

export function mount(container: HTMLElement) {
  const summaries = windowSummary(RECORDS).sort((a, b) => b.peakLoad - a.peakLoad);
  const busiest = summaries[0];
  const overloaded = overloadSlots(RECORDS).length;
  const heat = slotTotals(RECORDS);
  const storePeak = heat.reduce((best, item) => (item.total > best.total ? item : best), heat[0]);
  const storeTotal = RECORDS.reduce((sum, row) => sum + row.served, 0);
  const busySlots = SLOTS.filter((slot) => overloadSlots(RECORDS).some((row) => row.slot === slot));

  const root = element('article', 'canteen-peak');
  const styles = element('style', '', css);
  const header = element('header');
  header.append(
    element('p', 'eyebrow', '校园食堂 · 午餐 11:30—13:15 · 模拟数据'),
    element('h1', '', '午餐几点去不用排长队？'),
    element('p', '', '把一周的午餐交易按 15 分钟和窗口拆开看：全店几点最挤、哪个窗口最容易排起来，以及错开多久能明显好转。'),
    element('p', 'caption', '交易笔数按各窗口服务能力和需求分配模拟生成；口径是进店刷卡笔数，不等于排队时长'),
  );
  const metrics = element('div', 'metrics');
  metrics.append(
    summaryCard('全店最挤时段', storePeak.day + ' ' + storePeak.slot, '合计 ' + formatInt(storePeak.total) + ' 笔 / 15 分钟'),
    summaryCard('最需要加开的窗口', busiest.window, '高峰负荷 ' + formatPercent(busiest.peakLoad)),
    summaryCard('超载的窗口时段', formatInt(overloaded) + ' 个', '占全部 ' + formatInt(RECORDS.length) + ' 个时段的 ' + formatPercent(overloaded / RECORDS.length)),
    summaryCard('一周午餐交易', formatInt(storeTotal) + ' 笔', '7 天 × 7 个时段 × 6 个窗口'),
  );
  const charts = element('div', 'charts');
  const heatPanel = chartPanel('全店分时段交易（笔 / 15 分钟）', '行是星期，列是 15 分钟时段；颜色越深表示全店合计越多');
  const barPanel = chartPanel('各窗口高峰负荷', '高峰负荷 = 该窗口最挤的 15 分钟交易笔数 ÷ 服务能力；虚线为 100%');
  charts.append(heatPanel.figure, barPanel.figure);
  root.append(styles, header, metrics, charts, advicePanel(busiest, overloaded, busySlots), detailPanel(summaries));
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
    // 格内已标数值，色阶含义写在图注里，关闭图例避免出现字段名。
    legend: false,
    labels: [{
      text: (d: { total: number }) => formatInt(d.total),
      style: {
        fontSize: 11,
        fill: (d: { total: number }) => (d.total > 200 ? '#fff' : '#333'),
      },
    }],
    tooltip: {
      title: 'label',
      items: [{ field: 'total', name: '全店合计（笔）', valueFormatter: (v: number) => formatInt(v) }],
    },
  });

  const barChart = new Chart({ container: barPanel.container, autoFit: true });
  barChart.options({
    type: 'view',
    coordinate: { transform: [{ type: 'transpose' }] },
    axis: { x: { title: false, labelAutoHide: false }, y: { title: '高峰负荷' } },
    children: [
      {
        type: 'interval',
        data: [...summaries],
        encode: { x: 'window', y: 'peakLoad', color: 'status' },
        scale: {
          x: { domain: summaries.map((item) => item.window) },
          y: { domain: [0, 1.6], nice: false },
          color: { domain: ['超载', '未超载'], range: ['#b3471f', '#2f6b4f'] },
        },
        style: { radius: 4 },
        // 精确负荷由悬停提示和明细表给出；柱端标签会压在 100% 虚线上。
        tooltip: {
          title: 'window',
          items: [
            { field: 'peakLoad', name: '高峰负荷', valueFormatter: (v: number) => formatPercent(v) },
            { field: 'peakSlot', name: '高峰时段' },
            { field: 'capacity', name: '服务能力（笔 / 15 分钟）', valueFormatter: (v: number) => formatInt(v) },
          ],
        },
      },
      {
        type: 'line',
        data: summaries.map((item) => ({ window: item.window, limit: 1 })),
        encode: { x: 'window', y: 'limit' },
        style: { stroke: '#55614f', lineDash: [4, 4] },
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
    header.append(element('p', 'chart-warning', '图表未能渲染；仍可在明细表核对各窗口负荷'));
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
  // The ready promise carries the failure; imperative hosts can subscribe via mount().
  mount(container).ready.catch(() => undefined);
}
