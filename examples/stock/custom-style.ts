/**
 * 自定义 K 线样式
 * 场景：定制 K 线图的常用样式
 * 要点：涨跌颜色、实体是否空心、网格虚线、影线与描边粗细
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

// ISO 日期先排序；band 轴按交易日等距排列，周末不留空档。
data.sort((a, b) => a.time.localeCompare(b.time));
const dates = data.map((d) => d.time);
const trend = (d: StockDatum) =>
  d.end > d.start ? '上涨' : d.end < d.start ? '下跌' : '不变';
// 涨跌颜色：实体与影线共用这组颜色。
const colors = { 上涨: '#e41a1c', 下跌: '#4daf4a', 不变: '#999999' };
// 上涨实体是否空心；
const hollowRise = true;
// 下跌实体是否空心；
const hollowFall = true;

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
    y: {
      title: false,
      // 网格虚线与粗细；gridLineDash 设为 [] 可改成实线。
      grid: true, gridLineDash: [4, 4], gridLineWidth: 1,
    },
  },
  legend: { color: { position: 'top' } },
  children: [
    {
      type: 'link',
      encode: { x: 'time', y: ['min', 'max'], color: trend },
      // 影线粗细。
      style: { lineWidth: 1.5 },
      tooltip: false,
    },
    {
      type: 'interval',
      encode: { x: 'time', y: ['start', 'end'], color: trend },
      style: {
        // 最小像素高度让不变实体可见，不修改真实 OHLC 数据。
        minHeight: 1,
        maxWidth: 24,
        stroke: (d: StockDatum) => colors[trend(d)],
        // 实体描边粗细。
        lineWidth: 1.5,
        fillOpacity: 1,
        // 白色填充遮住空心实体内部的影线。
        fill: (d: StockDatum) => (hollowRise && d.end > d.start) || (hollowFall && d.end < d.start) ? '#ffffff' : colors[trend(d)],
      },
      tooltip: priceTooltip,
    },
  ],
});

chart.render();
