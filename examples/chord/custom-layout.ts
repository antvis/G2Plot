/**
 * 自定义节点顺序、弧宽间距与排序的弦图
 * 场景：展示 App 五个核心页面之间的跳转次数（允许回跳，如详情页返回搜索页）
 * 要点：
 * - 通过 layout.nodeWidthRatio 和 layout.nodePaddingRatio 调整圆弧厚度与节点间隔
 * - layout.sortBy 支持 'id' | 'weight' | 'frequency' | null 或自定义比较函数；固定顺序时传 nodes 且设 sortBy: null
 * - 节点样式用 node 前缀（如 nodeStroke），标签样式用 label 前缀（如 labelFontWeight）
 */
import { Chart } from '@antv/g2';

const nodes = [
  { key: '首页' },
  { key: '搜索' },
  { key: '详情' },
  { key: '购物车' },
  { key: '下单' },
];

const links = [
  { source: '首页', target: '搜索', value: 120 },
  { source: '首页', target: '详情', value: 85 },
  { source: '搜索', target: '详情', value: 140 },
  { source: '搜索', target: '首页', value: 32 },
  { source: '详情', target: '搜索', value: 48 },
  { source: '详情', target: '购物车', value: 92 },
  { source: '详情', target: '下单', value: 36 },
  { source: '购物车', target: '详情', value: 25 },
  { source: '购物车', target: '下单', value: 68 },
  { source: '下单', target: '首页', value: 22 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'chord',
  data: { value: { nodes, links } },
  layout: {
    nodeWidthRatio: 0.08,
    nodePaddingRatio: 0.06,
    sortBy: 'weight',
  },
  scale: {
    color: {
      range: ['#1D4ED8', '#0284C7', '#0F766E', '#D97706', '#BE123C'],
    },
  },
  style: {
    labelFontSize: 12,
    labelFontWeight: 'bold',
    nodeStroke: '#FFFFFF',
    nodeLineWidth: 1.5,
    linkOpacity: 0.5,
    linkLineWidth: 0.5,
  },
  tooltip: {
    nodeItems: [(d: { key: string; value: number }) => ({ name: d.key, value: `${d.value} 次` })],
    linkItems: [
      (d: { source: string; target: string; value: number }) => ({
        name: `${d.source} → ${d.target}`,
        value: `${d.value} 次`,
      }),
    ],
  },
  legend: false,
});

chart.render();
