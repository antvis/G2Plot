/**
 * 同坐标系多标记混合图（柱 + 线 + 点 + 目标线）
 * 场景：展示 6 个月的实际销售额、预测销售额与月度达标线（单位统一为万元，共享同一 y 轴）
 * 要点：
 * - G2 v5 没有 type: 'mix'，同坐标系叠加多种 mark 统一使用 type: 'view' + children
 * - 同单位同量级系列共享同一个 y 轴并显式设置 domainMin: 0，避免误加 independent: true 破坏对比
 * - lineY 作为水平目标参考线，与 interval / line / point 共享坐标比例尺
 */
import { Chart } from '@antv/g2';

const data = [
  { month: '1月', actual: 185, forecast: 175 },
  { month: '2月', actual: 162, forecast: 170 },
  { month: '3月', actual: 228, forecast: 210 },
  { month: '4月', actual: 245, forecast: 240 },
  { month: '5月', actual: 218, forecast: 230 },
  { month: '6月', actual: 276, forecast: 255 },
];

const target = 220;

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  data,
  scale: {
    y: { domainMin: 0, nice: true },
  },
  axis: {
    x: { title: '月份' },
    y: { title: '销售额（万元）' },
  },
  children: [
    {
      type: 'interval',
      encode: { x: 'month', y: 'actual', color: () => '实际销售额' },
      scale: {
        color: {
          domain: ['实际销售额', '预测销售额'],
          range: ['#3B82F6', '#F59E0B'],
        },
      },
      style: { radiusTopLeft: 4, radiusTopRight: 4, fillOpacity: 0.85 },
      tooltip: {
        items: [{ field: 'actual', name: '实际销售额', valueFormatter: (v: number) => `${v} 万元` }],
      },
    },
    {
      type: 'line',
      encode: { x: 'month', y: 'forecast', color: () => '预测销售额' },
      style: { lineWidth: 2.5 },
      tooltip: {
        items: [{ field: 'forecast', name: '预测销售额', valueFormatter: (v: number) => `${v} 万元` }],
      },
    },
    {
      type: 'point',
      encode: { x: 'month', y: 'forecast', color: () => '预测销售额' },
      style: { r: 4, stroke: '#FFFFFF', lineWidth: 1.5 },
      tooltip: false,
    },
    {
      type: 'lineY',
      data: [target],
      style: {
        stroke: '#DC2626',
        lineWidth: 1.5,
        lineDash: [6, 4],
      },
      labels: [
        {
          text: `达标线 ${target} 万元`,
          position: 'left',
          textAlign: 'start',
          dx: 4,
          dy: -8,
          fill: '#DC2626',
          fontSize: 12,
        },
      ],
      tooltip: false,
    },
  ],
});

chart.render();
