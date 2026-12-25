# Partition 矩形分区图

> 组件用途：按层级深度对齐的矩形分区图（冰柱图 / Icicle Chart），用矩形宽度表达数值分配与层级构成，适合比较同层占比和自上而下的预算、成本、销售拆解。

## 何时使用

- **按深度对齐的层级占比**：预算、成本、销售额等需要沿统一深度轴逐层拆解的场景
- **冰柱图式浏览与下钻**：既要看到总体与各分支的对应边界，又希望点击非叶节点展开子树
- **比较预算与已分配余额**：利用 `layout.fillParent: false` 直接展示父级预算下未分配的绝对留白
- **名称较长的层级展示**：交换 `x` / `y` 通道改为横向展开，提高长业务名称的可读性

## 何时不用

- **关注嵌套面积利用效率而非深度对齐** → 用 [treemap 矩形树图](treemap.md)
- **只关注节点隶属与父子连线，不比较数值大小** → 用 [tree 树图](tree.md)
- **需要径向同心圆环（旭日图 / sunburst）** → `sunburst` 依赖 `@antv/g2-extension-plot` 扩展包，当前仓库与评测环境不纳入；直角冰柱图请用 `partition`
- **表达来源 → 去向的流量关系或跨分支汇合** → 用 [sankey 桑基图](sankey.md)
- **单层类别构成或跨类别精确对比** → 用 [column 柱状图](column.md) / [bar 条形图](bar.md) 或堆叠柱状图

## 数据要求

- **根数组格式**：`data` 必须是树根数组 `[root]`（支持多根 `[rootA, rootB]`），**不能**写成 `treemap`/`sunburst` 的 `{ value: root }` 对象包装
- **递归层级**：通过 `children` 嵌套子节点；允许不等深层级，叶节点可省略 `children`
- **所有节点显式有数值**：`partition` **不会**自动累加子节点；根节点和中间节点缺少数值会按 `0` 计算，导致宽度为 `0`、子节点起点全为 `x = 0` 并严重重叠
- **单一事实源与避免重复累计**：原始数据只有叶节点明细时，渲染前自底向上递归汇总父节点；若数据已含父节点汇总，**不要**再把父子数值相加，以免重复计算
- **宽度与面积不可跨深度相加**：同一笔业务量会在根节点、中间节点和叶节点重复出现，不能把所有矩形宽度或面积之和解释为总体业务数值
- **`fillParent` 语义**：
  - `fillParent: true`（默认）：正宽父节点下的子节点按兄弟节点数值比例铺满父宽（例如父节点 `100`、子节点 `30` 和 `20`，实际占宽 `60` 和 `40`）
  - `fillParent: false`：子节点严格按自身数值占宽（如上例占宽 `30` 和 `20`，右侧 `50` 为未分配余额）；此时各层必须满足 `sum(children) <= parent.value`，否则子节点会向右越界并重叠相邻分支
- **同名节点区分**：不同父级下允许出现同名子节点（如 `数码家电 / 配件` 与 `户外运动 / 配件`），G2 内部以 `path` 数组作为唯一 `key`；提示与汇总索引应使用完整路径（如 `d.path.join(' / ')`）
- **异常值与边界处理**：
  - `fillParent: true` 且兄弟节点全为 `0` 时，G2 会按 `1 / siblingsCount` 均分父宽，**制造虚假等比**；应改为 `fillParent: false` 或显式标注“全零无占比”
  - `NaN` / `null` / `undefined` 会被转为 `0`；负值会导致总和失真、矩形反向或越界；`Infinity` 会导致子节点消失；渲染前应校验非负有限数值，不通过取绝对值掩盖负值，也不把缺失值伪装为真实零值
  - 空数组 `[]` 会无报错渲染为空白画布
- **自定义业务字段**：通过 `encode.name` 与 `encode.value` 映射字段名（`layout.nameField` / `layout.valueField` 在 `partition` 复合 mark 中会被忽略）
- **展平后的数据结构**：`partition` 内部先将树展平为矩形数组，回调中拿到的是展平记录：`{ name, value, depth, path, 'ancestor-node', childNodeCount, x, y, [encode.value] }`；**原始节点的其他额外字段会被丢弃**，且不存在 d3-hierarchy 的 `d.data`

## 基础实现（G2 v5）

```ts
/**
 * 基础矩形分区图（冰柱图）：企业年度预算构成
 * 场景：按深度对齐展示“总预算 → 一级部门 → 二级团队 → 业务专项”的层级预算分配
 * 要点：
 * - data 为树根数组 [root]，所有层级的节点都显式给出正数 budget
 * - 使用 encode.name / encode.value 映射自定义业务字段（而非 layout.nameField / valueField）
 * - 通过 scale.y.range: [0, 1] 让根节点位于顶部、子节点逐层向下展开
 * - 通过 d.path[1] || d.path[0] 按一级部门统一着色（避免 d['ancestor-node'] 仅返回自身名称）
 * - 覆盖默认 axis.x.title（否则会显示 "Time/Order"），并保留 labels 的 pointerEvents: 'none'
 */
import { Chart } from '@antv/g2';

const budgetData = [
  {
    unit: '年度总预算',
    budget: 1600,
    children: [
      {
        unit: '产品研发',
        budget: 640,
        children: [
          {
            unit: '前端平台',
            budget: 260,
            children: [
              { unit: 'Web 应用', budget: 150 },
              { unit: '设计系统', budget: 110 },
            ],
          },
          {
            unit: '核心后端',
            budget: 220,
            children: [
              { unit: '交易引擎', budget: 130 },
              { unit: '数据服务', budget: 90 },
            ],
          },
          {
            unit: '移动端',
            budget: 160,
            children: [
              { unit: 'iOS', budget: 90 },
              { unit: 'Android', budget: 70 },
            ],
          },
        ],
      },
      {
        unit: '市场营销',
        budget: 400,
        children: [
          {
            unit: '数字获客',
            budget: 220,
            children: [
              { unit: '搜索广告', budget: 130 },
              { unit: '内容投放', budget: 90 },
            ],
          },
          {
            unit: '品牌活动',
            budget: 180,
            children: [
              { unit: '行业峰会', budget: 100 },
              { unit: '品牌传播', budget: 80 },
            ],
          },
        ],
      },
      {
        unit: '运营支持',
        budget: 320,
        children: [
          {
            unit: '客户成功',
            budget: 180,
            children: [
              { unit: '企业服务', budget: 110 },
              { unit: '技术支持', budget: 70 },
            ],
          },
          { unit: '职能保障', budget: 140 },
        ],
      },
      {
        unit: '基础设施',
        budget: 240,
        children: [
          { unit: '云资源', budget: 140 },
          { unit: '研发效能', budget: 100 },
        ],
      },
    ],
  },
];

const totalBudget = budgetData[0].budget;

type PartitionDatum = {
  name: string;
  value: number;
  depth: number;
  path: string[];
};

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'partition',
  data: budgetData,
  encode: {
    name: 'unit',
    value: 'budget',
    color: (d: PartitionDatum) => d.path[1] || d.path[0],
  },
  scale: {
    y: { range: [0, 1] },
    color: {
      domain: ['年度总预算', '产品研发', '市场营销', '运营支持', '基础设施'],
      range: ['#334155', '#1D4ED8', '#0F766E', '#B45309', '#6D28D9'],
    },
  },
  labels: [
    {
      text: (d: PartitionDatum) => d.name,
      position: 'inside',
      style: {
        fill: '#FFFFFF',
        fontSize: 12,
        fontWeight: 500,
        pointerEvents: 'none',
      },
      transform: [{ type: 'overflowHide' }],
    },
  ],
  style: {
    inset: 1,
    stroke: '#FFFFFF',
    lineWidth: 1,
  },
  axis: {
    x: { title: '预算金额（万元）' },
    y: false,
  },
  legend: false,
  tooltip: {
    title: (d: PartitionDatum) => d.path.join(' / '),
    items: [
      (d: PartitionDatum) => ({
        name: '预算金额',
        value: `${d.value} 万元`,
      }),
      (d: PartitionDatum) => ({
        name: '占总预算',
        value: `${((d.value / totalBudget) * 100).toFixed(1)}%`,
      }),
    ],
  },
});

chart.render();
```

## 常见变体

| 变体 | 关键改动 | 完整案例 |
|---|---|---|
| 自底向上汇总 + 同级排序 | 递归汇总叶节点 + `layout.sort` + `path` 索引区分上级占比与总占比 | [sorted.ts](../examples/partition/sorted.ts) |
| 绝对宽度与未分配余额 | `layout.fillParent: false` + `type: 'view'` 包裹关闭 `drillDown` | [allocation.ts](../examples/partition/allocation.ts) |
| 交互下钻与自定义面包屑 | `type: 'view'` + `marginTop` + `interaction.drillDown.breadCrumb` + `elementHighlight: true` | [drill-down.ts](../examples/partition/drill-down.ts) |
| 横向展开（长名称） | `encode: { x: 'y', y: 'x' }` + `scale.y.range: [0, 1]` + `axis: { x: false, y: { title } }` | [horizontal.ts](../examples/partition/horizontal.ts) |

### 自底向上汇总与排序

`layout.sort(a, b)` 接收的是**原始节点对象**（不是展平后的记录）。若数据只有叶节点数值，先递归汇总父级：

```ts-snippet
function aggregateTree(node: RawCategory): AggregatedCategory {
  if (!node.children?.length) return { name: node.name, value: node.value ?? 0 };
  const children = node.children.map(aggregateTree);
  return { name: node.name, value: children.reduce((s, c) => s + c.value, 0), children };
}

chart.options({
  type: 'partition',
  data: [aggregateTree(rawRoot)],
  encode: { name: 'name', value: 'value', color: (d) => d.path[1] || d.path[0] },
  // 自定义字段时 sort 仍接收原始节点对象；TS strict 模式下 PartitionNode 仅声明 name/value
  layout: { sort: (a, b) => b.value - a.value },
});
```

### 绝对宽度（未分配余额）

父节点表示批准预算、子节点表示已分配项目时，关闭 `fillParent` 以保留未分配留白，同时保证 `sum(children) <= parent.value`：

```ts-snippet
chart.options({
  type: 'view',
  children: [{
    type: 'partition',
    data: allocationData,
    layout: { fillParent: false },
    interaction: { drillDown: false, elementHighlight: true },
  }],
});
```

### 下钻交互与面包屑（G2 5.4.9）

顶层直接写 `type: 'partition'` 时，G2 5.4.9 会默认开启 `drillDown: true`（在 `y: 4` 处生成英文 `root` 面包屑），并覆盖用户传入的自定义 `breadCrumb` 或 `drillDown: false`；用 `type: 'view'` 包裹即可正常覆盖。

下钻到非首个分支时，x 轴会保留该分支原始区间偏移（如 `[900, 1500]` 而非归零到 `[0, 600]`），节点精确金额应以 Tooltip 为准。

```ts-snippet
chart.options({
  type: 'view',
  marginTop: 32,
  children: [{
    type: 'partition',
    data: costData,
    interaction: {
      drillDown: {
        breadCrumb: {
          rootText: '全部成本',
          y: -12,
          style: { fill: '#334155', fontSize: 12, textBaseline: 'bottom' },
          active: { fill: '#1D4ED8' },
        },
      },
      elementHighlight: true,
    },
  }],
});
```

### 方向切换（纵向自上而下 / 横向）

- **默认（不设 `scale.y.range`）**：根节点在底部，子节点向上堆叠（类似火焰图）。
- **纵向自上而下（冰柱图）**：设 `scale: { y: { range: [0, 1] } }`，根节点位于顶部。
- **横向（左 → 右）**：交换 `encode: { x: 'y', y: 'x' }` 并配 `scale: { y: { range: [0, 1] } }`、`axis: { x: false, y: { title: '...' } }`。**不要**使用 `coordinate.transform: [{ type: 'reflectY' }]`（G2 5.4.9 不存在）或 `coordinate.transform: [{ type: 'transpose' }]`（G2 5.4.9 下 `partition` 矩形会被偏移到画布左侧负坐标）。

### 多根对比

`data` 直接传入多个根对象 `[rootA, rootB]`，布局会按数组顺序将各根节点沿数值轴首尾拼接；适合并列比较两个或多个独立顶层体系，无需虚构公共根节点。

```ts-snippet
const data = [
  { name: 'Q1 支出', value: 420, children: [{ name: '研发', value: 260 }, { name: '市场', value: 160 }] },
  { name: 'Q2 支出', value: 480, children: [{ name: '研发', value: 290 }, { name: '市场', value: 190 }] },
];
```

### 缺失值、零值与异常值预处理

渲染前校验数值有效性，避免把 `null`/缺失值伪装为真实 `0`，也不要用 `Math.abs()` 掩盖负值；对可空字段调用 `toFixed()` 前先判空：

```ts-snippet
const cleanNode = (node: RawNode): CleanNode | null => {
  if (!node.children?.length) {
    if (typeof node.value !== 'number' || !Number.isFinite(node.value) || node.value < 0) return null;
    return { name: node.name, value: node.value };
  }
  const children = node.children.map(cleanNode).filter((c): c is CleanNode => c !== null);
  return { name: node.name, value: children.reduce((s, c) => s + c.value, 0), children };
};
const formatPct = (val: number | null, total: number) =>
  val !== null && Number.isFinite(val) && total > 0 ? `${((val / total) * 100).toFixed(1)}%` : '—';
```

> 若某分支下有效子节点全为 `0`，配合 `layout.fillParent: false` 或在 Tooltip 中注明「全零无占比」，避免默认 `fillParent: true` 按 `1 / n` 均分制造虚假比例。

## 样式自定义

| 定制项 | 写法 | 说明 |
|---|---|---|
| 自定义字段映射 | `encode: { name: 'unit', value: 'budget' }` | 唯一生效方式；`layout.nameField` / `valueField` 会被忽略 |
| 按一级分支着色 | `encode: { color: (d) => d.path[1] || d.path[0] }` | 同一子树同色，根节点回退 `d.path[0]` |
| 高对比分类调色板 | `scale: { color: { domain: [...], range: [...] } }` | 配白色文字时建议背景对比度 ≥ 4.5:1 |
| 纵向自上而下 | `scale: { y: { range: [0, 1] } }` | 根节点移到顶部；默认根节点在底部 |
| 矩形间隙与描边 | `style: { inset: 1, stroke: '#FFFFFF', lineWidth: 1 }` | 清晰分隔相邻同色兄弟节点 |
| 内部标签与防遮挡 | `labels: [{ text: (d) => d.name, position: 'inside', style: { pointerEvents: 'none' }, transform: [{ type: 'overflowHide' }] }]` | `overflowHide` 自动隐藏小矩形文字；`pointerEvents: 'none'` 防止拦截悬停与点击 |
| 覆盖默认轴标题 | `axis: { x: { title: '预算金额（万元）' }, y: false }` | 默认 `axis.x.title` 为 `'Time/Order'`，务必覆盖 |
| 关闭冗余图例 | `legend: false` | 分支标签已在矩形内展示时通常关闭图例 |
| 完整路径 Tooltip | `tooltip: { title: (d) => d.path.join(' / '), items: [...] }` | 区分同名节点，标明单位和占比口径（上级 vs 总体） |
| 启用/关闭下钻 | `type: 'view'` + `marginTop` + `children` 内设 `interaction: { drillDown: ..., elementHighlight: true }` | 仅在 `view` 包裹下能可靠关闭默认下钻或自定义面包屑；`marginTop` 配合负值 `breadCrumb.y` 防止遮挡首行矩形 |

## 易错点（v4 / G2Plot v2 → G2 v5）

| ❌ 错误（幻觉高发） | ✅ 正确 |
|---|---|
| `data: { value: root }`（sunburst / treemap 写法） | `data: [root]`（树根数组；传对象会报 `t.forEach is not a function`） |
| 根节点或中间节点不写 `value` | 每层显式提供数值（缺根值会宽度为 `0` 并导致子节点从 `x=0` 叠在一起） |
| `layout: { nameField: 'unit', valueField: 'budget' }` | `encode: { name: 'unit', value: 'budget' }`（`layout.*Field` 会被忽略） |
| `encode: { color: (d) => d['ancestor-node'] }` | `encode: { color: (d) => d.path[1] || d.path[0] }`（G2 5.4.9 中该字段恒等于节点自身名称） |
| 回调里写 `d.data.name` 或读取原始额外字段 | 数据已展平，直接用 `d.name` / `d.value` / `d.depth` / `d.path`；额外字段会被丢弃 |
| 把 `layout.sort` 当作接收展平节点 | `sort(a, b)` 接收原始输入节点（如 `a.budget` / `b.budget`） |
| `coordinate: { transform: [{ type: 'reflectY' }] }` | G2 5.4.9 会报 `Unknown Component: coordinate.reflectY`；改用 `scale: { y: { range: [0, 1] } }` |
| `coordinate: { transform: [{ type: 'transpose' }] }` | G2 5.4.9 下 `partition` 会偏到画布左侧负坐标；改用 `encode: { x: 'y', y: 'x' }` |
| `coordinate: { type: 'polar' }` 想画旭日图 | `partition` 不支持极坐标旭日图，仅渲染畸变矩形 |
| `layout: { direction: 'horizontal' }` | 不存在该配置，改用 `encode: { x: 'y', y: 'x' }` |
| 顶层直接传 `interaction: { drillDown: false }` 或自定义 `breadCrumb` | G2 5.4.9 顶层会被默认 `drillDown: true` 覆盖；用 `type: 'view'` 包裹后再配置 |
| 自定义 `interaction` 时漏写 `elementHighlight: true` | 需同时保留 `elementHighlight: true` 才能维持悬停高亮 |
| 不覆盖默认 `axis.x.title` | 会显示无业务意义的 `'Time/Order'` |
| `labels` 漏写 `pointerEvents: 'none'` | 文字可能拦截鼠标事件，影响悬停提示与点击下钻 |
| `fillParent: false` 下子节点合计大于父节点 | 会向右越界并重叠相邻分支，需保证 `sum(children) <= parent.value` |
| `fillParent: true` 下子节点全为 `0` | G2 会按 `1 / n` 均分父宽制造虚假比例，应显式说明或改用 `fillParent: false` |
| 把不同深度的矩形面积相加当作总量 | 各深度重复表达同一批业务量，不能跨深度累加 |
| 使用 `new Partition()` / `new Sunburst()` / `@antv/g2plot` | 使用 `import { Chart } from '@antv/g2'` + `chart.options({ type: 'partition', ... })` |

## 完整案例

每个案例的元信息（场景与关键配置），代码均通过 `npm run validate` 与浏览器渲染验证：

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/partition/basic.ts) | 企业年度预算构成（4 层单根冰柱图） | `encode.name/value` 自定义字段、`scale.y.range: [0, 1]`、一级分支高对比着色、完整路径 Tooltip |
| [sorted.ts](../examples/partition/sorted.ts) | 电商商品类目销售贡献（排序、不等深、同名节点） | 自底向上汇总 `aggregateTree`、`layout.sort` 降序、`path` 区分同名节点与上级/总体占比 |
| [allocation.ts](../examples/partition/allocation.ts) | 部门批准预算与项目已分配金额（未分配留白） | `layout.fillParent: false`、`type: 'view'` 关闭下钻、Tooltip 展示已分配与未分配余额 |
| [drill-down.ts](../examples/partition/drill-down.ts) | 企业多层级成本结构下钻探索 | `type: 'view'` + `marginTop` + `interaction.drillDown.breadCrumb` + `elementHighlight: true` |
| [horizontal.ts](../examples/partition/horizontal.ts) | 云平台各模块月度资源费用（长名称横向展开） | `encode: { x: 'y', y: 'x' }` + `scale.y.range: [0, 1]` + `axis: { x: false, y: { title } }` |
