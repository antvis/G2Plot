/**
 * 五个地区做单字段换行分面，每行固定放三个面板
 * 外层 spaceFlex 按列分成两行，行内再按行排列地区面板
 * 末行补一个空视图占位，避免剩余两个面板被拉伸；各面板共用周序与数值域
 */
import { Chart } from '@antv/g2';

const weeks = ['W1', 'W2', 'W3', 'W4'];
const regions = [
  { region: 'North', totals: [18, 24, 33, 42] },
  { region: 'Central', totals: [22, 24, 20, 30] },
  { region: 'South', totals: [9, 24, 29, 36] },
  { region: 'East', totals: [15, 19, 26, 31] },
  { region: 'West', totals: [11, 17, 22, 28] },
];
const palette = ['#2563EB', '#0F766E', '#B45309', '#7C3AED', '#BE185D'];

const panel = ({ region, totals }: { region: string; totals: number[] }) => ({
  type: 'view',
  title: region,
  data: totals.map((tickets, i) => ({ week: weeks[i], tickets, region })),
  children: [
    {
      type: 'interval',
      encode: { x: 'week', y: 'tickets', color: 'region' },
      scale: {
        x: { type: 'band', domain: weeks, padding: 0.25 },
        y: { type: 'linear', domain: [0, 50], nice: false, tickCount: 6 },
        color: { domain: regions.map((row) => row.region), range: palette },
      },
      axis: { x: { title: false }, y: { title: false } },
      legend: false,
      tooltip: { title: 'week', items: ['region', 'tickets'] },
    },
  ],
});

// An empty view fills the last cell so the two remaining panels keep normal width.
const placeholder = { type: 'view', axis: false, legend: false };

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'spaceFlex',
  direction: 'col',
  children: [
    {
      type: 'spaceFlex',
      direction: 'row',
      children: [panel(regions[0]), panel(regions[1]), panel(regions[2])],
    },
    {
      type: 'spaceFlex',
      direction: 'row',
      children: [panel(regions[3]), panel(regions[4]), placeholder],
    },
  ],
});

chart.render();
