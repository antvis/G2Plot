# Venn 韦恩图

> 组件用途：展示 2~4 个集合之间的重叠、交集与并集关系，用重叠区域大小直观表达各集合及交集的规模。

## 何时使用

- **集合交集与重叠分析**：渠道用户重合、会员权益重叠、岗位技能覆盖、标签人群交集
- **多群体共有与独有对比**：比较 2~4 个群体的规模以及两两/多方共有的部分
- **偏直观表达规模关系**：关注「谁和谁重叠、大致重叠多少」，而非逐项精确读数

## 何时不用

- **单集合占比/构成** → 用 `pie` 饼图
- **需要精确比较各类别数值** → 用 `bar` / `column` 柱状图或表格
- **集合数超过 4 个，或需要查看全部交集明细** → 重叠区域过多难以辨认，改用 UpSet 图、矩阵热力图或表格，或拆分为多个 2~3 集合韦恩图
- **层次/归属关系** → 用 `tree` 树图 / `treemap` 矩形树图
- **流转/往来关系** → 用 `sankey` 桑基图 / `chord` 弦图

## 数据要求

- 使用 `type: 'inline'` 数据，每行代表一个集合或交集：
  - `sets`：字符串数组，单集合写 `['A']`，两集合交集写 `['A', 'B']`，三集合交集写 `['A', 'B', 'C']`
  - `size`：`number` 类型，表示集合或交集的大小（非负数；接口返回字符串数字时先 `Number()` 转换）
  - `label`：可选字符串，用于区域内部标签与 tooltip 展示
- 必须通过 `data.transform: [{ type: 'venn' }]` 让 G2 计算韦恩布局，并生成 `path` 与 `key` 字段
- 为展示目标交集显式提供对应的 `sets` 行。缺失的两两交集会被 G2 按 `size: 0` 补齐，缺失的三方及更高阶交集不会凭空生成。交集大小不应大于其所属任一集合。同一交集只保留一条（`['A','B']` 与 `['B','A']` 视为同一交集）
- `encode` 使用 `{ d: 'path', color: 'key' }`，**不能**使用 `x` / `y` 编码

```ts-snippet
const data = [
  { sets: ['内容推荐'], size: 1200, label: '内容推荐' },
  { sets: ['社交分享'], size: 800, label: '社交分享' },
  { sets: ['内容推荐', '社交分享'], size: 300, label: '双渠道用户' },
];
```

## 基础实现（G2 v5）

```ts
/**
 * 基础韦恩图（两集合）
 * 场景：比较「内容推荐」与「社交分享」两个渠道的用户规模及双渠道重叠用户
 * 要点：
 * - G2 v5 使用 type: 'path' 配合 data.transform: [{ type: 'venn' }] 绘制韦恩图
 * - 数据字段为 sets（集合名数组）、size（集合或交集大小）、label（可选标签）
 * - encode 必须使用 d: 'path' 与 color: 'key'，不能使用 x / y 编码
 * - 仅给单集合区域显示内部标签，交集名称放在图例和 tooltip 中，避免标签挤在一起
 */
import { Chart } from '@antv/g2';

const data = [
  { sets: ['内容推荐'], size: 1200, label: '内容推荐' },
  { sets: ['社交分享'], size: 800, label: '社交分享' },
  { sets: ['内容推荐', '社交分享'], size: 300, label: '双渠道用户' },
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
      range: ['#5B8FF9', '#5AD8A6', '#F6BD16'],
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
    opacity: (d: { sets: string[] }) => (d.sets.length > 1 ? 0.45 : 0.75),
    lineWidth: 1,
    stroke: '#ffffff',
  },
  tooltip: {
    title: (d: { label?: string }) => d.label || '集合',
    items: [{ field: 'size', name: '用户数' }],
  },
});

chart.render();
```

## 常见变体

| 变体 | 关键改动 | 完整案例 |
|---|---|---|
| 三集合交集 | 数据补齐 3 个单集合 + 3 个两两交集 + 1 个三交集，共 7 行；色板扩展到 7 色并调整图例位置 | [three-sets.ts](../examples/venn/three-sets.ts) |
| 空心样式 | `encode.shape: 'hollow'` + `style.lineWidth`，颜色映射到描边；仅单集合显示内部标签 | [hollow.ts](../examples/venn/hollow.ts) |

三集合数据需包含两两交集与三交集，`sets` 数组长度区分区域层级：

```ts-snippet
const data = [
  { sets: ['前端'], size: 120, label: '前端' },
  { sets: ['后端'], size: 96, label: '后端' },
  { sets: ['设计'], size: 64, label: '设计' },
  { sets: ['前端', '后端'], size: 28, label: '全栈' },
  { sets: ['前端', '设计'], size: 18, label: '前端设计' },
  { sets: ['后端', '设计'], size: 12, label: '后端设计' },
  { sets: ['前端', '后端', '设计'], size: 8, label: '全栈设计' },
];
```

空心样式将填充改为描边，并与自定义配色组合（完整案例见 [hollow.ts](../examples/venn/hollow.ts)）：

```ts-snippet
encode: { d: 'path', color: 'key', shape: 'hollow' },
scale: { color: { range: ['#2563EB', '#0F766E', '#D97706'] } },
style: { lineWidth: 3 },
```

## 样式自定义

| 需求 | G2 v5 配置 | 说明 |
|---|---|---|
| 自定义区域配色 | `scale: { color: { range: [...] } }` | `color` 映射 venn 生成的 `key`（`sets` 用 `&` 拼接），色板数量与实际区域数匹配 |
| 调整区域透明度 | `style: { opacity: (d) => (d.sets.length > 1 ? 0.45 : 0.75) }` | 按 `sets` 长度区分交集与单集合，避免多层叠加颜色过深 |
| 空心样式 | `encode: { shape: 'hollow' }` | 路径 `fill` 设为 `none`，颜色自动映射到 `stroke` |
| 描边宽度与颜色 | `style: { lineWidth: 3 }`、`scale: { color: { range: [...] } }` | 空心样式下由颜色通道控制描边色；普通样式可用 `style.stroke` 固定描边 |
| 空心区域悬停 | `style: { pointerEvents: 'all' }` | 空心路径默认主要拾取描边，设为 `'all'` 后内部区域也能触发 tooltip |
| 区域内部标签 | `labels: [{ position: 'inside', text: (d) => d.sets.length === 1 ? d.label ?? '' : '' }]` | 回调需对缺失 `label` 做空字符串兜底；集合重叠时只显示单集合标签，交集交给图例与 tooltip |
| 标签文字样式 | `labels: [{ fontSize: 12, fill: '#1d1d1d' }]` | 可按区域数量调小字号避免拥挤 |
| 图例位置 | `legend: { color: { position: 'bottom' } }` | 支持 `'top'` / `'bottom'` / `'left'` / `'right'`；区域较多时放底部 |
| 自定义提示框 | `tooltip: { title: (d) => d.label || '集合', items: [{ field: 'size', name: '用户数' }] }` | 静态标题需写成函数，普通字符串会被当作字段名 |

## 易错点（v4 / G2Plot v2 → G2 v5）

1. **禁止使用 G2Plot v2 `Venn` API**：不能写 `new Venn('container', { data, setsField: 'sets', sizeField: 'size' })`，也不要从 `@antv/g2plot` 导入；G2 v5 统一用 `new Chart({ container: 'container', autoFit: true })` + `chart.options({ type: 'path', ... })`。
2. **漏写 `venn` 数据转换导致空白/报错**：`data` 必须是 `{ type: 'inline', value, transform: [{ type: 'venn' }] }`，否则不会生成 `path` 字段，`encode.d` 无值可映射。
3. **`encode` 使用 `x` / `y` 是错的**：path 标记没有常规坐标编码，必须写 `encode: { d: 'path', color: 'key' }`。
4. **数据不成对或不合法**：只有单集合行没有交集行、交集 `size` 大于所属集合、`size` 为字符串、交集行 `sets` 顺序不同重复出现，都会导致布局失真或区域缺失；应保证数据完整、`size` 为 number 且交集唯一。
5. **集合数超过 4 个不可读**：重叠区域会随集合数急剧增加，标签互相遮挡；超过 4 个集合应改用 UpSet 图 / 热力图 / 表格，或拆成多个小韦恩图。
6. **空心样式不要手动覆盖 `fill`**：`shape: 'hollow'` 已将 `fill` 设为 `none`、颜色映射到 `stroke`，再设置 `style.fill` 会破坏空心效果；调整线宽用 `style.lineWidth`；需要让内部区域触发 tooltip 时加 `style.pointerEvents: 'all'`。
7. **`tooltip.title` 不能直接传普通字符串**：G2 会把字符串当作数据字段名，导致标题为空；应写成 `title: (d) => d.label || '集合'` 这类函数。
8. **`labels.text` 忘记兜底缺失 `label`**：部分交集行没有 `label` 时会显示 `undefined`，应使用 `text: (d) => d.label ?? ''`。
9. **所有区域都加内部标签容易重叠**：三集合或重叠较大的两集合场景中，交集区域较小，多个标签会挤在一起；可只给单集合显示标签（`d.sets.length === 1 ? d.label ?? '' : ''`），交集区域交由图例与 tooltip 说明。

## 完整案例

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/venn/basic.ts) | 两渠道用户规模与双渠道重叠 | `type: 'path'`、`transform: [{ type: 'venn' }]`、`encode: { d: 'path', color: 'key' }`、单集合内部标签、`style.opacity` |
| [three-sets.ts](../examples/venn/three-sets.ts) | 三岗位技能覆盖与两两/三方重叠 | 7 行三集合数据、`scale.color.range` 7 色、仅单集合显示内部标签、`legend.color.position: 'bottom'` |
| [hollow.ts](../examples/venn/hollow.ts) | 付费/积分会员重叠，空心描边样式 | `encode.shape: 'hollow'`、`style.lineWidth`、`scale.color.range`、仅单集合显示内部标签 |
