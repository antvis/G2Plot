/**
 * 基础 K 线图
 * 场景：展示单个标的的开、高、低、收价格
 * 要点：link 影线 + interval 实体；红涨绿跌灰平；仅实体提供 OHLC tooltip
 */
import { Chart } from '@antv/g2';

interface StockDatum {
  time: string;
  start: number;
  max: number;
  min: number;
  end: number;
  volumn: number;
  money: number;
}

const data: StockDatum[] = [
  { time: '2026-11-02', start: 100, max: 104, min: 98, end: 103, volumn: 1200, money: 121800 },
  { time: '2026-11-03', start: 103, max: 105, min: 99, end: 100, volumn: 1800, money: 182700 },
  { time: '2026-11-04', start: 100, max: 102, min: 98, end: 100, volumn: 900, money: 90000 },
  { time: '2026-11-05', start: 100, max: 106, min: 99, end: 105, volumn: 2300, money: 235750 },
  { time: '2026-11-06', start: 105, max: 108, min: 103, end: 107, volumn: 2600, money: 275600 },
  { time: '2026-11-09', start: 107, max: 109, min: 104, end: 105, volumn: 1700, money: 180200 },
  { time: '2026-11-10', start: 105, max: 110, min: 104, end: 109, volumn: 3100, money: 331700 },
  { time: '2026-11-11', start: 109, max: 111, min: 106, end: 107, volumn: 2400, money: 259200 },
  { time: '2026-11-12', start: 107, max: 112, min: 106, end: 111, volumn: 3200, money: 348800 },
  { time: '2026-11-13', start: 111, max: 113, min: 108, end: 110, volumn: 2100, money: 232050 },
  { time: '2026-11-16', start: 110, max: 115, min: 109, end: 114, volumn: 3600, money: 403200 },
  { time: '2026-11-17', start: 114, max: 116, min: 111, end: 112, volumn: 2800, money: 316400 },
  { time: '2026-11-18', start: 112, max: 114, min: 110, end: 112, volumn: 1600, money: 179200 },
  { time: '2026-11-19', start: 112, max: 117, min: 111, end: 116, volumn: 3900, money: 444600 },
  { time: '2026-11-20', start: 116, max: 119, min: 114, end: 118, volumn: 4100, money: 479700 },
];

data.sort((a, b) => a.time.localeCompare(b.time));
const dates = data.map((d) => d.time);
const trend = (d: StockDatum) =>
  d.end > d.start ? '上涨' : d.end < d.start ? '下跌' : '不变';
const colors = { 上涨: '#e41a1c', 下跌: '#4daf4a', 不变: '#999999' };
const colorScale = {
  domain: ['下跌', '不变', '上涨'],
  range: [colors.下跌, colors.不变, colors.上涨],
};
const priceTooltip = {
  title: 'time',
  items: [
    { field: 'start', name: '开盘价' },
    { field: 'max', name: '最高价' },
    { field: 'min', name: '最低价' },
    { field: 'end', name: '收盘价' },
  ],
};

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'view',
  data,
  scale: {
    x: { type: 'band', domain: dates, padding: 0.3 },
    y: { zero: false, nice: true },
    color: colorScale,
  },
  axis: {
    x: { title: 'time', labelTransform: 'rotate(90)', labelAutoRotate: false, labelAutoHide: false },
    y: { title: false },
  },
  legend: { color: { position: 'top' } },
  children: [
    {
      type: 'link',
      encode: { x: 'time', y: ['min', 'max'], color: trend },
      style: { lineWidth: 1 },
      tooltip: false,
    },
    {
      type: 'interval',
      encode: { x: 'time', y: ['start', 'end'], color: trend },
      style: {
        minHeight: 1,
        maxWidth: 24,
        stroke: (d: StockDatum) => colors[trend(d)],
        lineWidth: 1,
        fillOpacity: 1,
      },
      tooltip: priceTooltip,
    },
  ],
});

chart.render();
