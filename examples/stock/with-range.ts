/**
 * K 线 + 范围显示
 * 场景：提供价格波动范围的可视化，辅助判断行情波动幅度
 * 要点：直接映射 range 和 mean；area 范围区域、均值线与 K 线共用价格轴
 * 数据：合成行情；range 为传入的示例值，其计算口径由数据提供方定义。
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
  range: [number, number];
  mean: number;
}

const data: StockDatum[] = [
  { time: '2026-11-02', start: 100, max: 104, min: 98, end: 103, volumn: 1200, money: 121800, range: [97, 105], mean: 101 },
  { time: '2026-11-03', start: 103, max: 105, min: 99, end: 100, volumn: 1800, money: 182700, range: [97.5, 105.5], mean: 101.5 },
  { time: '2026-11-04', start: 100, max: 102, min: 98, end: 100, volumn: 900, money: 90000, range: [98, 106], mean: 102 },
  { time: '2026-11-05', start: 100, max: 106, min: 99, end: 105, volumn: 2300, money: 235750, range: [99, 107], mean: 103 },
  { time: '2026-11-06', start: 105, max: 108, min: 103, end: 107, volumn: 2600, money: 275600, range: [100.5, 108.5], mean: 104.5 },
  { time: '2026-11-09', start: 107, max: 109, min: 104, end: 105, volumn: 1700, money: 180200, range: [101.5, 109.5], mean: 105.5 },
  { time: '2026-11-10', start: 105, max: 110, min: 104, end: 109, volumn: 3100, money: 331700, range: [102.5, 110.5], mean: 106.5 },
  { time: '2026-11-11', start: 109, max: 111, min: 106, end: 107, volumn: 2400, money: 259200, range: [103.5, 111.5], mean: 107.5 },
  { time: '2026-11-12', start: 107, max: 112, min: 106, end: 111, volumn: 3200, money: 348800, range: [105, 113], mean: 109 },
  { time: '2026-11-13', start: 111, max: 113, min: 108, end: 110, volumn: 2100, money: 232050, range: [106, 114], mean: 110 },
  { time: '2026-11-16', start: 110, max: 115, min: 109, end: 114, volumn: 3600, money: 403200, range: [107, 115], mean: 111 },
  { time: '2026-11-17', start: 114, max: 116, min: 111, end: 112, volumn: 2800, money: 316400, range: [108, 116], mean: 112 },
  { time: '2026-11-18', start: 112, max: 114, min: 110, end: 112, volumn: 1600, money: 179200, range: [109, 117], mean: 113 },
  { time: '2026-11-19', start: 112, max: 117, min: 111, end: 116, volumn: 3900, money: 444600, range: [110, 118], mean: 114 },
  { time: '2026-11-20', start: 116, max: 119, min: 114, end: 118, volumn: 4100, money: 479700, range: [111, 119], mean: 115 },
];

// 排序
data.sort((a, b) => new Date(a.time).getTime() - new Date(b.time).getTime());

const trend = (d: StockDatum) =>
  d.end > d.start ? 'up' : d.end < d.start ? 'down' : 'flat';

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'view',
  data,
  encode: { x: 'time' },
  scale: {
    color: {
      domain: ['down', 'flat', 'up'],
      range: ['#4daf4a', '#999999', '#e41a1c'],
    },
    x: {
      compare: (a: string, b: string) => new Date(a).getTime() - new Date(b).getTime(),
      padding:0.3
    },
    y: {
      nice: true,
      zero: false,
    },
  },
  axis: {
    x: {
      labelFormatter: (d: string) => new Date(d).toLocaleDateString(),
    },
  },
  interaction: {
    tooltip: {
      shared: true,
      groupName: false,
    },
  },
  children: [
    {
      type: 'area',
      encode: { y: 'range' },
      style: { fillOpacity: 0.3, fill: '#64b5f6' },
      tooltip: {
        title: 'time',
        items: [
          (d: StockDatum) => ({ name: '区间下界', value: d.range[0].toFixed(2) }),
          (d: StockDatum) => ({ name: '区间上界', value: d.range[1].toFixed(2) }),
        ],
      },
      animate: false,
    },
    {
      type: 'link',
      encode: { y: ['min', 'max'], color: trend },
      tooltip: false,
      animate: {
        enter: { type: 'waveIn' },
      },
    },
    {
      type: 'interval',
      encode: { y: ['start', 'end'], color: trend },
      style: {
        minHeight: 1,
        maxWidth: 24,
        lineWidth: 1,
        fillOpacity: 1,
      },
      tooltip: {
        title: 'time',
        items: [
          { field: 'start', name: '开盘' },
          { field: 'end', name: '收盘' },
          { field: 'min', name: '最低' },
          { field: 'max', name: '最高' },
        ],
      },
      animate: {
        enter: { type: 'waveIn' },
      },
    },
    {
      type: 'line',
      encode: { y: 'mean' },
      style: { stroke: '#FACC14' },
      tooltip: {
        title: 'time',
        items: [{ field: 'mean', name: '均值', valueFormatter: (v: number) => v.toFixed(2) }],
      },
    },
  ],
});

chart.render();