/**
 * K 线 + 均值线
 * 场景：对比 OHLC 价格与数据提供的 mean 走势
 * 要点：直接映射 mean，不在图表中计算均值；均值线与 K 线共用价格轴
 * 数据：合成行情；mean 为传入的示例值，其计算口径由数据提供方定义。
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
  mean: number;
}

const data: StockDatum[] = [
  { time: '2026-11-02', start: 100, max: 104, min: 98, end: 103, volumn: 1200, money: 121800, mean: 101 },
  { time: '2026-11-03', start: 103, max: 105, min: 99, end: 100, volumn: 1800, money: 182700, mean: 101.5 },
  { time: '2026-11-04', start: 100, max: 102, min: 98, end: 100, volumn: 900, money: 90000, mean: 102 },
  { time: '2026-11-05', start: 100, max: 106, min: 99, end: 105, volumn: 2300, money: 235750, mean: 103 },
  { time: '2026-11-06', start: 105, max: 108, min: 103, end: 107, volumn: 2600, money: 275600, mean: 104.5 },
  { time: '2026-11-09', start: 107, max: 109, min: 104, end: 105, volumn: 1700, money: 180200, mean: 105.5 },
  { time: '2026-11-10', start: 105, max: 110, min: 104, end: 109, volumn: 3100, money: 331700, mean: 106.5 },
  { time: '2026-11-11', start: 109, max: 111, min: 106, end: 107, volumn: 2400, money: 259200, mean: 107.5 },
  { time: '2026-11-12', start: 107, max: 112, min: 106, end: 111, volumn: 3200, money: 348800, mean: 109 },
  { time: '2026-11-13', start: 111, max: 113, min: 108, end: 110, volumn: 2100, money: 232050, mean: 110 },
  { time: '2026-11-16', start: 110, max: 115, min: 109, end: 114, volumn: 3600, money: 403200, mean: 111 },
  { time: '2026-11-17', start: 114, max: 116, min: 111, end: 112, volumn: 2800, money: 316400, mean: 112 },
  { time: '2026-11-18', start: 112, max: 114, min: 110, end: 112, volumn: 1600, money: 179200, mean: 113 },
  { time: '2026-11-19', start: 112, max: 117, min: 111, end: 116, volumn: 3900, money: 444600, mean: 114 },
  { time: '2026-11-20', start: 116, max: 119, min: 114, end: 118, volumn: 4100, money: 479700, mean: 115 },
];

// ISO 日期先排序；band 轴按交易日等距排列，周末不留空档。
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
    { field: 'start', name: '开盘' },
    { field: 'max', name: '最高' },
    { field: 'min', name: '最低' },
    { field: 'end', name: '收盘' },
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
  interaction: { tooltip: { groupName: false } },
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
    {
      type: 'line',
      encode: { x: 'time', y: 'mean' },
      style: { stroke: '#2563eb', lineWidth: 1.5 },
      tooltip: { title: 'time', items: [{ field: 'mean', name: '均值', valueFormatter: (v: number) => v.toFixed(2) }] },
    },
  ],
});

chart.render();
