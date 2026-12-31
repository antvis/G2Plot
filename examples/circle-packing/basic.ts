/**
 * 多层级圆包裹图
 * 用途：展示公司、部门与小组之间的包含关系和面积占比。
 * 适用场景：组织结构、目录树等多层级数据。
 * 关键要点：单根 children 树；仅叶子填写 value，父节点由 pack 汇总；父圆用浅底细描边、叶圆用较深填充；labels 用 12px 深色文字显示叶子名称和数值；layout.padding 设置圆间距。
 */

import { Chart } from '@antv/g2';

type PackNode = {
  height: number;
  depth: number;
  value: number;
  data: { name: string };
};

const tree = {
  name: '公司总部',
  children: [
    {
      name: '市场部',
      children: [
        { name: '华东组', value: 15 },
        { name: '华南组', value: 25 },
      ],
    },
    {
      name: '品牌部',
      children: [{ name: '品牌组', value: 20 }],
    },
    {
      name: '研发部',
      children: [
        { name: '硬件组', value: 30 },
        { name: '软件组', value: 30 },
      ],
    },
  ],
};

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'pack',
  data: { type: 'inline', value: tree },
  encode: { value: 'value' },
  layout: { padding: 8 },
  style: {
    fill: (d: PackNode) => (d.height === 0 ? '#A8C5F0' : d.depth === 0 ? '#F5F7FA' : '#E8EEF5'),
    stroke: (d: PackNode) => (d.height === 0 ? '#6E9BE0' : '#B8C4D4'),
    lineWidth: 1,
  },
  labels: [
    {
      text: (d: PackNode) => (d.height === 0 ? `${d.data.name}: ${d.value}` : ''),
      position: 'inside',
      style: { fontSize: 12, fill: '#1F2937' },
    },
  ],
});

chart.render();