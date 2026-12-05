/**
 * 带数据点的迷你折线图
 * 场景：在小型报表卡片中既展示趋势，也标出每天的实际观测值，并用虚线均值线做对比
 * 要点：type: 'view' + children 叠加 line、point 与 lineY 均值线，共享有序数据；
 * 组合 children 时 tooltip: false 要分别写到每个子 mark 上，写在 view 上不生效
 */
import { Chart } from '@antv/g2';

const data = [
  { day: 'Mon', checkIns: 36 },
  { day: 'Tue', checkIns: 42 },
  { day: 'Wed', checkIns: 38 },
  { day: 'Thu', checkIns: 55 },
  { day: 'Fri', checkIns: 49 },
  { day: 'Sat', checkIns: 64 },
  { day: 'Sun', checkIns: 70 },
];

const average = data.reduce((sum, item) => sum + item.checkIns, 0) / data.length;

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  data,
  axis: false,
  legend: false,
  children: [
    {
      type: 'line',
      encode: { x: 'day', y: 'checkIns' },
      tooltip: false,
      style: { stroke: '#5B8FF9', lineWidth: 2 },
    },
    {
      type: 'lineY',
      data: [average],
      tooltip: false,
      style: { stroke: '#F4664A', lineWidth: 1, lineDash: [4, 4] },
    },
    {
      type: 'point',
      encode: { x: 'day', y: 'checkIns', shape: 'point', size: 3 },
      tooltip: false,
      style: { fill: '#fff', stroke: '#5B8FF9', lineWidth: 1.5 },
    },
  ],
});

chart.render();
