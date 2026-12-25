/**
 * 三集合韦恩图
 * 场景：比较「前端」「后端」「设计」三类岗位人员的技能覆盖与两两/三方重叠
 * 要点：
 * - 三集合需要 7 行数据：3 个单集合 + 3 个两两交集 + 1 个三集合交集
 * - color 映射 key 后按 7 个区域分别着色，scale.color.range 需提供对应色板
 * - 交集行通过 sets 数组长度区分，style.opacity 按集合数降低透明度避免视觉遮挡
 * - 仅给单集合区域显示内部标签，交集区域交由底部图例与 tooltip 说明，避免中心文字重叠
 */
import { Chart } from '@antv/g2';

const data = [
  { sets: ['前端'], size: 120, label: '前端' },
  { sets: ['后端'], size: 96, label: '后端' },
  { sets: ['设计'], size: 64, label: '设计' },
  { sets: ['前端', '后端'], size: 28, label: '全栈' },
  { sets: ['前端', '设计'], size: 18, label: '前端设计' },
  { sets: ['后端', '设计'], size: 12, label: '后端设计' },
  { sets: ['前端', '后端', '设计'], size: 8, label: '全栈设计' },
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
  },
  scale: {
    color: {
      range: ['#5B8FF9', '#61DDAA', '#65789B', '#F6BD16', '#7262FD', '#78D3F8', '#9661BC'],
    },
  },
  labels: [
    {
      position: 'inside',
      text: (d: { sets: string[]; label?: string }) =>
        d.sets.length === 1 ? d.label ?? '' : '',
      fontSize: 11,
      fill: '#1d1d1d',
    },
  ],
  style: {
    opacity: (d: { sets: string[] }) => (d.sets.length > 1 ? 0.45 : 0.75),
    lineWidth: 1,
    stroke: '#ffffff',
  },
  legend: {
    color: {
      position: 'bottom',
    },
  },
  tooltip: {
    title: (d: { label?: string }) => d.label || '交集区域',
    items: [{ field: 'size', name: '人数' }],
  },
});

chart.render();
