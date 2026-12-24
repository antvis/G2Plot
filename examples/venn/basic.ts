/**
 * 基础韦恩图（两集合）
 * 场景：比较「内容推荐」与「社交分享」两个渠道的用户规模及双渠道重叠用户
 * 要点：
 * - G2 v5 使用 type: 'path' 配合 data.transform: [{ type: 'venn' }] 绘制韦恩图
 * - 数据字段为 sets（集合名数组）、size（集合或交集大小）、label（可选标签）
 * - encode 必须使用 d: 'path' 与 color: 'key'，不能使用 x / y 编码
 * - 仅给单集合区域显示内部标签，交集名称放在图例和 tooltip 中，避免标签挤在一起
 */
import { Chart } from '@antv/g2';

const data = [
  { sets: ['内容推荐'], size: 1200, label: '内容推荐' },
  { sets: ['社交分享'], size: 800, label: '社交分享' },
  { sets: ['内容推荐', '社交分享'], size: 300, label: '双渠道用户' },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'path',
  data: {
    type: 'inline',
    value: data,
    transform: [{ type: 'venn' }],
  },
  encode: {
    d: 'path',
    color: 'key',
  },
  scale: {
    color: {
      range: ['#5B8FF9', '#5AD8A6', '#F6BD16'],
    },
  },
  labels: [
    {
      position: 'inside',
      text: (d: { sets: string[]; label?: string }) =>
        d.sets.length === 1 ? d.label ?? '' : '',
      fontSize: 12,
      fill: '#1d1d1d',
    },
  ],
  style: {
    opacity: (d: { sets: string[] }) => (d.sets.length > 1 ? 0.45 : 0.75),
    lineWidth: 1,
    stroke: '#ffffff',
  },
  tooltip: {
    title: (d: { label?: string }) => d.label || '集合',
    items: [{ field: 'size', name: '用户数' }],
  },
});

chart.render();
