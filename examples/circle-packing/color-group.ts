/**
 * 颜色分组圆包裹图
 * 用途：用颜色区分不同产品类别，并展示各类别下产品的销售规模。
 * 适用场景：多层产品结构、业务分类等需要同时看层级和分组的场景。
 * 关键要点：使用单根 children 树，仅叶子填写 value；根圆用浅灰、类目圆用浅色、产品圆用同色系实色，配合 layout.padding 和叶子标签保证层级可辨识。
 */

import { Chart } from '@antv/g2';

type PackNode = {
  depth: number;
  height: number;
  data: { name: string; category: string };
};

const tree = {
  name: '全部产品',
  category: 'total',
  children: [
    {
      name: '电子产品',
      category: 'tech',
      children: [
        { name: '手机', value: 40, category: 'tech' },
        { name: '电脑', value: 60, category: 'tech' },
      ],
    },
    {
      name: '服装',
      category: 'fashion',
      children: [
        { name: '衬衫', value: 30, category: 'fashion' },
        { name: '裤子', value: 50, category: 'fashion' },
      ],
    },
  ],
};

const CATEGORY_COLORS: Record<string, { tint: string; solid: string; text: string }> = {
  tech: { tint: '#DCE8FC', solid: '#5B8FF9', text: '#FFFFFF' },
  fashion: { tint: '#D7F5EA', solid: '#5AD8A6', text: '#1F2937' },
};

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'pack',
  data: { type: 'inline', value: tree },
  encode: {
    value: 'value',
    color: (d: PackNode) => d.data.category,
  },
  layout: { padding: 8 },
  scale: {
    color: { domain: ['total', 'tech', 'fashion'], range: ['#F3F4F6', '#5B8FF9', '#5AD8A6'] },
  },
  style: {
    fill: (d: PackNode) => {
      if (d.depth === 0) return '#F3F4F6';
      const palette = CATEGORY_COLORS[d.data.category];
      if (!palette) return '#F3F4F6';
      return d.height === 0 ? palette.solid : palette.tint;
    },
    stroke: (d: PackNode) => (d.depth === 0 ? '#D1D5DB' : '#FFFFFF'),
    lineWidth: 1,
  },
  labels: [
    {
      text: (d: PackNode) => (d.height === 0 ? d.data.name : ''),
      position: 'inside',
      style: {
        fontSize: 12,
        fill: (d: PackNode) => CATEGORY_COLORS[d.data.category]?.text ?? '#1F2937',
      },
    },
  ],
});

chart.render();