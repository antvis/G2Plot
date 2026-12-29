/**
 * 自定义字段映射与中性弦色的弦图
 * 场景：部门间协作需求流转，原始字段为 from / to / count 而非默认的 source / target / value
 * 要点：
 * - 通过 encode: { source: 'from', target: 'to', value: 'count' } 映射非默认字段，无需改写原数组
 * - 在 G2 5.4.9 中，scale 仅传递给节点多边形而不传递给弦，且 encode.linkColor 不会覆盖默认按 source 着色的行为
 * - 若希望弦色保持克制中性并突出节点分组，可显式设置 style.linkFill 与 style.linkOpacity
 */
import { Chart } from '@antv/g2';

const records = [
  { from: '产品', to: '前端', count: 38 },
  { from: '产品', to: '后端', count: 44 },
  { from: '产品', to: '数据', count: 21 },
  { from: '前端', to: '后端', count: 29 },
  { from: '前端', to: '设计', count: 16 },
  { from: '后端', to: '数据', count: 31 },
  { from: '后端', to: '测试', count: 26 },
  { from: '数据', to: '产品', count: 18 },
  { from: '设计', to: '前端', count: 24 },
  { from: '测试', to: '后端', count: 19 },
  { from: '测试', to: '前端', count: 14 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'chord',
  data: { value: { links: records } },
  encode: {
    source: 'from',
    target: 'to',
    value: 'count',
  },
  layout: {
    nodeWidthRatio: 0.06,
    nodePaddingRatio: 0.08,
    sortBy: null,
  },
  scale: {
    color: {
      range: ['#1E40AF', '#0D9488', '#B45309', '#6D28D9', '#BE123C', '#334155'],
    },
  },
  style: {
    labelFontSize: 12,
    nodeStroke: '#FFFFFF',
    nodeLineWidth: 1,
    linkFill: '#94A3B8',
    linkOpacity: 0.45,
    linkStroke: '#64748B',
    linkLineWidth: 0.5,
  },
  tooltip: {
    nodeItems: [(d: { key: string; value: number }) => ({ name: d.key, value: `${d.value} 单` })],
    linkItems: [
      (d: { source: string; target: string; value: number }) => ({
        name: `${d.source} → ${d.target}`,
        value: `${d.value} 单`,
      }),
    ],
  },
  legend: false,
});

chart.render();
