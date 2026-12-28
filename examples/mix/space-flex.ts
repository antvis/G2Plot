/**
 * 并排异构多视图混合布局（spaceFlex：堆叠柱状图 + 环形占比图）
 * 场景：左侧展示各季度分渠道收入趋势，右侧汇总全年各渠道收入占比，两图使用同一套渠道色板
 * 要点：
 * - G2 v5 将不同图表类型并排/上下排版使用 type: 'spaceFlex'，配合 direction 和 ratio 分配空间
 * - 各自子视图独立配置数据、transform（如 stackY）与 coordinate（如 theta），互不干扰
 * - 两个视图显式复用完全相同的 color.domain 与 color.range，保证同名渠道颜色一致
 */
import { Chart } from '@antv/g2';

const channels = ['直客销售', '线上商城', '渠道分销'];
const channelColors = ['#2563EB', '#0F766E', '#D97706'];

const quarterly = [
  { quarter: 'Q1', channel: '直客销售', revenue: 120 },
  { quarter: 'Q1', channel: '线上商城', revenue: 85 },
  { quarter: 'Q1', channel: '渠道分销', revenue: 60 },
  { quarter: 'Q2', channel: '直客销售', revenue: 145 },
  { quarter: 'Q2', channel: '线上商城', revenue: 102 },
  { quarter: 'Q2', channel: '渠道分销', revenue: 72 },
  { quarter: 'Q3', channel: '直客销售', revenue: 138 },
  { quarter: 'Q3', channel: '线上商城', revenue: 118 },
  { quarter: 'Q3', channel: '渠道分销', revenue: 68 },
  { quarter: 'Q4', channel: '直客销售', revenue: 172 },
  { quarter: 'Q4', channel: '线上商城', revenue: 140 },
  { quarter: 'Q4', channel: '渠道分销', revenue: 84 },
];

const annualTotals = channels.map((channel) => ({
  channel,
  revenue: quarterly
    .filter((row) => row.channel === channel)
    .reduce((sum, row) => sum + row.revenue, 0),
}));

const totalRevenue = annualTotals.reduce((sum, row) => sum + row.revenue, 0);

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'spaceFlex',
  direction: 'row',
  ratio: [3, 2],
  children: [
    {
      type: 'interval',
      title: '季度渠道收入（万元）',
      data: quarterly,
      encode: { x: 'quarter', y: 'revenue', color: 'channel' },
      transform: [{ type: 'stackY' }],
      scale: {
        color: { domain: channels, range: channelColors },
        y: { domainMin: 0, nice: true },
      },
      axis: {
        x: { title: '季度' },
        y: { title: '收入（万元）' },
      },
      legend: { color: { position: 'top' } },
      tooltip: {
        items: [{ field: 'revenue', name: '收入', valueFormatter: (v: number) => `${v} 万元` }],
      },
    },
    {
      type: 'interval',
      title: '全年渠道占比',
      data: annualTotals,
      coordinate: { type: 'theta', innerRadius: 0.5 },
      transform: [{ type: 'stackY' }],
      encode: { y: 'revenue', color: 'channel' },
      scale: {
        color: { domain: channels, range: channelColors },
      },
      legend: false,
      labels: [
        {
          text: (d: { channel: string; revenue: number }) =>
            `${((d.revenue / totalRevenue) * 100).toFixed(1)}%`,
          position: 'inside',
          fill: '#FFFFFF',
          fontWeight: 600,
          fontSize: 11,
        },
      ],
      tooltip: {
        title: (d: { channel: string }) => d.channel,
        items: [
          (d: { revenue: number }) => ({
            name: '全年收入',
            value: `${d.revenue} 万元 (${((d.revenue / totalRevenue) * 100).toFixed(1)}%)`,
          }),
        ],
      },
    },
  ],
});

chart.render();
