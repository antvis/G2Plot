/**
 * 末班车等几分钟？比较夜间接驳的发车方案，追查哪组旅客会误车。
 * interval + stackY 与 cell 共用分钟列。先核算一张时刻表，再试算两种目标和来车晚点。
 */
import { Chart } from '@antv/g2';

type Link = { name: string; line?: string; at: number; walk: number };
export type Group = { from: Link; to: Link; people: number };
const link = (name: string, hour: number, minute: number, walk: number): Link =>
  ({ name, at: hour * 60 + minute, walk });

// 换线路只改这张表和下方旅客数据。时刻从运营日零点起算，24:15 表示次日 00:15。
export const service = { id: 'N7', start: '江湾', end: '南桥', scheduled: 23 * 60 + 57, ride: 12 };
const waits = [0, 1, 2, 3, 4, 5, 6];
const expo = link('会展', 23, 52, 4);
const pine = link('松林', 23, 55, 3);
const north = link('北岸', 23, 56, 4);
const campus = link('江大', 23, 58, 3);
const pier = link('渔港', 23, 59, 4);
const west = link('西岭', 24, 13, 3);
const east = link('东港', 24, 15, 3);
const airport = link('机场', 24, 17, 4);
const town = link('新城', 24, 17, 3);
const lake = link('南湖', 24, 20, 4);

// 每行独立，便于读者直接替换单组步行时间而不影响同班次的其他旅客。
const group = (from: Link, to: Link, people: number): Group => ({ from: { ...from }, to: { ...to }, people });
export const groups: Group[] = [
  group(expo, west, 12),
  group(expo, east, 24),
  group(expo, lake, 16),
  group(pine, east, 14),
  group(pine, airport, 8),
  group(north, west, 7),
  group(north, airport, 13),
  group(north, lake, 26),
  group(campus, town, 16),
  group(pier, lake, 10),
];

// 同方向的班次可共用 line，name 仍保留班次号。
const lineOf = (link: Link) => link.line ?? link.name;

const count = (rows: Group[]) => rows.reduce((sum, row) => sum + row.people, 0);

// 1. 先算每组的换乘窗口，再沿同一个分钟轴汇总。这里不依赖图表或 DOM。
type Delay = (line: string) => number;

export function analyse(rows: Group[], late: Delay = () => 0, extra = 0, bus = service) {
  const trips = rows.map((g, index) => {
    const from = { ...g.from, walk: g.from.walk + extra };
    const to = { ...g.to, walk: g.to.walk + extra };
    const arrival = from.at + late(lineOf(from));
    const ready = arrival + from.walk;
    const last = to.at - to.walk - bus.ride;
    return { index, from, to, people: g.people, arrival, ready, last };
  });
  const plans = waits.map((wait) => {
    const depart = bus.scheduled + wait;
    // 0 错过接驳，1 全程赶上，2 错过后车。先判第一程，避免双重计数。
    const result = trips.map((t) => depart < t.ready ? 0 : depart <= t.last ? 1 : 2);
    const ok = trips.filter((t) => result[t.index] === 1);
    const tight = ok.filter((t) => t.ready === depart || t.last === depart);
    const boarded = count(trips.filter((t) => result[t.index] !== 0));
    return { wait, depart, result, ok, tight, served: count(ok), boarded };
  }).map((p, _, all) => ({ ...p, ...compare(all[0], p) }));
  const best = (options: typeof plans) => {
    const max = Math.max(...options.map((p) => p.served));
    return options.filter((p) => max > 0 && p.served === max);
  };
  return { trips, total: count(rows), plans, most: best(plans), keep: best(plans.filter((p) => !p.lost.length)) };
}

type Analysis = ReturnType<typeof analyse>;
type Plan = { result: number[]; served: number; ok: (Group & { index: number })[] };

// 同一批旅客从方案 a 改为 b。全程人数相等时也可能有人得、有人失。
export function compare(a: Plan, b: Plan) {
  const gained = b.ok.filter((t) => a.result[t.index] !== 1);
  const lost = a.ok.filter((t) => b.result[t.index] !== 1);
  return { gained, lost, gain: count(gained), loss: count(lost), net: b.served - a.served };
}

const colors = ['#e9eff3', '#087e74', '#ffb692'];
const symbols = ['–', '✓', '×'] as const;
const outcomes = (id: string) => ['错过 ' + id, '全程赶上', '错过后车'];

function time(minute: number) {
  const day = ((minute % 1440) + 1440) % 1440;
  return [Math.floor(day / 60), day % 60].map((n) => String(n).padStart(2, '0')).join(':');
}
const clock = (m: number) => (m < 0 ? '前日 ' : m >= 1440 ? '次日 ' : '') + time(m);
function departureList(plans: Analysis['plans']) {
  const stamps = plans.map((p) => time(p.depart));
  const last = plans.length - 1;
  return last >= 2 && plans[last].wait - plans[0].wait === last
    ? stamps[0] + '–' + stamps[last] : stamps.join('、');
}
const signed = (n: number) => n > 0 ? `+${n}` : String(n);

// 同一来车与后车之间可能有两组不同步速的旅客。按输入行号给重名组加固定短号。
const route = (g: Group) => `${g.from.name} → ${g.to.name}`;
function groupNames(rows: Group[]) {
  const routes = rows.map(route);
  const totals = new Map<string, number>();
  for (const key of routes) totals.set(key, (totals.get(key) ?? 0) + 1);
  return routes.map((name, i) => totals.get(name) === 1 ? name : `${name} · ${i + 1}组`);
}

type Query = <T extends HTMLElement = HTMLElement>(selector: string) => T;
type Strategy = 'most' | 'keep' | 'manual';

type View = {
  get: Query;
  bus: typeof service;
  names: string[];
  states: string[];
  data: Analysis;
  wait: number;
  other: number;
  row: number;
  strategy: Strategy;
  slower: boolean;
  reviewing: boolean;
};

// 以下只给固定模板的文本节点插值。旅客、方向和组合名称直接使用 textContent。
const htmlText = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// 摘要、清单和旅程都从当前时刻指向对照。两种目标之间优先查保住原有能挽回的旅客。
export function advice({ plans, most, keep }: Analysis, wait: number) {
  const current = plans[wait];
  const protect = most.includes(current);
  const target = protect ? keep[0] : most[0];
  if (!target || target === current) return;
  const { gain, loss, net, lost, gained } = compare(current, target);
  if (!gain && !loss) return;
  const focus = net < 0 ? gained[0] ?? lost[0] : lost[0] ?? gained[0];
  let detail = `${gain} 人新赶上，${loss} 人新错过`;
  if (net < 0) detail = `挽回 ${gain} 人，净少 ${-net} 人`;
  if (net > 0) detail = loss ? `净增 ${net} 人，${loss} 人会误车` : `多接通 ${gain} 人，无人因此误车`;
  const goal = protect ? '保住原有' : '全程最多';
  return { target, row: focus.index, text: `${goal} · ${time(target.depart)} ${detail}` };
}

// 2. 矩阵的颜色表示三种离散换乘结果，柱高只统计能登上 N7 的人。
function draw(bars: Chart, matrix: Chart, states: string[], { trips, plans, total }: Analysis) {
  const common = { margin: 0, axis: false, legend: false, tooltip: false, animate: false } as const;
  const x = { type: 'band' as const, domain: waits.map(String) };
  const color = { type: 'ordinal' as const, domain: [...states], range: colors };
  const barData = plans.flatMap(({ wait, served, boarded }) => [
    { wait: String(wait), stage: states[1], people: served, boarded },
    { wait: String(wait), stage: states[2], people: boarded - served, boarded },
  ]);
  bars.options({
    ...common,
    type: 'interval',
    data: barData,
    encode: { x: 'wait', y: 'people', color: 'stage' },
    transform: [{ type: 'stackY' }],
    // 外间距取内间距的一半，柱中心恰好落在各等分的中点。
    scale: { x: { ...x, paddingInner: 0.28, paddingOuter: 0.14 }, y: { domain: [0, total * 1.24], nice: false }, color },
    style: { cursor: 'pointer', fillOpacity: 1, radiusTopLeft: 3, radiusTopRight: 3 },
    labels: [{
      text: (d: typeof barData[number]) => d.stage === states[2] ? String(d.boarded) : '',
      position: 'top',
      style: { dy: -16, fontSize: 12, fill: '#506676', fillOpacity: 1, fontWeight: 500, pointerEvents: 'none' },
    }],
  });
  const cellData = trips.flatMap((t) => waits.map((w) => {
    const result = plans[w].result[t.index];
    return { wait: String(w), row: String(t.index), stage: states[result], symbol: symbols[result] };
  }));
  matrix.options({
    ...common,
    type: 'cell',
    data: cellData,
    encode: { x: 'wait', y: 'row', color: 'stage' },
    scale: {
      x: { ...x, paddingInner: 0, paddingOuter: 0 },
      y: { type: 'band', domain: trips.map((t) => String(t.index)), paddingInner: 0, paddingOuter: 0 },
      color,
    },
    style: { inset: 1.5, radius: 4, cursor: 'pointer', fillOpacity: 1 },
    labels: [{
      text: 'symbol',
      position: 'inside',
      style: {
        fill: (d: typeof cellData[number]) => d.stage === states[1] ? '#fff' : d.stage === states[2] ? '#76310f' : '#506475',
        fontWeight: 600, fontSize: 14, fillOpacity: 1, dy: 1, pointerEvents: 'none',
      },
    }],
  });
  return Promise.all([bars.render(), matrix.render()]);
}

// 3. 提前排班可独立使用。在同一种步行假设下，逐行比较临场最佳与提前固定的时刻。差距只看全程人数净差。
const gap = (s: Analysis, w: number) => (s.most[0]?.served ?? 0) - s.plans[w].served;

const directions = (rows: Group[]) => [...new Set(rows.map((g) => lineOf(g.from)))];
const delays = [0, 1, 2];

function presets(lines: string[]) {
  const list: { name: string; late: Delay }[] = delays.map((d) => ({
    name: d ? `全部晚 ${d} 分` : '全部准点', late: () => d,
  }));
  if (lines.length > 1) {
    for (const line of lines) {
      for (const d of [1, 2]) list.push({ name: `${line}晚 ${d} 分`, late: (key) => key === line ? d : 0 });
    }
  }
  return list;
}

// 各方向可分别晚 0、1、2 分，步行用原值或两端各加 1 分。两档共用一份来车列表。
export function planAhead(rows: Group[], bus = service) {
  const lines = directions(rows);
  const tables: (Analysis & { name: string })[][] = [[], []];
  function add(name: string, late: Delay) {
    tables.forEach((list, extra) => list.push({ name, ...analyse(rows, late, extra, bus) }));
  }
  for (const { name, late } of presets(lines)) add(name, late);

  // 固定 w 和备选 v 之间的全程人数差，等于各方向差值之和。
  // 每个方向可分别取使差值最大的晚点分钟，再从所有 v 中取最大，无需穷举组合。
  for (const cases of tables) {
    // 最先加入的三行分别给出每个方向晚 0、1、2 分时的接通人数。
    const served = lines.map((line) => delays.map((d) =>
      cases[d].plans.map((p) => count(p.ok.filter((t) => lineOf(t.from) === line)))));
    for (const w of waits) {
      let worst = Math.max(...cases.map((s) => gap(s, w)));
      let witness: number[] = [];
      for (const v of waits) {
        const differences = served.map((line) => line.map((at) => at[v] - at[w]));
        const gains = differences.map((a) => Math.max(...a));
        const sum = gains.reduce((a, b) => a + b, 0);
        if (sum <= worst) continue;
        worst = sum;
        witness = differences.map((a, i) => a.indexOf(gains[i]));
      }
      // 仅在已有行会低估差距时补入一种可回图复核的组合。并列时优先较短的晚点。
      if (witness.length) {
        const late = new Map(lines.map((line, i) => [line, witness[i]]));
        const name = [...late].filter(([, d]) => d).map(([line, d]) => `${line}+${d}`).join(' ');
        add(name, (key) => late.get(key)!);
      }
    }
  }
  return tables.map((cases) => {
    const gaps = waits.map((w) => Math.max(...cases.map((s) => gap(s, w))));
    // 晚点只可能缩小按时发车时能全程赶上的集合。最坏的新错过人数在全部准点时已达到。
    const losses = cases[0].plans.map((p) => p.loss);
    return { cases, gaps, losses, lines };
  });
}

// 4. 挂载。来车和步行改变数据，选择时刻或旅客只更新高亮和说明。
export function mount(host: HTMLElement, rows: Group[] = groups, bus = service) {
  const { scheduled, ride } = bus;
  const names = groupNames(rows);
  const states = outcomes(bus.id);
  const root = document.createElement('section');
  root.className = 'n7';
  root.lang = 'zh-CN';
  root.setAttribute('aria-label', bus.id + ' 末班接驳试算');
  host.append(root);
  const total = count(rows);
  if (!total) {
    root.textContent = '暂无换乘旅客，无法比较发车方案。';
    return { ready: Promise.resolve(), destroy: () => root.remove() };
  }
  root.innerHTML = layout(bus);
  const get = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const action = (name: string) => get<HTMLButtonElement>(`[data-act="${name}"]`);
  const { situation, adjustments, ahead, walk, read, showAhead } = prepareArrivals(get, rows, bus, total);
  const bars = new Chart({ container: get('.n7-bars'), autoFit: true });
  const matrix = new Chart({ container: get('.n7-matrix'), autoFit: true });
  let data: Analysis;
  let original: Analysis;
  let strategy: Strategy = 'most';
  let wait = 0;
  let other = 1;
  let row = 0;
  let pinned = false;
  let reviewing = false;
  const grid = buildGrid(get, names, rows, scheduled);
  root.style.setProperty('--rows', String(rows.length));
  root.style.setProperty('--cols', String(waits.length));
  root.style.setProperty('--minCol', Math.max(26, String(total).length * 9 - 1) + 'px');

  get('footer').textContent = `模拟 ${rows.length} 组共 ${total} 人。${bus.start}至${bus.end} ${ride} 分，运力充足，后车不等人。跨午夜为次日，压线算赶上。保住原有指按时发车能赶上的人都不能误车。并列取最早。`;

  function update() {
    root.style.setProperty('--col', String(wait));
    root.style.setProperty('--other', String(other));
    root.style.setProperty('--row', String(row));
    const view = { get, bus, names, states, data, wait, other, row, strategy, reviewing, slower: walk.checked };
    showBoard(view);
    showGrid(view, grid, original.plans[wait].served);
    showTicket(view);
    showAhead(wait);
  }

  // 自动选择先指出会误车的一组。用户点过具体旅客后保留选择，直到重置或另查一例。
  function focusChange() {
    if (pinned) return;
    const a = data.plans[wait];
    const b = data.plans[other];
    const tip = advice(data, wait);
    const { lost, gained } = compare(a, b);
    row = tip?.target === b ? tip.row : (lost[0] ?? gained[0] ?? a.ok[0])?.index ?? 0;
  }

  function choose(w: number, index = row, mode: Strategy = 'manual') {
    if (w !== wait) {
      other = wait;
      wait = w;
    }
    reviewing = false;
    strategy = mode;
    row = index;
    if (mode !== 'manual') focusChange();
    update();
  }

  function recalculate(mode: 'reset' | 'review' | 'refresh' = 'refresh') {
    reviewing = mode === 'review';
    if (mode === 'reset') {
      pinned = false;
      strategy = 'most';
      walk.checked = false;
      ahead.open = false;
    }
    ({ data, original } = read());
    if (strategy !== 'manual') {
      wait = data[strategy][0]?.wait ?? 0;
      other = wait === waits.length - 1 ? wait - 1 : wait + 1;
    }
    // 从排班表回图时定位到能解释这行差距的旅客。没有差距就看当前赶上的一组。
    if (reviewing && data.most.length) {
      pinned = false;
      const best = data.most[0];
      if (gap(data, wait) > 0) {
        other = best.wait;
        row = compare(data.plans[wait], best).gained[0].index;
      } else row = data.plans[wait].ok[0].index;
    }
    if (strategy !== 'manual') focusChange();
    update();
    return draw(bars, matrix, states, data);
  }

  const events = new AbortController();
  const { signal } = events;
  ahead.addEventListener('toggle', () => showAhead(wait), { signal });
  root.addEventListener('click', (event) => {
    const button = (event.target as Element).closest('button');
    if (!button) return;
    const { act, wait: w, row: index, line } = button.dataset;
    if (line !== undefined) {
      adjustments.set(line, ((adjustments.get(line) ?? 0) + 1) % 3);
      void recalculate();
    } else if (button.dataset.case !== undefined) {
      situation.value = button.dataset.case;
      strategy = 'manual';
      void recalculate('review');
      situation.focus({ preventScroll: true });
      root.scrollIntoView({ block: 'start' });
    } else if (act === 'inspect') {
      const tip = advice(data, wait);
      if (!tip) return;
      pinned = false;
      other = tip.target.wait;
      row = tip.row;
      update();
      get('.n7-change h2').focus({ preventScroll: true });
      get('aside').scrollIntoView({ block: 'nearest' });
    } else if (act === 'ahead') {
      ahead.open = true;
      showAhead(wait);
      get('summary').focus({ preventScroll: true });
      ahead.scrollIntoView({ block: 'start' });
    } else if (act === 'reset') {
      situation.selectedIndex = 0;
      void recalculate('reset');
    } else if (act === 'most' || act === 'keep') choose(data[act][0].wait, row, act);
    else if (act === 'back' || act === 'next') choose(wait + (act === 'back' ? -1 : 1));
    else if (act === 'compare' || act === 'swap') choose(other);
    else if (act === 'ticket' || act === 'return') {
      const target = act === 'ticket' ? get('.n7-ticket') : grid.rowButtons[row];
      target.focus({ preventScroll: true });
      target.scrollIntoView({ block: 'center' });
    } else if (w !== undefined) choose(Number(w));
    else if (index !== undefined) {
      pinned = true;
      row = Number(index);
      update();
    }
    // 键盘操作触及边界或跳至唯一可行时刻后，原按钮可能已禁用或隐藏。
    if (event.detail === 0 && (button.disabled || button.hidden)) grid.numberButtons[wait].focus();
  }, { signal });
  situation.addEventListener('change', () => {
    if (situation.value === 'custom') {
      for (const t of data.trips) adjustments.set(lineOf(t.from), t.arrival - t.from.at);
    }
    void recalculate();
  }, { signal });
  walk.addEventListener('change', () => {
    // 固定两列，只改变步行时间，避免跟随推荐换列造成比较混淆。
    strategy = 'manual';
    void recalculate();
  }, { signal });
  // 浏览器接管滚动时会取消指针。忽略 G2 在滑动结束时可能补发的点选。
  let cancelled = false;
  root.addEventListener('pointerdown', () => { cancelled = false; }, { signal, capture: true });
  root.addEventListener('pointercancel', () => { cancelled = true; }, { signal, capture: true });
  bars.on('element:click', (e) => !cancelled && choose(Number(e.data.data.wait)));
  matrix.on('element:click', (e) => {
    if (cancelled) return;
    pinned = true;
    choose(Number(e.data.data.wait), Number(e.data.data.row));
  });

  const ready = recalculate('reset');
  // G2 的 autoFit 监听窗口变化。嵌入可收缩的侧栏时，宿主也能单独改变宽度。
  // 七列能放下时，窄屏让时刻行紧跟旅客摘要。宽表仍可在图内横滚。
  const scroll = get('.n7-scroll');
  const observer = new ResizeObserver(() => {
    scroll.classList.toggle('fits', scroll.scrollWidth <= scroll.clientWidth + 1);
    root.style.setProperty('--peek', action('ticket').offsetHeight + 'px');
    void bars.forceFit();
    void matrix.forceFit();
  });
  observer.observe(scroll);
  observer.observe(get('.n7-chart'));
  observer.observe(action('ticket'));
  return {
    ready,
    destroy() {
      if (signal.aborted) return;
      events.abort();
      observer.disconnect();
      // 窗口刚改变时，G2 可能还有一次排队的自适应回调。避免销毁后重新绑定 resize。
      for (const chart of [bars, matrix]) {
        chart.options({ autoFit: false });
        chart.destroy();
      }
      root.remove();
    },
  };
}

// 来车菜单和排班表共享同一组情况编号。自定义晚点只参与临场试算。
function prepareArrivals(get: Query, rows: Group[], bus: typeof service, total: number) {
  const lines = directions(rows);
  const choices = presets(lines);
  const walk = get<HTMLInputElement>('.n7-walk input');
  const situation = get<HTMLSelectElement>('select');
  const addChoice = (s: { name: string }, i: number) => situation.add(new Option(s.name, String(i)));
  choices.forEach(addChoice);
  const ahead = get<HTMLDetailsElement>('.n7-ahead');
  let tables: ReturnType<typeof planAhead> | undefined;
  let audit: ReturnType<typeof buildAudit>;

  // 临场比较只算当前一例。第一次展开排班表才求最坏情况，复用两档结果和表格节点。
  function showAhead(wait: number) {
    get('[data-act=ahead]').textContent = ahead.open ? '返回排班 ↓' : '提前排班 ↓';
    if (!ahead.open) return;
    if (!tables) {
      tables = planAhead(rows, bus);
      const standard = tables[0];
      standard.cases.forEach((s, i) => { if (i >= choices.length) addChoice(s, i); });
      audit = buildAudit(get, standard, bus.scheduled, total);
    }
    audit(tables[Number(walk.checked)], wait, walk.checked);
  }

  const adjust = get('.n7-adjust');
  const adjustments = new Map<string, number>();
  if (lines.length > 1) situation.add(new Option('按方向设置…', 'custom'), 1);
  const editors = lines.map((line) => {
    const b = buttonIn(get('.n7-adjust'), line);
    b.dataset.line = line;
    return b;
  });

  function read() {
    const index = Number(situation.value);
    adjust.hidden = situation.value !== 'custom';
    if (adjust.hidden && tables) {
      return { original: tables[0].cases[index], data: tables[Number(walk.checked)].cases[index] };
    }
    const late: Delay = adjust.hidden ? choices[index].late : (line) => adjustments.get(line) ?? 0;
    if (!adjust.hidden) {
      for (const b of editors) {
        const line = b.dataset.line!;
        const d = late(line);
        b.textContent = `${line} +${d}`;
        b.classList.toggle('late', d > 0);
        b.setAttribute('aria-label', `${b.textContent} 分，点按将晚点切换为 ${(d + 1) % 3} 分`);
      }
    }
    const original = analyse(rows, late, 0, bus);
    return { original, data: walk.checked ? analyse(rows, late, 1, bus) : original };
  }
  return { walk, ahead, situation, adjustments, read, showAhead };
}

function buttonIn(parent: HTMLElement, label = '') {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = label;
  parent.append(button);
  return button;
}

function buildGrid(get: Query, names: string[], rows: Group[], scheduled: number) {
  const numberButtons = waits.map((w) => {
    const button = buttonIn(get('.n7-times'), w ? signed(w) : '准点');
    const stamp = document.createElement('small');
    stamp.textContent = ' ' + time(scheduled + w);
    button.append(stamp);
    button.dataset.wait = String(w);
    return button;
  });
  const rowButtons = rows.map((g, i) => {
    const button = buttonIn(get('.n7-names'));
    button.dataset.row = String(i);
    const name = document.createElement('span');
    name.textContent = button.title = names[i];
    const size = document.createElement('b');
    size.textContent = ` ${g.people}`;
    button.append(name, size);
    return button;
  });
  const flips = rows.map((g, i) => {
    const btn = buttonIn(get('.n7-flips'), `${names[i]}　${g.people} 人`);
    btn.dataset.row = String(i);
    btn.append(document.createElement('b'));
    return btn;
  });
  return { numberButtons, rowButtons, flips };
}

function showBoard({ get, bus, data, wait, other, strategy, slower, reviewing }: View) {
  const { scheduled, ride } = bus;
  const { plans, most, keep, total } = data;
  const action = (key: string) => get<HTMLButtonElement>(`[data-act=${key}]`);
  const current = plans[wait];
  const { depart } = current;
  const base = plans[0];
  const alt = plans[other];
  const fixed = most.includes(current) ? '固定·最多' : '固定时刻';
  const tag = !most.length ? '无人全程赶上' : strategy === 'manual' ? fixed :
    strategy === 'keep' && base.served ? '保住原有' : '全程最多';
  get('.n7-caption').innerHTML = `<b>${tag}</b> ${wait ? '等 ' + wait + ' 分' : '按时发车'}${depart >= 1440 ? ' · 次日' : ''}`;
  get('.n7-time b').textContent = time(depart);
  get('.n7-line span:first-child time').textContent = time(depart);
  get('.n7-line span:last-child time').textContent = time(depart + ride);
  action('back').disabled = wait === 0;
  action('next').disabled = wait === plans.length - 1;
  const better = slower && strategy === 'manual' && !most.includes(current) ? most[0] : undefined;
  const outcome = better ? `全程赶上 <span>${time(scheduled + better.wait)} 可达 ${better.served} 人</span>` : '赶上两次换乘';
  get('.n7-score').innerHTML = `<b>${current.served}</b> / ${total} 人<strong>${outcome}</strong>`;
  const protect = base.served ? `保住原有 ${base.served} 人` : '准点可达 0 人';
  for (const [key, label, choices] of [['most', '全程最多', most], ['keep', protect, keep]] as const) {
    const btn = action(key);
    btn.disabled = !choices.length;
    const summary = !choices.length ? '无可行方案' : key === 'keep' && !base.served ?
      '两目标相同' : `${departureList(choices)} · ${choices[0].served} 人`;
    btn.innerHTML = `${label} <b>${summary}</b>`;
    btn.setAttribute('aria-pressed', String(strategy === key && choices.length > 0));
  }
  // 差距为零时没有更优列，保留的对照只作额外试算。
  const matched = reviewing && most.includes(current);
  const tip = matched ? undefined : advice(data, wait);
  const inspect = action('inspect');
  inspect.hidden = !tip;
  // 先说明当前决策的缺口。只有选定了相应对照，才列出改到该时刻的净得失。
  if (tip) {
    const missing = tip.target.served - current.served;
    if (tip.target === alt) inspect.textContent = tip.text + '　查看 ›';
    else if (missing > 0) inspect.textContent = `距全程最多还差 ${missing} 人　查看方案 ›`;
    else if (current.loss) inspect.textContent = `准点可达的 ${base.served} 人中，${current.loss} 人会误车　看如何挽回 ›`;
    else inspect.textContent = '全程人数相同，赶上的人不同　查看 ›';
  } else inspect.textContent = '';
  const note = get('.n7-note');
  note.hidden = !!tip;
  note.textContent = matched ? '当前已最优，与临场最多相差 0 人' :
    !most.length ? '七个时刻都无法接通两次换乘' :
    !base.served ? '按时发车无人能赶上两次换乘' :
    current.lost.length ? '同样的人数，复核各组换乘结果' : `同时保住按时可接通的 ${base.served} 人`;

  // 只换旅客不换对照。两端互换时，同一批变化的旅客仍可逐个复核。
  const direction = `${other > wait ? '多' : '少'}等 ${Math.abs(other - wait)} 分钟`;
  const swap = action('swap');
  swap.textContent = '⇄ 交换两列';
  swap.setAttribute('aria-label', `交换两列，当前 ${time(depart)}，对照 ${time(scheduled + other)}`);
  const difference = (n: number) => n ? `${n > 0 ? '多' : '少'} ${Math.abs(n)} 人` : '人数不变';
  const { gain, loss, net: delta } = compare(current, alt);
  const pair = `${time(depart)} → ${time(alt.depart)}`;
  const net = delta ? `净${delta > 0 ? '增' : '减'} ${Math.abs(delta)} 人` : '人数持平';
  get('.n7-delta').innerHTML = `<i>${pair}</i><span>新赶上 ${gain}</span><em>新错过 ${loss}</em><i>${net}</i>`;
  const through = delta < 0 ? `<em>${difference(delta)}</em>` : difference(delta);
  action('compare').innerHTML = `<span>${matched ? '另试' : '对照'} ${time(alt.depart)} · ${direction} ${arrow}</span>
    <b>上车${difference(alt.boarded - current.boarded)}　全程${through}</b>`;
  const same = current.result.every((value, i) => value === alt.result[i]);
  const result = gain || loss ? `${gain} 人新赶上，${loss} 人新错过` :
    same ? '各组结果不变' : '只改变错过哪一程';
  get('.n7-change p').textContent = `${matched ? '另试 ' : ''}${pair}，${result}`;
}

function showGrid({ get, data, bus, row, names, states, wait, other, slower }: View,
  { numberButtons, rowButtons, flips }: ReturnType<typeof buildGrid>, before: number) {
  const { scheduled } = bus;
  const { plans, most, total, trips } = data;
  const current = plans[wait];
  const depart = current.depart;
  get('.n7-values').innerHTML = plans.map((p) => `<b class="${most.includes(p) ? 'peak' : p === current ? 'on' : ''}">${p.served}</b>`).join('');
  const sizes = [total - current.boarded, current.served, current.boarded - current.served];
  get('.n7-key').innerHTML = `<strong>当前 ${time(depart)}</strong>` + [1, 2, 0].map((i) =>
    `<span>${mark(i)}${htmlText(states[i])}<b>${sizes[i]}</b></span>`).join('');
  const tightCount = count(current.tight);
  const edges = { 上车: 0, 后车: 0, 两端: 0 };
  for (const t of current.tight) {
    const edge = t.last > depart ? '上车' : t.ready < depart ? '后车' : '两端';
    edges[edge] += t.people;
  }
  const parts = Object.entries(edges).flatMap(([label, n]) => n ? [label + ' ' + n] : []);
  get('.n7-margin').innerHTML = slower ? `步行加时前后，全程 <b>${before} → ${current.served} 人</b>` :
    tightCount ? `<b class="tight">${tightCount} 人</b>压线（${parts.join('，')}）` : '无人压线';
  numberButtons.forEach((button, i) => {
    const p = plans[i];
    button.setAttribute('aria-pressed', String(i === wait));
    button.classList.toggle('ref', i === other);
    const day = scheduled + i >= 1440 ? '（次日）' : '';
    button.setAttribute('aria-label', `${button.textContent}${day}发车，${i === other ? '对照，' : ''}${p.boarded} 人上车，${p.served} 人全程赶上${most.includes(p) ? '，全程最多' : ''}`);
  });

  trips.forEach((t, i) => {
    const now = current.result[i];
    const next = plans[other].result[i];
    const label = names[i] === route(t) ? names[i] :
      `${names[i]}，两站步行 ${t.from.walk} 和 ${t.to.walk} 分`;
    rowButtons[i].setAttribute('aria-pressed', String(i === row));
    const tight = current.tight.includes(t);
    rowButtons[i].classList.toggle('tight', tight);
    rowButtons[i].setAttribute('aria-label', `${label}，${t.people} 人，${states[now]}${tight ? '，压线' : ''}`);
    const btn = flips[i];
    btn.hidden = now === next;
    btn.setAttribute('aria-pressed', String(i === row));
    btn.querySelector('b')!.innerHTML = `${mark(now)} → ${mark(next)}`;
    btn.setAttribute('aria-label', `${label}，${t.people} 人，${states[now]}变为${states[next]}`);
  });
}

function showTicket({ get, bus, names, states, data, wait, other, row, slower }: View) {
  const { scheduled, ride } = bus;
  const id = htmlText(bus.id);
  const t = data.trips[row];
  const depart = scheduled + wait;
  const reach = depart + ride + t.to.walk;
  const state = data.plans[wait].result[row];
  const reason = state === 0 ? `晚到 ${t.ready - depart} 分` : state === 2 ?
    `晚到 ${reach - t.to.at} 分` : `余 ${Math.min(depart - t.ready, t.to.at - reach)} 分`;
  const title = get('.n7-ticket-title strong');
  title.textContent = states[state];
  title.dataset.state = String(state);
  get('.n7-ticket-title span').textContent = `${slower ? '步行各 +1 分' : '当前'} · ${clock(depart)} 发车`;
  get('.n7-ticket h3').textContent = `${names[row]} · ${t.people} 人`;
  get('.n7-peek small').textContent = `当前 ${time(depart)}　对照 ${time(scheduled + other)}`;
  get('.n7-peek span').textContent = `${names[row]} · ${states[state]} (${reason})　详情 ↓`;
  const alt = data.plans[other];
  const then = alt.result[row];
  const minutesLate = then === 0 ? t.ready - alt.depart : alt.depart - t.last;
  const outcome = then === 1 ? '能赶上两次换乘' : `晚 ${minutesLate} 分，${states[then]}`;
  get('.n7-if').textContent = `若 ${time(alt.depart)} 发车，${outcome}`;
  const line = (at: number, name: string, note: string) =>
    `<div><time>${time(at)}</time><b>${name}</b><small>${note}</small></div>`;
  const slack = (label: string, n: number) =>
    n ? `${label}余量 ${n} 分` : `<strong>刚好赶上 · 余 0 分</strong>`;
  const trip = get('.n7-trip');
  trip.classList.toggle('missed', state === 0);
  trip.innerHTML =
    line(t.arrival, '来车抵达' + htmlText(bus.start), `步行 ${t.from.walk} 分，${time(t.ready)} 到站台`) +
    line(depart, id + ' 发车', state === 0 ? `${reason}，未能上车` : slack('上车', depart - t.ready)) +
    line(depart + ride, id + (state === 0 ? ' 计划抵达' : ' 抵达') + htmlText(bus.end),
      state === 0 ? '本组未乘坐' : `步行 ${t.to.walk} 分，${time(reach)} 到站台`) +
    line(t.to.at, '下一程末班车发车', state === 0 ? `需预留步行 ${t.to.walk} 分` :
      state === 2 ? `<strong class="late">${reason}，错过末班车</strong>` : slack('换乘', t.to.at - reach));
  const feasible = waits.filter((w) => data.plans[w].result[row] === 1);
  const first = feasible[0];
  const last = feasible[feasible.length - 1];
  const note = get('.n7-window');
  note.innerHTML = `<span>旅客到台 <b>${clock(t.ready)}</b></span><span>最晚发车 <b>${clock(t.last)}</b></span>`;
  if (t.ready > t.last) note.append(`两端相差 ${t.ready - t.last} 分，单靠等候无法接通。`);
  else if (!feasible.length) note.append('可选时刻均在窗口外。');
  const pick = get<HTMLButtonElement>('[data-act=pick]');
  pick.hidden = !feasible.length || (first === last && first === wait);
  const target = wait < first || wait === last ? first : last;
  pick.dataset.wait = String(target);
  pick.textContent = pick.hidden ? '' :
    `试算候选中${target === first ? '最早' : '最晚'}的 ${clock(scheduled + target)} →`;
}

function buildAudit(get: Query, standard: ReturnType<typeof planAhead>[number], scheduled: number, total: number) {
  const gapButtons = waits.map((w) => {
    const b = buttonIn(get('.n7-totals'), time(scheduled + w) + ' ');
    b.dataset.wait = String(w);
    b.append(document.createElement('i'), document.createElement('b'));
    return b;
  });
  const audits = standard.cases.map((s, i) => {
    const tr = get<HTMLTableSectionElement>('tbody').insertRow();
    tr.innerHTML = '<th scope="row"><button type="button"></button></th><td></td><td></td><td></td>';
    const b = tr.querySelector('button')!;
    b.textContent = s.name;
    b.dataset.case = String(i);
    return tr;
  });

  return (table: typeof standard, wait: number, slower: boolean) => {
    const fixed = time(scheduled + wait);
    const { cases, gaps, losses, lines } = table;
    const directions = lines.length;
    const min = Math.min(...gaps);
    const worst = gaps[wait];
    get('.n7-ahead h3').textContent = `定在 ${fixed}，最多相差 ${worst} 人`;
    const critical = get<HTMLButtonElement>('.n7-critical');
    critical.hidden = worst === 0;
    const i = cases.findIndex((s) => gap(s, wait) === worst);
    critical.dataset.case = String(i);
    critical.textContent = `查 ${cases[i].name}，${cases[i].plans[wait].served} → ${cases[i].plans[wait].served + worst} 人 ↗`;
    const walking = slower ? '两站步行各加 1 分' : '按原步行时间';
    const size = directions > 12 ? '' : `，共 ${3 ** directions} 种组合`;
    get('.n7-ahead p').textContent = `${walking}。${directions} 个方向各可晚 0、1 或 2 分${size}。表列 ${cases.length} 例，含每个时刻的最大差距。差距为临场最多与固定时刻的全程人数之差。点来车名称回图核对。`;
    const winners = waits.filter((w) => gaps[w] === min).map((w) => time(scheduled + w));
    get('.n7-ahead strong').textContent = winners.length === waits.length ? '各时刻的最大差距相同。' :
      `选 ${winners.join('、')}，可把最大差距控制在 ${min} 人。`;
    const lastSafe = losses.lastIndexOf(0);
    get('.n7-guard').hidden = !cases[0].plans[0].served;
    get('.n7-guard span').textContent = losses[wait]
      ? `与 ${time(scheduled)} 发车相比，最多有 ${losses[wait]} 人新错过。` : '每种情况下都能保住原有旅客。';
    const safe = get<HTMLButtonElement>('.n7-guard button');
    safe.dataset.wait = String(lastSafe);
    safe.textContent = `保住原有，最晚 ${time(scheduled + lastSafe)} →`;
    get('.n7-ahead thead th:nth-child(2)').textContent = '固定 ' + fixed;
    gapButtons.forEach((b, w) => {
      b.setAttribute('aria-pressed', String(w === wait));
      b.setAttribute('aria-label', `${time(scheduled + w)} ${gaps[w]} 人，固定发车的最大差距`);
      b.style.setProperty('--size', `${100 * gaps[w] / total}%`);
      b.querySelector('b')!.textContent = String(gaps[w]);
    });
    cases.forEach((s, i) => {
      const tr = audits[i];
      const best = s.most[0];
      tr.classList.toggle('example', worst > 0 && gap(s, wait) === worst);
      tr.cells[1].textContent = String(s.plans[wait].served);
      tr.cells[2].textContent = best ? `${time(scheduled + best.wait)} · ${best.served}` : '无可行方案';
      tr.cells[3].textContent = String(gap(s, wait));
    });
  };
}

const train = `<svg width="22" height="24" viewBox="0 0 24 26" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
  <rect x="3" y="2" width="18" height="19" rx="5"/><path d="M3 13h18M12 6v7M8 5h8M8 21l-3 4m11-4 3 4"/>
  <circle cx="7" cy="17" r="1.25" fill="currentColor" stroke="none"/><circle cx="17" cy="17" r="1.25" fill="currentColor" stroke="none"/>
</svg>`;
const arrow = `<svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2"><path d="m6 3 6 6-6 6"/></svg>`;

const mark = (index: number) => `<i class="n7-mark" data-state="${index}">${symbols[index]}</i>`;

function layout({ id, start, end, ride, scheduled }: typeof service) {
  return `<style>${styles}</style>
  <header>
    <div class="n7-head n7-row">
      <div class="n7-brand n7-row"><b>${train} ${htmlText(id)}</b><h1>末班车等几分钟？</h1><span>模拟</span></div>
      <div class="n7-line"><span>${htmlText(start)} <time></time></span><i>${ride} 分</i><span>${htmlText(end)} <time></time></span></div>
      <div class="n7-tools n7-row">
        <label><span>来车情况</span> <select aria-label="来车情况" title="加号后为该方向晚点的分钟数"></select></label>
        <label class="n7-walk"><input type="checkbox">两站步行各 +1 分</label>
        <button type="button" data-act="reset"><svg aria-hidden="true" width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M2 3v5h5m-5 0a7 7 0 1 1 2 6"/></svg>重置</button>
      </div>
    </div>
    <div class="n7-adjust" hidden><span>点方向切换晚点（0 → 1 → 2 分）</span></div>
    <div class="n7-board">
      <div>
        <div class="n7-caption"></div>
        <div class="n7-time n7-row">
          <button type="button" data-act="back" aria-label="少等 1 分钟">${arrow}</button>
          <b></b><button type="button" data-act="next" aria-label="多等 1 分钟">${arrow}</button>
        </div>
      </div>
      <div class="n7-tally" aria-live="polite" aria-atomic="true"><div class="n7-score"></div><span class="n7-note"></span><button type="button" data-act="inspect"></button></div>
      <button type="button" data-act="compare" class="n7-compare"></button>
    </div>
  </header>
  <div class="n7-body">
    <div>
      <div class="n7-headline n7-row">
        <div class="n7-guide n7-row"><h2>发车方案</h2><small>点列对比，点格查旅程</small></div>
        <div class="n7-choices">
          <button type="button" data-act="most"></button><button type="button" data-act="keep"></button>
        </div>
      </div>
      <div class="n7-options n7-row">
        <div class="n7-key n7-row" role="group" aria-label="当前方案人数"></div>
        <div class="n7-audit n7-row">
          <span class="n7-margin"></span><button type="button" data-act="ahead"></button>
        </div>
      </div>
      <button type="button" class="n7-peek" data-act="ticket"><small></small> <span></span></button>
      <div class="n7-scroll" role="region" aria-label="发车方案及各组结果" tabindex="0">
      <div class="n7-grid">
        <p class="n7-label">上车人数<small>柱顶为合计</small></p>
        <div class="n7-bars" aria-hidden="true"></div>
        <p class="n7-label n7-success">全程赶上<small>人数</small></p>
        <div class="n7-values n7-cols"></div>
        <p class="n7-label n7-minute">等候分钟<small>从 ${time(scheduled)} 起</small></p>
        <div class="n7-times n7-cols"></div>
        <div class="n7-names"></div>
        <div class="n7-chart">
          <div class="n7-matrix" aria-hidden="true"></div>
          <i class="n7-cursor"></i><i class="n7-ref"></i><i class="n7-spot"></i>
        </div>
      </div>
      </div>
      <p class="n7-delta"></p>
      <p class="n7-tip">实线当前，虚线对照。深绿底人数为全程最多，点线标出压线的组。</p>
    </div>
    <aside>
      <div class="n7-change">
        <div class="n7-row"><h2 tabindex="-1">换乘变化</h2><button type="button" data-act="swap"></button></div>
        <p></p><div class="n7-flips"></div>
      </div>
      <div class="n7-ticket" tabindex="-1" role="group" aria-live="polite" aria-label="当前发车方案的旅程复核">
        <div class="n7-row n7-ticket-title"><span></span><strong></strong></div>
        <h3></h3><p class="n7-if"></p>
        <div class="n7-trip"></div>
        <div class="n7-window"></div>
        <button type="button" data-act="pick"></button>
        <button type="button" data-act="return">↑ 返回所选旅客</button>
      </div>
    </aside>
  </div>
  <details class="n7-ahead">
    <summary>提前排班 <span>还不知来车是否晚点，先定时刻会少接多少人？</span></summary>
    <div class="n7-ahead-body">
      <div>
        <h3 aria-live="polite"></h3>
        <button type="button" class="n7-critical"></button><p></p>
        <b>各时刻的最大差距（人）</b>
        <div class="n7-totals"></div><strong></strong>
        <div class="n7-guard"><span></span> <button type="button"></button></div>
      </div>
      <table aria-label="所选发车时刻与临场最大值，单位为人">
        <thead><tr><th>来车情况</th><th></th><th>临场最多</th><th>相差</th></tr></thead>
        <tbody></tbody>
      </table>
    </div>
  </details>
  <footer></footer>`;
}

const styles = `
.n7{--ink:#10283a;--muted:#506676;--paper:#fff;--rule:#dce4e8;--yellow:#ffdc65;--good:${colors[1]};
  --gutter:clamp(14px,3.6cqw,48px);--side:148px;--unit:32px;container-type:inline-size;
  font:15px/1.5 "Segoe UI","Microsoft YaHei UI","Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;
  background:var(--paper);color:var(--ink);text-align:left;max-width:1360px;margin:0 auto}
.n7 *{box-sizing:border-box}
.n7 [hidden],.n7 .n7-peek,.n7 [data-act=return]{display:none}
.n7 :is(h1,h2,h3,p){margin:0}
.n7 :is(button,select){font:inherit;cursor:pointer;color:inherit;letter-spacing:inherit}
.n7 button{padding:0;border:0;background:none}
.n7 button:disabled{opacity:.42;cursor:default}
.n7 :focus-visible{outline:3px solid #4969eb;outline-offset:2px;z-index:2}
.n7 .n7-row{display:flex;align-items:center}
.n7 header{background:#102638;color:white;padding:0 var(--gutter)}
.n7 header :focus-visible{outline-color:var(--yellow)}
.n7-head{gap:20px;flex-wrap:wrap;min-height:76px;padding:14px 0;border-bottom:1px solid #324857}
.n7-brand{gap:14px}
.n7-brand b{display:flex;align-items:center;gap:5px;background:var(--yellow);color:var(--ink);padding:5px 10px;border-radius:6px;font:bold 21px/1 Arial}
.n7 h1{font-size:24px;letter-spacing:.3px;font-weight:650}
.n7-brand span{font-size:12px;color:#cbdee9;border:1px solid #526b7b;border-radius:4px;padding:1px 5px;margin-left:-10px}
.n7-line{display:flex;align-items:center;gap:12px;min-width:0;flex:1;color:#edf5f8;font-weight:600}
.n7-line i{flex-shrink:0;font-size:12px;font-style:normal;color:#b4ccd8;display:flex;align-items:center;gap:6px}
.n7-line i:before,.n7-line i:after{content:"";width:26px;height:2px;background:#7796a7}
.n7-line span{display:flex;align-items:center;gap:6px;overflow-wrap:anywhere;min-width:0}
.n7-line span:first-child:after,.n7-line span:last-child:before{content:"";width:7px;height:7px;border:2px solid var(--yellow);border-radius:50%;margin-inline:-1px}
.n7-line span:first-child:after{margin-right:-12px}.n7-line span:last-child:before{margin-left:-12px}
.n7-line time{color:var(--yellow)}
.n7-tools{margin-left:auto;gap:15px;color:#c8d9e4}
.n7-tools label{position:relative}
.n7-tools label:first-child:after{content:"";position:absolute;top:40%;right:12px;width:6px;height:6px;border-right:2px solid;border-bottom:2px solid;transform:rotate(45deg);pointer-events:none}
.n7-tools select{appearance:none;max-width:150px;text-overflow:ellipsis;color:white;background:#21394b;border:1px solid #587181;padding:6px 30px 6px 10px;border-radius:6px;margin-left:8px}
.n7-tools button{display:flex;gap:5px;align-items:center;min-height:36px}
.n7-tools button:hover{color:var(--yellow)}
.n7-adjust{display:flex;align-items:center;justify-content:center;gap:8px;flex-wrap:wrap;padding:10px 0;border-bottom:1px solid #324857;color:#c8d9e4;font-size:13px}
.n7-adjust span{margin-right:10px}
.n7 .n7-adjust button{color:white;border:1px solid #587181;min-height:34px;border-radius:5px;padding:4px 12px;overflow-wrap:anywhere}
.n7 .n7-adjust button.late{background:var(--yellow);border-color:var(--yellow);color:var(--ink);font-weight:600}
.n7 .n7-adjust button:hover{border-color:var(--yellow)}
@container(max-width:800px){
  .n7 .n7-adjust{gap:5px;font-size:12px}
  .n7 .n7-adjust span{text-align:center;width:100%;margin:0}
  .n7 .n7-adjust button{flex:1;min-width:50px;padding:4px 1px}
}
.n7-board{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:clamp(24px,4cqw,72px);align-items:center;padding:22px 0 26px}
.n7-caption{font-size:13px;color:#d0dce4;text-align:center}
.n7-caption b{color:var(--yellow);margin-right:6px}
.n7-time{gap:15px;margin-top:6px}
.n7-time b{color:var(--yellow);font:bold 48px/1.12 Arial;letter-spacing:-2px}
.n7-time button{width:34px;height:34px;border:1px solid #577180;border-radius:50%;display:grid;place-items:center}
.n7-time button:first-child svg{transform:rotate(180deg)}
.n7-time button:enabled:hover,.n7 .n7-compare:hover{background:#304b60}
.n7-tally{border-left:1px solid #405564;padding-left:clamp(24px,4cqw,72px)}
.n7-score{font-size:17px;color:#f4f7f9}
.n7-score strong{font-size:15px;display:inline-block;margin-left:12px;font-weight:600}
.n7-score span{display:inline-block;margin-left:5px}
.n7-tally b{font:650 44px/1.15 "Segoe UI",sans-serif;color:#fff;letter-spacing:-1px}
.n7-tally [data-act=inspect],.n7-note{font-size:14px;line-height:22px;margin-top:5px;color:#ffdf7b;text-align:left;text-wrap:balance}
.n7 .n7-note:not([hidden]){display:block}
.n7 [data-act=inspect]:hover{text-decoration:underline;text-underline-offset:4px}
.n7 .n7-delta{display:flex;flex-wrap:wrap;gap:4px 14px;font-size:13px;margin-top:12px;color:#334f62}
.n7-delta>*{white-space:nowrap;display:inline-block;font-style:normal}
.n7-delta i:first-child{font-weight:600;color:#284256}
.n7-delta span{color:#006a61}.n7 .n7-score span{color:#7defce}.n7-delta em{color:#983b0b;font-style:normal}
.n7 .n7-compare{background:#1e384c;border-radius:9px;min-width:255px;text-align:left;padding:15px 19px;border:1px solid #36546a}
.n7-compare span{display:flex;align-items:center;color:#d4e6f2;font-size:14px;font-weight:600}
.n7-compare svg{margin-left:auto;flex-shrink:0;width:15px}
.n7-compare b{margin-top:6px;font-size:16px;display:block}
.n7-compare b em{color:#ffbb97;font-style:normal}
.n7-body{display:grid;grid-template-columns:minmax(0,1fr) 31%;gap:3.6cqw;padding:26px var(--gutter) 18px}
.n7 h2{font-size:18px;line-height:1.5}
.n7-headline{justify-content:space-between;flex-wrap:wrap;gap:10px}
.n7-guide{gap:12px}.n7-guide small{font-size:12px;color:var(--muted)}
.n7-choices{display:flex;gap:8px;max-width:100%}
.n7-choices button{font-size:13px;line-height:22px;color:var(--muted);border:1px solid #ccd8dd;border-radius:6px;padding:6px 12px}
.n7-choices b{color:var(--ink);margin-left:5px;text-wrap:balance}
.n7 .n7-choices button:disabled{opacity:1;background:#f4f6f7}
.n7-choices button[aria-pressed=true]{border-color:var(--good);background:#eaf7f3;color:#05635b}
.n7-choices button:enabled:hover{box-shadow:0 0 0 1px var(--good)}
.n7-options{flex-wrap:wrap;gap:4px 12px;justify-content:space-between;margin:12px 0 6px}
.n7-key{font-size:13px;color:#344858;gap:14px}
.n7-audit{font-size:13px;gap:18px;color:#365163}
.n7-audit button{min-height:25px;white-space:nowrap;color:#006b63;font-weight:600}
.n7-audit button:hover{text-decoration:underline}
.n7-margin .tight,.n7-names .tight b{border-bottom:2px dotted #8c6000;color:#734f00}
.n7-walk{display:flex;align-items:center;gap:7px;color:white;background:#21394b;border:1px solid #587181;border-radius:6px;
  font-size:14px;padding:5px 10px;min-height:37px;cursor:pointer}
.n7-walk input{width:15px;height:15px;margin:0;accent-color:var(--ink);cursor:pointer}
.n7-walk:has(:checked){background:#ffedb4;color:var(--ink);border-color:#c7a647}
.n7-walk:hover,.n7-walk:has(:focus-visible){outline:2px solid var(--yellow);outline-offset:1px}
.n7-key span{display:flex;align-items:center;gap:5px}
.n7-key strong{color:var(--muted);border-right:1px solid #cddae0;padding-right:16px;font-weight:500}
.n7-key b{font-size:14px;color:var(--ink)}
.n7-mark{display:inline-grid;place-items:center;width:17px;height:17px;background:var(--good);color:white;border-radius:4px;font:700 12px Arial}
.n7-mark[data-state="2"]{color:#76310f;background:${colors[2]}}
.n7-mark[data-state="0"]{color:var(--muted);background:${colors[0]}}
.n7-scroll{overflow-x:auto;padding:3px;margin:-3px}
.n7-grid{display:grid;grid-template-columns:minmax(var(--side),max-content) minmax(calc(var(--cols) * var(--minCol)),1fr);align-items:stretch}
.n7-cols{display:grid;grid-template-columns:repeat(var(--cols),1fr)}
.n7 .n7-label{align-self:center;color:var(--muted);font-weight:550;padding:4px 0}
.n7-label small{display:block;font-weight:400;font-size:12px}
.n7 .n7-success{color:var(--good)}
.n7-success small{display:inline;margin-left:6px}
.n7-bars{height:126px;position:relative;min-width:0;border-bottom:1px solid #b9c9d0}
.n7-bars:before{content:'';position:absolute;inset:0 auto 0 calc(var(--col)*100%/var(--cols));width:calc(100%/var(--cols));background:#eef5f8;border-radius:6px 6px 0 0}
.n7-values .on{background:#eef5f8}
/* G2 缺省屏蔽画布上的滑动；此例没有拖动手势，交还给浏览器。 */
.n7-bars canvas,.n7-matrix canvas{position:relative;max-width:100%;touch-action:auto!important}
.n7-values b{font-size:18px;text-align:center;color:var(--good);align-self:center}
.n7-values .on{color:var(--ink)}
.n7-values b.peak{background:#006d65;color:white;border-radius:4px;margin-inline:1px}
.n7-times{align-items:center}
.n7-times button{margin:2px 1px;font-size:14px;min-height:34px;border-radius:5px;color:#425765;background:#f2f5f7;font-weight:600}
.n7-times button small{font-size:12px;font-weight:400;display:block}
.n7-times button.ref:not(:focus-visible){outline:2px dashed #486071;outline-offset:-2px}
.n7-times button:hover{background:#d8e6ee}
.n7-times button[aria-pressed=true]{background:var(--ink);color:var(--yellow)}
.n7-names{display:grid;grid-auto-rows:var(--unit);min-width:0;padding-right:8px}
.n7-names button span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.n7-names button,.n7-flips button{display:flex;align-items:center;justify-content:space-between;border-radius:5px;font-size:13px;color:#365163}
.n7-names button{gap:6px;min-width:0;margin:1px 0;padding:0 8px 0 5px}
.n7-names button:hover,.n7-flips button:hover{background:#eaf3f6}
.n7-names button[aria-pressed=true]{background:#ffedb4;color:#102738;font-weight:600}
.n7-chart{position:relative;min-width:0}
.n7-matrix{height:calc(var(--rows)*var(--unit))}
.n7-cursor,.n7-spot,.n7-ref{position:absolute;pointer-events:none;left:calc(var(--col)*100%/var(--cols));width:calc(100%/var(--cols));border:2px solid #122c40;border-radius:6px;top:0;bottom:0}
.n7-ref{left:calc(var(--other)*100%/var(--cols));border:1.5px dashed #314858}
.n7-spot{top:calc(var(--row)*var(--unit));height:var(--unit);border:3px solid #ffcb30;box-shadow:0 0 0 1px #102738}
.n7 .n7-tip,.n7 footer{font-size:13px;color:var(--muted)}
.n7 .n7-tip{margin:5px 0 0}
.n7 aside{border-left:1px solid var(--rule);padding-left:2.8cqw;min-width:0}
.n7-change .n7-row{justify-content:space-between;gap:8px;flex-wrap:wrap}
.n7-change h2{line-height:36px}
.n7-change p{text-wrap:balance;font-size:13px;color:#365163;font-variant-numeric:tabular-nums;margin:6px 0 8px}
.n7 [data-act=swap]{font-size:14px;color:#234861;font-weight:600;border:1px solid #cedbe3;border-radius:6px;padding:6px 10px}
.n7 [data-act=swap]:hover{background:#eaf3f6}
.n7-flips{display:grid;gap:3px;margin:8px 0 16px;align-content:start;color:var(--muted)}
.n7-flips button{padding:6px 9px;gap:4px;border:1px solid var(--rule);font-size:13px}
.n7-flips button[aria-pressed=true]{border-color:#c7a647;background:#fff4cd}
.n7-flips b{display:flex;gap:5px;align-items:center;font-weight:500}
.n7-flips button,.n7-ticket h3,.n7 .n7-peek{overflow-wrap:anywhere}
.n7-ticket{border-radius:10px;background:#f3f6f7;padding:18px 20px;color:var(--ink);border-top:4px solid #142d42}
.n7-ticket-title{justify-content:space-between;color:var(--muted);font-size:13px}
.n7-ticket-title strong{border-radius:4px;background:#d9e5ee;color:#3a5266;padding:3px 9px}
.n7-ticket-title [data-state="1"]{background:#d4eee6;color:#006559}
.n7-ticket-title [data-state="2"]{background:#ffe0ce;color:#973c13}
.n7-ticket h3{font-size:20px;margin:7px 0 2px}
.n7 .n7-if{font-size:13px;color:#375767;margin:0 0 8px}
.n7-trip{position:relative;padding:13px 0 4px;border-block:1px dashed #bccbd3}
.n7-trip:after,.n7-trip:before{content:'';position:absolute;width:18px;height:18px;top:-9px;background:white;border-radius:50%}
.n7-trip:before{left:-29px}.n7-trip:after{right:-29px}
.n7-trip div{display:grid;grid-template-columns:64px auto;position:relative;padding-bottom:12px}
.n7-trip time{grid-row:span 2;font-weight:650;font-size:15px}
.n7-trip b,.n7-trip small{padding-left:17px;border-left:2px solid #90a7b4}
.n7-trip b{overflow-wrap:anywhere;position:relative;font-size:14px;font-weight:600}
.n7-trip b:before{content:"";position:absolute;left:-6px;top:6px;width:6px;height:6px;background:white;border-radius:50%;border:2px solid #617e90}
.n7-trip div:nth-child(2) :is(b,small){border-color:var(--good)}
.n7-trip div:not(:last-child) small{margin-bottom:-12px;padding-bottom:12px}
.n7-trip div:last-child :is(b,small){border-color:transparent}
.n7-trip div:nth-child(2) b:before,.n7-trip div:nth-child(3) b:before{background:var(--good);border-color:var(--good)}
.n7-trip.missed div:nth-child(n+2) :is(b,small){border-left-style:dashed;border-color:#8696a0}
.n7-trip.missed div:last-child :is(b,small){border-color:transparent}
.n7-trip.missed div:nth-child(n+2) b:before{background:white;border-color:#728594}
.n7-trip.missed div:nth-child(n+3) b,.n7-trip.missed div:nth-child(n+3) time{color:#536773}
.n7-trip small{color:var(--muted);font-size:13px;margin-top:0;padding-top:2px}
.n7-trip strong{color:#05685f}.n7-trip .late{color:#973c13}
.n7-window{font-size:13px;margin:12px 0 4px;display:flex;gap:3px 14px;flex-wrap:wrap;color:#365166}
.n7-window span{white-space:nowrap}.n7-window b{font-weight:600;color:var(--ink)}
.n7 [data-act=pick]{color:#006a61;font-size:13px;font-weight:600;min-height:30px}
.n7 [data-act=pick]:hover{text-decoration:underline}
.n7-ahead{margin:0 var(--gutter) 16px;background:#f3f6f7;border-radius:8px;padding:0 16px;color:#315266;font-size:13px}
.n7-ahead summary{padding-block:13px;color:var(--ink);font-weight:650;font-size:15px;cursor:pointer}
.n7-ahead summary span{margin-left:8px;font-size:13px;font-weight:400}
.n7-ahead .n7-ahead-body{display:grid;grid-template-columns:42% 1fr;gap:40px;padding:4px 0 18px}
.n7-ahead h3{font-size:18px;color:var(--ink);line-height:1.6}
.n7 .n7-ahead p{margin:8px 0 12px;line-height:1.75}
.n7 .n7-ahead .n7-totals{display:grid;gap:5px;margin:8px 0 12px}
.n7-ahead strong{color:#00675f;display:block;font-size:14px}
.n7-totals button{display:grid;grid-template-columns:52px 1fr minmax(42px,max-content);align-items:center;text-align:right;gap:14px;
  min-height:35px;background:white;padding:3px 9px 3px 0;border:1px solid transparent;border-radius:5px}
.n7-totals i{width:var(--size);background:#7893a5;display:block;height:11px;border-radius:0 2px 2px 0}
.n7-totals button[aria-pressed=true]{border-color:var(--ink);color:var(--ink);font-weight:650}
.n7-totals button[aria-pressed=true] i{background:var(--ink)}
.n7 .n7-critical,.n7 .n7-guard button{color:#005f59;text-decoration:underline;text-underline-offset:3px;font-weight:600;min-height:32px}
.n7-guard{margin-top:12px;border-top:1px solid #d5e1e6;padding-top:10px;line-height:1.8}
.n7-ahead table{width:100%;border-collapse:collapse;text-align:right;table-layout:fixed}
.n7-ahead :is(td,th){padding:2px 8px;border-bottom:1px solid var(--rule);overflow-wrap:anywhere}
.n7-ahead th:first-child{text-align:left}
.n7-ahead th:nth-child(3){width:34%}
.n7-ahead th:last-child{width:16%}
.n7-ahead tr.example{background:#ffedb4;color:var(--ink)}
.n7-ahead table button{min-height:29px;color:#005f59;text-underline-offset:3px;text-decoration:underline;text-align:left}
@media(hover:hover){.n7-totals button:hover,.n7-ahead tbody tr:not(.example):hover{background:#dceceb}}
@container(max-width:880px){
  .n7-ahead .n7-ahead-body{grid-template-columns:1fr;gap:14px}
  .n7 .n7-ahead .n7-totals{grid-template-columns:repeat(var(--cols),1fr);gap:3px}
  .n7-totals button{display:flex;flex-direction:column;justify-content:space-between;padding:6px 0;font-size:12px;gap:6px;min-width:0}
  .n7-totals i{width:100%;height:4px;background:linear-gradient(90deg,#7893a5 var(--size),transparent var(--size))}
  .n7-totals button[aria-pressed=true] i{background:linear-gradient(90deg,var(--ink) var(--size),transparent var(--size))}
  .n7 .n7-ahead{padding-inline:10px;font-size:12px}.n7-ahead h3{font-size:16px;text-wrap:balance}.n7-ahead :is(td,th){padding-inline:2px}
  .n7-ahead summary span{display:block;margin:3px 0 0;text-wrap:balance}
}
.n7 footer{margin:0 var(--gutter);border-top:1px solid var(--rule);padding:15px 0 21px}
/* 预留完整的图例高度，切换到压线人数为零的列时，矩阵位置仍保持不变。 */
@container(max-width:1250px){
  .n7 .n7-key{gap:10px}.n7 .n7-key strong{display:none}
  .n7 .n7-audit{gap:10px;font-size:12px}
}
@container(max-width:1170px){.n7 .n7-line time{display:none}}
@container (max-width:664px) or ((min-width:881px) and (max-width:1010px)){
  .n7 .n7-audit{width:100%;justify-content:space-between}
}
@container(max-width:1060px){
  .n7 .n7-body{grid-template-columns:minmax(0,1fr) 32%;gap:2cqw;--side:128px}
  .n7 .n7-board{gap:20px}.n7 .n7-tally{padding-left:20px}
  .n7 .n7-compare{min-width:219px;padding:12px}.n7 .n7-compare b{font-size:14px}
  .n7 .n7-choices button{padding:6px 8px}
  .n7 .n7-guide{gap:0;flex-direction:column;align-items:flex-start}
  .n7 .n7-head{gap:16px}.n7 .n7-tools{gap:10px}
  .n7 .n7-line{display:none}
  .n7 .n7-walk{font-size:13px}
  .n7 .n7-ticket{padding-inline:14px}.n7 .n7-trip:before{left:-23px}.n7 .n7-trip:after{right:-23px}
  .n7 aside{padding-left:2cqw}
  .n7 .n7-trip div{grid-template-columns:53px auto}
  .n7 .n7-delta{gap:6px;font-size:13px}
  .n7 .n7-tally [data-act=inspect],.n7 .n7-note{font-size:13px}
  .n7 .n7-choices button{font-size:12px}
}
@media(max-height:840px){
  @container(min-width:881px){
    .n7 .n7-head{min-height:60px;padding:10px 0}
    .n7 .n7-board{padding:14px 0 16px}
    .n7 .n7-body{--unit:27px;padding-top:16px}
    .n7 .n7-options{margin:5px 0 3px}
    .n7 .n7-bars{height:108px}
    .n7 .n7-flips{margin-bottom:10px}
    .n7 .n7-ticket{padding-block:12px}
    .n7 .n7-ticket h3{margin:4px 0 2px}
    .n7 .n7-trip{padding-top:9px}
    .n7 .n7-trip div{padding-bottom:8px}
    .n7 .n7-trip div:not(:last-child) small{padding-bottom:8px;margin-bottom:-8px}
    .n7 .n7-window{margin:7px 0 0}
  }
}
@container(max-width:880px){
  .n7 .n7-body{grid-template-columns:minmax(0,1fr);gap:22px}
  .n7 aside{display:grid;grid-template-columns:1fr 1fr;gap:20px;border:0;padding:0}
  .n7 .n7-head{gap:12px}
  .n7 .n7-brand{gap:10px}.n7 h1{font-size:19px}.n7 .n7-brand b{font-size:18px}
  .n7 .n7-tools{font-size:13px}.n7 .n7-walk{min-height:34px;padding:4px 7px}
  .n7 .n7-peek,.n7 [data-act=return]{display:block;width:100%;font-size:13px;padding:10px;background:#18384d;color:white;border-radius:5px}
  .n7 .n7-peek{position:sticky;top:0;z-index:3;margin:12px 0;padding-block:7px}
  .n7-peek small{font-size:12px;color:var(--yellow);margin-right:15px}
  .n7 .n7-body:has(aside :focus) .n7-peek{position:static}
  .n7-scroll.fits{overflow:visible}
  .n7-body:not(:has(aside :focus)) .fits :is(.n7-times,.n7-minute){position:sticky;top:var(--peek);align-self:stretch;z-index:2;background:white}
  .n7-names button{scroll-margin-top:calc(var(--peek) + 50px)}
  .n7 [data-act=return]{margin-top:10px}
  .n7 .n7-board{grid-template-columns:auto 1fr;gap:16px}
  .n7 .n7-compare{grid-column:span 2;display:flex;align-items:center;justify-content:space-between;gap:6px;padding:10px 14px}
  .n7 .n7-compare b{margin:0}.n7 .n7-compare svg{margin-left:6px}
}
@container(min-width:621px) and (max-width:770px){.n7 .n7-tools label span{display:none}.n7 .n7-tools select{margin-left:0}
  .n7 .n7-brand b{padding-inline:5px}.n7 h1{font-size:17px}.n7 .n7-brand{gap:6px}.n7 .n7-brand span{margin-left:-5px}}
@container(max-width:620px){
  .n7 .n7-head{gap:12px;justify-content:space-between;padding:13px 0}
  .n7 .n7-brand span{margin-left:-7px}
  .n7 .n7-tools{margin:0;font-size:13px;justify-content:space-between;width:100%}
  .n7 .n7-board{gap:12px;position:relative;padding:12px 0 14px;align-items:center}
  .n7 .n7-time{gap:8px}.n7 .n7-time button{width:32px;height:34px}
  .n7 .n7-time b{font-size:33px;letter-spacing:-1px}
  .n7 .n7-tally{display:contents}
  .n7 .n7-tally .n7-score{font-size:13px;text-align:right}
  .n7 .n7-score strong{display:block;font-size:13px}
  .n7 .n7-score strong:has(span){margin:0;font-size:12px}
  .n7 .n7-tally b{font-size:30px}.n7 .n7-delta{font-size:12px;gap:3px;justify-content:space-between}
  .n7 .n7-tally [data-act=inspect],.n7 .n7-note{grid-column:1/-1;text-align:center;font-size:13px;margin:0}
  .n7 .n7-caption{font-size:12px}
  .n7 .n7-compare{padding:8px;gap:3px;flex-wrap:wrap;justify-content:space-around}
  .n7 .n7-compare svg{margin-left:2px;width:12px}.n7 .n7-compare b,.n7 .n7-compare span{font-size:12px}
  .n7 .n7-body{--side:100px;--unit:34px;padding-top:18px}
  .n7 .n7-guide{flex-direction:row;align-items:center;width:100%;justify-content:space-between}
  .n7 .n7-headline{align-items:flex-start}.n7 .n7-choices{width:100%}
  .n7 .n7-choices button{flex:1;font-size:12px;line-height:19px;padding:4px}
  .n7 .n7-choices b{margin:0;display:block}
  .n7 .n7-key{font-size:12px;gap:5px;justify-content:space-between;width:100%}
  .n7 .n7-head{position:relative}.n7 .n7-tools [data-act=reset]{position:absolute;right:0;top:12px}
  .n7 .n7-audit{font-size:12px;width:100%;justify-content:space-between;gap:4px}

  .n7 .n7-times button small{font-size:11px}
  .n7 .n7-tools select{max-width:130px}
  .n7-peek small{display:block;margin:0 0 2px}
  .n7 .n7-key span{gap:3px}.n7 .n7-key b{font-size:12px}
  .n7 .n7-bars{height:116px}
  .n7 .n7-label,.n7 .n7-times button,.n7 .n7-names button{font-size:12px}
  .n7 .n7-values b{font-size:14px}
  .n7 .n7-names{padding-right:4px}.n7 .n7-names button{padding:0 3px}
  .n7 aside{grid-template-columns:1fr;gap:0}
}
@container(max-width:424px){
  .n7 .n7-compare{gap:1px;padding:6px 8px;justify-content:center;flex-direction:column}
  .n7 .n7-compare span{font-size:13px}.n7 .n7-compare b{font-size:14px}
}
@container(max-width:365px){
  .n7 h1{font-size:16px;letter-spacing:0}
  .n7 .n7-tally [data-act=inspect]{font-size:12px}
  .n7 .n7-brand b{font-size:15px;padding-inline:6px;gap:2px}
  .n7 .n7-brand{gap:7px}.n7 .n7-brand span{margin-left:-4px;padding:1px 3px}
  .n7 .n7-tools label span{display:none}.n7 .n7-tools select{font-size:13px;margin-left:0;max-width:137px}
  .n7 .n7-totals button{font-size:11px}
  .n7 .n7-body{--side:90px}
  .n7 .n7-time{gap:4px}.n7 .n7-time b{font-size:28px}
  .n7 .n7-board{column-gap:5px}.n7 .n7-tally b{font-size:26px}.n7 .n7-peek{font-size:12px;padding:6px 4px}
  .n7 .n7-names button{font-size:11px;padding:0 1px;gap:3px}
  .n7 .n7-choices{gap:5px}.n7 .n7-key{gap:3px}
  .n7 .n7-times button{font-size:11px;margin:2px 0}
  .n7 .n7-times button small{display:none}
  .n7 .n7-key i{width:15px;height:15px}
}
`;

const container = typeof document !== 'undefined' && document.getElementById('container');
export const demo = container ? mount(container) : undefined;
