/**
 * 自由叠层混合布局（spaceLayer：主柱状图 + 右上角环形占比小图）
 * 场景：大屏宽容器下展示全年各月销售额柱状图，并在右上角留白区叠放各渠道全年占比环形图
 * 要点：
 * - G2 v5 自由叠层使用 type: 'spaceLayer' + children，主图放底层，小图包裹在带 x/y/width/height 的 view 内
 * - 主图显式给 y 轴留出顶部空间（domainMax），并将右侧月份数值控制在较低水平或为环图预留右上留白，避免环图盖住主柱
 * - 两个视图均使用高区分度色板：主柱采用统一蓝灰，环图使用蓝/青/橙三色并显式配置 color.domain 与 range
 * - 注意：spaceLayer 的 x/y/width/height 是像素值，容器过窄时仍有遮挡风险；自适应页面优先使用 spaceFlex
 */
import { Chart } from '@antv/g2';

const channels = ['直客销售', '线上商城', '渠道分销'];
const channelColors = ['#2563EB', '#0F766E', '#D97706'];

const monthly = [
  { month: '1月', sales: 185 },
  { month: '2月', sales: 162 },
  { month: '3月', sales: 228 },
  { month: '4月', sales: 245 },
  { month: '5月', sales: 218 },
  { month: '6月', sales: 268 },
  { month: '7月', sales: 232 },
  { month: '8月', sales: 196 },
  { month: '9月', sales: 174 },
  { month: '10月', sales: 158 },
  { month: '11月', sales: 146 },
  { month: '12月', sales: 160 },
];

const channelShare = [
  { channel: '直客销售', revenue: 1090 },
  { channel: '线上商城', revenue: 792 },
  { channel: '渠道分销', revenue: 490 },
];

const totalRevenue = channelShare.reduce((sum, row) => sum + row.revenue, 0);

const chart = new Chart({
  container: 'container',
  width: 720,
  height: 400,
});

chart.options({
  type: 'spaceLayer',
  children: [
    {
      type: 'interval',
      title: '全年各月销售额（万元）与渠道占比',
      data: monthly,
      encode: { x: 'month', y: 'sales' },
      scale: {
        y: { domain: [0, 420], nice: false },
      },
      axis: {
        x: { title: '月份' },
        y: { title: '销售额（万元）' },
      },
      style: {
        fill: '#64748B',
        fillOpacity: 0.72,
        radiusTopLeft: 4,
        radiusTopRight: 4,
      },
      tooltip: {
        items: [{ field: 'sales', name: '销售额', valueFormatter: (v: number) => `${v} 万元` }],
      },
    },
    {
      type: 'view',
      x: 488,
      y: 28,
      width: 208,
      height: 158,
      data: channelShare,
      coordinate: { type: 'theta', innerRadius: 0.55 },
      children: [
        {
          type: 'interval',
          transform: [{ type: 'stackY' }],
          encode: { y: 'revenue', color: 'channel' },
          scale: {
            color: { domain: channels, range: channelColors },
          },
          legend: {
            color: {
              position: 'right',
              layout: { justifyContent: 'center' },
            },
          },
          style: {
            stroke: '#FFFFFF',
            lineWidth: 2,
          },
          labels: [
            {
              text: (d: { revenue: number }) => `${((d.revenue / totalRevenue) * 100).toFixed(0)}%`,
              position: 'inside',
              fill: '#FFFFFF',
              fontSize: 10,
              fontWeight: 600,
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
    },
  ],
});

chart.render();
