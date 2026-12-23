# Chord 弦图

> 组件用途：在圆环上排列节点，并用带粗细的弧带（弦）连接任意两点，直观展示多方之间的相互往来、双向流转或关系强度（允许存在环路）。

## 何时使用

- **双向或多向往来**：如城市/区域人口迁徙、跨区网络流量、国家贸易往来，同一对节点之间常有双向流量（A → B 与 B → A）
- **允许成环的流转关系**：如 App 页面间回跳、部门间相互提单协作，需要保留闭环而不是强行拆成无环路径
- **节点数适中（建议 4~12 个）**：圆周空间有限，节点在 12 个以内时弦带层次最清晰

## 何时不用

- **存在明确上下游层级且无环的流转路径**（如访问 → 注册 → 激活 → 付费）→ 用 `sankey` 桑基图，层级阅读顺序更直观
- **单一线性转化链路、没有分支或回流** → 用 `funnel` 漏斗图
- **节点数过多（> 15 个）或需要精确对比每一对单元格数值** → 弦带会严重重叠，改用 `heatmap` 矩阵热力图
- **只表达单向父子归属关系**（如组织架构、文件夹树）→ 用 `tree` 树图或 `treemap` 矩形树图

## 数据要求

- 每条链接记录表示一条关系，包含 `source`（起点节点）、`target`（终点节点）和 `value`（非负数值权重）
- 推荐将 `data` 包装为 `{ value: { links } }` 或 `{ value: { nodes, links } }`；省略 `nodes` 时 G2 会自动从 `links` 的端点去重推导节点（在 `@antv/g2` 5.4.9 中内部也兼容直接传数组，但统一用 `{ value: { links } }` 更清晰、与 `sankey` 保持一致）
- 若需固定节点排列顺序：显式传入 `nodes: [{ key: '节点名' }, ...]`，并设置 `layout.sortBy: null`（此时需列全 `links` 中的所有端点，避免名称不一致产生孤立或重复节点）
- `value` 必须是 `number` 类型，接口返回字符串数字时需先 `Number()` 转换；`value` 为 `0` 或缺失时，G2 底层默认权重逻辑（`edge.value || 1`）会将其当作 `1`，因此需提前过滤无效或零权重边
- 字段名不是默认的 `source` / `target` / `value` 时，通过 `encode` 重新映射：

```ts-snippet
data: { value: { links: records } },
encode: { source: 'from', target: 'to', value: 'count' },
```

## 基础实现（G2 v5）

```ts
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
```

## 常见变体

| 变体 | 关键改动 | 完整案例 |
|---|---|---|
| 自定义节点顺序、弧宽间距与排序 | `data: { value: { nodes, links } }` + `layout: { nodeWidthRatio, nodePaddingRatio, sortBy }` + `style.labelFontWeight` | [custom-layout.ts](../examples/chord/custom-layout.ts) |
| 自定义字段映射与中性弦色 | `encode: { source: 'from', target: 'to', value: 'count' }` + `style.linkFill` 统一中性色突出节点 | [custom-fields.ts](../examples/chord/custom-fields.ts) |

## 样式自定义

| 需求 | G2 v5 配置 | 说明 |
|---|---|---|
| 调整节点弧带厚度 | `layout: { nodeWidthRatio: 0.08 }` | 范围 `(0, 1)`，默认 `0.05` |
| 调整节点间留白比例 | `layout: { nodePaddingRatio: 0.06 }` | 范围 `[0, 1)`，默认 `0.1` |
| 控制节点排序方式 | `layout: { sortBy: 'weight' }` | 支持 `'id' \| 'weight' \| 'frequency' \| null \| ((a, b) => number)` |
| 自定义节点调色板 | `scale: { color: { range: [...] } }` | 仅作用于节点多边形，见下方易错点 |
| 统一弦带填充色 | `style: { linkFill: '#94A3B8', linkOpacity: 0.45 }` | 弦带样式统一使用 `link` 前缀（默认 `opacity: 0.5`） |
| 节点描边与线宽 | `style: { nodeStroke: '#FFFFFF', nodeLineWidth: 1 }` | 节点样式统一使用 `node` 前缀 |
| 节点标签样式 | `style: { labelFontSize: 12, labelFontWeight: 'bold' }` | 标签样式统一使用 `label` 前缀，默认 `position: 'outside'` |
| 定制节点与弦的提示框 | `tooltip: { nodeItems, linkItems }`（静态标题可用 `nodeTitle: () => '...'`） | 必须使用扁平前缀键；节点含 `d.key` / `d.value`，弦含 `d.source` / `d.target` / `d.value` |

## 易错点

1. **禁止使用 G2Plot v2 `Chord` API**：不能写 `new Chord('container', { data, sourceField, targetField, weightField })`；G2 v5 统一用 `new Chart({ container: 'container', autoFit: true })` + `chart.options({ type: 'chord', ... })`。
2. **`data` 推荐显式包装为 `{ value: { links } }`**：不要写 `data: { links }`（缺少 `value` 包装可能导致数据加载异常）；需要指定节点时写成 `data: { value: { nodes, links } }`，同时设 `layout.sortBy: null` 保留输入顺序。
3. **`@antv/g2` 5.4.9 的弦色与 `scale` 作用域限制**：查看源码 `node_modules/@antv/g2/lib/mark/chord.js` 可知，① `scale` 只传递给节点 mark，不会传递给弦 mark，因此自定义 `scale.color.range` 仅改变节点弧的颜色，弦仍按默认色板着色；② 内部解构 `linkEncode` 时读取的是 `linkEncodeColor` 而非 `color`，因此 `encode: { linkColor: 'target' }` 不会生效，弦默认始终按 `d.source` 着色。若要视觉统一且避免节点与弦色系错位，可显式设置 `style: { linkFill: '#94A3B8', linkOpacity: 0.45 }`。
4. **区分 `node` / `link` / `label` 样式前缀**：弦图由节点、弦带和外部标签组合而成，描边与透明度需加前缀（`nodeStroke`、`linkOpacity`、`linkFill`、`labelFontSize`），直接写 `opacity` 或 `fill` 可能无法精确命中目标层。
5. **零值边会被默认回退为 `1`**：底层布局默认 `sourceWeight: (edge) => edge.value || 1` 与 `targetWeight: (edge) => edge.value || 1`，传入 `value: 0` 会被绘制成权重 `1` 的细弦；构建 `links` 前应先过滤 `value <= 0` 的记录。
6. **`tooltip` 必须使用扁平前缀键 `nodeItems` / `linkItems`（以及 `nodeTitle` / `linkTitle`）**：G2 内部通过 `subTooltip(tooltip, 'node' | 'link')` 按键名前缀提取（如 `nodeItems` → `items`），若写成嵌套对象 `tooltip: { node: { items }, link: { items } }` 会被静默忽略并回退到默认文案（`source -> target` 与裸数值）。此外，静态标题需写成函数（如 `linkTitle: () => '跨区流向'`），直接传普通字符串会被 G2 当作数据字段名查找而留空。
7. **节点过多时弦带重叠不可读**：超过 12~15 个节点时圆周弧段极窄、标签与弦互相遮挡，应先合并小流量节点为「其他」，或改用 `heatmap` 矩阵热力图展示完整两两关系。

## 完整案例

| 案例 | 场景说明 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/chord/basic.ts) | 6 个业务区域之间的双向流量弦图 | `type: 'chord'`、`data: { value: { links } }`、`scale.color.range`、`tooltip.nodeItems / linkItems` |
| [custom-layout.ts](../examples/chord/custom-layout.ts) | App 核心页面跳转弦图（允许回跳） | 显式 `nodes`、`layout.nodeWidthRatio / nodePaddingRatio / sortBy: 'weight'`、`style.labelFontWeight` |
| [custom-fields.ts](../examples/chord/custom-fields.ts) | 部门协作流转弦图（自定义字段名） | `encode: { source: 'from', target: 'to', value: 'count' }`、`layout.sortBy: null`、`style.linkFill` 统一中性弦色 |
