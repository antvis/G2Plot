# Mix 混合图（组合视图）

> 组件用途：在同一个画布中组合多种不同图形标记（如柱 + 线 + 区间带 + 参考线），或将多个异构图表按分栏/叠层方式联合展示，用一张图呈现互补视角。

## 何时使用

- **同坐标系叠加多种异构标记**：例如实际值柱状图 + 预测值折线 + 目标参考线、四分位带（P25–P75）+ 中位线 + SLA 红线
- **多视图异构并排/上下联动**：例如左侧季度堆叠柱状图 + 右侧全年占比环形图，共享同一业务色板与主题
- **需要替代 G2Plot v2 的 `new Mix({ plots: [...] })`**：在 G2 v5 中没有独立 `mix` 类型，而是由组合容器 `view` / `spaceFlex` / `spaceLayer` 表达

## 何时不用

- **仅有两个量级/单位不同的指标共享同一 x 轴、左右双 y 轴** → 优先参考 [dual-axes.md](./dual-axes.md)（本质是 `view` + `scale.y.independent: true` 的特例）
- **同一种图形按分类字段拆成多个同口径子面板** → 优先用 [facet.md](./facet.md)（`facetRect`）
- **单一图形就能清晰表达**（如普通多系列折线或分组柱状图）→ 直接使用 `line` / `column` / `bar`，不要强行堆叠无关图层
- **视图数量过多（> 4 个）** → 单个画布过于拥挤，拆成独立的仪表盘卡片更易读

## 数据要求

- **`type: 'view'`（同坐标系叠加）**：可在父级 `view` 共享一份 `data`，也可在各 child 内单独传入 `data`（如 `lineY` 参考线常用 `data: [threshold]`）；共用 y 轴时各指标必须**同单位同量级**
- **`type: 'spaceFlex'`（并排/上下分栏）**：每个子视图通常自带独立的 `data`、`coordinate` 与 `transform`；若多个视图表达相同业务分类（如同一组渠道），应显式指定完全相同的 `scale.color.domain` 与 `scale.color.range` 保证颜色语义一致
- **`type: 'spaceLayer'`（自由叠层）**：通过子视图自身的 `x` / `y` / `width` / `height` 数值字段在画布内定位，适合主图叠加摘要小图，但需注意不同容器尺寸下的遮挡风险

## 基础实现（G2 v5）

```ts
/**
 * 同坐标系多标记混合图（柱 + 线 + 点 + 目标线）
 * 场景：展示 6 个月的实际销售额、预测销售额与月度达标线（单位统一为万元，共享同一 y 轴）
 * 要点：
 * - G2 v5 没有 type: 'mix'，同坐标系叠加多种 mark 统一使用 type: 'view' + children
 * - 同单位同量级系列共享同一个 y 轴并显式设置 domainMin: 0，避免误加 independent: true 破坏对比
 * - lineY 作为水平目标参考线，与 interval / line / point 共享坐标比例尺
 */
import { Chart } from '@antv/g2';

const data = [
  { month: '1月', actual: 185, forecast: 175 },
  { month: '2月', actual: 162, forecast: 170 },
  { month: '3月', actual: 228, forecast: 210 },
  { month: '4月', actual: 245, forecast: 240 },
  { month: '5月', actual: 218, forecast: 230 },
  { month: '6月', actual: 276, forecast: 255 },
];

const target = 220;

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  data,
  scale: {
    y: { domainMin: 0, nice: true },
  },
  axis: {
    x: { title: '月份' },
    y: { title: '销售额（万元）' },
  },
  children: [
    {
      type: 'interval',
      encode: { x: 'month', y: 'actual', color: () => '实际销售额' },
      scale: {
        color: {
          domain: ['实际销售额', '预测销售额'],
          range: ['#3B82F6', '#F59E0B'],
        },
      },
      style: { radiusTopLeft: 4, radiusTopRight: 4, fillOpacity: 0.85 },
      tooltip: {
        items: [{ field: 'actual', name: '实际销售额', valueFormatter: (v: number) => `${v} 万元` }],
      },
    },
    {
      type: 'line',
      encode: { x: 'month', y: 'forecast', color: () => '预测销售额' },
      style: { lineWidth: 2.5 },
      tooltip: {
        items: [{ field: 'forecast', name: '预测销售额', valueFormatter: (v: number) => `${v} 万元` }],
      },
    },
    {
      type: 'point',
      encode: { x: 'month', y: 'forecast', color: () => '预测销售额' },
      style: { r: 4, stroke: '#FFFFFF', lineWidth: 1.5 },
      tooltip: false,
    },
    {
      type: 'lineY',
      data: [target],
      style: {
        stroke: '#DC2626',
        lineWidth: 1.5,
        lineDash: [6, 4],
      },
      labels: [
        {
          text: `达标线 ${target} 万元`,
          position: 'left',
          textAlign: 'start',
          dx: 4,
          dy: -8,
          fill: '#DC2626',
          fontSize: 12,
        },
      ],
      tooltip: false,
    },
  ],
});

chart.render();
```

## 常见变体

| 变体 | 关键改动 | 完整案例 |
|---|---|---|
| 四分位带（P25–P75）+ 中位线 + SLA 红线 | `type: 'view'` 内先画 `area`（`encode.y: ['p25', 'p75']`），再叠 `line`、`point` 与 `lineY` | [band-line.ts](../examples/mix/band-line.ts) |
| 并排异构多视图（柱 + 环） | `type: 'spaceFlex'` + `direction: 'row'` + `ratio: [3, 2]`，两侧视图共享 `color.domain / range` | [space-flex.ts](../examples/mix/space-flex.ts) |
| 自由叠层布局（主柱 + 角落小环） | `type: 'spaceLayer'`，主图留出右上留白区（`domain` + 区分色板），小环图用带 `x/y/width/height` 的子 `view` 定位 | [space-layer.ts](../examples/mix/space-layer.ts) |

自由叠层布局（`spaceLayer`）要点见 [space-layer.ts](../examples/mix/space-layer.ts)（主图用 `domain: [0, 420]` 与低饱和单色 `#64748B` 为右上角高对比度三色环图留白，避免遮挡与撞色）：

```ts-snippet
chart.options({
  type: 'spaceLayer',
  children: [
    {
      type: 'interval',
      data: monthly,
      encode: { x: 'month', y: 'sales' },
      scale: { y: { domain: [0, 420], nice: false } },
      style: { fill: '#64748B', fillOpacity: 0.72 },
    },
    {
      type: 'view',
      x: 488,
      y: 28,
      width: 208,
      height: 158,
      data: channelShare,
      coordinate: { type: 'theta', innerRadius: 0.55 },
      children: [
        {
          type: 'interval',
          transform: [{ type: 'stackY' }],
          encode: { y: 'revenue', color: 'channel' },
          scale: { color: { domain: channels, range: ['#2563EB', '#0F766E', '#D97706'] } },
          style: { stroke: '#FFFFFF', lineWidth: 2 },
        },
      ],
    },
  ],
});
```

## 样式自定义

| 需求 | G2 v5 配置 | 说明 |
|---|---|---|
| 控制叠加绘制顺序 | 调整 `children` 数组顺序 | 先声明的图层在下层，后声明的图层在上层（如 `area` 放在 `line` 之前） |
| 控制多视图排列方向与比例 | `type: 'spaceFlex'`、`direction: 'row' \| 'col'`、`ratio: [3, 2]` | 自适应容器，无需写死像素宽高 |
| 单位不同时拆分左右轴 | 在第二条 child 上加 `scale: { y: { independent: true } }` | 仅在单位/量级确实不同时使用 |
| 避免重复图例 | 只在主视图保留 `legend`，副视图设 `legend: false` | 同色板联动视图推荐此写法 |
| 关闭辅助图层提示框 | 在 `point`、`lineY` 等辅助 child 上设 `tooltip: false` | 防止 tooltip 出现重复条目 |
| 保持多视图颜色一致 | 两侧显式配置相同的 `scale.color.domain` 与 `scale.color.range` | 防止数据行序不同导致颜色错位 |

## 易错点

1. **G2 v5 没有 `type: 'mix'`，禁止使用 G2Plot v2 `Mix` API**：不能写 `new Mix('container', { plots: [...] })` 或 `chart.options({ type: 'mix', ... })`；同坐标系叠加用 `type: 'view'`，并排/上下排版用 `type: 'spaceFlex'`，绝对叠层用 `type: 'spaceLayer'`。
2. **同单位多标记误加 `independent: true`**：比较实际值与预测值（同为万元）时必须共享同一 y 轴；只有单位或量级确实不同时（参考 `dual-axes`）才在第二个 child 加 `scale: { y: { independent: true } }`，否则会扭曲真实高低关系。
3. **`children` 顺序决定遮挡关系**：`area` / `interval` 等面状图层若放在 `line` / `point` 之后，会盖住折线和数据点；应把底层的区间带或柱子放在前面，把折线、关键点和参考线放在后面。
4. **`transform` 应写在具体 child 上**：在 `spaceFlex` 或包含异构标记的 `view` 中，把 `transform: [{ type: 'stackY' }]` 放在顶层会导致不需要堆叠的折线或饼图互相干扰；应精准下放到需要变换的 child 内。
5. **辅助图层未关 `tooltip` 导致重复项**：`line` 上叠加强调 `point` 或 `lineY` 参考线时，若不设 `tooltip: false`，悬停时可能弹出冗余条目；仅在主数据图层保留格式化 tooltip。
6. **并排多视图图例重复与颜色错位**：`spaceFlex` 两侧都绘制相同分类字段时，必须显式共享 `scale.color.domain` 与 `scale.color.range`，并只在其中一侧保留图例（另一侧设 `legend: false`）。
7. **`spaceLayer` 固定像素定位在小屏易遮挡**：`spaceLayer` 子视图的 `x` / `y` / `width` / `height` 为数值像素，在窄容器下容易盖住主图；优先使用自适应的 `spaceFlex`，仅在容器尺寸可控的大屏场景使用 `spaceLayer`。

## 完整案例

| 案例 | 场景说明 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/mix/basic.ts) | 实际销售额柱 + 预测折线 + 达标参考线 | `type: 'view'`、`interval` + `line` + `point` + `lineY`、共享 `y` 轴 |
| [band-line.ts](../examples/mix/band-line.ts) | P25–P75 响应耗时四分位带 + P50 折线 + SLA 阈值线 | `type: 'view'`、`area`（`y: ['p25', 'p75']`）+ `line` + `lineY` |
| [space-flex.ts](../examples/mix/space-flex.ts) | 季度渠道收入堆叠柱 + 全年占比环形图并排布局 | `type: 'spaceFlex'`、`direction: 'row'`、`ratio: [3, 2]`、共享色板与单侧图例 |
| [space-layer.ts](../examples/mix/space-layer.ts) | 全年各月销售额主柱 + 右上留白区渠道占比小环图 | `type: 'spaceLayer'`、`y.domain` 留白防遮挡、灰蓝主柱与三色高对比环图 |
