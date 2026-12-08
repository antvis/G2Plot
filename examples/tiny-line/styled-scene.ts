/**
 * 客服工作台的响应耗时监控卡
 * 场景：在线客服工作台的指标卡，用品牌紫平滑曲线观察人工响应耗时的当日走势
 * 要点：encode.shape: 'smooth' 平滑曲线，面积子 mark 提供量感，品牌色统一
 * 折线与文字；紧凑卡片关闭坐标轴、图例和 tooltip
 */
import { Chart } from '@antv/g2';

const data = [
  { time: '09:00', minutes: 42 },
  { time: '10:00', minutes: 58 },
  { time: '11:00', minutes: 47 },
  { time: '12:00', minutes: 65 },
  { time: '13:00', minutes: 52 },
  { time: '14:00', minutes: 70 },
  { time: '15:00', minutes: 61 },
  { time: '16:00', minutes: 66 },
  { time: '17:00', minutes: 59 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  axis: false,
  legend: false,
  tooltip: false,
  children: [
    {
      type: 'area',
      encode: { x: 'time', y: 'minutes', shape: 'smooth' },
      style: { fill: '#722ED1', fillOpacity: 0.12 },
    },
    {
      type: 'line',
      encode: { x: 'time', y: 'minutes', shape: 'smooth' },
      style: { stroke: '#722ED1', lineWidth: 2 },
    },
  ],
});

chart.render();
