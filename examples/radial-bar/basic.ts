/**
 * 基础玉珏图
 * 用途：把分类映射为同心环带、数值映射为圆心角，在紧凑空间里对比同量纲的多个分类
 * 场景：各渠道订单量、一天内各时段请求量、各品类转化量
 * 关键要点：
 * - coordinate 必须是 { type: 'radial' }：x 映射半径（每个分类一条环带），y 映射圆心角（角度与数值成正比）
 * - 用 polar 会画成玫瑰图，这是最常见的错误
 * - innerRadius 只决定中心孔大小，不决定图表类型
 * - scale.y.domainMax 留出余量，避免最大值的环带首尾相接、把分类标签压在色块上
 * - axis.x.zIndex 抬高层级，让分类标签绘制在环带之上
 */
import { Chart } from '@antv/g2';

const data = [
  { channel: 'App', orders: 1860 },
  { channel: '小程序', orders: 1420 },
  { channel: 'H5', orders: 980 },
  { channel: 'Web', orders: 760 },
  { channel: '线下门店', orders: 540 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'interval',
  data,
  encode: { x: 'channel', y: 'orders', color: 'channel' },
  coordinate: { type: 'radial', innerRadius: 0.2 },
  scale: { y: { domainMin: 0, domainMax: 2000 } },
  axis: {
    x: { title: false, zIndex: 2 },
    y: { title: false, tickCount: 4, labelFormatter: (d: number) => (d === 0 ? '' : d) },
  },
  legend: false,
});

chart.render();
