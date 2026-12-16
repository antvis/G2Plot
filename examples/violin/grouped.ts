/**
 * 分组小提琴图
 * 场景：同一类别下多个系列（地区、渠道、机型）的分布并排对比
 * 要点：
 * - density 与 boxplot 两层都要同时写 color 与 series，只写 color 时小提琴会重叠
 * - kde 的 groupBy 必须包含 x 字段与系列字段（如 ['month', 'region']），否则密度会跨组混算
 * - legend.color.position 把图例放到顶部，给 x 轴留出空间
 * - 复合 mark 的 tooltip 用 boxTitle / boxItems 前缀键：boxTitle 同时显示月份与地区，boxItems 输出带单位的五数摘要
 * - 本示例 style.point: false 使须为原始极值，y / y4 才可命名为最小值 / 最大值；保留离群点时它们是 1.5×IQR 的下须 / 上须
 */
import { Chart } from '@antv/g2';

const samples = [
  {
    month: '1月',
    region: '华东',
    values: [118, 126, 135, 142, 150, 158, 165, 172, 180, 190, 205, 220, 238, 255, 275],
  },
  {
    month: '1月',
    region: '华北',
    values: [92, 98, 105, 110, 116, 122, 128, 135, 142, 150, 160, 172, 186, 200, 220],
  },
  {
    month: '2月',
    region: '华东',
    values: [135, 142, 150, 158, 168, 176, 185, 194, 205, 215, 228, 242, 258, 276, 298],
  },
  {
    month: '2月',
    region: '华北',
    values: [100, 106, 112, 118, 125, 132, 140, 148, 156, 165, 175, 188, 202, 218, 240],
  },
];

// 长表：每行一个订单的金额观测值
const data = samples.flatMap(({ month, region, values }) =>
  values.map((orderValue) => ({ month, region, orderValue })),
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
            field: 'orderValue',
            groupBy: ['month', 'region'],
            size: 30,
            as: ['orderValue', 'density'],
          },
        ],
      },
      encode: {
        x: 'month',
        y: 'orderValue',
        series: 'region',
        color: 'region',
        size: 'density',
      },
      style: { fillOpacity: 0.35 },
      tooltip: false,
    },
    {
      type: 'boxplot',
      encode: {
        x: 'month',
        y: 'orderValue',
        series: 'region',
        color: 'region',
        shape: 'violin',
      },
      style: { opacity: 0.6, strokeOpacity: 0.6, point: false },
      tooltip: {
        boxTitle: (d: { month: string; region: string }) => `${d.month} · ${d.region}`,
        boxItems: [
          { channel: 'y', name: '最小值', valueFormatter: (v: number) => `${v} 元` },
          { channel: 'y1', name: 'Q1', valueFormatter: (v: number) => `${v} 元` },
          { channel: 'y2', name: '中位数', valueFormatter: (v: number) => `${v} 元` },
          { channel: 'y3', name: 'Q3', valueFormatter: (v: number) => `${v} 元` },
          { channel: 'y4', name: '最大值', valueFormatter: (v: number) => `${v} 元` },
        ],
      },
    },
  ],
  scale: { color: { range: ['#5B8FF9', '#5AD8A6'] } },
  legend: { color: { position: 'top' } },
  axis: {
    x: { title: '月份' },
    y: { title: '订单金额（元）' },
  },
});

chart.render();