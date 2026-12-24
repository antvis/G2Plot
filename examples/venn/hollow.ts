/**
 * 空心韦恩图
 * 场景：对比「付费会员」与「积分会员」的规模及双重会员重叠，空心描边便于叠加或打印
 * 要点：
 * - encode.shape 设为 'hollow' 切换为空心路径：fill 为 none，颜色映射到描边 stroke
 * - 通过 scale.color.range 自定义描边色，style.lineWidth 调整描边粗细
 * - 空心样式下仅给单集合显示内部标签，重叠区域由底部图例与 tooltip 说明，避免标签相互遮挡
 * - style.pointerEvents 设为 'all'，让空心路径的内部区域也能触发 tooltip
 */
import { Chart } from '@antv/g2';

const data = [
  { sets: ['付费会员'], size: 1500, label: '付费会员' },
  { sets: ['积分会员'], size: 900, label: '积分会员' },
  { sets: ['付费会员', '积分会员'], size: 420, label: '双重会员' },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'path',
  data: {
    type: 'inline',
    value: data,
    transform: [{ type: 'venn' }],
  },
  encode: {
    d: 'path',
    color: 'key',
    shape: 'hollow',
  },
  scale: {
    color: {
      range: ['#2563EB', '#0F766E', '#D97706'],
    },
  },
  labels: [
    {
      position: 'inside',
      text: (d: { sets: string[]; label?: string }) =>
        d.sets.length === 1 ? d.label ?? '' : '',
      fontSize: 12,
      fill: '#1d1d1d',
    },
  ],
  style: {
    lineWidth: 3,
    opacity: (d: { sets: string[] }) => (d.sets.length > 1 ? 0.55 : 0.9),
    pointerEvents: 'all',
  },
  legend: {
    color: {
      position: 'bottom',
    },
  },
  tooltip: {
    title: (d: { label?: string }) => d.label || '集合',
    items: [{ field: 'size', name: '会员数' }],
  },
});

chart.render();
