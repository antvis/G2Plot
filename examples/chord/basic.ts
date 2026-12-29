/**
 * 基础弦图
 * 场景：展示 6 个业务区域之间的跨区流量往来（含双向流转），弦宽表达流量大小
 * 要点：
 * - G2 v5 使用 type: 'chord'，data 包装为 { value: { links } }，nodes 可省略由 links 自动推导
 * - 默认按 source 对弦着色，使用 style.linkOpacity 控制透明度避免相互遮挡
 * - tooltip 通过扁平前缀键 nodeItems / linkItems 分别定制节点与弦的提示项（静态标题用函数返回，字符串会被当作字段名）
 */
import { Chart } from '@antv/g2';

const links = [
  { source: '华东', target: '华北', value: 48 },
  { source: '华东', target: '华南', value: 62 },
  { source: '华东', target: '西南', value: 24 },
  { source: '华北', target: '华东', value: 36 },
  { source: '华北', target: '东北', value: 18 },
  { source: '华南', target: '华东', value: 41 },
  { source: '华南', target: '华中', value: 22 },
  { source: '华南', target: '西南', value: 19 },
  { source: '华中', target: '华东', value: 27 },
  { source: '华中', target: '华北', value: 15 },
  { source: '西南', target: '华南', value: 14 },
  { source: '东北', target: '华北', value: 16 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'chord',
  data: { value: { links } },
  scale: {
    color: {
      range: ['#2563EB', '#0F766E', '#D97706', '#7C3AED', '#DC2626', '#0891B2'],
    },
  },
  style: {
    labelFontSize: 12,
    nodeStroke: '#FFFFFF',
    nodeLineWidth: 1,
    linkOpacity: 0.45,
  },
  tooltip: {
    nodeItems: [(d: { key: string; value: number }) => ({ name: d.key, value: `${d.value} 万次` })],
    linkItems: [
      (d: { source: string; target: string; value: number }) => ({
        name: `${d.source} → ${d.target}`,
        value: `${d.value} 万次`,
      }),
    ],
  },
  legend: false,
});

chart.render();
