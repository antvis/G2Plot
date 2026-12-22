/**
 * 动态进度与阈值告警水波图
 * 场景：任务执行进度轮询——进度低于阈值时液位变告警色，覆盖 0% 起始边界
 * 要点：setInterval 配合 chart.options 切换进度实现动态更新；G2 5.4.8 下
 * 裸数值 0 会渲染成 NaN %，边界值用 { type: 'inline', value: 0 }；
 * 进度低于阈值时 fill 切换为告警色
 */
import { Chart } from '@antv/g2';

const THRESHOLD = 0.6;
const progressSteps = [0, 0.35, 0.62, 0.85, 1];
let step = 0;

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

function renderProgress(value: number): void {
  // G2 5.4.8 下裸数值 0 渲染成 NaN %，边界值改用 inline 写法
  const data = value === 0 ? { type: 'inline', value: 0 } : value;
  const alerting = value < THRESHOLD;

  chart.options({
    type: 'liquid',
    data,
    style: {
      shape: 'rect',
      fill: alerting ? '#F4664A' : '#5AD8A6',
      fillOpacity: 0.85,
      backgroundFill: alerting ? '#FFF1F0' : '#E8F5E9',
      outlineBorder: 4,
      outlineDistance: 8,
      waveLength: 96,
      textText: `${Math.round(value * 100)}%`,
      textFontSize: 28,
      textFontWeight: 'bold',
    },
    axis: false,
    legend: false,
    tooltip: false,
  });
}

renderProgress(progressSteps[step]);
chart.render();

setInterval(() => {
  step = (step + 1) % progressSteps.length;
  renderProgress(progressSteps[step]);
}, 1500);
