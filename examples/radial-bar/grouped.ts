/**
 * 分组玉珏图
 * 用途：同一个分类下对比多个系列，每个系列的环带沿半径方向并排
 * 场景：一周各天的订单量按「新客 / 老客」拆分对比、各区域按「线上 / 线下」对比
 * 关键要点：
 * - transform: [{ type: 'dodgeX' }] 让系列沿 x（半径方向）并排，每个分类裂成多条细环带
 * - color 映射系列字段，图例用于区分子环带；scale.color.range 固定两个系列的颜色，避免相邻色系难以区分
 * - 分组后环带会变细，分类数建议不超过 5～6 个，否则环带难以分辨
 */
import { Chart } from '@antv/g2';

const data = [
  { day: '周一', segment: '新客', orders: 320 },
  { day: '周一', segment: '老客', orders: 480 },
  { day: '周二', segment: '新客', orders: 260 },
  { day: '周二', segment: '老客', orders: 520 },
  { day: '周三', segment: '新客', orders: 410 },
  { day: '周三', segment: '老客', orders: 390 },
  { day: '周四', segment: '新客', orders: 280 },
  { day: '周四', segment: '老客', orders: 460 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'interval',
  data,
  encode: { x: 'day', y: 'orders', color: 'segment' },
  transform: [{ type: 'dodgeX' }],
  coordinate: { type: 'radial', innerRadius: 0.15 },
  scale: {
    x: { padding: 0.12 },
    y: { domainMin: 0, domainMax: 600 },
    color: { range: ['#5B8FF9', '#F6BD16'] },
  },
  axis: {
    x: { title: false, zIndex: 2 },
    y: { title: false, tickCount: 4, labelFormatter: (d: number) => (d === 0 ? '' : d) },
  },
  legend: { color: { position: 'bottom', layout: { justifyContent: 'center' } } },
});

chart.render();
