/**
 * 横向树图：从研究院向右查找研究中心与实验室的隶属关系。
 * 适用于末级名称较长的组织架构。交换深度与同层位置，
 * 同时调整连线端点，在右侧为完整的实验室名称留出空间。
 */
import { Chart } from '@antv/g2';

const institute = {
  name: '研究院',
  children: [
    { name: '计算中心', children: [
      { name: '高性能计算与系统实验室' },
      { name: '分布式存储技术实验室' },
      { name: '智能计算平台实验室' },
    ] },
    { name: '智能中心', children: [
      { name: '多模态感知与理解实验室' },
      { name: '自然语言处理实验室' },
      { name: '机器人学习实验室' },
    ] },
    { name: '交叉中心', children: [
      { name: '生物医学成像实验室' },
      { name: '科学数据可视化实验室' },
    ] },
  ],
};

type Unit = { name: string; children?: Unit[] };
type Lab = { depth: number; children?: unknown[] };
const leaf = (d: Lab) => !d.children?.length;
const horizontal = { domain: [0, 1] };
const vertical = { domain: [0, 1], range: [0, 1] };
// 根节点居中，右侧实验室名称左对齐，两端需要不同的留白。
const ruler = document.createElement('canvas').getContext('2d')!;
const left: number[] = [];
const right: number[] = [];
let leaves = 0;
function measure(unit: Unit, depth = 0) {
  const terminal = !unit.children?.length;
  ruler.font = terminal ? '14px sans-serif' : '600 15px sans-serif';
  const width = Math.ceil(ruler.measureText(unit.name).width);
  const half = Math.ceil(width / 2) + 6;
  left[depth] = Math.max(left[depth] ?? 0, terminal ? 5 : half);
  right[depth] = Math.max(right[depth] ?? 0, terminal ? width + 20 : half);
  if (terminal) leaves++;
  unit.children?.forEach(child => measure(child, depth + 1));
}
measure(institute);

// 各层中心等距，取相邻两列所需间距的最大值。
const last = left.length - 1;
const step = Math.max(...left.slice(1).map((half, i) => right[i] + half + 10));

// 将滚动限制在图表区域，保留原容器供 G2 自适应。
const container = document.getElementById('container')!;
const viewport = document.createElement('div');
viewport.style.cssText = 'max-width:100%;height:100%;overflow:auto';
container.before(viewport);
viewport.append(container);
container.style.minWidth = `${Math.ceil(32 + left[0] + last * step + right[last])}px`;
container.style.minHeight = `${32 + leaves * 36}px`;

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'tree',
  insetLeft: left[0],
  insetRight: right[last],
  layout: { separation: () => 1 },
  data: { type: 'inline', value: institute },
  encode: {
    nodeX: 'y', nodeY: 'x',
    linkX: 'y', linkY: 'x',
    nodeSize: 5,
    linkShape: 'smooth',
  },
  scale: { nodeX: horizontal, linkX: horizontal, nodeY: vertical, linkY: vertical },
  style: {
    nodeFill: (d: Lab) => leaf(d) ? '#078478' : '#153D42',
    linkStroke: '#87C7BC',
    linkLineWidth: 2,
  },
  nodeLabels: [
    {
      text: 'name',
      style: {
        textAlign: (d: Lab) => leaf(d) ? 'left' : 'center',
        textBaseline: 'middle',
        fillOpacity: 1,
        dx: (d: Lab) => leaf(d) ? 12 : 0,
        dy: 5,
        fontSize: (d: Lab) => leaf(d) ? 14 : 15,
        fontWeight: (d: Lab) => leaf(d) ? 400 : 600,
        fill: (d: Lab) => d.depth === 0 ? '#FFF' : '#133E42',
        background: true,
        backgroundFill: (d: Lab) => leaf(d) ? 'transparent' : d.depth === 0 ? '#153D42' : '#D5F3E9',
        backgroundPadding: [8, 6],
        backgroundRadius: 5,
      },
    },
  ],
  linkLabels: [],
  tooltip: false,
  animate: false,
});

chart.render();
