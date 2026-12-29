/**
 * 学生错题诊断与复习优先级分析。用连续答题记录区分偶发错误与重复错误，
 * 结合横向堆叠条、每日正确率折线和逐日错题表，为有限的复习时间选题。
 */
import { Chart } from '@antv/g2';

const subjects = {
  数学: ['二次函数', '相似三角形', '概率统计', '一元二次方程', '圆的性质'],
  英语: ['定语从句', '动词时态', '阅读推断', '介词搭配', '词形转换'],
  物理: ['电路分析', '浮力计算', '光的折射', '机械效率', '运动与力'],
};
type Subject = keyof typeof subjects;
type Attempt = { day: number; topic: string; id: number; wrong: boolean };
const violet = '#684bd6';
const coral = '#f37b55';
const pct = (value: number) => `${(value * 100).toFixed(1)}%`;
const date = (day: number) => `12/${String(day).padStart(2, '0')}`;

// 固定种子保证每次刷新都能用相同的原始记录复核。每天轮换两组题。
function sample(topics: string[], seed: number) {
  const rows: Attempt[] = [];
  for (let day = 1; day <= 30; day++) {
    topics.forEach((topic, index) => {
      for (let q = 1; q <= 4; q++) {
        const id = q + (day % 2) * 4;
        seed = (seed * 16807) % 2147483647;
        const risk = [0.43, 0.31, 0.23, 0.28, 0.12][index] + (id === 2 ? 0.2 : 0)
          + (day > 23 ? [0.12, -0.12, 0.13, -0.08, 0][index] : 0);
        rows.push({ day, topic, id, wrong: seed / 2147483647 < risk });
      }
    });
  }
  return rows;
}

function diagnose(rows: Attempt[], days: number) {
  const last = new Map<number, boolean>();
  const daily = Array<number>(days).fill(0);
  let repeats = 0;
  for (const row of rows) {
    if (row.wrong) {
      daily[row.day - (31 - days)]++;
      if (last.get(row.id)) repeats++;
    }
    last.set(row.id, row.wrong);
  }
  const errors = daily.reduce((a, b) => a + b, 0);
  const rate = errors / rows.length;
  const recent = daily.slice(-3).reduce((a, b) => a + b, 0) / 12;
  const score = 100 * (0.4 * rate + 0.4 * repeats / rows.length + 0.2 * recent);
  const ids = Array.from(last).filter(([, wrong]) => wrong).map(([id]) => id).sort((a,b) => a-b);
  return { topic: rows[0].topic, daily, errors, repeats, rate, recent, score, ids, count: rows.length };
}

const css = `
.mrp{background:#f6f7fb;color:#20223b;min-height:100vh;font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif;--muted:#666980;--purple:#5b40c5}
.mrp *{box-sizing:border-box}
.mrp main{max-width:1180px;margin:auto;padding:30px 28px 52px}
.mrp h1,.mrp h2,.mrp p{margin:0}
.mrp header,.mrp .row,.mrp .controls,.mrp .segments,.mrp .brand,.mrp .legend{display:flex;align-items:center;gap:12px;flex-wrap:wrap}
.mrp header,.mrp .row{justify-content:space-between}
.mrp .logo{background:#6246d5;border-radius:13px;display:grid;place-items:center;width:48px;height:48px}
.mrp h1{font-size:23px;letter-spacing:.4px}
.mrp h2{font-size:17px}
.mrp small,.mrp p,.mrp .legend{color:var(--muted);font-size:13px}
.mrp select,.mrp button{font:inherit;color:inherit;cursor:pointer;background:white;border:1px solid #dedfea;border-radius:9px;padding:8px 12px}
.mrp button:hover{background:#eeeafd}
.mrp .segments{padding:3px;background:#e9eaf2;border-radius:10px;gap:2px}
.mrp .segments button{background:transparent;border:none;padding:6px 14px;color:#60637a}
.mrp .segments [aria-pressed=true]{background:white;color:var(--purple);box-shadow:0 1px 4px #2929421a;font-weight:bold}
.mrp :focus-visible{outline:3px solid #376ad6;outline-offset:2px}
.mrp .plan{margin:23px 0 16px;padding:23px 26px;position:relative;overflow:hidden;background:linear-gradient(110deg,#eae5ff,#f1efff);border:1px solid #e0dafb;border-radius:18px}
.mrp .art{position:absolute;right:3%;top:50%;transform:translateY(-50%);width:220px}
.mrp .plan .controls{color:#5036ad;font-weight:600}
.mrp .plan select{padding:4px 9px;color:#5134ac;border-color:#d6cef8}
.mrp .plan h2{margin:9px 0 5px;font-size:23px;color:#292052}
.mrp .plan p{max-width:74%;color:#504b71;font-size:14px}
.mrp .stats,.mrp .charts{display:grid;gap:16px;grid-template-columns:repeat(4,minmax(0,1fr))}
.mrp article,.mrp section{background:white;border:1px solid #e6e6ef;border-radius:16px;padding:19px 21px}
.mrp article strong{font-size:30px;letter-spacing:-.8px;display:block;font-variant-numeric:tabular-nums}
.mrp .badge{display:grid;place-items:center;width:32px;height:32px;border-radius:10px}
.mrp .charts{grid-template-columns:1fr 1fr;margin:16px 0}
.mrp section{min-width:0}
.mrp .chart{overflow:hidden;height:226px;margin:10px -8px 0}
.mrp .legend{gap:6px;font-size:12px}
.mrp i{width:9px;height:9px;border-radius:3px;display:inline-block}
.mrp .scroll{overflow:auto;margin:16px 0 10px}
.mrp table{border-collapse:collapse;width:100%;white-space:nowrap;text-align:left;font-size:13px;font-variant-numeric:tabular-nums}
.mrp tbody th{position:sticky;left:0}.mrp th,.mrp td{padding:12px 10px;border-bottom:1px solid #eeeef5}
.mrp th{background:#f7f8fb;color:#646881;font-weight:500}
.mrp .selected{background:#f7f5ff}
.mrp .score{font-weight:bold;color:var(--purple)}
.mrp .heat{display:flex;gap:2px}
.mrp .heat span{display:grid;place-items:center;border-radius:3px;min-width:15px;height:23px;font-size:11px}
.mrp summary{cursor:pointer;color:var(--purple);font-weight:600}
.mrp details p{margin-top:8px;max-width:78ch}
@media(max-width:900px){.mrp .charts{grid-template-columns:100%}.mrp .art{width:155px}.mrp .plan{padding-right:180px}.mrp .stats{grid-template-columns:repeat(2,1fr)}}
@media(max-width:640px){.mrp main{padding:18px 10px}.mrp .art{display:none}.mrp .plan p{max-width:none}.mrp .plan,.mrp section,.mrp article{padding:14px}.mrp .stats{gap:8px}.mrp h1,.mrp .plan h2{font-size:19px}.mrp .segments button{padding:6px 9px}.mrp .badge{display:none}.mrp article strong{font-size:24px}.mrp .controls{gap:6px}.mrp .chart{overflow:hidden;height:245px}}
`;

const icon = (path: string, size = 19) => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${path}"/></svg>`;
const books = `<svg class="art" aria-hidden="true" viewBox="0 0 240 160">
  <ellipse cx="121" cy="136" rx="95" ry="10" fill="#dcd4f9"/>
  <g transform="rotate(5 130 108)"><rect x="57" y="103" width="135" height="30" rx="9" fill="#5036b7"/>
  <path d="M68 108h124v19H68q-11-10 0-19" fill="#fffdf9"/><path d="M83 117h109" stroke="#ded6ff" stroke-width="3"/></g>
  <g transform="rotate(-6 130 91)"><rect x="36" y="77" width="143" height="30" rx="9" fill="#8872eb"/>
  <path d="M36 82h131q10 10 0 20H36" fill="#fff"/><path d="M66 82v31l8-6 8 6V82" fill="#ff865a"/></g>
  <g transform="rotate(-28 127 55)"><path d="M73 45h103v19H73l-20-10Z" fill="#ffb55b"/>
  <path d="M73 45v19L53 54Z" fill="#ffdba9"/><path d="M53 54l9-4v8Z" fill="#34266b"/>
  <path d="M73 59h97" stroke="#ed8740" stroke-width="6"/><rect x="168" y="45" width="19" height="19" rx="5" fill="#fc795d"/><path d="M166 45v19" stroke="white" stroke-width="7"/></g>
  <path fill="#8064e6" d="M49 20q1 16 15 16-14 1-15 16-1-15-15-16 14 0 15-16M203 63q1 11 11 11-10 1-11 11-1-10-11-11 10 0 11-11"/>
</svg>`;

export function mountReview(container: HTMLElement) {
  const root = document.createElement('div');
  root.className = 'mrp';
  root.innerHTML = `<style>${css}</style><main>
    <header><div class="brand"><span class="logo" style="color:white">${icon('M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14M6 9l2 1m8 0 2-1',29)}</span>
      <div><h1>错题诊断与复习计划</h1><p class="range"></p></div></div>
      <div class="controls"><select aria-label="学科" class="subject">${Object.keys(subjects).map(s => `<option>${s}</option>`).join('')}</select>
      <div role="group" aria-label="统计范围" class="segments">${[7,14,30].map(n => `<button type="button" value="${n}">近 ${n} 天</button>`).join('')}</div></div>
    </header>
    <div class="plan">${books}<div class="controls">${icon('M12 6v6l4 2M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0')}今日复习
      <select class="budget" aria-label="可用复习时间"><option>15 分钟</option><option selected>30 分钟</option><option>45 分钟</option></select></div>
      <div aria-live="polite" class="advice"></div></div>
    <div class="stats"></div>
    <div class="charts">
      <section><div class="row"><h2>哪些知识点反复错？</h2><div class="legend"><i style="background:${coral}"></i>重复错误　<i style="background:${violet}"></i>其他错误</div></div>
        <p>占该知识点全部作答的比例 · 按错误率排序</p><div class="chart bar" role="img"></div></section>
      <section><div class="row"><h2>每日正确率</h2><small class="delta"></small></div>
        <p class="trend"></p><div class="chart line" role="img"></div></section>
    </div>
    <section><div class="row"><h2>复习优先级</h2><small>每格为当天错题数 · 横向滚动查看更多</small></div>
      <div class="scroll" tabindex="0" role="region" aria-label="知识点明细，可横向滚动"><table><thead></thead><tbody></tbody></table></div>
      <details><summary>分数怎么算？如何复习？</summary>
      <p>优先分 = 40% × 错误率 + 40% × 重复错误占全部作答的比例 + 20% × 近 3 天错误率，换算为百分制。重复错误同时计入总错误，因而权重更高。按未舍入分数降序，同分保留课程顺序。这是示例规则，不能预测考试成绩。</p>
      <p>同一知识点下同一题在所选时段内，上次和本次均答错，本次记一次重复错误。每天每个知识点练 4 题，奇数日做 5–8 号，偶数日做 1–4 号。题号只在本知识点内有效。</p>
      <p>每 15 分钟练一个知识点。先用 10 分钟重做最近一次答错且尚未订正的题，再用 5 分钟写出错误原因。无待订正题时做同类新题。</p></details>
    </section></main>`;
  container.append(root);
  const el = (name: string) => root.querySelector<HTMLElement>(name)!;
  const subject = root.querySelector<HTMLSelectElement>('.subject')!;
  const budget = root.querySelector<HTMLSelectElement>('.budget')!;
  const buttons = root.querySelectorAll<HTMLButtonElement>('button');
  const bar = new Chart({ container: el('.bar'), autoFit: true });
  const line = new Chart({ container: el('.line'), autoFit: true });
  let days = 14;
  let ranking: ReturnType<typeof diagnose>[] = [];

  function plan() {
    const slots = parseInt(budget.value, 10) / 15;
    const first = ranking[0];
    el('.advice').innerHTML = `<h2>${ranking.slice(0, slots).map(r => r.topic).join(' → ')}</h2>
      <p>每项 15 分钟。${first.topic}错了 ${first.errors} 次，其中 ${first.repeats} 次是重复错误。${first.ids.length ? `先重做 ${first.ids.join('、')} 号题。` : '先练同类新题。'}</p>`;
    el('thead').innerHTML = `<tr><th>知识点</th><th>优先分</th><th>错 / 答</th><th>重复错</th><th>近 3 天错误率</th><th>每日错题 · ${date(31-days)} 至 12/30</th><th>待订正题号</th><th>计划</th></tr>`;
    el('tbody').innerHTML = ranking.map((r,i) => `<tr class="${i < slots ? 'selected' : ''}">
      <th scope="row">${r.topic}</th><td class="score">${r.score.toFixed(1)}</td><td>${r.errors} / ${r.count}</td>
      <td>${r.repeats} 次</td><td>${pct(r.recent)}</td><td><div class="heat">${r.daily.map((n,j) =>
        `<span title="${date(31-days+j)} 错 ${n} 题" style="background:${['#f1f2f8','#ffdfd2','#ffb18f','#b84423','#812d17'][n]};color:${n<3?'#50271e':'white'}">${n}</span>`).join('')}</div></td>
      <td>${r.ids.join('、') || '无'}</td><td class="score">${i < slots ? `第 ${i+1} 组` : '待安排'}</td></tr>`).join('');
  }

  function update() {
    const topics = subjects[subject.value as Subject];
    const rows = sample(topics, 39 + subject.selectedIndex).filter(r => r.day > 30 - days);
    ranking = topics.map(t => diagnose(rows.filter(r => r.topic === t), days)).sort((a,b) => b.score-a.score);
    buttons.forEach(btn => btn.setAttribute('aria-pressed', String(+btn.value === days)));
    el('.range').textContent = `模拟数据 · 2026/${date(31-days)} – 12/30`;
    plan();
    const errors = ranking.reduce((s,r) => s + r.errors,0);
    const repeated = ranking.reduce((s,r) => s + r.repeats,0);
    const right = rows.length - errors;
    const daily = ranking[0].daily.map((_,i) => ({
      day: date(31-days+i), value: 100 - 5 * ranking.reduce((s,r) => s + r.daily[i],0),
    }));
    const diff = daily[days-1].value - daily[0].value;
    el('.delta').textContent = `较首日 ${diff > 0 ? '+' : ''}${diff} 个百分点`;
    el('.trend').textContent = `每天 20 次作答 · 末日正确率 ${daily[days-1].value}%`;
    const stats = [
      ['总作答', rows.length, '5 个知识点 · 每天 20 题', violet,'M5 3h14v18H5zM9 8h6M9 12h6M9 16h3'],
      ['正确率', pct(right/rows.length), `答对 ${right} 次`,'#087e69','M4 12l5 5L20 6'],
      ['错误次数', errors, `错误率 ${pct(errors/rows.length)}`,'#c34b20','M12 4v10m0 4v2'],
      ['重复错误率', pct(repeated/rows.length), `重复错 ${repeated} 次 / 全部作答`, '#376bc5','M3 11a9 9 0 1 1 2 7M3 4v7h7'],
    ];
    el('.stats').innerHTML = stats.map(([name,value,hint,color,path]) => `<article><div class="row">${name}<span class="badge" style="color:${color};background:${color}12">${icon(String(path))}</span></div><strong>${value}</strong><small>${hint}</small></article>`).join('');
    const order = [...ranking].sort((a,b) => b.rate-a.rate);
    const data = order.flatMap(r => ['重复错误','其他错误'].map((kind,i) => ({
      topic:r.topic, kind, value:100*(i ? r.errors-r.repeats : r.repeats)/r.count,
    })));
    const axisY = { title:false, labelTransform:[], labelAutoRotate:false, labelFormatter:(v:number) => `${v}%` };
    el('.bar').setAttribute('aria-label',order.map(r => `${r.topic}错误率 ${pct(r.rate)}，重复错误 ${r.repeats} 次`).join('；'));
    bar.options({
      type:'interval', data, animate:false, legend:false, tooltip:false,
      coordinate:{ transform:[{type:'transpose'}] }, transform:[{type:'stackY'}],
      encode:{x:'topic',y:'value',color:'kind'},
      scale:{x:{domain:order.map(r=>r.topic),padding:0.42},y:{domain:[0,100]},color:{domain:['重复错误','其他错误'],range:[coral,violet]}},
      axis:{x:{title:false,labelAutoHide:false},y:axisY},
    });
    el('.line').setAttribute('aria-label',daily.map(d=>`${d.day} 正确率 ${d.value}%`).join('；'));
    line.options({
      type:'view',data:daily,animate:false,
      scale:{x:{type:'point'},y:{domain:[0,100]}},
      axis:{x:{title:false,labelAutoRotate:false,labelAutoHide:true,labelFormatter:(v:string) => (30-Number(v.slice(-2))) % Math.ceil(days/7) === 0 ? v : ''},y:axisY},
      children:[
        {type:'area',encode:{x:'day',y:'value'},style:{fill:violet,fillOpacity:0.09},tooltip:false},
        {type:'line',encode:{x:'day',y:'value'},style:{stroke:violet,lineWidth:3},tooltip:{items:[{name:'正确率',field:'value',valueFormatter:(v:number)=>`${v}%`}]}},
        {type:'point',style:{fill:'white',stroke:violet,lineWidth:2},encode:{x:'day',y:'value',size:3},tooltip:false},
      ],
    });
    void bar.render();
    void line.render();
  }
  const listeners = new AbortController();
  const options = {signal:listeners.signal};
  subject.addEventListener('change',update,options);
  budget.addEventListener('change',plan,options);
  buttons.forEach(btn => btn.addEventListener('click',()=>{days=+btn.value;update();},options));
  update();
  return () => {
    listeners.abort();
    bar.destroy();
    line.destroy();
    root.remove();
  };
}

export const disposeReview = mountReview(document.getElementById('container')!);
