/**
 * AI 客服分流：用两张阶梯图找可行门槛，在散点图试选策略，再对照接管成本和错答明细。
 * 对比日常、促销增量和高分错答三批模拟样本。每次试调对整批同分对话生效。
 */
import { Chart } from '@antv/g2';

type Sample = { id: number; score: number; error?: { topic: string; question: string; reason: string } };
// 每对数字是固定的 [编号, 分数]。没有 error 的记录也经过复核，候选回复正确。
const correct = (pairs: number[][]): Sample[] => pairs.map(([id, score]) => ({ id, score }));
const daily: Sample[] = [
  ...correct([
    [2, 62], [3, 64], [5, 65], [6, 67], [7, 69], [8, 70], [9, 71], [11, 72],
    [12, 73], [13, 74], [15, 76], [16, 77], [17, 78], [20, 81], [21, 81], [23, 83],
    [24, 83], [25, 84], [27, 85], [28, 85], [29, 86], [30, 86], [31, 87], [32, 87],
    [33, 88], [34, 88], [35, 88], [37, 89], [38, 89], [39, 90], [40, 90], [41, 90],
    [42, 90], [43, 91], [44, 91], [45, 91], [46, 91], [47, 91], [48, 92], [49, 92],
    [50, 92], [51, 92], [52, 92], [53, 93], [54, 93], [55, 93], [56, 93], [57, 93],
    [58, 93], [59, 94], [60, 94], [62, 94], [63, 94], [64, 94], [65, 95], [66, 95],
    [67, 95], [68, 95], [69, 95], [70, 95], [71, 96], [72, 96], [73, 96], [74, 96],
    [75, 96], [76, 96], [77, 96], [78, 97], [79, 97], [80, 97], [81, 97], [82, 97],
    [83, 97], [84, 97], [85, 98], [86, 98], [87, 98], [88, 98], [89, 98], [90, 98],
    [91, 98], [92, 98], [93, 99], [94, 99], [95, 99], [96, 99], [97, 99], [98, 99],
    [99, 99], [100, 99],
  ]),
  { id: 1, score: 60, error: { topic: '账单', question: '重复扣款能撤销吗？', reason: '把两笔实付误判为预授权' } },
  { id: 4, score: 65, error: { topic: '物流', question: '签收后没收到包裹怎么办？', reason: '仅返回物流状态，未引导查件' } },
  { id: 10, score: 72, error: { topic: '售后', question: '定制商品可以无理由退货吗？', reason: '套用普通商品退货规则' } },
  { id: 14, score: 75, error: { topic: '会员', question: '如何关闭下月续费？', reason: '误将取消续费解释为注销账号' } },
  { id: 18, score: 79, error: { topic: '物流', question: '发货后还能改地址吗？', reason: '给出仅适用于发货前的操作' } },
  { id: 19, score: 80, error: { topic: '账单', question: '退款后优惠券会退回吗？', reason: '忽略优惠券已过期的条件' } },
  { id: 22, score: 82, error: { topic: '售后', question: '换货运费谁承担？', reason: '没有区分质量问题与个人原因' } },
  { id: 26, score: 84, error: { topic: '账单', question: '部分退款后发票怎么改？', reason: '误用整单退款的作废流程' } },
  { id: 36, score: 89, error: { topic: '会员', question: '家庭会员能共享积分吗？', reason: '把共享权益与共享积分混为一谈' } },
  { id: 61, score: 94, error: { topic: '售后', question: '赠品损坏能单独补寄吗？', reason: '误将补寄请求判为整单退货' } },
];
const peak = daily.concat([
  ...correct([
    [101, 61], [102, 65], [103, 66], [104, 69], [105, 71], [106, 73], [107, 75], [108, 77],
    [109, 78], [110, 79], [111, 86], [112, 89], [113, 91], [114, 93], [115, 94], [116, 96],
    [117, 98], [118, 99],
  ]),
  { id: 119, score: 75, error: { topic: '促销', question: '预售能退定金吗？', reason: '把定金解释为可退订金' } },
  { id: 120, score: 78, error: { topic: '促销', question: '满减能叠加吗？', reason: '忽略了活动互斥规则' } },
]);
// 交换一条错答和一条正确回复的分数，隔离高分错答的影响。
const lowError = daily.find((s) => s.id === 1)!;
const highCorrect = daily.find((s) => s.id === 100)!;
const risk = daily.map((s) => {
  if (s === lowError) return { ...s, score: highCorrect.score };
  if (s === highCorrect) return { ...s, score: lowError.score };
  return s;
});
const batches = [
  { name: '日常客服', samples: daily, note: '原始错答 10 条' },
  { name: '促销高峰', samples: peak, note: '新增 20 条促销咨询' },
  { name: '高分错答', samples: risk, note: '含 99 分错答' },
];

function replay(samples: Sample[]) {
  return Array.from({ length: 41 }, (_, i) => {
    const threshold = 60 + i;
    const auto = samples.filter((s) => s.score >= threshold);
    return { threshold, manual: samples.length - auto.length, errors: auto.filter((s) => s.error).length };
  });
}
type Policy = ReturnType<typeof replay>[number];

function compare(policies: Policy[], threshold: number, limit: number, capacity: number) {
  const current = policies[threshold - 60];
  // 分数越高，错答不增、转人工不减。100 分全转人工，60 分全自动。
  const best = policies.find((p) => p.errors <= limit)!;
  const last = policies.filter((p) => p.manual <= capacity).pop()!;
  // 容量不变时先最小化错答，再找用最少人工达到该水平的门槛。
  const fallback = policies.find((p) => p.errors === last.errors)!;
  return { current, best, last, fallback, shortage: Math.max(0, best.manual - capacity) };
}

// 各批独立回放，不把接管量相加。统一门槛取各批错答达标下界的最大值。
function across(results: Policy[][], limit: number, capacity: number) {
  const first = results.map((rows) => rows.find((p) => p.errors <= limit)!);
  const start = Math.max(...first.map((p) => p.threshold));
  const end = Math.min(...results.map((rows) => rows.filter((p) => p.manual <= capacity).pop()!.threshold));
  const separate = Math.max(...first.map((p) => p.manual));
  const shared = Math.max(...results.map((rows) => rows[start - 60].manual));
  return { start, end, separate, shared, first };
}

const styles = `
.handoff{--ink:#162437;--muted:#546477;--rule:#d7dee4;--accent:#244dc1;--staff:#08786f;--wash:#eef3fb;
  background:#fff;color:var(--ink);font:14px/1.55 'Segoe UI','Microsoft YaHei',sans-serif;font-variant-numeric:tabular-nums;container-type:inline-size;text-align:left}
.handoff *{box-sizing:border-box}
.handoff main{max-width:1240px;margin:auto;padding:32px clamp(16px,4cqw,52px) 48px}
.handoff :is(h1,h2,p){margin:0}
.handoff h1{font-size:26px;letter-spacing:-.6px;line-height:1.35}
.handoff h2{font-size:17px;line-height:28px;letter-spacing:.15px}
.handoff :is(header,.row,aside,label,.key,.brand){display:flex;align-items:center;gap:12px}
.handoff :is(header,.row,aside,label){justify-content:space-between}
.handoff header{margin-bottom:24px;flex-wrap:wrap}
.handoff .brand svg{color:var(--accent);flex-shrink:0}
.handoff :is(small,.key){font-size:13px;color:var(--muted)}
.handoff :is(button,select){font:inherit;background:white;border:1px solid #c3cdd7;border-radius:5px;color:var(--ink);padding:8px 14px;cursor:pointer}
.handoff select{min-width:136px;font-weight:600}
.handoff button:hover{background:var(--wash);border-color:var(--accent)}
.handoff :focus-visible{outline:3px solid #7093ed;outline-offset:3px}
.handoff #reset{border:0;color:var(--muted);padding-inline:6px}
.handoff #reset svg{vertical-align:-3px;margin-right:5px}
.handoff aside{padding:20px 26px;background:var(--wash);border-top:3px solid var(--accent);gap:20px;flex-wrap:wrap}
.handoff aside>div{flex:1;min-width:min(100%,460px)}
.handoff #decision{display:grid;grid-template-columns:1.3fr 1fr 1fr;max-width:720px}
.handoff #decision>div+div{padding-left:clamp(14px,3.4cqw,44px);border-left:1px solid #ccd6e5}
.handoff #decision small{display:block;color:#42536a;font-weight:500}
.handoff #decision b{display:inline-block;font:600 40px/1.16 'Segoe UI',sans-serif;letter-spacing:-1.2px;margin:3px 5px 0 0}
.handoff #decision div:first-child b{color:var(--accent)}
.handoff #decision span{color:#6c7d92;font-weight:400;font-size:25px;margin-right:10px;letter-spacing:0}
.handoff #effect{color:#42536a;margin-top:9px}
.handoff #apply{background:var(--accent);color:white;border:0;padding:12px 22px;font-weight:600}
.handoff #apply:hover{background:#183c9f}
.handoff .work{display:grid;grid-template-columns:28% minmax(0,1fr);margin:30px 0}
.handoff .tune{padding-right:clamp(18px,3cqw,38px);border-right:1px solid var(--rule)}
.handoff label{margin-top:24px;font-weight:500}
.handoff output{font-size:18px;color:var(--accent);font-weight:600}
.handoff input{display:block;appearance:none;width:100%;height:28px;margin:4px 0 0;cursor:pointer;background:linear-gradient(to right,var(--accent) var(--pct),#dbe1eb var(--pct)) center/100% 4px no-repeat}
.handoff input::-webkit-slider-thumb{appearance:none;border:3px solid var(--accent);height:16px;width:16px;border-radius:50%;background:white}
.handoff .ends{font:12px/1.3 'Segoe UI',sans-serif;color:var(--muted)}
.handoff .sample{border-top:1px solid var(--rule);margin-top:24px;padding-top:18px}
.handoff .sample b{font-size:18px}
.handoff .split{display:flex;height:7px;background:var(--staff);margin-top:10px}
.handoff .split i{background:#749bef}
.handoff .sample span:before{content:'';display:inline-block;width:8px;height:8px;margin-right:6px;background:#749bef}
.handoff .sample span+span:before{background:var(--staff)}
.handoff .plot{min-width:0;padding-left:clamp(18px,3cqw,38px)}
.handoff .plot>.row{flex-wrap:wrap}
.handoff .key{gap:6px;flex-wrap:wrap;font-size:12px}
.handoff .key strong{font-weight:500}
.handoff .key i{width:16px;border-top:2px dashed #767991;margin-left:10px}
.handoff .key span{width:12px;height:12px;background:#d9e6ff}
.handoff .key em{border-left:2px solid var(--accent);height:13px;margin-left:10px}
.handoff .series{margin:12px 0 2px;font-weight:600;flex-wrap:wrap;gap:3px}
.handoff .series b{font-size:18px}
.handoff .chart{height:134px;width:100%;overflow:hidden}
.handoff .chart canvas{max-width:100%;max-height:100%}
.handoff .why{border-top:1px solid var(--rule);padding-top:10px;margin-top:12px;color:var(--muted);font-size:13px}
.handoff .why b{margin-right:14px;color:var(--ink)}
.handoff .gap{color:#aa3f16;font-weight:600}
.handoff .score-axis{font-size:12px;color:var(--muted);text-align:center;margin-left:20px}
.handoff :is(.cross,.compare,.ledger){border-top:2px solid var(--ink);padding:20px 0 30px}
.handoff table{width:100%;border-collapse:collapse;margin-top:16px;font-size:14px;text-align:left}
.handoff :is(th,td){padding:12px 10px;border-bottom:1px solid var(--rule)}
.handoff th{font-size:13px;color:var(--muted);font-weight:500}
.handoff thead th{background:#f3f6f8}
.handoff tbody tr:hover{background:#f8fafc}
.handoff .ledger td:last-child{text-align:right}
.handoff td button{border:0;font-size:13px;color:var(--accent);padding:5px 6px;background:none;font-weight:500}
.handoff .heading{position:relative;display:flex;align-items:center;gap:4px;width:fit-content}
.handoff .hint{display:flex}
.handoff .help{display:grid;place-items:center;border:0;background:none;padding:0;width:28px;height:28px;color:var(--muted)}
.handoff .help span{border:1px solid;border-radius:50%;font:600 12px/16px 'Segoe UI',sans-serif;width:18px}
.handoff .help:is(:hover,:focus-visible){color:var(--accent);background:#f3f1ff}
.handoff [role=tooltip]{position:absolute;z-index:2;top:100%;left:0;width:min(244px,100cqw - 72px);padding:10px 13px;
  border-radius:8px;background:#25244a;color:white;font-size:13px;line-height:1.65;box-shadow:0 4px 16px #19203924}
.handoff [role=tooltip].above{top:auto;bottom:100%}
.handoff .cross .row{flex-wrap:wrap}
.handoff .cross button{color:var(--accent);border-color:#8fa9df;font-weight:600}
.handoff .cross button:disabled{color:var(--staff);border-color:var(--rule);cursor:default}
.handoff #cost{margin-top:8px;color:var(--muted)}
.handoff #cost b{color:var(--ink);white-space:nowrap}
.handoff #check-batches tbody th{color:var(--ink);font-size:14px;font-weight:600}
.handoff #check-batches strong:not(.gap){color:var(--staff)}
.handoff #check-batches :is(td,th):last-child{width:24%}
.handoff .bar{display:inline-block;width:55%;height:7px;background:#e3e9ee;margin-right:12px;vertical-align:middle}
.handoff .bar i{display:block;background:var(--staff);height:100%}
.handoff .compare{display:grid;grid-template-columns:1fr 1fr;gap:5%;align-items:start}
.handoff .compare>div{min-width:0}
.handoff #trade{height:202px}
.handoff .step{border-top:1px solid var(--rule);padding-top:10px;gap:4px;margin-top:12px}
.handoff .step button{padding:4px 7px;min-width:48px;min-height:38px;white-space:nowrap}
.handoff .step button:disabled{cursor:default;color:#777}
.handoff #inspect{color:var(--accent);text-align:center;font-size:13px;font-weight:500}
.handoff #legend{display:flex;align-items:center;gap:4px 12px;flex-wrap:wrap;margin-top:5px}
.handoff #legend span:before{content:'';display:inline-block;width:8px;height:8px;border-radius:50%;background:var(--dot);margin-right:5px}
.handoff #legend .current:before{outline:2px solid var(--accent)}
.handoff .compare :is(td,th){padding:11px 8px;text-align:right}
.handoff .compare :is(td,th):first-child{text-align:left}
.handoff .compare :is(td,th):last-child{background:var(--wash);color:var(--accent);font-weight:600}
.handoff #plan-note,.handoff #empty{font-size:13px;margin-top:10px}
@container (max-width:940px){
  .handoff .compare{grid-template-columns:100%;gap:24px}
  .handoff .plot{padding:20px 0 0}
  .handoff #check-batches :is(td,th){padding:10px 4px;font-size:13px}
  .handoff .bar{width:40%;margin-right:6px}
  .handoff .work{grid-template-columns:100%}
  .handoff .tune{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;border:0;padding:0 0 20px;border-bottom:1px solid var(--rule)}
  .handoff .tune .heading,.handoff .sample{grid-column:1/-1}
  .handoff label,.handoff .sample{margin-top:0}
  .handoff .ledger thead{display:none}
  .handoff .ledger tr{display:grid;grid-template-columns:1fr auto;gap:4px;border-top:1px solid var(--rule);padding:14px 0}
  .handoff .ledger td{padding:0;border:none}
  .handoff .ledger td:nth-child(3),.handoff .ledger td:nth-child(4){grid-column:1/-1}
  .handoff .ledger td:nth-child(4){font-size:13px;color:var(--muted)}
  .handoff .ledger td:last-child{grid-column:1/-1;text-align:left}
  .handoff td button{min-height:36px;padding-left:0}
}
@container (max-width:720px){
  .handoff main{padding-block:20px}
  .handoff header{margin-bottom:14px}
  .handoff header>.row{width:100%}
  .handoff h1{font-size:22px}
  .handoff .brand svg{width:34px;height:34px}
  .handoff aside{padding:14px;gap:12px}
  .handoff #decision{grid-template-columns:1.25fr 1fr 1fr}
  .handoff #decision b{font-size:29px;margin-right:2px}
  .handoff #decision small{font-size:12px}
  .handoff #decision span{display:none}
  .handoff #decision>div+div{padding-left:9px}
  .handoff #effect{font-size:13px}
  .handoff .work{margin:22px 0}
  .handoff .tune{grid-template-columns:100%;gap:10px}
  .handoff .sample{padding-top:12px}
  .handoff input{height:32px}
  .handoff .help{width:36px;height:36px}
  .handoff .chart{height:128px}
  .handoff .key{gap:4px}
  .handoff .key :is(i,em){margin-left:3px}
  .handoff .series{margin-top:16px}
  .handoff .compare :is(td,th){font-size:12px;padding:10px 3px}
  .handoff #check-batches thead{display:none}
  .handoff #check-batches tr{display:grid;grid-template-columns:1fr auto;padding:12px 0;border-top:1px solid var(--rule)}
  .handoff #check-batches :is(td,th){padding:2px 0;border:0}
  .handoff #check-batches td:nth-child(3){grid-area:1/2;text-align:right}
  .handoff #check-batches td:not(:nth-child(3)){grid-column:1/-1;display:flex;align-items:center;width:100%}
  .handoff #check-batches td[data-label]:before{content:attr(data-label);color:var(--muted);margin-right:auto}
  .handoff .bar{max-width:70px}
}
`;

function mount(host: HTMLElement) {
  const root = document.createElement('div');
  root.className = 'handoff';
  const heading = (id: string, title: string, tip: string) => `
    <div class="heading"><h2 id="${id}">${title}</h2><span class="hint">
      <button type="button" class="help" aria-label="${title}说明" aria-describedby="${id}-tip"><span>?</span></button>
      <span role="tooltip" id="${id}-tip" hidden>${tip}</span></span></div>`;
  const slider = (id: string, label: string, min: number, max: number, value: number) => `
    <div><label for="${id}">${label}<output id="${id}-value" for="${id}"></output></label>
    <input type="range" id="${id}" min="${min}" max="${max}" value="${value}" aria-label="${label}">
    <div class="row ends"><span>${min}</span><span>${max}</span></div></div>`;
  root.innerHTML = `<style>${styles}</style><main>
    <header><div class="brand">
      <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
        <path d="M2 22H12C25 22 18 8 31 8H41M2 22H12C25 22 18 36 31 36H41" stroke="currentColor" stroke-width="5"/>
        <circle cx="35" cy="22" r="5" fill="#08786f"/>
      </svg>
      <div><h1>AI 客服分流策略</h1><small id="batch-note"></small></div>
    </div><div class="row"><select id="batch" aria-label="模拟样本批次">${batches.map((b) => `<option>${b.name}</option>`).join('')}</select>
      <button id="reset" type="button"><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="M2 2v5h5M2.3 6.6a6 6 0 1 1 .7 5"/></svg>重置</button></div></header>
    <aside><div aria-live="polite"><div id="decision"></div><p id="effect"></p></div>
      <button id="apply" type="button"></button></aside>
    <div class="work">
      <section class="tune">${heading('tune-title', '分流设置', '分数达到门槛就由 AI 回复，低于门槛则转人工。两项上限都按每批对话的条数计算。')}
        ${slider('threshold','自动回复门槛',60,100,80)}
        ${slider('limit','每批错答上限',0,Math.max(...batches.map((b) => b.samples.filter((s) => s.error).length)),2)}
        ${slider('capacity','人工接管容量',0,Math.max(...batches.map((b) => b.samples.length)),30)}
        <div class="sample"><div class="row"><span>AI 回复 <b id="auto"></b></span><span>转人工 <b id="staff"></b></span></div>
          <div class="split" aria-hidden="true"><i></i></div></div>
      </section>
      <section class="plot"><div class="row"><h2>当前分流结果</h2>
        <div class="key"><span></span><strong id="band"></strong><em></em><strong id="marker"></strong><i></i>上限</div></div>
        <div class="row series" id="error-label"></div><div class="chart" id="errors" aria-hidden="true"></div>
        <div class="row series" id="manual-label"></div><div class="chart" id="manual" aria-hidden="true"></div>
        <p class="score-axis">自动回复门槛（分）</p>
        <div class="why" id="why"></div>
      </section>
    </div>
    <section class="cross">
      <div class="row">${heading('cross-title', '分批设置与统一门槛', '容量按接管量最大的一批计算。切换批次可查看对应的图表和错答。')}<button type="button" id="try-common"></button></div>
      <p id="cost"></p>
      <table aria-labelledby="cross-title" id="check-batches"></table>
    </section>
    <section class="compare">
      <div><h2>接管量与错答量</h2>
        <small>横轴：转人工（条） · 纵轴：错答（条）</small>
        <div id="trade" class="chart" aria-hidden="true"></div>
        <small id="legend"></small>
        <div class="row step"><button type="button" id="minus" aria-label="门槛降低一分">−1 分</button>
          <p id="inspect" role="status"></p><button type="button" id="plus" aria-label="门槛提高一分">+1 分</button></div>
      </div>
      <div>${heading('comparison-title', '本批策略对照', '基准门槛为 80 分。自动回复率按全部对话计算，错答率只看 AI 回复。没有 AI 回复时，错答率显示为“—”。')}
        <table aria-labelledby="comparison-title" id="comparison"></table>
        <p id="plan-note"></p>
      </div>
    </section>
    <section class="ledger">${heading('list-title', '错答明细', '按置信度从低到高排列。试调会改变整批的门槛，低于新门槛的对话都会转人工，包括同分的其他对话。')}
      <table aria-labelledby="list-title"><thead><tr><th>编号 / 类型</th><th>置信度</th><th>用户问题</th><th>复核发现</th><th style="text-align:right">整批试调</th></tr></thead><tbody></tbody></table>
      <p id="empty" hidden></p>
    </section>
  </main>`;
  host.append(root);
  const el = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  const closeTips = () => root.querySelectorAll<HTMLElement>('[role="tooltip"]').forEach((tip) => { tip.hidden = true; });
  root.querySelectorAll<HTMLElement>('.hint').forEach((hint) => {
    const button = hint.querySelector('button')!;
    const tip = hint.querySelector<HTMLElement>('[role="tooltip"]')!;
    const show = () => {
      closeTips();
      tip.hidden = false;
      tip.classList.remove('above');
      if (tip.getBoundingClientRect().bottom > window.innerHeight) tip.classList.add('above');
    };
    hint.onpointerenter = (e) => { if (e.pointerType === 'mouse') show(); };
    hint.onpointerleave = (e) => { if (e.pointerType === 'mouse' && !button.matches(':focus-visible')) tip.hidden = true; };
    button.onfocus = () => { if (button.matches(':focus-visible')) show(); };
    button.onblur = () => { tip.hidden = true; };
    button.onclick = () => {
      if (tip.hidden) show();
      else tip.hidden = true;
    };
  });
  const dismiss = (e: KeyboardEvent) => { if (e.key === 'Escape') closeTips(); };
  document.addEventListener('keydown', dismiss);
  const threshold = el('#threshold') as HTMLInputElement;
  const limit = el('#limit') as HTMLInputElement;
  const capacity = el('#capacity') as HTMLInputElement;
  const apply = el('#apply') as HTMLButtonElement;
  const batch = el('#batch') as HTMLSelectElement;
  const errors = new Chart({ container: el('#errors'), autoFit: true });
  const manual = new Chart({ container: el('#manual'), autoFit: true });
  const trade = new Chart({ container: el('#trade'), autoFit: true });
  const results = batches.map((b) => replay(b.samples));
  const tryCommon = el('#try-common') as HTMLButtonElement;
  const selected = el('#inspect');
  const minus = el('#minus') as HTMLButtonElement;
  const plus = el('#plus') as HTMLButtonElement;
  let summary = '';
  type Choice = Policy & { end: number; feasible: boolean };
  const label = (p: Choice) => p.threshold === p.end ? String(p.threshold) : `${p.threshold}–${p.end}`;
  trade.on('point:pointerover', ({ data }: { data: { data: Choice } }) => {
    const p = data.data;
    selected.textContent = `预览 ${label(p)} 分 · 转人工 ${p.manual} 条 · 错答 ${p.errors} 条 · ${p.feasible ? '本批达标' : '本批超限'}`;
  });
  trade.on('point:pointerout', () => { selected.textContent = summary; });
  trade.on('point:click', ({ data }: { data: { data: Choice } }) => {
    const p = data.data;
    if (threshold.valueAsNumber >= p.threshold && threshold.valueAsNumber <= p.end) {
      selected.textContent = summary;
      return;
    }
    threshold.value = String(p.threshold);
    refresh();
  });

  function refresh() {
    const { samples, note } = batches[batch.selectedIndex];
    const policies = results[batch.selectedIndex];
    const total = samples.length;
    el('#batch-note').textContent = `${total} 条模拟对话 · ${note}`;
    const t = threshold.valueAsNumber;
    for (const input of [threshold, limit, capacity]) {
      const fraction = (input.valueAsNumber - Number(input.min)) / (Number(input.max) - Number(input.min));
      input.style.setProperty('--pct', `${100 * fraction}%`);
    }
    const allowed = limit.valueAsNumber;
    const seats = capacity.valueAsNumber;
    const { current, best, last, fallback, shortage } = compare(policies, t, allowed, seats);
    const range = best.threshold === last.threshold ? String(best.threshold) : `${best.threshold}–${last.threshold}`;
    const before = policies[best.threshold - 60 - 1];
    const after = policies[last.threshold - 60 + 1];
    const optimal = !shortage && current.manual === best.manual;
    const tied = optimal && t !== best.threshold;
    const diff = (n: number) => n === 0 ? '不变' : `${n > 0 ? '增加' : '减少'} ${Math.abs(n)} 条`;
    el('#threshold-value').textContent = `${t} 分`;
    el('#limit-value').textContent = `${allowed} 条`;
    el('#capacity-value').textContent = `${seats} 条`;
    el('#auto').textContent = String(samples.length - current.manual);
    el('#staff').textContent = String(current.manual);
    el('.split i').style.width = `${100 * (samples.length - current.manual) / samples.length}%`;
    el('#band').textContent = shortage ? '本批无可行门槛' : `本批可行门槛 ${range} 分`;
    el('#marker').textContent = `当前 ${t} 分`;
    el('.key span').hidden = shortage > 0;
    const lower = before ? `${before.threshold} 分会错答 ${before.errors} 条` : '60 分已能全部自动回复';
    const upper = after ? `${after.threshold} 分需接管 ${after.manual} 条` : '人工能接管全部对话';
    el('#why').innerHTML = shortage
      ? `<b>不扩容时</b>最高可设 ${last.threshold} 分，仍会错 ${last.errors} 条，超出上限 ${last.errors - allowed} 条。`
        + (fallback.threshold < last.threshold ? `${fallback.threshold} 分同样错 ${fallback.errors} 条，只需接管 ${fallback.manual} 条。` : '')
      : `<b>门槛边界</b>${lower}，${upper}。`;
    el('#effect').textContent = shortage
      ? `现有容量 ${seats} 条，还差 ${shortage} 条。`
      : tied ? `与 ${best.threshold} 分的分流结果相同。`
      : optimal
        ? `两项均达标，人工还能接管 ${seats - current.manual} 条。`
        : `从 ${t} 分调到 ${best.threshold} 分，AI 错答${diff(best.errors - current.errors)}，人工接管${diff(best.manual - current.manual)}。`;
    apply.disabled = optimal;
    apply.hidden = optimal;
    apply.textContent = shortage ? `试用 ${best.threshold} 分并扩容至 ${best.manual} 条` : `试用 ${best.threshold} 分`;
    apply.onclick = () => {
      if (shortage) capacity.value = String(best.manual);
      threshold.value = String(best.threshold);
      refresh();
    };

    const { start, end, separate, shared, first } = across(results, allowed, seats);
    const inRange = t >= start && t <= end;
    const unified = inRange && !optimal;
    const target = unified || optimal ? current : best;
    const title = unified ? '统一门槛' : shortage ? '扩容后门槛' : optimal ? '当前门槛' : '建议门槛';
    const from = target.threshold === t ? '' : `<span>${t} →</span>`;
    el('#decision').innerHTML = `<div><small>${title}</small><b>${from}${target.threshold}</b> 分</div>
      <div><small>本批转人工</small><b>${target.manual}</b> 条</div>
      <div><small>本批错答</small><b>${target.errors}</b> 条</div>`;
    if (unified) {
      const conflicts = results.flatMap((rows, i) => {
        const excess = rows[best.threshold - 60].errors - allowed;
        return excess > 0 ? [`${batches[i].name}多错 ${excess} 条`] : [];
      });
      const peakLoad = Math.max(...results.map((rows) => rows[t - 60].manual));
      el('#effect').textContent = conflicts.length
        ? `统一 ${t} 分，三批均达标，最多需接管 ${peakLoad} 条。改用 ${best.threshold} 分会超出错答上限：${conflicts.join('、')}。`
        : `统一 ${t} 分，三批均达标，最多需接管 ${peakLoad} 条。改用本批建议的 ${best.threshold} 分也能达标。`;
      apply.textContent = `试用本批 ${best.threshold} 分`;
    }
    const gap = Math.max(0, shared - seats);
    const interval = start === end ? String(start) : `${start}–${end}`;
    const verdict = gap ? `现有容量 ${seats} 条，还差 ${gap} 条。` : `共同可行：${interval} 分。`;
    const extra = shared === separate ? '' : `，比分批多 <b>${shared - separate} 条</b>`;
    el('#cost').innerHTML = `分批设置至少要能接管 <b>${separate} 条</b>。统一用 ${start} 分需接管 <b>${shared} 条</b>${extra}。${verdict}`;
    const barMax = Math.max(1, shared);
    const body = results.map((rows, i) => {
      const p = rows[t - 60];
      const count = rows[start - 60].manual;
      const issues = [p.errors > allowed ? '错答超限' : '', p.manual > seats ? '容量不足' : ''].filter(Boolean);
      return `<tr><th scope="row">${batches[i].name}</th>
        <td data-label="当前 ${t} 分">接管 ${p.manual} 条，错答 ${p.errors} 条</td>
        <td><strong class="${issues.length ? 'gap' : ''}">${issues.join('、') || '达标'}</strong></td>
        <td data-label="错答达标最低门槛">${first[i].threshold} 分 · 接管 ${first[i].manual} 条</td>
        <td data-label="统一 ${start} 分接管"><span class="bar" aria-hidden="true"><i style="width:${100 * count / barMax}%"></i></span>${count} 条</td></tr>`;
    }).join('');
    el('#check-batches').innerHTML = `<thead><tr><th>场景</th><th>当前 ${t} 分</th><th>当前状态</th>
      <th>错答达标最低门槛</th><th>统一 ${start} 分接管</th></tr></thead><tbody>${body}</tbody>`;
    tryCommon.disabled = inRange && t === start;
    tryCommon.textContent = tryCommon.disabled ? '当前三批均达标' : gap ? `模拟统一 ${start} 分并扩容至 ${shared} 条` : `试用统一 ${start} 分`;
    tryCommon.onclick = () => {
      if (gap) capacity.value = String(shared);
      threshold.value = String(start);
      refresh();
    };

    function plot(chart: Chart, field: 'errors' | 'manual', title: string, max: number, bound: number, color: string) {
      const gap = current[field] - bound;
      el(field === 'errors' ? '#error-label' : '#manual-label').innerHTML =
        `<span style="color:${color}">${title}　<b>${current[field]}</b> 条</span>
        <small class="${gap > 0 ? 'gap' : ''}">上限 ${bound} 条 · ${gap > 0 ? '超出 ' + gap + ' 条' : '达标'}</small>`;
      const axis = { title: false, tick: false, labelFill: '#58627b', labelOpacity: 1, labelAutoRotate: false };
      chart.options({
        type: 'view', animate: false,
        scale: {
          x: { type: 'linear', domain: [60, 100], nice: false, tickCount: 5 },
          y: { domain: [0, max], nice: false, tickCount: 3 },
        },
        axis: { x: { ...axis, grid: false }, y: { ...axis, grid: true, size: 32 } },
        interaction: { tooltip: false },
        children: [
          { type: 'rangeX', animate: false, data: shortage ? [] : [{ start: Math.max(60, best.threshold - 0.5), end: Math.min(100, last.threshold + 0.5) }],
            encode: { x: 'start', x1: 'end' }, style: { fill: '#4583f1', fillOpacity: 0.18 } },
          { type: 'lineY', animate: false, data: [{ bound }], encode: { y: 'bound' }, style: { stroke: '#77798c', lineDash: [5, 4], lineWidth: 1.5 } },
          { type: 'line', animate: false, data: policies, encode: { x: 'threshold', y: field, shape: 'hvh' }, style: { stroke: color, lineWidth: 2.5 } },
          { type: 'lineX', animate: false, data: [current], encode: { x: 'threshold' }, style: { stroke: '#244dc1', strokeOpacity: 0.85, lineWidth: 1.5 } },
          { type: 'point', animate: false, data: [current], encode: { x: 'threshold', y: field, shape: 'point' },
            style: { r: 5, fillOpacity: 1, fill: color, stroke: 'white', lineWidth: 1.5 } },
        ],
      });
      chart.render();
    }
    plot(errors, 'errors', 'AI 错答', Math.max(policies[0].errors, allowed), allowed, '#ca5222');
    plot(manual, 'manual', '转人工', Math.max(total, seats), seats, '#08786f');

    // 多个门槛可能分流完全相同，合为一个可点击的点。
    const choices: Choice[] = [];
    for (const p of policies) {
      const prev = choices[choices.length - 1];
      if (prev && prev.manual === p.manual) prev.end = p.threshold;
      else choices.push({ ...p, end: p.threshold, feasible: p.errors <= allowed && p.manual <= seats });
    }
    minus.disabled = t === 60;
    plus.disabled = t === 100;
    summary = `当前 ${t} 分 · 转人工 ${current.manual} 条 · 错答 ${current.errors} 条`;
    selected.textContent = summary;
    el('#legend').innerHTML = `点击试调<span class="current">当前</span><span style="--dot:#98a4b9">超限</span>
      ${shortage ? '' : '<span style="--dot:#08786f">本批达标</span><span style="--dot:#ca5222">本批推荐</span>'}`;
    trade.options({
      type: 'view', animate: false, interaction: { tooltip: false },
      scale: { x: { domain: [0, total], nice: false, tickCount: 5 }, y: { domain: [0, policies[0].errors], nice: false, tickCount: 4 } },
      axis: { x: { title: false }, y: { title: false } },
      children: [{ type: 'point', animate: false, data: choices, encode: { x: 'manual', y: 'errors', shape: 'point' },
        style: {
          fill: (p: Choice) => !shortage && p.manual === best.manual ? '#ca5222' : p.feasible ? '#08786f' : '#98a4b9',
          stroke: (p: Choice) => p.manual === current.manual ? '#244dc1' : '#fff',
          lineWidth: (p: Choice) => p.manual === current.manual ? 3 : 0.8,
          r: (p: Choice) => p.manual === current.manual ? 6 : 4, cursor: 'pointer', fillOpacity: 1,
        } }],
    });
    trade.render();

    const rate = (n: number, d: number) => d ? `${(100 * n / d).toFixed(2)}%` : '—';
    const proposal = optimal ? current : best;
    const row = (name: string, format: (p: Policy) => string | number) =>
      `<tr><th scope="row">${name}</th><td>${format(policies[20])}</td><td>${format(proposal)}</td><td>${format(current)}</td></tr>`;
    el('#comparison').innerHTML = `<thead><tr><th>同批对照</th><th>基准</th><th>${shortage ? '扩容方案' : '推荐'}</th><th>当前</th></tr></thead>
      <tbody>${row('门槛（分）', (p) => p.threshold)}${row('自动回复率', (p) => rate(total - p.manual, total))}
      ${row('转人工（条）', (p) => p.manual)}${row('错答（条）', (p) => p.errors)}
      ${row('AI 错答率', (p) => rate(p.errors, total - p.manual))}
      ${row('现有约束', (p) => p.errors > allowed || p.manual > seats ? '超限' : '达标')}</tbody>`;
    el('#plan-note').className = shortage ? 'gap' : '';
    el('#plan-note').textContent = shortage
      ? `还差 ${shortage} 条，需将容量从 ${seats} 条增至 ${best.manual} 条。`
      : tied ? `当前与 ${best.threshold} 分效果相同，保留当前门槛。` : '';

    el('#list-title').textContent = `错答明细 · ${current.errors} 条`;
    el('#empty').hidden = current.errors !== 0;
    el('#empty').textContent = current.manual === total ? '本批全部转人工，AI 未回复。' : '本批 AI 回复没有错答。';
    el('.ledger table').hidden = current.errors === 0;
    el('.ledger tbody').innerHTML = [...samples].sort((a, b) => a.score - b.score).map(({ id, score, error }) => !error || score < t ? '' : `
      <tr><td>#${id} · ${error.topic}</td><td>${score} 分</td><td>${error.question}</td><td>${error.reason}</td>
      <td><button type="button" aria-label="为转接第 ${id} 条，将全局门槛调至 ${score + 1} 分，共多接管 ${policies[score + 1 - 60].manual - current.manual} 条" data-score="${score + 1}">试调至 ${score + 1} 分 · 多转 ${policies[score + 1 - 60].manual - current.manual} 条 ↗</button></td></tr>`).join('');
  }

  minus.onclick = () => { threshold.stepDown(); refresh(); };
  plus.onclick = () => { threshold.stepUp(); refresh(); };
  root.oninput = refresh;
  el('.ledger tbody').onclick = (event) => {
    const button = event.target as HTMLElement;
    if (!button.dataset.score) return;
    threshold.value = button.dataset.score;
    refresh();
    threshold.focus();
  };
  el('#reset').onclick = () => {
    batch.selectedIndex = 0;
    for (const input of [threshold, limit, capacity]) input.value = input.defaultValue;
    refresh();
  };
  refresh();
  return () => {
    document.removeEventListener('keydown', dismiss);
    root.oninput = null;
    minus.onclick = plus.onclick = null;
    tryCommon.onclick = null;
    apply.onclick = null;
    el('.ledger tbody').onclick = null;
    el('#reset').onclick = null;
    errors.destroy();
    manual.destroy();
    trade.destroy();
    root.remove();
  };
}

export const dispose = mount(document.getElementById('container')!);
