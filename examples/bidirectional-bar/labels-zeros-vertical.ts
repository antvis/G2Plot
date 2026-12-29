/**
 * 值班响应时长对比（上下镜像）：与 labels-zeros.ts 同一套边界数据的纵向形态
 * 移除 transpose 后类别走横轴，白班向下、晚班向上，共用同一零基线与对称域
 * 数值标签绑定原始非负字段，边界值偏移从横向改为纵向：缺测纵向让位、零值向所属侧偏移
 */
import { Chart } from '@antv/g2';

const incidents: { category: string; day: number | null; night: number }[] = [
  { category: 'Network', day: 55, night: 38 },
  { category: 'Database', day: 0, night: 46 },
  { category: 'Compute', day: null, night: 29 },
  { category: 'Storage', day: 0, night: 0 },
  { category: 'Access', day: 21, night: 34 },
];

const data = incidents.flatMap(({ category, day, night }) => [
  // 缺测侧业务值保持 null 不补零，布局字段占位 0 使条长为零（视觉不画），missing 标记供样式与标签区分
  { category, shift: 'Day shift', count: day, signedCount: day === null ? 0 : -day, missing: day === null },
  { category, shift: 'Night shift', count: night, signedCount: night, missing: false },
]);
// 对称域按两侧最大值计算：只取单侧会让另一侧长条超出绘图区；两侧全零时兜底 [-10, 10]
const maxCount = Math.max(...incidents.map(({ day, night }) => Math.max(day ?? 0, night)));
const limit = Math.max(10, Math.ceil(maxCount / 10) * 10);

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'interval',
  // 不加 transpose：类别走横轴，负值向下、正值向上，形成上下镜像形态
  data,
  encode: { x: 'category', y: 'signedCount', color: 'shift' },
  style: { fillOpacity: (d: { missing: boolean }) => (d.missing ? 0 : 1) },
  labels: [
    {
      // 条形数值标签：绑定原始非负值字段，上下两侧同规则显示；缺测注明 No data
      text: (d: { count: number | null }) => (d.count == null ? 'No data' : String(d.count)),
      position: 'inside',
      // 有值且条长非零时白字压色底；零值与缺测落在零位白底，改用灰字保证可读
      style: {
        fontSize: 11,
        fill: (d: { missing: boolean; count: number | null }) => (d.missing || d.count === 0 ? '#6B7280' : '#fff'),
        // 缺测与零值落在零位白底：纵向版本改用 dy——缺测向下让位避开零线，零值向所属侧纵向偏移避免跨轴
        dy: (d: { missing: boolean; count: number | null; shift: string }) =>
          d.missing ? 28 : d.count === 0 ? (d.shift === 'Day shift' ? 10 : -10) : 0,
      },
    },
  ],
  scale: {
    x: { domain: incidents.map((d) => d.category), padding: 0.3 },
    y: { type: 'linear', domain: [-limit, limit], nice: false, tickCount: 5 },
    color: { domain: ['Day shift', 'Night shift'], range: ['#2563EB', '#B45309'] },
  },
  axis: {
    x: { title: false },
    y: { title: 'Response time (min)', labelFormatter: (value: number | string) => String(Math.abs(Number(value))) },
  },
  tooltip: {
    title: 'category',
    items: [
      { field: 'count', name: 'Minutes', valueFormatter: (v: number | null) => (v == null ? 'No data' : String(v)) },
      { field: 'shift', name: 'Shift' },
    ],
  },
});

chart.render();
