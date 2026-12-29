/**
 * 品牌配色与量纲标注
 * 用途：按品牌色板固定各分类颜色，并补齐标题与数值轴单位
 * 场景：面向客户的经营分析报告、品牌统一的可视化规范
 * 关键要点：
 * - scale.color.range 按分类顺序固定颜色，顺序与数据顺序一致
 * - title 可直接写字符串；这里用对象是为了 subtitle 和 align
 * - 玉珏图的数值轴是角度轴（y），其 axis.y.title 在 radial 下不会显示，量纲写进 subtitle 更可靠
 */
import { Chart } from '@antv/g2';

const data = [
  { channel: '直营', amount: 1240 },
  { channel: '经销', amount: 980 },
  { channel: '电商', amount: 860 },
  { channel: '团购', amount: 410 },
  { channel: '海外', amount: 330 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'interval',
  data,
  encode: { x: 'channel', y: 'amount', color: 'channel' },
  coordinate: { type: 'radial', innerRadius: 0.25 },
  scale: {
    y: { domainMin: 0, domainMax: 1400 },
    color: { range: ['#5B8FF9', '#5AD8A6', '#F6BD16', '#E8684A', '#6DC8EC'] },
  },
  style: { radius: 4 },
  axis: {
    x: { title: false, zIndex: 2, label: { style: { fill: '#1f2937' } } },
    y: { title: false, tickCount: 4, labelFormatter: (d: number) => (d === 0 ? '' : d) },
  },
  title: {
    title: '各渠道销售额',
    subtitle: '统计周期：2026 年 10 月 ｜ 单位：万元',
    align: 'center',
  },
  legend: false,
});

chart.render();
