import { Chart } from '@antv/g2';

/**
 * 水平小提琴图
 * 场景：类别名称较长时，把类别放到 y 轴更易读（如各类前端性能指标的耗时分布）
 * 要点：
 * - 保持 encode.x 为类别、encode.y 为数值，仅通过 coordinate.transform 的 transpose 转置，不要交换字段
 * - density 与 boxplot 两层共用同一坐标，转置后密度轮廓同样沿数值方向展开
 */
const samples = [
  {
    metric: '移动端首屏渲染',
    values: [820, 860, 900, 940, 980, 1020, 1060, 1100, 1150, 1200, 1260, 1320, 1390, 1470, 1560, 1660, 1790, 1950],
  },
  {
    metric: '桌面端首屏渲染',
    values: [420, 445, 468, 490, 512, 535, 558, 580, 605, 630, 658, 688, 720, 756, 795, 840, 892, 950],
  },
  {
    metric: '商品详情接口',
    values: [95, 102, 108, 114, 120, 126, 132, 138, 145, 152, 160, 168, 177, 187, 198, 210, 224, 240],
  },
  {
    metric: '购物车结算接口',
    values: [150, 158, 165, 172, 180, 188, 196, 204, 212, 220, 229, 238, 248, 259, 271, 284, 298, 315],
  },
];

const data = samples.flatMap(({ metric, values }) =>
  values.map((latencyMs) => ({ metric, latencyMs })),
);

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  data,
  coordinate: { transform: [{ type: 'transpose' }] },
  children: [
    {
      type: 'density',
      data: {
        transform: [
          {
            type: 'kde',
            field: 'latencyMs',
            groupBy: ['metric'],
            size: 30,
            as: ['latencyMs', 'density'],
          },
        ],
      },
      encode: { x: 'metric', y: 'latencyMs', size: 'density' },
      style: { fillOpacity: 0.35 },
      tooltip: false,
    },
    {
      type: 'boxplot',
      encode: { x: 'metric', y: 'latencyMs', shape: 'violin' },
      style: { opacity: 0.6, strokeOpacity: 0.6, point: false },
    },
  ],
  // 转置只改变视觉方向，轴配置仍跟随 encode 通道：数值轴是 y 通道
  axis: {
    x: { title: '指标' },
    y: { title: '耗时（ms）' },
  },
});

chart.render();