/**
 * 带均值参考线的迷你柱形图
 * 场景：比较 19 至 22 日的 Agent 调用量与有效观测日的均值。
 * 要点：保留四天的日期域，零值计入日均，缺测留空，interval 与 lineY 共用 y 域。
 */
import { Chart } from '@antv/g2';

const dailyRequests = [
  { day: '2026-11-19', requestCount: 12 },
  { day: '2026-11-20', requestCount: 0 },
  { day: '2026-11-21', requestCount: null },
  { day: '2026-11-22', requestCount: 24 },
];
const days = dailyRequests.map(({ day }) => day);
const data = dailyRequests.flatMap(({ day, requestCount }) =>
  requestCount === null ? [] : [{ day, requestCount }],
);
const average = data.length
  ? data.reduce((sum, { requestCount }) => sum + requestCount, 0) / data.length
  : null;

const chart = new Chart({ container: 'container', autoFit: true, height: 84 });

chart.options({
  type: 'view',
  scale: {
    x: { domain: days },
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
      data: average === null ? [] : [average],
      style: { stroke: '#A54A18', strokeOpacity: 1, lineWidth: 2, lineDash: [4, 3] },
      labels: [
        {
          text: average === null ? '' : `日均 ${average.toFixed(1)} 次`,
          position: 'top-left',
          style: { fill: '#873A11', fontSize: 11, textBaseline: 'bottom', dy: -3 },
        },
      ],
      tooltip: false,
    },
  ],
});

chart.render();
