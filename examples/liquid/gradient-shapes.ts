/**
 * 渐变填充与自定义形状水波图
 * 场景：仪表盘品牌视觉——渐变液位与非圆形轮廓（五角星）
 * 要点：fill 支持渐变色字符串；shape 除内置 circle/rect/diamond/triangle/pin
 * 外，还可传 (x, y, r, w, h) => path 的回调绘制任意轮廓
 */
import { Chart } from '@antv/g2';

const growthIndex = 0.46;

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'liquid',
  data: growthIndex,
  style: {
    shape: (x: number, y: number, r: number) => {
      // 五角星轮廓：外顶点与内凹点交替连线，最后 Z 闭合
      const path: Array<[string, number, number] | [string]> = [];
      const size = r * 1.2;
      for (let i = 0; i < 5; i++) {
        path.push([
          i === 0 ? 'M' : 'L',
          Math.cos(((18 + i * 72) * Math.PI) / 180) * size + x,
          -Math.sin(((18 + i * 72) * Math.PI) / 180) * size + y,
        ]);
        path.push([
          'L',
          Math.cos(((54 + i * 72) * Math.PI) / 180) * (size / 2.2) + x,
          -Math.sin(((18 + i * 72) * Math.PI) / 180) * (size / 2.2) + y,
        ]);
      }
      path.push(['Z']);
      return path;
    },
    fill: 'linear-gradient(90deg, #2589a4 0%, #1890ff 100%)',
    fillOpacity: 0.9,
    outlineBorder: 4,
    outlineDistance: 8,
    waveLength: 112,
    textText: `增长指数 ${Math.round(growthIndex * 100)}`,
    textFontSize: 26,
    textFontWeight: 'bold',
    textFill: '#0958d9',
  },
  axis: false,
  legend: false,
  tooltip: false,
});

chart.render();
