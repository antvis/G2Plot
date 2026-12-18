/**
 * CI 重跑诊断
 * 场景：维护者要找出重跑开销最高的任务，列出当前仍失败的任务并确定排查起点。
 * 要点：条形图比较机器分钟，逐提交矩阵与明细表核对重跑结果。
 */
import { Chart } from '@antv/g2';

// One outcome per commit, oldest first. Only a first failure triggers a retry.
const jobs = [
  { name: '浏览器测试', minutes: 12, runs: 'PRPRPPRRPPPRPPRPPFPP' },
  { name: '类型检查', minutes: 3, runs: 'PPPPPPPPPPPPPPPFFFFF' },
  { name: '接口契约', minutes: 7, runs: 'PPPPFPPPRPPPPFPPPPPP' },
  { name: '单元测试', minutes: 4, runs: 'PPPPPPPPPPPPPPPPPPPP' },
];

const count = jobs[0].runs.length;
const rows = jobs.map(({ name, minutes, runs }) => {
  if (!/^[PRF]+$/.test(runs) || runs.length !== count || minutes <= 0) {
    throw new Error('Expected aligned P/R/F results and a positive retry duration.');
  }
  const recovered = runs.split('R').length - 1;
  const failed = runs.split('F').length - 1;
  const retries = recovered + failed;
  const streak = runs.match(/F+$/)?.[0].length ?? 0;
  return { name, runs, minutes, recovered, failed, retries, streak, cost: minutes * retries };
}).sort((a, b) => b.cost - a.cost);

const percent = (n: number, total: number) => total ? Math.round(100 * n / total) + '%' : '—';
const total = rows.reduce((sum, row) => sum + row.cost, 0);
const expensive = rows[0];
const currentFailures = rows.filter(row => row.streak > 0)
  .sort((a, b) => b.streak - a.streak || b.cost - a.cost);
const priority = currentFailures[0];
const outcome = { P: '首次通过', R: '重跑恢复', F: '重跑仍失败' };
const root = document.createElement('article');
root.className = 'ci-triage';
document.getElementById('container')!.append(root);

root.innerHTML = `
  <style>
    .ci-triage {max-width:980px;margin:auto;background:#f2f6f5;padding:clamp(12px,3vw,32px);
      color:#172f36;font:15px/1.55 system-ui;font-variant-numeric:tabular-nums}
    .ci-triage h1 {font-size:clamp(23px,3vw,32px);margin:6px 0 16px;text-wrap:balance}
    .ci-triage h2 {font-size:17px;margin:0 0 6px}
    .ci-triage section {background:white;padding:16px;margin-top:12px}
    .ci-triage .pair {display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:12px}
    .ci-triage .pair section {margin:0;border-top:4px solid #12665b}
    .ci-triage .pair section:last-child {border-color:#9f3925}
    .ci-triage .history {display:grid;grid-template-columns:5.5em repeat(${count},1fr);gap:3px;
      font-size:14px;align-items:center;text-align:center;min-width:${90 + count * 26}px}
    .ci-triage .history b {align-self:stretch;display:flex;align-items:center}
    .ci-triage .history span {padding:4px 0;border-radius:3px}
    .ci-triage .P {background:#edf1f4;color:#52656f}
    .ci-triage .R {background:#116a60;color:white}
    .ci-triage .F {background:#a33523;color:white}
    .ci-triage .scroll {overflow:auto}
    .ci-triage table {border-collapse:collapse;width:100%;white-space:nowrap}
    .ci-triage th,.ci-triage td {text-align:right;padding:8px 5px;border-bottom:1px solid #dbe5e4}
    .ci-triage th:first-child,.ci-triage .history b {text-align:left;position:sticky;left:0;background:white}
    .ci-triage .hint {display:none}
    @media(max-width:760px){.ci-triage .hint{display:inline}}
    .ci-triage p {margin:8px 0;color:#45606a;font-size:14px}
  </style>
  <b>CI / 发布前检查　·　最近 ${count} 次模拟提交</b>
  <h1>哪项重跑最贵？哪项还没过？</h1>
  <div class="pair">
    <section><h2>重跑共 ${total} 机器分钟</h2>
      ${total ? `${expensive.name}占 ${percent(expensive.cost, total)}，${expensive.retries} 次重跑中有 ${expensive.recovered} 次恢复。先对照这项任务的两次运行日志。` : '本批次没有重跑。'}
    </section>
    <section><h2>当前仍失败 ${currentFailures.length} 项${priority ? '：' + currentFailures.map(row => row.name).join('、') : ''}</h2>
      ${priority ? `优先排查${priority.name}。从第 ${count - priority.streak + 1} 次提交起连续失败 ${priority.streak} 次，先查看该次提交的变更和日志。` : '最新提交的所有任务都已通过。'}
    </section>
  </div>
  <section>
    <h2>追加开销 · 机器分钟</h2>
    <div data-chart style="height:195px" aria-hidden="true"></div>
  </section>
  <section>
    <h2>逐次核对 · 从旧到新</h2>
    <p>P 首次通过　 R 重跑恢复　 F 重跑仍失败<small class="hint"> · 向右滚动查看最新提交</small></p>
    <div class="scroll" tabindex="0" role="region" aria-label="各任务逐次提交结果">
      <div class="history"><b>提交序号</b>
        ${Array.from({ length: count }, (_, i) => `<span>${i + 1}</span>`).join('')}
        ${rows.map(row => `<b>${row.name}</b>` + [...row.runs].map((code, i) =>
          `<span class="${code}" title="第 ${i + 1} 次提交：${outcome[code as keyof typeof outcome]}">${code}</span>`
        ).join('')).join('')}
      </div>
    </div>
  </section>
  <section>
    <h2>核算明细<small class="hint"> · 可横向滚动</small></h2>
    <div class="scroll" tabindex="0" role="region" aria-label="重跑指标">
      <table>
        <thead><tr><th>任务</th><th>首次失败率</th><th>恢复 / 重跑</th><th>恢复率</th><th>累计重跑失败次数</th><th>单次分钟</th><th>追加分钟</th></tr></thead>
        <tbody>${rows.map(r => `<tr>
          <th scope="row">${r.name}</th><td>${percent(r.retries, count)}</td>
          <td>${r.recovered} / ${r.retries}</td><td>${percent(r.recovered, r.retries)}</td>
          <td>${r.failed}</td><td>${r.minutes}</td><td>${r.cost}</td></tr>`).join('')}</tbody>
      </table>
    </div>
    <p>首次失败后在同一提交上重跑一次。无重跑时恢复率显示为“—”。恢复只能提示不稳定性，不能单凭它判定故障原因。并行任务的机器分钟相加不等于发布等待时间。</p>
  </section>
`;

const chart = new Chart({ container: root.querySelector<HTMLElement>('[data-chart]')!, autoFit: true });
chart.options({
  type: 'interval',
  data: rows.map(row => ({ task: row.name, minutes: row.cost })),
  encode: { x: 'task', y: 'minutes' },
  coordinate: { transform: [{ type: 'transpose' }] },
  scale: { y: { zero: true, nice: true, tickCount: 4 } },
  axis: {
    x: { title: false, labelAutoHide: false, labelFill: '#172f36', labelOpacity: 1 },
    y: { title: false, labelAutoRotate: false, labelFill: '#45606a', labelOpacity: 1 },
  },
  paddingRight: 40,
  labels: [{ text: 'minutes', position: 'right', style: { dx: 5, fill: '#172f36', textAlign: 'start' } }],
  style: { fill: '#345873' },
  tooltip: false,
  animate: false,
});
void chart.render();
