/**
 * 品牌样式定制
 * 场景：品牌看板中展示多款机型的会话时长分布，需要统一配色、标题与透明度
 * 要点：
 * - scale.color.range 同时作用于 density 与 boxplot 两层，保证轮廓与骨架同色
 * - 标题 title 支持字符串；需要副标题与对齐时用对象 { title, subtitle, align }
 * - density 层用 style.fillOpacity 淡化轮廓，boxplot 层用 opacity / strokeOpacity 调节骨架
 */
import { Chart } from '@antv/g2';

const samples = [
  {
    model: 'iPhone 15 Pro',
    values: [8, 11, 13, 15, 17, 19, 21, 23, 25, 28, 31, 34, 37, 41, 45, 50, 56, 63],
  },
  {
    model: 'Mate 60 Pro',
    values: [10, 13, 15, 18, 20, 22, 25, 28, 30, 33, 36, 40, 44, 49, 55, 62, 70, 80],
  },
  {
    model: 'Pixel 8',
    values: [6, 9, 11, 13, 15, 17, 19, 21, 24, 27, 30, 33, 37, 41, 46, 52, 59, 68],
  },
];

const data = samples.flatMap(({ model, values }) =>
  values.map((sessionMinutes) => ({ model, sessionMinutes })),
);

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  data,
  children: [
    {
      type: 'density',
      data: {
        transform: [
          {
            type: 'kde',
            field: 'sessionMinutes',
            groupBy: ['model'],
            size: 30,
            as: ['sessionMinutes', 'density'],
          },
        ],
      },
      encode: {
        x: 'model',
        y: 'sessionMinutes',
        color: 'model',
        size: 'density',
      },
      style: { fillOpacity: 0.4 },
      tooltip: false,
    },
    {
      type: 'boxplot',
      encode: { x: 'model', y: 'sessionMinutes', color: 'model', shape: 'violin' },
      style: { opacity: 0.7, strokeOpacity: 0.5, point: false },
    },
  ],
  scale: { color: { range: ['#FF6B35', '#1D39C4', '#5AD8A6'] } },
  legend: false,
  title: {
    title: '三款旗舰机的单次会话时长分布',
    subtitle: '单位：分钟',
    align: 'left',
  },
  axis: {
    x: { title: '机型' },
    y: { title: '会话时长（分钟）' },
  },
});

chart.render();