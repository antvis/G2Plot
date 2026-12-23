/**
 * 前端路由首屏 JS 预算诊断：拆小公共文件后，哪些页面仍超预算？
 * 用分组条形图和预算线对照两次构建，按入口展开静态依赖，复核重复引用与点击导出的增量。
 */
import { Chart } from '@antv/g2';

type Graph = Record<string, [raw: number, gzip: number, imports: string[], dynamicImports: string[]]>;

// 同一工作台的三次 Rollup 构建。文件名省略 .js，前两列为产物字节和逐文件 gzip 字节。
const vendor: Graph = {
  home: [196, 186, ['vendor'], []],
  help: [152, 148, ['home', 'vendor'], []],
  orders: [165, 156, ['home', 'zip'], []],
  digest: [183, 159, ['home', 'help', 'zip'], []],
  zip: [451, 331, ['vendor', 'home'], []],
  vendor: [103366, 36307, [], []],
};

const split: Graph = {
  home: [195, 185, ['dayjs'], []],
  help: [152, 148, ['home', 'marked'], []],
  orders: [165, 156, ['home', 'zip'], []],
  digest: [183, 159, ['home', 'help', 'zip'], []],
  zip: [479, 338, ['papaparse', 'home', 'fflate'], []],
  papaparse: [19059, 7049, ['shared'], []],
  fflate: [9317, 4656, [], []],
  marked: [67387, 21674, [], []],
  dayjs: [7142, 3102, ['shared'], []],
  shared: [116, 126, [], []],
};

const lazy: Graph = {
  home: [195, 185, ['dayjs'], []],
  help: [152, 148, ['home', 'marked'], []],
  orders: [187, 165, ['home', 'csv'], ['zip']],
  digest: [205, 170, ['home', 'help', 'csv'], ['zip']],
  zip: [296, 230, ['fflate', 'home'], []],
  csv: [221, 193, ['papaparse', 'home'], []],
  papaparse: [19059, 7049, ['shared'], []],
  fflate: [9317, 4656, [], []],
  marked: [67387, 21674, [], []],
  dayjs: [7142, 3102, ['shared'], []],
  shared: [116, 126, [], []],
};

const routes = { home: '首页', help: '说明', orders: '订单', digest: '汇总' };
type Route = keyof typeof routes;
const entries = Object.keys(routes) as Route[];
const builds = [
  { name: '合包', graph: vendor },
  { name: '按库拆包', graph: split },
  { name: '拆包 + 延后导出', graph: lazy },
];
const pairs = [[0, 1], [1, 2], [0, 2]];

export function measure(graph: Graph, entry: string) {
  // 首屏保留所有静态引用方，导出阶段只扩展文件集合，不改写首屏引用关系。
  const parents = new Map<string, string[]>();
  const loaded = new Set<string>();
  function expand(roots: string[], recordParents: boolean) {
    const files: string[] = [];
    const pending = [...roots];
    while (pending.length) {
      const file = pending.pop()!;
      if (loaded.has(file)) continue;
      loaded.add(file);
      files.push(file);
      for (const child of graph[file][2]) {
        pending.push(child);
        if (!recordParents) continue;
        const refs = parents.get(child) ?? [];
        refs.push(file);
        parents.set(child, refs);
      }
    }
    return files;
  }
  parents.set(entry, ['入口']);
  const initial = expand([entry], true);
  // 本实验仅有“导出”一个动态动作。复用已经加载的模块。
  const deferred = expand(initial.flatMap(file => graph[file][3]), false);
  const sum = (files: string[], column: 0 | 1) => files.reduce((n, file) => n + graph[file][column], 0);
  return { initial, deferred, parents, raw: sum(initial, 0), gzip: sum(initial, 1), extra: sum(deferred, 1) };
}

function analyze({ name, graph }: typeof builds[number]) {
  const rows = entries.map(id => ({ id, ...measure(graph, id) }));
  const users = (file: string) => rows.filter(row => row.initial.includes(file)).map(row => routes[row.id]);
  const common = Object.keys(graph).filter(file => users(file).length > 1);
  const largest = Math.max(0, ...common.map(file => graph[file][1]));
  const leaders = common.filter(file => graph[file][1] === largest);
  return { name, graph, rows, users, largest, leaders };
}

const reports = builds.map(analyze);
type Report = typeof reports[number];
const fmt = (n: number) => n.toLocaleString('en-US');
const delta = (n: number) => (n > 0 ? '+' : '') + fmt(n);
const kib = (n: number) => (n / 1024).toFixed(2);
const colors = ['#92a7bf', '#00786c'];
const risk = '#b3421f';

function draw(chart: Chart, before: Report, after: Report, limit: number) {
  const data = [before, after].flatMap(report => report.rows.map(row => ({
    route: routes[row.id], build: report.name, size: row.gzip / 1024, label: kib(row.gzip),
  })));
  chart.options({
    type: 'view', animate: false, legend: false, paddingRight: 48,
    coordinate: { transform: [{ type: 'transpose' }] },
    scale: {
      x: { domain: Object.values(routes), paddingInner: 0.32 },
      y: { domain: [0, Math.max(40, limit / 1024, ...data.map(d => d.size))], nice: false, tickCount: 5 },
      color: { domain: [before.name, after.name], range: colors },
    },
    axis: {
      x: { title: false, labelFill: '#182f43', labelOpacity: 1, labelAutoHide: false },
      y: { title: false, labelAutoRotate: false },
    },
    children: [
      {
        type: 'interval', animate: false, data, encode: { x: 'route', y: 'size', color: 'build' },
        transform: [{ type: 'dodgeX' }], tooltip: false,
        style: { fillOpacity: 1 },
        labels: [{
          text: 'label', position: 'right',
          style: { dx: 4, textAlign: 'start', fill: '#182f43', background: true, backgroundFill: '#fff' },
        }],
      },
      {
        type: 'lineY', animate: false, data: [{ value: limit / 1024 }], encode: { y: 'value' },
        style: { stroke: risk, lineWidth: 1.5, lineDash: [4, 3] }, tooltip: false,
      },
    ],
  });
  return chart.render();
}

function summary(before: Report, after: Report, limit: number) {
  const saved = after.rows.filter((row, i) => row.gzip < before.rows[i].gzip);
  const over = after.rows.filter(row => row.gzip > limit);
  const larger = after.rows.flatMap((row, i) => {
    const change = row.gzip - before.rows[i].gzip;
    const page = row.id === 'home' ? '首页' : routes[row.id] + '页';
    return change > 0 ? [`${page}首屏增加 ${fmt(change)}&nbsp;B`] : [];
  });
  const result = larger.length
    ? larger.join('、')
    : saved.length + ' 条路由首屏减小';
  const largest = after.largest === before.largest
    ? '仍为 ' + kib(after.largest)
    : ' ' + kib(before.largest) + ' → ' + kib(after.largest);
  const leaders = (r: Report) => r.leaders.map(f => f + '.js').join('、') || '无';
  const files = leaders(before) === leaders(after) ? leaders(after) : leaders(before) + ' → ' + leaders(after);
  return `
    <h2>最大共享文件${largest}&nbsp;KiB，${result}</h2>
    <p>最大共享文件：${files}。目标构建${over.length ? '超预算：' + over.map(r => routes[r.id]).join('、') : '全部达标'}。逐文件 gzip 合计不代表网络耗时。</p>`;
}

function comparison(before: Report, after: Report, limit: number, selected: number) {
  return after.rows.map(({ id, gzip }, i) => {
    const gap = gzip - limit;
    const change = delta(gzip - before.rows[i].gzip);
    const balance = (gap > 0 ? '超 ' : '余 ') + fmt(Math.abs(gap));
    return `<button type="button" data-route="${i}" aria-pressed="${selected === i}"
      aria-label="${routes[id]}，首屏 ${fmt(gzip)} B，变化 ${change} B，预算${balance} B，查看文件">
      <strong>${routes[id]}</strong><span>${fmt(gzip)}</span><span>${change}</span>
      <span class="${gap > 0 ? 'over' : ''}">${balance}</span>
    </button>`;
  }).join('');
}

function ledger(report: Report, index: number) {
  const { graph, name, rows, users } = report;
  const { initial, deferred, parents, raw, gzip, extra } = rows[index];
  const files = [...initial].sort((a, b) => graph[b][1] - graph[a][1]);
  return `<section>
    <h4>${name} · ${initial.length} 个文件 <b>${fmt(gzip)} B</b></h4>
    <div class="line"><span>文件 / 首屏引用方</span><span>原始 B</span><span>gzip B</span></div>
    ${files.map(file => {
      const refs = parents.get(file)!;
      const pages = users(file);
      return `<div class="line"><span><code>${file}.js</code>${pages.length > 1 ? `<small>共享 · ${pages.join('、')}</small>` : ''}
        <small>← ${refs.join('、')}${refs.length > 1 ? '（只计一次）' : ''}</small></span>
        <span>${fmt(graph[file][0])}</span><strong>${fmt(graph[file][1])}</strong></div>`;
    }).join('')}
    <div class="line total"><span>首屏合计</span><span>${fmt(raw)}</span><span>${fmt(gzip)}</span></div>
    ${extra ? `<p>点击导出另取 ${deferred.map(f => f + '.js (' + fmt(graph[f][1]) + ' B)').join('、')}，合计 ${fmt(extra)} B。</p>` : ''}
  </section>`;
}

function diagnosis(before: Report, after: Report, index: number, limit: number) {
  const a = before.rows[index];
  const b = after.rows[index];
  const change = b.gzip - a.gzip;
  let action = '本页没有导出功能，延后导出不改变本页的首屏依赖。';
  if (b.extra) {
    const cost = change + b.extra - a.extra;
    action = `点击导出另取 ${fmt(b.extra)} B，累计 ${fmt(b.gzip + b.extra)} B（相对对照 ${delta(cost)} B）。`;
    if (change < 0 && cost > 0) {
      const crossover = -change / (b.extra - a.extra);
      action += `冷启动导出率超过约 ${(100 * crossover).toFixed(2)}% 时，平均 JS 总量反超对照。`;
    } else if (change < 0 && cost < 0) {
      action += '即使每次访问都导出，累计体积仍低于对照。';
    }
  } else if (b.initial.includes('fflate')) {
    const delayed = reports[2].rows[index];
    const gap = delayed.gzip - limit;
    action = `改为点击时加载导出模块，首屏再少 ${fmt(b.gzip - delayed.gzip)} B，` +
      (gap > 0 ? `仍超 ${fmt(gap)} B。` : `预算还剩 ${fmt(Math.abs(gap))} B。`);
  } else if (a.initial.includes('vendor')) {
    action = '拆包后不再整包引入 vendor.js，本页无需加载 CSV 和 ZIP 库。';
  }
  if (b.gzip > limit && !b.extra && !b.initial.includes('fflate') && b.initial.includes('marked')) {
    action += `优先检查 Markdown 渲染依赖 marked.js（${fmt(after.graph.marked[1])} B）。`;
  }
  return `<h3>${routes[b.id]} / ${b.id}.js</h3>
    <p>原始 ${delta(b.raw - a.raw)} B，gzip ${delta(change)} B，文件数 ${a.initial.length} → ${b.initial.length}。${action}</p>
    <div class="columns">${ledger(before, index)}${ledger(after, index)}</div>`;
}

const style = `
.js-budget{max-width:1100px;margin:auto;padding:24px;color:#182f43;background:white;font:14px/1.6 system-ui,sans-serif;font-variant-numeric:tabular-nums;container-type:inline-size}
.js-budget *{box-sizing:border-box}
.js-budget header,.js-budget nav,.js-budget .key{display:flex;align-items:center;flex-wrap:wrap;gap:10px}
.js-budget header{justify-content:space-between;border-bottom:2px solid #182f43;padding-bottom:14px}
.js-budget header strong{font-size:16px}
.js-budget select,.js-budget button{font:inherit;color:inherit;cursor:pointer;background:white}
.js-budget select{border:1px solid #bccbd4;padding:6px;border-radius:4px;max-width:100%}
.js-budget h2{font-size:clamp(21px,3cqw,30px);line-height:1.35;letter-spacing:-.02em;margin:22px 0 6px;text-wrap:balance}
.js-budget p{margin:0 0 16px;color:#456076}
.js-budget h3{margin:0 0 5px;font-size:17px}
.js-budget .columns{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:28px}
.js-budget .overview{grid-template-columns:1.25fr 1fr;padding:16px 0;border-block:1px solid #cbd8df}
.js-budget .key,.js-budget small,.js-budget .labels{font-size:12px;color:#486079}
.js-budget i{display:inline-block;width:15px;height:9px;margin-right:4px}
.js-budget .plot{height:245px}
.js-budget .labels,.js-budget button,.js-budget .line{display:grid;align-items:center;text-align:right;gap:6px;padding:9px 6px;grid-template-columns:1fr .75fr .75fr;border-bottom:1px solid #e1e9ee}
.js-budget .labels,.js-budget button{grid-template-columns:.7fr 1fr 1fr 1.35fr}
.js-budget button{border:0;border-bottom:1px solid #e1e9ee;width:100%;padding-block:14px}
.js-budget button:hover{background:#f2f6f8}
.js-budget button[aria-pressed=true]{background:#e5f5f1;box-shadow:inset 3px 0 ${colors[1]};color:#005e55}
.js-budget .over{color:${risk};font-weight:700}
.js-budget .labels :first-child,.js-budget button strong,.js-budget .line :first-child{text-align:left}
.js-budget article{padding-top:18px}
.js-budget h4{background:#edf2f7;border-top:3px solid ${colors[0]};margin:0;padding:9px}
.js-budget section+section h4{background:#e5f5f1;border-color:${colors[1]}}
.js-budget h4 b{float:right}
.js-budget small{display:block;overflow-wrap:anywhere}
.js-budget code{font:600 13px monospace}
.js-budget .total{font-weight:bold;border-top:1px solid #8da1af;margin-bottom:8px}
@container(max-width:760px){.js-budget .columns{grid-template-columns:minmax(0,1fr);gap:16px}}
@container(max-width:360px){.js-budget button,.js-budget .line,.js-budget h4{font-size:12px}.js-budget .line{grid-template-columns:1.5fr 1fr 1fr}}
@media(max-width:600px){.js-budget{padding:12px}}
`;

const mounted = new WeakMap<HTMLElement, () => void>();

export function mount(host: HTMLElement) {
  mounted.get(host)?.();
  const root = document.createElement('div');
  root.className = 'js-budget';
  root.innerHTML = `<style>${style}</style>
    <header><strong>路由首屏 JS 预算诊断</strong><nav>
      <select aria-label="构建对照">${pairs.map(([a, b]) => `<option>${builds[a].name} → ${builds[b].name}</option>`).join('')}</select>
      <label>预算 <select aria-label="首屏预算">${[24, 32, 40].map(n => `<option value="${n}" ${n === 32 ? 'selected' : ''}>${n} KiB</option>`).join('')}</select></label>
    </nav></header>
    <div class="summary" aria-live="polite"></div>
    <div class="columns overview">
      <div><h3>冷启动 · gzip KiB</h3><div class="key"></div><div class="plot"></div></div>
      <div><h3>目标构建 · 选路由查文件</h3>
        <div class="labels"><span>路由</span><span>首屏 B</span><span>变化 B</span><span>预算差 B</span></div>
        <div class="rows"></div>
      </div>
    </div>
    <article aria-live="polite"></article>`;
  host.append(root);
  const get = (s: string) => root.querySelector<HTMLElement>(s)!;
  const [pair, budget] = Array.from(root.querySelectorAll('select'));
  const chart = new Chart({ container: get('.plot'), autoFit: true });
  let index = entries.indexOf('digest');
  let ready = Promise.resolve();
  let disposed = false;

  function update(redraw: boolean) {
    const [before, after] = pairs[pair.selectedIndex].map(i => reports[i]);
    const limit = Number(budget.value) * 1024;
    if (redraw) {
      get('.summary').innerHTML = summary(before, after, limit);
      get('.key').innerHTML = [before, after].map((r, i) =>
        `<span><i style="background:${colors[i]}"></i>${r.name}</span>`).join('') +
        `<span><i style="border-top:2px dashed ${risk};height:5px"></i>预算 ${budget.value}</span>`;
      get('.rows').innerHTML = comparison(before, after, limit, index);
      ready = ready.then(async () => {
        if (!disposed) await draw(chart, before, after, limit);
      });
    }
    get('article').innerHTML = diagnosis(before, after, index, limit);
  }

  function select(event: Event) {
    const button = (event.target as Element).closest('button');
    if (!button) return;
    index = Number(button.dataset.route);
    get('[aria-pressed=true]').setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-pressed', 'true');
    update(false);
  }

  const change = () => update(true);
  function destroy() {
    if (disposed) return;
    disposed = true;
    mounted.delete(host);
    root.removeEventListener('change', change);
    root.removeEventListener('click', select);
    root.remove();
    const release = () => chart.destroy();
    ready.then(release, release);
  }

  root.addEventListener('change', change);
  root.addEventListener('click', select);
  mounted.set(host, destroy);
  update(true);
  return { get ready() { return ready; }, destroy };
}

const host = typeof document === 'undefined' ? null : document.getElementById('container');
if (host) mount(host);
