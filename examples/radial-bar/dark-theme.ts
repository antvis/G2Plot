/**
 * 暗色主题玉珏图
 * 用途：在深色画布上展示玉珏图，让坐标轴、标签、标题自动适配暗色
 * 场景：监控大屏、夜间模式后台
 * 关键要点：
 * - 暗色要同时设置两处：theme 走 'classicDark' 让文字与网格适配，view 层 style.viewFill 提供深色画布
 * - 只设 theme 时图表仍画在白底上
 * - 坐标轴标签颜色需要单独给浅色，否则在深色背景上对比度不足
 */
import { Chart } from '@antv/g2';

const data = [
  { service: '网关', qps: 8600 },
  { service: '订单', qps: 6400 },
  { service: '库存', qps: 4200 },
  { service: '用户', qps: 3800 },
  { service: '支付', qps: 2600 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  theme: 'classicDark',
  style: { viewFill: '#0f172a' },
  coordinate: { type: 'radial', innerRadius: 0.25 },
  scale: { y: { domainMin: 0, domainMax: 10000 } },
  legend: false,
  children: [
    {
      type: 'interval',
      data,
      encode: { x: 'service', y: 'qps', color: 'service' },
      style: { radius: 4 },
      axis: {
        x: {
          title: false,
          zIndex: 2,
          label: { style: { fill: '#e2e8f0' } },
        },
        y: {
          title: false,
          tickCount: 4,
          labelFormatter: (d: number) => (d === 0 ? '' : d),
          label: { style: { fill: '#94a3b8' } },
          grid: { stroke: 'rgba(148, 163, 184, 0.18)' },
        },
      },
    },
  ],
});

chart.render();
