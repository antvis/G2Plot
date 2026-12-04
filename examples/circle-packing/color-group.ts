/**
 * 颜色分组圆包裹图
 * 用途：用颜色区分不同产品类别，并展示各类别下产品的销售规模。
 * 适用场景：多层产品结构、业务分类等需要同时看层级和分组的场景。
 * 关键要点：使用单根 children 树，仅叶子填写 value；颜色回调通过 d.data.category 读取原始分类字段。
 */

import { Chart } from '@antv/g2';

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

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'pack',
  data: { type: 'inline', value: tree },
  encode: {
    value: 'value',
    color: (d: { data: { category: string } }) => d.data.category,
  },
  scale: {
    color: { range: ['#5B8FF9', '#5AD8A6', '#FA8C00'] },
  },
});

chart.render();