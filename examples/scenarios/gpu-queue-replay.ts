/**
 * 双卡排队回放。帮助实验室管理员比较先来先服务和短任务优先。
 * 用同一批模拟任务生成两份非抢占排程，以区间条对齐运行时间，
 * 再用分组柱对比逐项等待，保留原始时刻供复核。
 */
import { Chart } from '@antv/g2';

const policies = ['先来先服务', '短任务优先'] as const;
const colors = ['#2954c7', '#bc4119'];
type Policy = typeof policies[number];

// 模拟分钟数。提交时申报的时长恰好等于实际运行时长。
const jobs = [
  { id: 'A', arrival: 0, duration: 26 },
  { id: 'B', arrival: 0, duration: 20 },
  { id: 'C', arrival: 2, duration: 32 },
  { id: 'D', arrival: 4, duration: 26 },
  { id: 'E', arrival: 6, duration: 8 },
  { id: 'F', arrival: 9, duration: 6 },
  { id: 'G', arrival: 12, duration: 10 },
  { id: 'H', arrival: 16, duration: 7 },
  { id: 'I', arrival: 21, duration: 8 },
  { id: 'J', arrival: 28, duration: 6 },
];

function replay(policy: Policy) {
  const pending = [...jobs];
  const free = [0, 0];
  return jobs.map(() => {
    const gpu = free[0] <= free[1] ? 0 : 1;
    const start = Math.max(free[gpu], Math.min(...pending.map(job => job.arrival)));
    const ready = pending.filter(job => job.arrival <= start);
    ready.sort((a, b) =>
      (policy === policies[1] ? a.duration - b.duration : 0) ||
      a.arrival - b.arrival || a.id.localeCompare(b.id)
    );
    const job = ready[0];
    pending.splice(pending.indexOf(job), 1);
    const end = start + job.duration;
    free[gpu] = end;
    return { ...job, policy, lane: `${policy}  ·  ${gpu + 1}`, start, end, wait: start - job.arrival };
  });
}

const [fifo, shortest] = policies.map(replay);
const runs = [...fifo, ...shortest];
const pairs = jobs.map(job => {
  const before = fifo.find(run => run.id === job.id)!;
  const after = shortest.find(run => run.id === job.id)!;
  return { ...job, before, after, delta: after.wait - before.wait };
});
const delayed = pairs.filter(row => row.delta > 0).sort((a, b) => b.delta - a.delta);
const [longestDelay] = delayed;
const saved = pairs.reduce((a, b) => a.delta < b.delta ? a : b);
function stats(rows: typeof fifo) {
  return {
    mean: rows.reduce((sum, row) => sum + row.wait, 0) / rows.length,
    max: Math.max(...rows.map(row => row.wait)),
    end: Math.max(...rows.map(row => row.end)),
  };
}
const a = stats(fifo);
const b = stats(shortest);
const otherLaneEnd = Math.max(...shortest
  .filter(run => run.lane !== longestDelay.after.lane)
  .map(run => run.end));
const root = document.createElement('article');
root.className = 'gpu-replay';
document.getElementById('container')!.append(root);

function metric(title: string, before: number, after: number) {
  return `<div><span>${title}（分钟）</span><strong><b>${before}</b> → <b>${after}</b></strong></div>`;
}

root.innerHTML = `
  <style>
    .gpu-replay {
      max-width:1080px;margin:auto;padding:clamp(16px,4vw,48px);box-sizing:border-box;
      background:#faf9f5;color:#172235;font:15px/1.6 system-ui,"Microsoft YaHei",sans-serif;
      font-variant-numeric:tabular-nums;container-type:inline-size;
    }
    .gpu-replay header,.gpu-replay section {display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
    .gpu-replay header {border-top:4px solid;padding-top:14px;font-size:14px}
    .gpu-replay header strong {font:700 14px monospace;letter-spacing:1.5px}
    .gpu-replay h1 {margin:30px 0 8px;font-size:clamp(28px,4.6cqw,48px);line-height:1.25;letter-spacing:-.04em}
    .gpu-replay p {margin:0;color:#465165}
    .gpu-replay section {margin-top:30px}
    .gpu-replay h2 {margin:0;font-size:20px}
    .gpu-replay em {font:600 15px monospace;margin-right:14px;color:#637084}
    .gpu-replay .metrics {display:grid;grid-template-columns:repeat(3,1fr);margin-top:24px;
      border-block:1px solid #bfc4ca;padding:18px 0;color:#465165}
    .gpu-replay .metrics strong {display:block;color:#959daa;font:500 clamp(22px,3.8cqw,38px)/1.3 Arial,sans-serif;font-variant-numeric:tabular-nums}
    .gpu-replay b:first-child {color:${colors[0]}}
    .gpu-replay b:last-child {color:${colors[1]}}
    .gpu-replay .key {display:flex;gap:16px;font-size:14px}
    .gpu-replay .key b:before {content:"";display:inline-block;width:10px;height:10px;background:currentColor;margin-right:6px}
    .gpu-replay .plot {height:220px;margin:8px -10px 0}
    .gpu-replay details {border-top:1px solid #bfc4ca;margin-top:16px}
    .gpu-replay summary {padding:14px 0;cursor:pointer;font-weight:600}
    .gpu-replay summary:hover {color:${colors[0]}}
    .gpu-replay table {border-collapse:collapse;width:100%;white-space:nowrap;text-align:right}
    .gpu-replay :is(th,td) {padding:7px 10px;border-bottom:1px solid #dde0e3}
    .gpu-replay tr th:first-child {position:sticky;left:0;background:#faf9f5}
    @container (max-width:650px) {
      .gpu-replay .metrics {grid-template-columns:1fr;gap:8px}
      .gpu-replay .metrics div {display:flex;align-items:center;justify-content:space-between}
      .gpu-replay section {gap:4px}
    }
  </style>
  <header><strong>GPU / 双卡调度实验</strong>
    <div class="key"><b>${policies[0]}</b><b>${policies[1]}</b></div>
  </header>
  <h1>短任务先跑，谁要多等？</h1>
  <p>两张同速显卡，${jobs.length} 个模拟任务。改用短任务优先后，平均等待缩短了 ${(a.mean - b.mean).toFixed(1)} 分钟，
    但${delayed.map(row => `任务 ${row.id} 多等了 ${row.delta} 分钟`).join('，')}。</p>
  <div class="metrics">
    ${metric('平均等待', a.mean, b.mean)}
    ${metric('最长等待', a.max, b.max)}
    ${metric('全部完成用时', a.end, b.end)}
  </div>
  <section><h2><em>01</em>两张卡分别在跑什么？</h2><p>每行一张卡 · 横轴为实验开始后的分钟数</p></section>
  <p>每张卡空出来时，只从已提交的任务中选一个，跑完再换。本次模拟假设任务时长预估准确。</p>
  <div class="plot"></div>
  <p>第 20 分钟，B 跑完。按提交顺序该轮到 C，按时长则先跑只需 6 分钟的 F。
    短任务优先时，${longestDelay.id} 从第 ${longestDelay.after.start} 分钟跑到第 ${longestDelay.after.end} 分钟，另一张卡最后空闲了 ${b.end - otherLaneEnd} 分钟。</p>
  <section><h2><em>02</em>每个任务等了多久？</h2>
    <div class="key"><b>${policies[0]}</b><b>${policies[1]}</b></div>
  </section>
  <p>等待分钟数 = 开始时刻 − 提交时刻。平均值计入了无需等待的 A 和 B。</p>
  <div class="plot"></div>
  <p>${pairs.filter(row => row.delta < 0).length} 个任务少等，其中 ${saved.id} 的等待时间从 ${saved.before.wait} 分钟降到 ${saved.after.wait} 分钟，节省最多。
    ${longestDelay.id} 的等待增加最多，从 ${longestDelay.before.wait} 分钟增至 ${longestDelay.after.wait} 分钟。</p>
  <details><summary>核对各任务的时间记录（分钟）</summary>
    <p>等待变化 = 短任务优先的等待 − 先来先服务的等待。正数表示多等，负数表示少等。</p>
    <div style="overflow:auto"><table>
      <thead><tr><th>任务</th><th>提交</th><th>时长</th><th>先来先服务 · 起止</th><th>等待</th><th>短任务优先 · 起止</th><th>等待</th><th>等待变化</th></tr></thead>
      <tbody>${pairs.map(({ id, arrival, duration, before, after, delta }) =>
        `<tr><th>${id}</th><td>${arrival}</td><td>${duration}</td>
          <td>${before.start}–${before.end}</td><td>${before.wait}</td>
          <td>${after.start}–${after.end}</td><td>${after.wait}</td><td>${delta > 0 ? '+' : ''}${delta}</td></tr>`
      ).join('')}</tbody>
    </table></div>
  </details>`;

const [timeline, waits] = Array.from(root.querySelectorAll<HTMLElement>('.plot'),
  container => new Chart({ container, autoFit: true }));
const color = { domain: [...policies], range: colors };
const axis = {
  x: { title: false, labelFill: '#26364d', labelFillOpacity: 1 },
  y: { title: false, grid: true, labelFill: '#465165', labelFillOpacity: 1 },
};

timeline.options({
  type: 'interval',
  data: runs,
  coordinate: { transform: [{ type: 'transpose' }] },
  encode: { x: 'lane', y: 'start', y1: 'end', color: 'policy' },
  scale: {
    x: { domain: policies.flatMap(policy => [1, 2].map(gpu => `${policy}  ·  ${gpu}`)) },
    y: { domain: [0, Math.ceil(Math.max(a.end, b.end) / 10) * 10], tickCount: 5 }, color,
  },
  style: { stroke: '#faf9f5', lineWidth: 2, fillOpacity: 1 },
  labels: [{ text: 'id', position: 'inside', fill: '#fff', fontWeight: 700 }],
  axis, legend: false, animate: false,
  tooltip: { title: 'id', items: [{ field: 'start', name: '开始（分）' }, { field: 'end', name: '结束（分）' }] },
});
waits.options({
  type: 'interval',
  data: runs,
  encode: { x: 'id', y: 'wait', color: 'policy' },
  transform: [{ type: 'dodgeX' }],
  scale: { x: { domain: jobs.map(job => job.id), padding: 0.25 }, y: { domain: [0, Math.max(a.max, b.max) + 7] }, color },
  labels: [{ text: 'wait', position: 'top', dy: -16, fontSize: 11, fill: '#26364d', transform: [{ type: 'overlapHide' }] }],
  style: { fillOpacity: 1, radiusTopLeft: 2, radiusTopRight: 2 },
  axis, legend: false, animate: false,
  tooltip: { title: 'id', items: [{ field: 'policy', name: '规则' }, { field: 'wait', name: '等待（分）' }] },
});
timeline.render();
waits.render();
