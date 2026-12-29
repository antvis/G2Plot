/**
 * PID 参数选型与超调边界复核
 * 面向自动控制学习者，在超调约束下找出 2% 调节时间最短的参数。
 * 用 1 ms 全量样本计算指标，联动峰值局部图与两份判定表，复核临界推荐。
 */
import { Chart, type G2Spec, type Mark } from '@antv/g2';

type Sample = { time: number; y: number };
type Metrics = { overshoot: number; settling: number | null };
type State = [number, number, number, number];
const limits = [0.4, 1, 8];
const band = [0.98, 1.02] as const;
const sampleRate = 1000;
const step = 1 / sampleRate;
const steps = 20 * sampleRate;
const groups = [
  { name: 'A', ki: 1, color: '#2459cc', original: { overshoot: 0.388541418355737, settling: 7.80323340589481 } },
  { name: 'B', ki: 1.5, color: '#007d70', original: { overshoot: 7.34444007730792, settling: 4.00378010539471 } },
] as const;
const inBand = (y: number) => y >= band[0] && y <= band[1];
const percent = (value: number) => value.toFixed(4) + '%';
const seconds = (time: number) => time.toFixed(3) + ' s';

// 闭环分母作用于辅助变量 q，分子作用于 q 得到输出，避免对阶跃直接求导。
export function simulate(ki: number): Sample[] {
  const derivative = ([q, v, a, j]: State): State =>
    [v, a, j, 1 - 8 * j - 22 * a - 40 * v - 10 * ki * q];
  const state: State = [0, 0, 0, 0];
  const advance = (slope: State, dt: number): State => [
    state[0] + dt * slope[0], state[1] + dt * slope[1],
    state[2] + dt * slope[2], state[3] + dt * slope[3],
  ];
  const samples: Sample[] = [];
  for (let i = 0; i <= steps; i++) {
    const [q, v, a] = state;
    samples.push({ time: i / sampleRate, y: 5 * a + 30 * v + 10 * ki * q });
    if (i === steps) break;
    const k1 = derivative(state);
    const k2 = derivative(advance(k1, step / 2));
    const k3 = derivative(advance(k2, step / 2));
    const k4 = derivative(advance(k3, step));
    for (let d = 0; d < 4; d++) {
      state[d] += step * (k1[d] + 2 * k2[d] + 2 * k3[d] + k4[d]) / 6;
    }
  }
  return samples;
}

export function measure(samples: Sample[]) {
  if (!samples.length) throw new RangeError('至少需要一个响应样本');
  let peak = samples[0];
  let lastOutside = -1;
  for (const [i, sample] of samples.entries()) {
    if (sample.y > peak.y) peak = sample;
    if (!inBand(sample.y)) lastOutside = i;
  }
  const settled = samples[lastOutside + 1];
  return { peak, overshoot: Math.max(0, peak.y - 1) * 100, settling: settled?.time ?? null };
}

// 两份数据分别调用。只比较原始数值，保留全部并列项。
export function select(rows: Metrics[], limit: number) {
  const times = rows.map(({ overshoot, settling }) =>
    overshoot <= limit && settling !== null ? settling : Infinity);
  const best = Math.min(...times);
  return rows.map((row, i) => ({
    ...row,
    eligible: Number.isFinite(times[i]),
    chosen: Number.isFinite(best) && times[i] === best,
  }));
}

function analyze(group: typeof groups[number]) {
  const samples = simulate(group.ki);
  const metrics = measure(samples);
  const coarse = samples.filter((_, i) => i % 200 === 0);
  const nearPeak = ({ time }: Sample) => time >= 1.1 && time <= 1.9;
  const deviation = ({ time, y }: Sample) => ({ time, y: (y - 1) * 100 });
  return {
    ...group, metrics, samples, detail: samples.filter(nearPeak).map(deviation),
    coarse: coarse.filter(nearPeak).map(deviation), coarsePeak: measure(coarse).overshoot,
    firstEntry: samples.find(p => inBand(p.y)),
    firstExit: samples.find((p, i) => i > 0 && inBand(samples[i - 1].y) && !inBand(p.y)),
    settled: samples.find(p => p.time === metrics.settling),
  };
}

function prepareRuns() {
  const results = groups.map(analyze);
  // 两组共用时间索引，使悬停读数一一对应。全景每 20 ms 取点，补回峰值和边界两侧。
  const levels = [...band, 1, ...limits.map(limit => 1 + limit / 100)];
  const keep = new Set([0, steps]);
  for (const { samples, metrics } of results) {
    for (let i = 1; i < samples.length; i++) {
      if (samples[i] === metrics.peak) keep.add(i);
      if (levels.some(level => (samples[i - 1].y - level) * (samples[i].y - level) <= 0)) {
        keep.add(i - 1);
        keep.add(i);
      }
    }
  }
  return results.map(({ samples, ...run }) => ({
    ...run, overview: samples.filter((_, i) => i % 20 === 0 || keep.has(i)),
  }));
}

const runs = prepareRuns();
const xy = { x: 'time', y: 'y' };
const orange = '#b4470d';

function label(time: number, y: number, text: string, fill: string, dy = 0, textAlign = 'center'): Mark {
  return {
    type: 'text', data: [{ time, y, text }], encode: { ...xy, text: 'text' },
    style: { fill, textAlign, dy, fontWeight: 600, fontSize: 13 }, tooltip: false,
  };
}

function dots(data: Sample[], color: string, hollow = false): Mark {
  return {
    type: 'point', data, encode: { ...xy, size: hollow ? 3.5 : 5 }, tooltip: false,
    style: { shape: 'point', lineWidth: 2,
      stroke: hollow ? color : '#fff', fill: hollow ? '#fff' : color },
  };
}

function curves(detail: boolean): Mark[] {
  return runs.map(run => ({
    type: 'line', data: detail ? run.detail : run.overview, encode: xy,
    style: { stroke: run.color, lineWidth: 2.5, lineDash: run.name === 'B' ? [7, 3] : [] },
    tooltip: {
      title: (p: Sample) => seconds(p.time),
      items: [{ field: 'y', name: run.name + ' 组', valueFormatter: (v: number) =>
        detail ? percent(v) : v.toFixed(5) }],
    },
  }));
}

function plot(detail: boolean, children: Mark[]): G2Spec {
  const axis = { title: false, labelFill: '#52647b', labelOpacity: 1 } as const;
  return {
    type: 'view', animate: false, legend: false,
    scale: {
      x: { domain: detail ? [1.1, 1.9] : [0, 20], nice: false, tickCount: 5 },
      y: { domain: detail ? [-8, 10] : [0, 1.12], nice: false, tickCount: 6 },
    },
    axis: {
      x: { ...axis, labelFormatter: (v: number) => Number(v).toFixed(detail ? 1 : 0) + ' s' },
      y: { ...axis, labelFormatter: (v: number) => detail ? v + '%' : Number(v).toFixed(1) },
    },
    // 同时禁用各标记的过渡，缩放时避免曲线和文字落在不同的时间坐标上。
    children: children.map(mark => ({ ...mark, animate: false })),
  };
}

function overviewSpec() {
  const marks: Mark[] = [
    { type: 'rangeY', data: [{ y: band }], encode: { y: 'y' },
      style: { fill: '#b8c8df', fillOpacity: 0.65 }, tooltip: false },
    { type: 'lineY', data: [1], style: { stroke: '#677387', lineDash: [3, 3] }, tooltip: false },
    ...curves(false),
  ];
  for (const { name, color, settled } of runs) {
    if (!settled) continue;
    const y = name === 'A' ? 0.65 : 0.36;
    marks.push(
      { type: 'line', data: [settled, { time: settled.time, y }], encode: xy,
        style: { stroke: color, lineDash: [3, 3], lineWidth: 1 }, tooltip: false },
      dots([settled], color),
      label(settled.time + 0.25, y, name + ' 组  ' + seconds(settled.time), color, 0, 'left'),
    );
  }
  return plot(false, marks);
}

function peakSpec(limit: number, showCoarse: boolean) {
  const marks: Mark[] = [
    { type: 'lineY', data: [limit], style: { stroke: orange, lineDash: [5, 4], lineWidth: 1.5 }, tooltip: false },
    ...curves(true),
    label(1.89, limit, '上限 ' + limit + '%', orange, -12, 'right'),
  ];
  for (const { name, color, metrics: { peak, overshoot }, coarse, original } of runs) {
    if (showCoarse) marks.push(dots(coarse, color, true));
    marks.push(
      dots([{ time: peak.time, y: overshoot }], color),
      label(peak.time, overshoot, name + '  ' + percent(overshoot), color, -22),
    );
    if (original.overshoot <= limit && overshoot > limit) {
      marks.push(label(peak.time, overshoot, `超限 ${(overshoot - limit).toFixed(4)} 个百分点`, orange, 43));
    }
  }
  return plot(true, marks);
}

type Selection = ReturnType<typeof select>;

function choice(rows: Selection) {
  const winners = runs.filter((_, i) => rows[i].chosen);
  if (winners.length === 2) return 'A、B 并列';
  if (!winners.length) return rows.every(r => r.settling !== null) ? '两组均超限' : '无可行解';
  const { name, color } = winners[0];
  return `推荐 <span style="color:${color}">${name} 组</span>`;
}

function explain(rows: Selection, limit: number) {
  const winner = rows.findIndex(r => r.chosen);
  if (winner === -1) {
    const changed = runs.find((run, i) => run.original.overshoot <= limit && rows[i].overshoot > limit);
    if (!changed) return '没有同时满足超调上限和调节要求的参数。';
    const value = changed.metrics.overshoot;
    return `${changed.name} 组原汇总为 ${percent(changed.original.overshoot)}，重算为 ${percent(value)}，超出 ${limit}% 上限 <b>${(value - limit).toFixed(4)} 个百分点</b>。`;
  }
  const other = 1 - winner;
  const time = rows[winner].settling!;
  if (rows[other].chosen) return `两组均达标，调节时间同为 ${seconds(time)}。`;
  if (rows[other].eligible) {
    return `两组均达标。${runs[winner].name} 组调节时间为 ${seconds(time)}，比 ${runs[other].name} 组短 <b>${seconds(rows[other].settling! - time)}</b>。`;
  }
  const reason = rows[other].settling === null ? '观测期内未调节' :
    `超调 ${percent(rows[other].overshoot)}，超过 ${limit}% 上限`;
  return `${runs[winner].name} 组达标，调节时间为 ${seconds(time)}。${runs[other].name} 组${reason}。`;
}

function table(title: string, rows: Selection) {
  const tied = rows.every(r => r.chosen);
  return `<table>
    <caption>${title}</caption>
    <thead><tr><th>组别 / Ki</th><th>超调量</th><th>调节时间</th><th>判定</th></tr></thead>
    <tbody>${rows.map(({ settling, overshoot, eligible, chosen }, i) => {
      const { name, color, ki } = runs[i];
      let result = tied ? '并列入选' : '入选';
      if (settling === null) result = '观测期内未调节';
      else if (!eligible) result = '超限';
      else if (!chosen) result = '达标但较慢';
      return `<tr>
        <th scope="row"><b style="color:${color}">${name}</b> / ${ki.toFixed(1)}</th>
        <td>${percent(overshoot)}</td><td>${settling === null ? '—' : seconds(settling)}</td>
        <td class="${chosen ? 'chosen' : eligible ? '' : 'over'}">${result}</td>
      </tr>`;
    }).join('')}</tbody>
  </table>`;
}

const css = `
.pid-report { --muted:#52647b; --border:#d9e2ec; --accent:#183c72; color:#162c48; background:white;
  font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif; font-variant-numeric:tabular-nums;
  max-width:1320px; margin:auto; padding:clamp(8px,2vw,28px); container-type:inline-size; }
.pid-report, .pid-report * { box-sizing:border-box }
.pid-report h1,.pid-report h2,.pid-report p,.pid-report figure { margin:0 }
.pid-report h1 { font-size:clamp(21px,2.2vw,30px); letter-spacing:.01em; line-height:1.35 }
.pid-report h2 { font-size:17px }
.pid-report header,.pid-report .bar,.pid-report .controls,.pid-report .legend { display:flex;
  flex-wrap:wrap; align-items:center; gap:10px 16px; justify-content:space-between }
.pid-report .sub,.pid-report footer,.pid-report .legend,.pid-report figcaption { color:var(--muted); font-size:13px }
.pid-report .sub { margin-top:5px }
.pid-report .controls { font-weight:600; font-size:14px; gap:10px }
.pid-report .buttons { display:flex; background:#edf2f8; padding:4px; border-radius:9px }
.pid-report button { font:inherit; color:#3b516c; background:none; border:none; border-radius:6px;
  min-width:65px; min-height:38px; cursor:pointer }
.pid-report button:hover { background:#dbe5f4 }
.pid-report button[aria-pressed=true] { color:white; background:var(--accent) }
.pid-report :focus-visible { outline:3px solid #2771e1; outline-offset:3px }
.pid-report .summary { margin:20px 0 16px; padding:16px 22px; background:#f0f5fd; border-radius:10px;
  display:grid; grid-template-columns:1fr minmax(175px,22%); gap:12px }
.pid-report .summary.warn { background:#fff4e9 }
.pid-report .warn b,.pid-report .warn>div:first-child strong { color:${orange} }
.pid-report .summary>div+div { padding-left:24px; border-left:1px solid #b6c4d5 }
.pid-report .summary strong { font-size:22px; line-height:1.4 }
.pid-report .summary b,.pid-report .sub .unit { white-space:nowrap }
.pid-report .summary small { font-size:13px; color:var(--muted); display:block; margin-bottom:3px }
.pid-report .summary p { margin-top:3px; font-size:15px }
.pid-report .summary>div+div p { font-size:13px; color:var(--muted) }
.pid-report .pair { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:16px }
.pid-report figure,.pid-report .records { border:1px solid var(--border); border-radius:10px; min-width:0; padding:16px 18px }
.pid-report .legend { gap:12px }
.pid-report .legend b:before { display:inline-block; content:''; width:22px; margin-right:6px; vertical-align:middle; border-top:3px solid }
.pid-report .legend b+b:before { border-top-style:dashed }
.pid-report .band { display:inline-block; width:18px; height:9px; background:#d0dbeb; margin-right:5px }
.pid-report .plot { height:276px; margin:4px -10px 0; min-width:0 }
.pid-report figcaption { border-top:1px solid #e4eaf2; padding-top:10px }
.pid-report label { cursor:pointer; display:inline-flex; align-items:center; gap:6px; font-size:13px }
.pid-report input { margin:0; accent-color:var(--accent); width:16px; height:16px }
.pid-report .records { margin-top:16px }
.pid-report .records .pair { gap:30px }
.pid-report table { border-collapse:collapse; width:100%; font-size:14px }
.pid-report caption { text-align:left; font-size:15px; font-weight:650; padding-bottom:10px }
.pid-report th,.pid-report td { padding:7px 10px; text-align:right; border-bottom:1px solid #e4eaf2 }
.pid-report th { font-weight:500; color:var(--muted) }
.pid-report th:first-child { text-align:left }
.pid-report th:last-child,.pid-report td:last-child { width:26% }
.pid-report thead { font-size:13px; background:#f4f7fb }
.pid-report tbody tr:last-child>* { border:0 }
.pid-report .over { color:${orange}; font-weight:600 }
.pid-report .chosen { font-weight:700; color:var(--accent) }
.pid-report footer { margin-top:12px }
@container (max-width:900px) {
  .pid-report .pair { grid-template-columns:1fr }
  .pid-report .records .pair { gap:16px }
  .pid-report .controls { width:100%; justify-content:flex-start }
}
@container (max-width:580px) {
  .pid-report .summary { display:block; padding:12px 14px; margin:14px 0 }
  .pid-report .summary>div+div { border:0; padding:0; margin-top:6px }
  .pid-report .summary>div+div>* { display:inline; font-size:14px; margin-right:8px }
  .pid-report .summary strong { font-size:20px }
  .pid-report .summary>div+div p { display:none }
  .pid-report .summary p { font-size:14px }
  .pid-report figure,.pid-report .records { padding:12px }
  .pid-report .plot { height:248px }
  .pid-report .controls { justify-content:space-between; gap:5px }
  .pid-report button { min-width:52px }
  .pid-report th,.pid-report td { padding:7px 2px; font-size:12px }
  .pid-report h2 { font-size:16px }
  .pid-report .bar { gap:4px 8px }
}
`;

function report() {
  const root = document.createElement('article');
  root.className = 'pid-report';
  const a = runs[0];
  const entryNote = a.firstEntry && a.firstExit && a.settled ?
    `A 组在 ${seconds(a.firstEntry.time)} 首次入带，${seconds(a.firstExit.time)} 又越界，直到 ${seconds(a.settled.time)} 才持续留在带内。` : '';
  root.innerHTML = `
    <style>${css}</style>
    <header>
      <div>
        <h1>PID 参数选型与超调边界复核</h1>
        <p class="sub">单位负反馈 · 单位阶跃 · Kp = 3 · Kd = 0.5 · <span class="unit">观测 0–20 s</span></p>
      </div>
      <div class="controls">允许超调上限
        <div role="group" aria-label="允许超调上限（含等号）" class="buttons">
          ${limits.map(value => `<button type="button" value="${value}">${value}%</button>`).join('')}
        </div>
      </div>
    </header>
    <section class="summary" role="status" aria-atomic="true"></section>
    <div class="pair">
      <figure>
        <div class="bar"><h2>阶跃响应与调节时间</h2>
          <div class="legend">${runs.map(r => `<b style="color:${r.color}">${r.name} 组</b>`).join('')}</div>
        </div>
        <p class="sub">1 ms 重算 · 输出 y(t) · 目标 1　<span class="unit"><span class="band"></span>±2% 调节带</span></p>
        <div class="plot overview" role="img" aria-label="两组阶跃响应，圆点标出最后一次入带的时刻"></div>
        <figcaption>${entryNote}</figcaption>
      </figure>
      <figure>
        <div class="bar"><h2>峰值局部复核</h2>
          <label><input type="checkbox">叠加 200 ms 采样点</label>
        </div>
        <p class="sub">1 ms 重算 · 相对目标偏差 (%) · <span class="unit">峰值 ${runs.map(r =>
          `${r.name} ${seconds(r.metrics.peak.time)}`).join(' / ')}</span></p>
        <div class="plot peak" role="img"></div>
        <figcaption></figcaption>
      </figure>
    </div>
    <section class="records">
      <div class="pair"></div>
    </section>
    <footer>仅用于教学仿真。原汇总未提供波形，无法据此确定差异成因。按未舍入数值判定，超调等于上限时达标。</footer>`;
  return root;
}

function peakNote(limit: number, coarse: boolean) {
  const [a, b] = runs;
  if (coarse) {
    return `从 0 s 起每 200 ms 取样（空心点），A 组超调为 ${percent(a.coarsePeak)}，B 组为 ${percent(b.coarsePeak)}。选型仍用 1 ms 数据。`;
  }
  const above = a.detail.filter(p => p.y > limit);
  if (above.length) {
    const missed = a.coarsePeak <= limit ? '从 0 s 起每 200 ms 采一次会全部错过。' : '';
    return `${seconds(above[0].time)} 至 ${seconds(above[above.length - 1].time)}，A 组有 ${above.length} 个采样点超限。${missed}`;
  }
  const closest = b.metrics.overshoot <= limit ? b : a;
  return `${closest.name} 组的超调量距上限还有 ${(limit - closest.metrics.overshoot).toFixed(4)} 个百分点。勾选采样点可检查是否漏峰。`;
}

// G2 5.4 的 autoFit 会延后执行 forceFit。若这期间已卸载，避免再次渲染并绑定 resize。
class ResponseChart extends Chart {
  override forceFit(): ReturnType<Chart['forceFit']> {
    return this.getContainer().isConnected ? super.forceFit() : Promise.resolve(this);
  }
}

const mounted = new WeakMap<HTMLElement, () => void>();

export function unmount(container: HTMLElement) {
  mounted.get(container)?.();
}

export function mount(container: HTMLElement) {
  unmount(container);
  const root = report();
  container.append(root);
  const find = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const buttons = Array.from(root.querySelectorAll('button'));
  const overlay = root.querySelector('input')!;
  const summary = find('.summary');
  const overview = new ResponseChart({ container: find('.overview'), autoFit: true });
  const peak = new ResponseChart({ container: find('.peak'), autoFit: true });
  let limit = 8;
  let destroyed = false;
  let version = 0;
  overview.options(overviewSpec());
  let ready: Promise<void> = overview.render().then(() => undefined);

  function update() {
    const current = select(runs.map(r => r.metrics), limit);
    const original = select(runs.map(r => r.original), limit);
    const winners = original.filter(row => row.chosen);
    const prior = winners.length === 1 ? winners[0] : undefined;
    for (const button of buttons) button.setAttribute('aria-pressed', String(Number(button.value) === limit));
    summary.classList.toggle('warn', !current.some(r => r.chosen));
    summary.innerHTML = `<div><small>1 ms 重算</small><strong>${choice(current)}</strong>
      <p>${explain(current, limit)}</p></div>
      <div><small>原汇总</small><strong>${choice(original)}</strong>
      ${prior && prior.settling !== null ? `<p>超调 ${percent(prior.overshoot)} · ${seconds(prior.settling)}</p>` : ''}</div>`;
    find('.records .pair').innerHTML = table('1 ms 重算', current) + table('教学实验原汇总', original);
    const note = peakNote(limit, overlay.checked);
    find('.peak + figcaption').textContent = note;
    find('.peak').setAttribute('aria-label', `超调上限 ${limit}%。${note}`);

    // 串行更新同一张局部图，跳过尚未开始的旧请求。全景图只绘制一次。
    const request = ++version;
    root.dataset.ready = 'false';
    ready = ready.then(async () => {
      if (destroyed || request !== version) return;
      peak.options(peakSpec(limit, overlay.checked));
      await peak.render();
      if (!destroyed && request === version) root.dataset.ready = 'true';
    });
    ready.catch(() => {
      if (!destroyed && request === version) {
        root.dataset.ready = 'error';
        find('footer').textContent = '图表渲染失败，请在表格中复核指标。';
      }
    });
  }

  function change(event: Event) {
    if (event.currentTarget instanceof HTMLButtonElement) limit = Number(event.currentTarget.value);
    update();
  }

  function destroy() {
    if (destroyed) return;
    destroyed = true;
    mounted.delete(container);
    for (const button of buttons) button.removeEventListener('click', change);
    overlay.removeEventListener('change', change);
    root.remove();
    // 等待进行中的 G2 渲染退出，避免释放仍在使用的画布。
    const release = () => { overview.destroy(); peak.destroy(); };
    ready.then(release, release);
  }

  mounted.set(container, destroy);
  for (const button of buttons) button.addEventListener('click', change);
  overlay.addEventListener('change', change);
  update();
  return { get ready() { return ready; }, destroy };
}

const container = typeof document === 'undefined' ? null : document.getElementById('container');
if (container) mount(container);
