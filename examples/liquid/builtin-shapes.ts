/**
 * 别针（pin）形状水波图
 * 场景：地图标注风格的覆盖指标，如门店网络覆盖
 * 要点：shape: 'pin' 是内置形状之一，diamond / triangle 同理可直接替换；
 * 其余配置与圆形水波图一致
 */
import { Chart } from '@antv/g2';

const coverage = 0.54;

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'liquid',
  data: coverage,
  style: {
    shape: 'pin',
    fill: '#5B8FF9',
    fillOpacity: 0.85,
    backgroundFill: '#F0F5FF',
    outlineBorder: 4,
    outlineDistance: 8,
    waveLength: 88,
    textText: `覆盖 ${(coverage * 100).toFixed(0)}%`,
    textFontSize: 24,
    textFontWeight: 'bold',
  },
  axis: false,
  legend: false,
  tooltip: false,
});

chart.render();
