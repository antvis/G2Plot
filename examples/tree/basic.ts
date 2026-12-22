/**
 * 基础树图：从产品中心逐层查看团队归属。
 * 用于单一汇报关系，根在上方，节点位置由 children 层级决定。
 * 节点显示简短的团队名称，悬停查看全名。
 */
import { Chart } from '@antv/g2';

const organization = {
  name: '产品中心',
  shortName: '产品中心',
  children: [
    {
      name: '研发部',
      shortName: '研发部',
      children: [
        { name: '前端研发组', shortName: '前端' },
        { name: '平台研发组', shortName: '平台' },
      ],
    },
    {
      name: '设计部',
      shortName: '设计部',
      children: [
        { name: '交互设计组', shortName: '交互' },
        { name: '视觉设计组', shortName: '视觉' },
      ],
    },
    {
      name: '运营部',
      shortName: '运营部',
      children: [
        { name: '内容运营组', shortName: '内容' },
        { name: '增长运营组', shortName: '增长' },
      ],
    },
  ],
};

type Team = { depth: number; data: { shortName: string } };
// 等距叶子的间距必须容纳文字、两侧背景和相邻卡片间的空隙。
type TeamData = { shortName: string; children?: TeamData[] };
const ruler = document.createElement('canvas').getContext('2d')!;
const fontSize = (depth: number) => [16, 14, 13][depth] ?? 13;
let slot = 0;
function measure(node: TeamData, depth = 0): number {
  const span = node.children?.reduce((sum, child) => sum + measure(child, depth + 1), 0) || 1;
  ruler.font = `600 ${fontSize(depth)}px sans-serif`;
  slot = Math.max(slot, (ruler.measureText(node.shortName).width + 8) / span);
  return span;
}
const leaves = measure(organization);

// 将滚动限制在图表区域，保留原容器供 G2 自适应。
const container = document.getElementById('container')!;
const viewport = document.createElement('div');
viewport.style.cssText = 'max-width:100%;height:100%;overflow:auto';
container.before(viewport);
viewport.append(container);
// 先压缩卡片留白，仍放不下时再滚动，保留至少 4 px 内边距。
const available = (viewport.clientWidth - 32) / leaves;
const pad = Math.max(4, Math.min(12, Math.floor((available - slot) / 2)));
container.style.minWidth = `${32 + Math.ceil(leaves * (slot + 2 * pad))}px`;

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'tree',
  data: { type: 'inline', value: organization },
  // 同层相邻叶子等距，避免跨组留白挤压组内标签。
  layout: { separation: () => 1 },
  scale: {
    nodeX: { domain: [0, 1] },
    linkX: { domain: [0, 1] },
    nodeY: { range: [0.12, 0.88] },
    linkY: { range: [0.12, 0.88] },
  },
  encode: { nodeSize: 5 },
  style: { nodeFill: '#3556C4', linkStroke: '#A8B9E7', linkLineWidth: 2 },
  nodeLabels: [
    {
      text: (d: Team) => d.data.shortName,
      style: {
        textAlign: 'center',
        textBaseline: 'middle',
        fillOpacity: 1,
        dy: 5,
        fontSize: (d: Team) => fontSize(d.depth),
        fontWeight: 600,
        fill: (d: Team) => d.depth === 0 ? '#FFFFFF' : '#213970',
        background: true,
        pointerEvents: 'none',
        backgroundPointerEvents: 'none',
        backgroundFill: (d: Team) => ['#294BB2', '#E1E9FF', '#F5F7FF'][Math.min(2, d.depth)],
        backgroundStroke: (d: Team) => ['#294BB2', '#B2C5F4', '#D7E1FF'][Math.min(2, d.depth)],
        backgroundPadding: [8, pad],
        backgroundRadius: 8,
      },
    },
  ],
  linkLabels: [],
  tooltip: { nodeTitle: 'name', nodeItems: [{ field: 'depth', name: '深度' }] },
  animate: false,
});

chart.render();
