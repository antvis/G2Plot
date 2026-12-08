import { Chart } from '@antv/g2';

/**
 * 极坐标小提琴图
 * 场景：环形排布下对比多个类别的分布轮廓，适合大屏或需要环形构图的看板
 * 要点：
 * - 在 view 上设 coordinate: { type: 'polar' }，density 与 boxplot 两层会一起映射到极坐标
 * - color 与 x 使用同一字段时图例是重复信息，可设 legend: false
 * - kde 的 groupBy 仍按类别分组，极坐标不改变密度的计算方式
 */
const samples = [
  {
    region: '华东',
    values: [120, 126, 132, 139, 145, 152, 158, 165, 172, 180, 188, 196, 205, 215, 226, 240, 258, 280],
  },
  {
    region: '华北',
    values: [96, 100, 105, 110, 116, 122, 128, 135, 142, 150, 158, 168, 180, 192, 206, 222, 240, 262],
  },
  {
    region: '华南',
    values: [135, 141, 148, 154, 161, 168, 175, 182, 190, 198, 207, 216, 226, 237, 249, 262, 278, 296],
  },
];

const data = samples.flatMap(({ region, values }) =>
  values.map((orderValue) => ({ region, orderValue })),
);

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  data,
  coordinate: { type: 'polar' },
  children: [
    {
      type: 'density',
      data: {
        transform: [
          {
            type: 'kde',
            field: 'orderValue',
            groupBy: ['region'],
            size: 30,
            as: ['orderValue', 'density'],
          },
        ],
      },
      encode: { x: 'region', y: 'orderValue', color: 'region', size: 'density' },
      style: { fillOpacity: 0.35 },
      tooltip: false,
    },
    {
      type: 'boxplot',
      encode: { x: 'region', y: 'orderValue', color: 'region', shape: 'violin' },
      style: { opacity: 0.6, strokeOpacity: 0.6, point: false },
    },
  ],
  scale: { color: { range: ['#5B8FF9', '#5AD8A6', '#F6BD16'] } },
  legend: false,
  axis: { y: { title: '订单金额（元）' } },
});

chart.render();