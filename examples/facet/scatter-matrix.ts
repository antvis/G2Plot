/**
 * 三个体测指标组成散点矩阵，同时看两两关系与单变量分布
 * repeatMatrix 让每个格子复用同一份数据，children 回调按行列字段区分图形
 * 非对角格画散点，轴标题标注行列变量；对角格用 binX 分箱统计频数
 * 直方格独立计数轴：槽内留白并向右显示数字，最高刻度标注 count
 * 散点仍用变量轴；悬停显示分箱频数
 */
import { Chart } from '@antv/g2';

const metrics = ['height', 'weight', 'score'];
const people = Array.from({ length: 40 }, (_, i) => {
  const height = 150 + ((i * 7) % 40);
  const weight = 40 + Math.round((height - 150) * 0.7) + ((i * 5) % 9);
  const score = 55 + ((i * 13) % 45);
  return { height, weight, score };
});

// Keep nearby columns' endpoint labels from colliding in a narrow matrix.
const variableXAxis = (title: string) => ({
  title,
  tickCount: 3,
  labelFontSize: 10,
  tickFilter: (_value: unknown, index: number, ticks: unknown[]) =>
    ticks.length < 4 || index % 2 === 1,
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
        // Reserve a label gutter inside the cell, not over the adjacent scatter plot.
        insetLeft: 40,
        insetTop: 7,
        insetBottom: 4,
        scale: {
          x: { nice: true },
          y: {
            independent: true,
            nice: true,
            guide: () => ({
              title: false,
              label: true,
              tick: true,
              grid: false,
              tickCount: 3,
              labelFontSize: 9,
              labelFontWeight: 600,
              labelFill: '#1E293B',
              labelFillOpacity: 1,
              labelDirection: 'positive',
              tickDirection: 'positive',
              tickLength: 2,
              labelSpacing: 2,
              labelFormatter: (value: number, index: number, ticks: number[]) =>
                index === ticks.length - 1 ? value + ' count' : String(value),
            }),
          },
        },
        encode: { x: columnField },
        transform: [{ type: 'binX', y: 'count' }],
        axis: { x: variableXAxis(columnField) },
        tooltip: { items: [{ channel: 'y', name: 'Frequency (count)' }] },
      };
    }
    return {
      type: 'point',
      encode: { x: columnField, y: rowField },
      scale: { x: { nice: true }, y: { nice: true } },
      axis: { x: variableXAxis(columnField), y: { title: rowField } },
    };
  },
});

chart.render();
