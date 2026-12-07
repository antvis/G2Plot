/**
 * 堆叠玉珏图
 * 用途：同一条环带由多个系列首尾相接拼成，环带总圆心角表示合计，分段表示构成
 * 场景：各产品线的订单总量按「自然流量 / 付费流量」拆分、各区域营收按业务线拆分
 * 关键要点：
 * - transform: [{ type: 'stackY' }] 让系列沿 y（角度方向）累加，拼成一条完整环带
 * - 堆叠的总量决定环带圆心角，分类之间的比较是「合计值」的比较
 * - 数值轴留 10% 余量，避免环带首尾相接、分类标签压在自己的弧段上
 * - 不需要直接对比总量时，改看占比用 pie，分组对比用 dodgeX
 */
import { Chart } from '@antv/g2';

const data = [
  { product: '手机', channel: '自然流量', orders: 420 },
  { product: '手机', channel: '付费流量', orders: 260 },
  { product: '笔记本', channel: '自然流量', orders: 310 },
  { product: '笔记本', channel: '付费流量', orders: 180 },
  { product: '平板', channel: '自然流量', orders: 190 },
  { product: '平板', channel: '付费流量', orders: 240 },
  { product: '配件', channel: '自然流量', orders: 150 },
  { product: '配件', channel: '付费流量', orders: 90 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'interval',
  data,
  encode: { x: 'product', y: 'orders', color: 'channel' },
  transform: [{ type: 'stackY' }],
  coordinate: { type: 'radial', innerRadius: 0.15 },
  scale: {
    y: { domainMin: 0, domainMax: 800 },
    color: { range: ['#5B8FF9', '#F6BD16'] },
  },
  axis: {
    x: { title: false, zIndex: 2 },
    y: { title: false, tickCount: 4, labelFormatter: (d: number) => (d === 0 ? '' : d) },
  },
  legend: { color: { position: 'bottom', layout: { justifyContent: 'center' } } },
});

chart.render();
