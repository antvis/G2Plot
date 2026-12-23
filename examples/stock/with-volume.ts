/**
 * K 线 + 成交量
 * 场景：上下分区查看 OHLC 价格与成交量
 * 要点：一个 Chart；价格与成交量分区；共享交易日域及涨跌图例，独立数值轴
 * 数据：内联合成行情；宿主页面需提供有明确高度的 #container。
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
const scale = {
  x: { type: 'band' as const, domain: dates, padding: 0.3 },
  color: colorScale,
};

chart.options({
  type: 'spaceFlex',
  direction: 'col',
  // 顶部共享图例，下方两个面板；为底部完整日期标签留出空间。
  ratio: [1, 5, 5],
  children: [
    {
      type: 'view',
      children: [{
        type: 'legends',
        scale: { color: { type: 'ordinal', ...colorScale } },
        position: 'top',
      }],
    },
    {
      type: 'view',
      data,
      encode: { x: 'time', color: trend },
      scale: { ...scale, y: { zero: false, nice: true } },
      // 两个 view 默认各有数值轴；影线与实体在同一 view 内共用价格轴。
      axis: { x: false, y: { title: false, size: 64 } },
      legend: false,
      children: [
        {
          type: 'link',
          encode: { y: ['min', 'max'] },
          style: { lineWidth: 1 },
          tooltip: false,
        },
        {
          type: 'interval',
          encode: { y: ['start', 'end'] },
          style: {
            minHeight: 1,
            maxWidth: 24,
            fillOpacity: 1,
            stroke: (d: StockDatum) => colors[trend(d)],
            lineWidth: 1,
          },
          tooltip: priceTooltip,
        },
      ],
    },
    {
      type: 'view',
      data,
      scale: { ...scale, y: { zero: true, nice: true } },
      axis: {
        x: { title: 'time', labelTransform: 'rotate(90)', labelAutoRotate: false, labelAutoHide: false },
        y: { title: false, size: 64, tickCount: 3 },
      },
      // 子图不重复生成图例，由顶部共享图例同时筛选两个面板。
      legend: false,
      children: [{
        type: 'interval',
        encode: { x: 'time', y: 'volumn', color: trend },
        style: { maxWidth: 24, fillOpacity: 1 },
        tooltip: { title: 'time', items: [{ field: 'volumn', name: '成交量' }] },
      }],
    },
  ],
});

chart.render();
