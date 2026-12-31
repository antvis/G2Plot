# Circle-packing 圆树/圆包裹图

> 组件用途：展示层级关系的树状结构，通过嵌套圆圈表示类别间的包含与面积比例。

## 何时使用

- **层级树可视化**：组织结构图、目录树、产品/分类层级
- **面积比例展示**：各子类别占父类别的比例（面积 ∝ 数值）
- **空间占比分析**：直观展示各部分在整体中的空间占有情况

## 何时不用

- 纯类别对比（无层级）→ 用 `column` 柱状图 或 `pie` 饼图
- 两个数值变量的相关性 → 用 `scatter` 散点图
- 连续二维空间密度 → 用 `heatmap` 热力图
- 仅关注单个数值大小对比 → 用 `bar` 柱状图

## 数据要求

- **单根树形数据**：只提供一个根节点，子节点放在 `children` 数组中；不要使用 `parent` 扁平表，也不要提供多个根节点
- `name` 字段：节点名称（字符串），供标签和 tooltip 回调通过 `d.data.name` 读取
- `children` 字段：子节点数组；叶子节点省略该字段
- `value` 字段：仅在叶子节点填写待汇总的数值（number）；父节点省略 `value`，由 `pack` 布局自动汇总
- 数值必须是 `number` 类型，服务端返回的字符串数字需先 `Number()` 转换

**数据示例**：

```json
{
  "name": "公司总部",
  "children": [
    {
      "name": "市场部",
      "children": [
        { "name": "华东组", "value": 15 },
        { "name": "华南组", "value": 25 }
      ]
    },
    {
      "name": "研发部",
      "children": [
        { "name": "硬件组", "value": 30 },
        { "name": "软件组", "value": 30 }
      ]
    }
  ]
}
```

## 基础实现（G2 v5）

```ts
/**
 * 多层级圆包裹图
 * 用途：展示公司、事业群、部门与小组之间的包含关系和面积占比。
 * 适用场景：组织结构、目录树等多层级数据。
 * 关键要点：单根 children 树；仅叶子填写 value，父节点由 pack 汇总；labels 显示叶子名称和数值；layout.padding 设置圆间距。
 */

import { Chart } from '@antv/g2';

const tree = {
  name: '公司总部',
  children: [
    {
      name: '市场事业群',
      children: [
        {
          name: '市场部',
          children: [
            { name: '华东组', value: 15 },
            { name: '华南组', value: 25 },
          ],
        },
        {
          name: '品牌部',
          children: [{ name: '品牌组', value: 20 }],
        },
      ],
    },
    {
      name: '研发事业群',
      children: [
        {
          name: '研发部',
          children: [
            { name: '硬件组', value: 30 },
            { name: '软件组', value: 30 },
          ],
        },
      ],
    },
  ],
};

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'pack',
  data: { type: 'inline', value: tree },
  encode: { value: 'value' },
  layout: { padding: 4 },
  labels: [
    {
      text: (d: { height: number; value: number; data: { name: string } }) =>
        d.height === 0 ? `${d.data.name}: ${d.value}` : '',
      position: 'inside',
      style: { fontSize: 10 },
    },
  ],
});

chart.render();
```

## 常见变体

| 变体 | 关键改动 | 完整案例 |
|---|---|---|
| 多层嵌套、标签与间距 | 用 `children` 展开更多层级，`labels` 配置标签，`layout.padding` 设置圆间距 | [basic.ts](../examples/circle-packing/basic.ts) |
| 颜色分组 | `encode.color` 回调读取 `d.data.category`，按原始类别字段着色 | [color-group.ts](../examples/circle-packing/color-group.ts) |

### 颜色分组核心差异

```ts-snippet
chart.options({
  type: 'pack',
  data: { type: 'inline', value: tree },
  encode: {
    value: 'value',
    color: (d: { data: { category: string } }) => d.data.category,
  },
  scale: {
    color: { range: ['#5B8FF9', '#5AD8A6', '#FA8C00'] },
  },
});
```

`pack` 的回调参数是层次节点：原始字段位于 `d.data`，汇总值位于 `d.value`，`d.height === 0` 表示叶子节点。

## 样式自定义

常用视觉定制项（以下写法均经 `@antv/g2` ^5 类型校验）：

| 定制项 | 写法 | 说明 |
|---|---|---|
| 颜色色阶 | `scale: { color: { range: ['#5B8FF9', '#5AD8A6'] } }` | 多类别按序着色 |
| 单系列颜色 | `style: { fill: '#5B8FF9' }` | 固定圆颜色 |
| 圆边框 | `style: { stroke: '#ddd', lineWidth: 1 }` | 圆圈边框样式 |
| 圆间距 | `layout: { padding: 4 }` | 控制父子节点及兄弟节点之间的间距，不是 `style.inset` |
| 图例位置 | `legend: { color: { position: 'right' } }` | `'top'` / `'bottom'` / `'left'` / `'right'` |
| 关闭图例 | `legend: false` | |
| 内置主题 | `theme: 'classicDark'` | 暗色场景使用 `classicDark`，也可按项目配置选择其他内置主题 |

### 图表标题与组件文字样式

```ts-snippet
title: {
  title: '组织结构可视化',   // 主标题
  align: 'left',            // 'left' | 'center' | 'right'
  titleFontSize: 16,
  titleFill: '#1d1d1d',
},
```

数据标签与 tooltip 格式化：

```ts-snippet
labels: [
  {
    text: (d: { height: number; value: number; data: { name: string } }) =>
      d.height === 0 ? `${d.data.name}: ${d.value}` : '',
    position: 'inside',
    style: { fontSize: 10 },
  },
],
tooltip: {
  title: (d) => d.data.name,
  items: [{ field: 'value', name: '数值', valueFormatter: (v) => `${v}` }],
},
```

## 易错点（v4 → v5）

| ❌ 错误（幻觉高发） | ✅ 正确 |
|---|---|
| `.position('name*value')` | `.encode('value', 'value')` |
| `import { CirclePacking } from '@antv/g2plot'` | `import { Chart } from '@antv/g2'` + `type: 'pack'` |
| `new CirclePacking('container', { data })` | `new Chart({ container })` + `chart.options(spec)` |
| `type: 'circle-packing'` | `type: 'pack'` |
| `parentField: 'parent'`（v2 配置） | 转换为单根 `children` 树，不使用 `parent` 自动组树 |
| 多个根节点或多棵树组成的数组 | 提供唯一根节点，根节点下通过 `children` 连接所有节点 |
| 给父节点也填写 `value` | 只在叶子填写 `value`，父节点由布局汇总 |
| `style: { inset: 5 }` | `layout: { padding: 5 }` |
| 标签或颜色直接读取 `d.name` / `d.category` | 从 `d.data.name` / `d.data.category` 读取原始字段 |
| 字符串数字 `value` 直接使用 | 叶子数值需为 `number`，否则可能得到 `NaN` |
| `chart.source(data)`（v4） | `chart.options({ data })` |

更多对照见 [v4-to-v5-migration.md](../references/v4-to-v5-migration.md)。

## 完整案例

每个案例的元信息（场景与关键配置），代码均通过 `npm run validate` 校验：

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/circle-packing/basic.ts) | 公司四层组织结构的多层嵌套，展示叶子名称、数值与圆间距 | `type: 'pack'` + 单根 `children` 树 + `encode: { value }` + `labels` + `layout.padding` |
| [color-group.ts](../examples/circle-packing/color-group.ts) | 不同产品类别颜色分组，便于对比 | `encode.color` 读取 `d.data.category` + 自定义 `scale.color.range` |
