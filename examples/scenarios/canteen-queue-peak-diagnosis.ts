/**
 * 食堂窗口午餐需求压力诊断
 * 场景：用一周的模拟午餐交易数据，找出全店交易笔数最高的时段和需求压力最高的窗口
 * 要点：热力图看全店时段分布，条形图比各窗口的需求压力比，明细表给出现场核对建议；
 *       口径是「推算交易笔数 ÷ 假设服务能力」，不代表真实排队时长或出餐速度
 */
import { Chart } from '@antv/g2';

const DAYS = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'] as const;
const SLOTS = ['11:30', '11:45', '12:00', '12:15', '12:30', '12:45', '13:00'] as const;
const WINDOWS = ['一窗口', '二窗口', '三窗口', '四窗口', '面档', '自选'] as const;

/** 各窗口单时段假设服务能力（笔 / 15 分钟）。四窗口最低，自选最高。 */
const CAPACITY = { 一窗口: 52, 二窗口: 50, 三窗口: 46, 四窗口: 26, 面档: 36, 自选: 58 } as const;

/** 各窗口的受欢迎程度（假设份额，0~1），用于把全店模拟需求分配到窗口。 */
const POPULARITY = { 一窗口: 0.2, 二窗口: 0.18, 三窗口: 0.16, 四窗口: 0.12, 面档: 0.14, 自选: 0.2 } as const;

/** 全店每时段的模拟需求基数（笔 / 15 分钟），刻画 12:00 前后的尖峰。 */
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
  /** 由模拟需求和窗口受欢迎程度推算的交易笔数，不是实际出餐或到达记录 */
  estimatedVisits: number;
  assumedCapacity: number;
  /** 推算交易笔数 ÷ 假设服务能力；只表示模拟需求相对假设能力的压力，不是排队时长 */
  pressure: number;
};

const buildRecords = (): VisitRecord[] =>
  DAYS.flatMap((day) =>
    SLOTS.flatMap((slot, index) => {
      const demand = DEMAND[day][index];
      return WINDOWS.map((window) => {
        const assumedCapacity = CAPACITY[window];
        const estimatedVisits = Math.round(demand * POPULARITY[window]);
        return { day, slot, window, estimatedVisits, assumedCapacity, pressure: estimatedVisits / assumedCapacity };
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
        .reduce((sum, row) => sum + row.estimatedVisits, 0),
    })),
  );
}

/** 窗口口径：每个窗口在午餐时段内的合计、峰值与超 100% 的记录数。 */
export function windowSummary(records: readonly VisitRecord[]) {
  return WINDOWS.map((window) => {
    const rows = records.filter((row) => row.window === window);
    const peak = rows.reduce((best, row) => (row.pressure > best.pressure ? row : best), rows[0]);
    return {
      window,
      assumedCapacity: CAPACITY[window],
      total: rows.reduce((sum, row) => sum + row.estimatedVisits, 0),
      peakSlot: peak.slot,
      peakPressure: peak.pressure,
      /** 按「天 × 时段」逐条计数，与 KPI 的口径一致 */
      overRecords: rows.filter((row) => row.pressure > 1).length,
      status: peak.pressure > 1 ? '高于 100%' : '未超过 100%',
    };
  });
}

/** 压力超过 100% 的记录（天 × 窗口 × 15 分钟）。 */
export function overloadedRecords(records: readonly VisitRecord[]) {
  return records.filter((row) => row.pressure > 1);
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
    element('h2', '', '优先现场核对' + busiest.window),
    element('p', '', '它在 ' + busiest.peakSlot + ' 的需求压力最高，达到 ' +
      formatPercent(busiest.peakPressure) + '，一周合计推算交易 ' + formatInt(busiest.total) +
      ' 笔，有 ' + busiest.overRecords + ' 条「天 × 时段」记录超过假设服务能力（' +
      busiest.assumedCapacity + ' 笔 / 15 分钟）。'),
    element('p', '', '全周共 ' + overloaded + ' 条「天 × 窗口 × 15 分钟」记录的压力比超过 100%，集中在 ' +
      first + '—' + last + '。这只是模拟需求相对假设能力的比值，建议现场核对这些窗口和时段的实际到达、等待与出餐情况，再决定是否调整排班。'),
    element('p', 'caption', '数据为模拟交易笔数，不是真实到店、排队或出餐记录；服务能力为假设值。'),
  );
  return panel;
}

function detailPanel(summaries: ReturnType<typeof windowSummary>) {
  const panel = element('section', 'panel');
  panel.append(element('h2', '', '各窗口需求压力明细'));
  const scroll = element('div', 'table-scroll');
  scroll.tabIndex = 0;
  scroll.setAttribute('role', 'region');
  scroll.setAttribute('aria-label', '各窗口需求压力明细，可横向滚动');
  const table = element('table');
  table.append(element('caption', '', '需求压力比 = 该时段推算交易笔数 ÷ 假设服务能力；超过 100% 只表示模拟需求高于假设能力，不代表真实排队时长'));
  const head = table.createTHead().insertRow();
  for (const label of ['窗口', '假设服务能力（笔 / 15 分钟）', '一周模拟交易（笔）', '压力最高时段', '高峰压力比', '压力超 100% 记录数（天 × 时段）']) {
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
    tr.append(element('td', 'number', formatInt(item.assumedCapacity)));
    tr.append(element('td', 'number', formatInt(item.total)));
    tr.append(element('td', '', item.peakSlot));
    tr.append(element('td', item.peakPressure > 1 ? 'number over' : 'number ok', formatPercent(item.peakPressure)));
    tr.append(element('td', item.overRecords ? 'number over' : 'number ok', formatInt(item.overRecords)));
  }
  scroll.append(table);
  panel.append(scroll);
  return panel;
}

export function mount(container: HTMLElement) {
  const summaries = windowSummary(RECORDS).sort((a, b) => b.peakPressure - a.peakPressure);
  const busiest = summaries[0];
  const overloaded = overloadedRecords(RECORDS).length;
  const heat = slotTotals(RECORDS);
  const storePeak = heat.reduce((best, item) => (item.total > best.total ? item : best), heat[0]);
  const storeTotal = RECORDS.reduce((sum, row) => sum + row.estimatedVisits, 0);
  const busySlots = SLOTS.filter((slot) => overloadedRecords(RECORDS).some((row) => row.slot === slot));

  const root = element('article', 'canteen-peak');
  const styles = element('style', '', css);
  const header = element('header');
  header.append(
    element('p', 'eyebrow', '校园食堂 · 午餐 11:30—13:15 · 模拟数据'),
    element('h1', '', '午餐高峰，哪个窗口最忙？'),
    element('p', '', '用一周的模拟午餐交易数据，按 15 分钟和窗口拆开看：全店交易笔数最高的是哪天几点，哪个窗口的模拟需求相对假设服务能力最高。'),
    element('p', 'caption', '交易笔数由模拟需求和窗口受欢迎程度推算；需求压力比不代表实际排队时长或出餐速度'),
  );
  const metrics = element('div', 'metrics');
  metrics.append(
    summaryCard('全店交易最高时段', storePeak.day + ' ' + storePeak.slot, '合计 ' + formatInt(storePeak.total) + ' 笔 / 15 分钟'),
    summaryCard('需求压力最高的窗口', busiest.window, '高峰压力比 ' + formatPercent(busiest.peakPressure) + '；建议现场核对'),
    summaryCard('压力超 100% 的记录', formatInt(overloaded) + ' 条', '占全部 ' + formatInt(RECORDS.length) + ' 条（天 × 窗口 × 时段）的 ' + formatPercent(overloaded / RECORDS.length)),
    summaryCard('一周模拟交易', formatInt(storeTotal) + ' 笔', '7 天 × 7 个时段 × 6 个窗口'),
  );
  const charts = element('div', 'charts');
  const heatPanel = chartPanel('全店分时段交易（笔 / 15 分钟）', '行是星期，列是 15 分钟时段；颜色越深表示全店合计交易笔数越多');
  const barPanel = chartPanel('各窗口高峰需求压力', '需求压力比 = 该窗口压力最高的 15 分钟推算交易笔数 ÷ 假设服务能力；虚线为 100%');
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
    axis: { x: { title: false, labelAutoHide: false }, y: { title: '需求压力比' } },
    children: [
      {
        type: 'interval',
        data: [...summaries],
        encode: { x: 'window', y: 'peakPressure', color: 'status' },
        scale: {
          x: { domain: summaries.map((item) => item.window) },
          y: { domain: [0, 1.6], nice: false },
          color: { domain: ['高于 100%', '未超过 100%'], range: ['#b3471f', '#2f6b4f'] },
        },
        style: { radius: 4 },
        // 精确压力比由悬停提示和明细表给出；柱端标签会压在 100% 虚线上。
        tooltip: {
          title: 'window',
          items: [
            { field: 'peakPressure', name: '高峰压力比', valueFormatter: (v: number) => formatPercent(v) },
            { field: 'peakSlot', name: '压力最高时段' },
            { field: 'assumedCapacity', name: '假设服务能力（笔 / 15 分钟）', valueFormatter: (v: number) => formatInt(v) },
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
    header.append(element('p', 'chart-warning', '图表未能渲染；仍可在明细表核对各窗口需求压力'));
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
