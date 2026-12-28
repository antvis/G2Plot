/**
 * 左右镜像对比同一组年龄段上两类用户的规模差异
 * 横向 spaceFlex 并排两个条形面板，共享年龄顺序、面板宽度与 0 至 20 的数值域
 * group 作为字段写入每条观测记录，color: 'group' 按字段编码，两面板共用同一色域
 * 仅把左侧面板数值轴 range 反向实现镜像；提示读取原始正值，不展示负数
 */
import { Chart } from '@antv/g2';

const ages = ['0-9', '10-19', '20-29', '30-39', '40-49'];
const groups = [
  { group: 'Weekday', counts: [12, 18, 16, 9, 5] },
  { group: 'Weekend', counts: [6, 14, 19, 13, 8] },
];
const limit = 20;

const panel = ({ group, counts }: { group: string; counts: number[] }, flip: boolean) => ({
  type: 'view',
  title: group,
  data: counts.map((count, i) => ({ age: ages[i], count, group })),
  coordinate: { transform: [{ type: 'transpose' as const }] },
  children: [
    {
      type: 'interval',
      encode: { x: 'age', y: 'count', color: 'group' },
      scale: {
        x: { type: 'band', domain: ages },
        y: { type: 'linear', domain: [0, limit], nice: false, range: flip ? [0, 1] : [1, 0] },
        color: { domain: groups.map((row) => row.group), range: ['#2563EB', '#0F766E'] },
      },
      axis: { x: { position: flip ? 'left' : 'right', title: false }, y: false },
      legend: false,
      tooltip: { title: 'age', items: ['count', 'group'] },
    },
  ],
});

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'spaceFlex',
  direction: 'row',
  ratio: [1, 1],
  children: [panel(groups[0], true), panel(groups[1], false)],
});

chart.render();
