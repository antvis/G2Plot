/**
 * 环带数值标签
 * 用途：把数值直接标在环带上，省去悬浮查看，适合汇报与大屏
 * 场景：各环节任务量、各渠道订单量的对外汇报
 * 关键要点：
 * - labels 里 position: 'inside' 让文字落在环带弧段中部，'outside' 会跑到弧段末端之外
 * - 环带颜色较深，标签用白色加粗保证对比度
 * - tooltip 补充分类名与单位，避免标签文本过长
 */
import { Chart } from '@antv/g2';

const data = [
  { stage: '需求评审', tasks: 42 },
  { stage: '开发中', tasks: 68 },
  { stage: '联调', tasks: 35 },
  { stage: '测试', tasks: 51 },
  { stage: '已上线', tasks: 88 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'interval',
  data,
  encode: { x: 'stage', y: 'tasks', color: 'stage' },
  coordinate: { type: 'radial', innerRadius: 0.2 },
  scale: { y: { domainMin: 0, domainMax: 100 } },
  labels: [
    {
      text: 'tasks',
      position: 'inside',
      style: { fill: '#fff', fontSize: 12, fontWeight: 600 },
    },
  ],
  axis: {
    x: { title: false, zIndex: 2 },
    y: { title: false, tickCount: 4, labelFormatter: (d: number) => (d === 0 ? '' : d) },
  },
  tooltip: {
    title: 'stage',
    items: [{ channel: 'y', name: '任务数' }],
  },
  legend: false,
});

chart.render();
