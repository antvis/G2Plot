/**
 * 置信区间带 + 中位折线 + SLA 阈值线混合图
 * 场景：监控接口一周的 P25–P75 响应耗时区间、P50 中位值以及 200 ms 的 SLA 红线
 * 要点：
 * - area 的 encode.y 传数组 ['p25', 'p75'] 绘制上下界区间带，先于 line 声明避免遮挡折线
 * - line 叠加中位值走势，lineY 标注固定 SLA 阈值
 * - 所有子 mark 共享同一 y 轴域，确保区间、中位线与红线可直接读数比较
 */
import { Chart } from '@antv/g2';

const data = [
  { day: '周一', p25: 92, p50: 124, p75: 168 },
  { day: '周二', p25: 88, p50: 118, p75: 156 },
  { day: '周三', p25: 105, p50: 142, p75: 189 },
  { day: '周四', p25: 112, p50: 158, p75: 214 },
  { day: '周五', p25: 126, p50: 174, p75: 232 },
  { day: '周六', p25: 76, p50: 102, p75: 138 },
  { day: '周日', p25: 72, p50: 96, p75: 130 },
];

const slaMs = 200;

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  data,
  scale: {
    y: { domain: [0, 260], nice: false },
  },
  axis: {
    x: { title: '日期' },
    y: { title: '响应耗时（ms）' },
  },
  children: [
    {
      type: 'area',
      encode: { x: 'day', y: ['p25', 'p75'] },
      style: { fill: '#93C5FD', fillOpacity: 0.45 },
      tooltip: {
        items: [
          { field: 'p25', name: 'P25', valueFormatter: (v: number) => `${v} ms` },
          { field: 'p75', name: 'P75', valueFormatter: (v: number) => `${v} ms` },
        ],
      },
    },
    {
      type: 'line',
      encode: { x: 'day', y: 'p50' },
      style: { stroke: '#1D4ED8', lineWidth: 2.5 },
      tooltip: {
        items: [{ field: 'p50', name: 'P50 中位值', valueFormatter: (v: number) => `${v} ms` }],
      },
    },
    {
      type: 'point',
      encode: { x: 'day', y: 'p50' },
      style: { fill: '#1D4ED8', r: 4, stroke: '#FFFFFF', lineWidth: 1.5 },
      tooltip: false,
    },
    {
      type: 'lineY',
      data: [slaMs],
      style: { stroke: '#DC2626', lineWidth: 1.5, lineDash: [5, 4] },
      labels: [
        {
          text: `SLA ${slaMs} ms`,
          position: 'right',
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
