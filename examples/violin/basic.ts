import { Chart } from '@antv/g2';

/**
 * 基础小提琴图
 * 场景：一个类别字段下每个类别有多个观测值，需要同时看分布轮廓与五数概括（如各服务响应耗时）
 * 要点：
 * - G2 v5 没有 type: 'violin'：用 type: 'view' 组合 density（KDE 密度轮廓）与 boxplot（shape: 'violin'）两层
 * - kde 必须写在 density 子层的 data.transform 中，encode 引用 KDE 的输出字段名（本案例用 as 命名为 density）
 * - density 子层设 tooltip: false，避免与 boxplot 子层的提示重复
 */
const samples = [
  {
    service: '订单服务',
    values: [118, 126, 132, 138, 145, 150, 154, 160, 165, 170, 176, 182, 188, 195, 204, 214, 226, 240, 258, 286],
  },
  {
    service: '支付服务',
    values: [88, 94, 98, 102, 106, 109, 112, 115, 118, 121, 125, 129, 134, 139, 145, 152, 162, 175, 192, 218],
  },
  {
    service: '搜索服务',
    values: [58, 62, 66, 69, 72, 74, 76, 78, 80, 83, 86, 89, 92, 96, 101, 107, 114, 123, 134, 150],
  },
  {
    service: '推荐服务',
    values: [148, 156, 163, 170, 176, 182, 188, 193, 198, 203, 208, 214, 220, 227, 235, 244, 255, 268, 288, 318],
  },
];

// 长表：每行一个观测值，x 为类别、y 为原始数值
const data = samples.flatMap(({ service, values }) =>
  values.map((latencyMs) => ({ service, latencyMs })),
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
      // 第一层：KDE 核密度估计生成小提琴的密度轮廓
      type: 'density',
      data: {
        transform: [
          {
            type: 'kde',
            field: 'latencyMs',
            groupBy: ['service'],
            size: 30,
            as: ['latencyMs', 'density'],
          },
        ],
      },
      encode: { x: 'service', y: 'latencyMs', size: 'density' },
      style: { fillOpacity: 0.35 },
      tooltip: false,
    },
    {
      // 第二层：violin 形状的箱线骨架，给出中位数与四分位
      type: 'boxplot',
      encode: { x: 'service', y: 'latencyMs', shape: 'violin' },
      style: { opacity: 0.6, strokeOpacity: 0.6, point: false },
    },
  ],
  axis: {
    x: { title: '服务' },
    y: { title: '响应耗时（ms）' },
  },
});

chart.render();