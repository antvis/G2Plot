# Tree 树图

## 何时使用

- 读者要沿连线追溯父子关系，例如从小组找到所属部门，或从书目主题回到学科。
- 数据有一个根，每个非根节点恰有一个父节点。层级深度可以不同。

## 何时不用

- 要按矩形面积比较各目录的空间占用，选 [treemap 矩形树图](treemap.md)。
- 要看环节间的流量分配，选 [sankey 桑基图](sankey.md)。
- 依赖图存在环或共享子节点时，用网络图保留原关系。不要为凑成树而丢掉一条边。

## 数据要求

传入一个嵌套根对象，用 `name` 显示名称，`children` 存放子节点数组，叶子可以省略 `children`。用 `data: { type: 'inline', value: root }` 包装根对象。单纯展示归属关系无需数值字段或手写坐标。

若输入是 `id`、`parentId` 长表，先按唯一 ID 建索引，再把每个节点挂到父节点的 `children` 下。检查重复 ID、缺失父节点、根的数量和环，确认从根可遍历全部记录。同名节点用 ID 区分，不能按名称合并。

### 先给标签留出空间

先算标签的完整外框，再创建图表。容器变窄时，`autoFit` 会压缩间距，文字和背景不会等比缩小。生成代码时保留对应示例的测量与滚动逻辑，尤其要检查长根名称、最密一层和两端节点。

1. **纵向树**。每个节点提供可区分的 `shortName`，全名用于悬停。用实际字号和字重调用 `measureText`。相邻中心距至少为两个标签宽度之和的一半，加上两侧背景内边距和 8 px 空隙。示例按子树叶数分摊父级宽度。密集层的 `shortName` 只放 2～3 个汉字或唯一编号，不拼接长标题。优先收紧背景内边距，全名留给悬停提示。分支深度不齐时还需核对同层间距。
2. **横向树**。左侧至少预留根标签半宽加背景内边距，右侧预留最长末级名称全宽加圆点和偏移。还要让相邻两列中心距容纳各自的半宽。不要直接套用其他数据的固定留白。
3. **空间不足**。按数据计算绘图区的 `minWidth` 和必要的 `minHeight`，由外层视口 `overflow: auto` 承担滚动。让 G2 继续自适应内层容器，不隐藏、裁切节点或挤压字号。实际页面已有滚动容器时可直接复用。不要把 `overflow` 和最小宽度设在同一个元素上。

## 基础实现（G2 v5）

```ts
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
```

## 常见变体

- **自上而下**。默认布局给出横向位置 `x` 和深度 `y`。节点和连线的纵向比例尺都用递增的 `range`，让根位于顶部。横向保留完整的 `[0, 1]` 域，给两端的标签留出空间。
- **径向树**。用于名称较短、分支较均衡的目录。保留默认归一化布局，将 `2πx` 作为角度、`y` 作为半径。对节点和每条边的两个端点做同样的投影。容器接近正方形时各方向的距离更容易比较。

```ts
/**
 * 径向树图：从馆藏中心向外浏览学科与主题。
 * 各学科及其下属主题共享颜色，节点和连线端点共用径向投影。
 * 标签保持水平，外圈的主题名称沿半径向外偏移。
 */
import { Chart } from '@antv/g2';

const subject = (name: string, color: string, topics: string[]) => ({
  name,
  color,
  children: topics.map((name) => ({ name, color })),
});

const catalog = {
  name: '馆藏',
  color: '#20334A',
  children: [
    subject('自然', '#087F73', ['天文', '地理', '生态']),
    subject('技术', '#3462BD', ['机械', '电子', '计算']),
    subject('人文', '#8153B3', ['历史', '哲学', '语言']),
    subject('艺术', '#BC446A', ['绘画', '音乐', '舞蹈']),
    subject('社会', '#B9531C', ['经济', '法律', '教育']),
    subject('医学', '#60812E', ['解剖', '药理', '护理']),
  ],
};

type Topic = { x: number; y: number; depth: number; data: { color: string } };
type Branch = { source: Topic; target: Topic };
const x = (d: Topic) => d.y * Math.sin(2 * Math.PI * d.x);
const y = (d: Topic) => d.y * Math.cos(2 * Math.PI * d.x);
// 外圈标签较长时增加侧边空间，水平分量也要避开圆点。
const ruler = document.createElement('canvas').getContext('2d')!;
ruler.font = '600 13px sans-serif';
const topics = catalog.children.flatMap(group => group.children);
const half = Math.ceil(Math.max(...topics.map(d => ruler.measureText(d.name).width)) / 2);
const offset = half + 11;
const extent = { domain: [-1.27, 1.27] };

// 将外圈标签放在节点外侧，窄容器保留完整的圆周空间。
// 将滚动限制在图表区域，保留原容器供 G2 自适应。
const container = document.getElementById('container')!;
const viewport = document.createElement('div');
viewport.style.cssText = 'max-width:100%;height:100%;overflow:auto';
container.before(viewport);
viewport.append(container);
container.style.minWidth = `${Math.max(380, 2 * (145 + offset + half))}px`;
container.style.minHeight = '380px';

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'tree',
  data: { type: 'inline', value: catalog },
  insetLeft: Math.max(0, half - 14) * 2,
  insetRight: Math.max(0, half - 14) * 2,
  encode: {
    nodeX: x,
    nodeY: y,
    linkX: (d: Branch) => [x(d.source), x(d.target)],
    linkY: (d: Branch) => [y(d.source), y(d.target)],
    nodeSize: 5,
    linkShape: 'link',
  },
  scale: { nodeX: extent, nodeY: extent, linkX: extent, linkY: extent },
  style: {
    nodeFill: (d: Topic) => d.data.color,
    linkStroke: (d: Branch) => d.target.data.color,
    linkLineWidth: (d: Branch) => d.target.depth === 1 ? 3 : 1.6,
    linkOpacity: 0.6,
  },
  nodeLabels: [
    {
      text: 'name',
      style: {
        textAlign: 'center',
        textBaseline: 'middle',
        fillOpacity: 1,
        dx: (d: Topic) => d.depth === 2 ? offset * x(d) : 0,
        dy: (d: Topic) => d.depth === 2 ? 5 - 20 * y(d) : 5,
        fontSize: (d: Topic) => [17, 14, 13][d.depth],
        fontWeight: 600,
        fill: (d: Topic) => d.depth === 2 ? d.data.color : '#FFF',
        background: true,
        backgroundFill: (d: Topic) => d.depth === 2 ? 'transparent' : d.data.color,
        backgroundPadding: [6, 9],
        backgroundRadius: 16,
      },
    },
  ],
  linkLabels: [],
  tooltip: false,
  animate: false,
});

chart.render();
```

### 横向树图

实验室名称较长时，将深度映射到横轴，同层位置映射到纵轴。节点和连线同时交换坐标。横向树要递归检查所有层，用有无子节点判断叶子。文件与子目录可以同层，不能按固定深度判断。每列分别保存左右最大占用宽度，用相邻列的最大需求确定统一步长。

```ts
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
```

## 样式自定义

| 目标 | 配置 |
|---|---|
| 区分节点和连线 | `style.nodeFill` 设置节点填色，`style.linkStroke` 和 `style.linkLineWidth` 控制连线 |
| 固定节点大小 | `encode.nodeSize` 使用常量，避免把深度误读为数值 |
| 提高文字辨识度 | 在密集树的 `nodeLabels` 中用 `d.data.shortName` 取显示名，把背景内边距计入宽度，用不透明底色隔开连线 |
| 保留同级输入顺序 | 设置 `layout.sortBy: () => 0`，避免按汇总值重排 |

## 易错点（v4 → v5）

| 易错写法 | 修正 |
|---|---|
| 使用 `new Tree()`、`chart.source()` 或 `xField` | 使用 `Chart`、`chart.options()` 和 `type: 'tree'` |
| 把根包装为单元素数组，或把业务子节点写进视图的 `children` | 把完整的树放在 `data.value`，业务层级只在数据内部递归 |
| 只改节点坐标，导致线条不经过节点 | 同步调整 `nodeX`、`nodeY` 和 `linkX`、`linkY`，边通道分别返回起止两端的值 |
| 在极坐标下直接套用点标签 | G2 5.4.8 中可能触发圆弧标签定位错误。径向示例在直角坐标中投影并保留水平文字 |
| 只检查文字宽度 | 把背景、边框和空隙一起计入布局，避免后绘制的卡片遮住前一张的文字 |

生成后逐个检查标签回调实际返回的文本。密集层不要回退到长全名。对于带序号的名称，例如“2.1 缺失值处理”，按输入顺序布局，节点仅显示“缺失值”，悬停显示含序号的全名。若序号本身是识别依据，可反过来只显示序号。

## 完整案例

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [基础树图](../examples/tree/basic.ts) | 产品中心的部门和团队归属 | 按深度区分底色、短标签与悬停全名 |
| [径向树图](../examples/tree/radial.ts) | 馆藏学科与主题分类 | 径向投影、分支配色、外圈标签沿半径偏移 |
| [横向树图](../examples/tree/horizontal.ts) | 研究中心与实验室归属 | 交换节点与边的坐标、平滑连线、按名称实测两侧留白 |
