/**
 * 三个体测指标组成散点矩阵，同时看两两关系与单变量分布
 * repeatMatrix 让每个格子复用同一份数据，children 回调按行列字段区分图形
 * 非对角格画散点；对角格用 binX 分箱统计频数，纵轴与提示标注频数含义
 */
import { Chart } from '@antv/g2';

const metrics = ['height', 'weight', 'score'];
const people = Array.from({ length: 40 }, (_, i) => {
  const height = 150 + ((i * 7) % 40);
  const weight = 40 + Math.round((height - 150) * 0.7) + ((i * 5) % 9);
  const score = 55 + ((i * 13) % 45);
  return { height, weight, score };
});

const chart = new Chart({
  container: 'container',
  autoFit: true,
  paddingLeft: 56,
  paddingBottom: 36,
});

chart.options({
  type: 'repeatMatrix',
  title: 'Body metrics scatter matrix',
  data: people,
  encode: { position: metrics },
  children: (facet: { columnField?: string | number; rowField?: string | number }) => {
    const columnField = String(facet.columnField);
    const rowField = String(facet.rowField);
    if (columnField === rowField) {
      return {
        type: 'interval',
        encode: { x: columnField },
        transform: [{ type: 'binX', y: 'count' }],
        scale: { x: { nice: true } },
        axis: { x: { title: false }, y: { title: 'Frequency (count)' } },
        tooltip: { items: [{ channel: 'y', name: 'Frequency (count)' }] },
      };
    }
    return {
      type: 'point',
      encode: { x: columnField, y: rowField },
      scale: { x: { nice: true }, y: { nice: true } },
      axis: { x: { title: false }, y: { title: false } },
    };
  },
});

chart.render();
