/**
 * 带均值参考线的迷你柱形图
 * 场景：比较最近 7 天的 Agent 调用量与同期日均值。
 * 要点：在同一 view 叠加 interval 与 lineY，共用零基线量程，逐柱悬停只显示日期和调用量。
 */
import { Chart } from '@antv/g2';

const data = [
  { day: '2026-11-19', requestCount: 12 },
  { day: '2026-11-20', requestCount: 18 },
  { day: '2026-11-21', requestCount: 15 },
  { day: '2026-11-22', requestCount: 26 },
  { day: '2026-11-23', requestCount: 20 },
  { day: '2026-11-24', requestCount: 17 },
  { day: '2026-11-25', requestCount: 22 },
];
const average = data.reduce((sum, { requestCount }) => sum + requestCount, 0) / data.length;
const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'view',
  scale: {
    x: { domain: data.map(({ day }) => day) },
    y: { domain: [0, 30], nice: false },
  },
  axis: false,
  legend: false,
  children: [
    {
      type: 'interval',
      data,
      encode: { x: 'day', y: 'requestCount' },
      style: { fill: '#4F6EB8' },
      tooltip: {
        title: 'day',
        items: [{ channel: 'y', name: '调用量', valueFormatter: (value) => `${value} 次` }],
      },
    },
    {
      type: 'lineY',
      data: [average],
      style: { stroke: '#A54A18', strokeOpacity: 1, lineWidth: 2, lineDash: [4, 3] },
      labels: [
        {
          text: `日均 ${average.toFixed(1)} 次`,
          position: 'top-left',
          style: { fill: '#873A11', fontSize: 11, textBaseline: 'bottom', dy: -3 },
        },
      ],
      tooltip: false,
    },
  ],
});

chart.render();
