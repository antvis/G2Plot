/**
 * 圆角环带玉珏图
 * 用途：用圆角端头和更宽的中心孔提升环带的精致度与可读性
 * 场景：运营大屏的核心指标分布、SaaS 后台的资源占用概览
 * 关键要点：
 * - style.radius 同时作用于弧段两端；也可用 radiusTopLeft / radiusTopRight 只圆外端
 * - innerRadius 取 0.3 以上留出中心区域，环带不至于挤成一团
 * - 环带变宽后仍要保持角向留白，scale.y.domainMax 建议比最大值高 10% 左右
 */
import { Chart } from '@antv/g2';

const data = [
  { resource: '计算', usage: 72 },
  { resource: '存储', usage: 58 },
  { resource: '网络', usage: 41 },
  { resource: '数据库', usage: 83 },
  { resource: '缓存', usage: 36 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'interval',
  data,
  encode: { x: 'resource', y: 'usage', color: 'resource' },
  coordinate: { type: 'radial', innerRadius: 0.35, outerRadius: 0.95 },
  scale: { y: { domainMin: 0, domainMax: 100 } },
  style: { radius: 8 },
  axis: {
    x: { title: false, zIndex: 2 },
    y: { title: false, tickCount: 4, labelFormatter: (d: number) => (d === 0 ? '' : `${d}%`) },
  },
  legend: false,
});

chart.render();
