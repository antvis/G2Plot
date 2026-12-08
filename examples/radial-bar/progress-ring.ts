/**
 * 背景轨道进度环
 * 用途：每个指标一条满量程的轨道，彩色弧段表示已完成量，适合看「用了多少 / 还剩多少」
 * 场景：资源占用（CPU/内存/磁盘/带宽）、目标完成率、SLA 达成情况
 * 关键要点：
 * - 用 type: 'view' 承载共享数据与坐标系，children 里叠两层 interval
 * - 底层 interval 的 y 取常量满量程（MAX），铺满整圈做成灰色轨道
 * - 上层 interval 的 y 取真实值，用 color 区分指标，style.radius 让端头圆润
 * - 两层共用 view 上的 scale.y.domainMax，保证圆心角在同一量纲下可比
 */
import { Chart } from '@antv/g2';

const MAX = 100;

const data = [
  { metric: 'CPU', usage: 72 },
  { metric: '内存', usage: 58 },
  { metric: '磁盘', usage: 41 },
  { metric: '带宽', usage: 83 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  data,
  coordinate: { type: 'radial', innerRadius: 0.2 },
  scale: { y: { domainMin: 0, domainMax: MAX } },
  axis: {
    x: { title: false, zIndex: 2 },
    y: { title: false, tickCount: 4, labelFormatter: (d: number) => (d === 0 ? '' : `${d}%`) },
  },
  legend: false,
  children: [
    {
      type: 'interval',
      encode: { x: 'metric', y: MAX },
      style: { fill: '#EDF1F7' },
      // 轨道只表示满量程，不应在悬停时提示 y: 100
      tooltip: false,
    },
    {
      type: 'interval',
      encode: { x: 'metric', y: 'usage', color: 'metric' },
      style: { radius: 6 },
      // 提示里绑定原始 usage，彩弧显示真实占用率
      tooltip: {
        title: 'metric',
        items: [{ field: 'usage', name: '使用率', valueFormatter: (v: number) => `${v}%` }],
      },
    },
  ],
});

chart.render();
