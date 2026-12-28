# Violin 小提琴图

> 组件用途：在组间分布对比中同时呈现密度轮廓与五数概括，相比箱线图能看出多峰、偏态与长尾的分布形状。

## 何时使用

- 组间分布形态对比：各服务响应耗时、各机型会话时长、各渠道订单金额
- 除了中位数与离散程度，还想看分布形状（单峰 / 双峰、偏态、长尾）
- 每组有足够观测值（建议 ≥ 15 个，≥ 20 更稳），且要在一张图里并排对比多组
- 需要在同一张图里同时给出密度轮廓与五数概括（中位数、四分位）

## 何时不用

- 每组只有 1~2 个观测值 → 用 column 直接展示原始值
- 只关注中位数、四分位数与离群点 → 用 box 箱线图，信息更简练
- 只关心单组数据的区间频次 → 用 histogram 直方图
- 时间趋势 → 用 line 折线图；占比构成 → 用 pie 饼图；两个数值变量的相关性 → 用 scatter 散点图
- 两个类别维度交叉的密度 → 用 heatmap 热力图

**小提琴 vs 箱线图**：两者都面向「类别 + 每类多个观测值」。箱线图只给五数概括；小提琴图在此基础上叠加核密度轮廓，能看出多峰、偏态与长尾，因此看形状选 violin、只比中位数与离散程度选 box。样本量很小时两者都不合适。

## 数据要求

- 长表数据，**每行一个观测值**（不是每行一个分布），见 [数据模式](../references/data-patterns.md)
- `x` 字段：类别字符串（band 比例尺），一个取值对应一个小提琴
- `y` 字段：原始数值（number）；分位数与密度都由组件自动计算，不要预先聚合
- 分组字段（可选）：`color` 负责配色、`series` 负责并排偏移，两者都要给；kde 的 `groupBy` 必须同时包含 x 与系列字段
- 每组建议 ≥ 15 个不同取值（≥ 20 更稳）；常量组（组内取值全部相同）没有可解释的分布宽度，见「易错点」
- KDE 输出字段默认是 `['y', 'size']`，可用 `as` 自定义；`encode` 必须引用输出字段名

## 基础实现（G2 v5）

G2 v5 没有 `type: 'violin'`。小提琴图由 `type: 'view'` 组合两层构成：

1. `density` 子层：`data.transform` 中的 `kde` 计算核密度，`encode.size` 把密度大小映射为轮廓宽度
2. `boxplot` 子层：`encode.shape: 'violin'` 画出中位数与四分位骨架

```ts
/**
 * 基础小提琴图
 * 场景：一个类别字段下每个类别有多个观测值，需要同时看分布轮廓与五数概括（如各服务响应耗时）
 * 要点：
 * - G2 v5 没有 type: 'violin'：用 type: 'view' 组合 density（KDE 密度轮廓）与 boxplot（shape: 'violin'）两层
 * - kde 必须写在 density 子层的 data.transform 中，encode 引用 KDE 的输出字段名（本案例用 as 命名为 density）
 * - density 子层设 tooltip: false，避免与 boxplot 子层的提示重复
 */
import { Chart } from '@antv/g2';

const samples = [
  {
    service: '订单服务',
    values: [118, 126, 132, 138, 145, 150, 154, 160, 165, 170, 176, 182, 188, 195, 204, 214, 226, 240, 258, 286],
  },
  {
    service: '支付服务',
    values: [88, 94, 98, 102, 106, 109, 112, 115, 118, 121, 125, 129, 134, 139, 145, 152, 162, 175, 192, 218],
  },
  {
    service: '搜索服务',
    values: [58, 62, 66, 69, 72, 74, 76, 78, 80, 83, 86, 89, 92, 96, 101, 107, 114, 123, 134, 150],
  },
  {
    service: '推荐服务',
    values: [148, 156, 163, 170, 176, 182, 188, 193, 198, 203, 208, 214, 220, 227, 235, 244, 255, 268, 288, 318],
  },
];

// 长表：每行一个观测值，x 为类别、y 为原始数值
const data = samples.flatMap(({ service, values }) =>
  values.map((latencyMs) => ({ service, latencyMs })),
);

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  data,
  children: [
    {
      // 第一层：KDE 核密度估计生成小提琴的密度轮廓
      type: 'density',
      data: {
        transform: [
          {
            type: 'kde',
            field: 'latencyMs',
            groupBy: ['service'],
            size: 30,
            as: ['latencyMs', 'density'],
          },
        ],
      },
      encode: { x: 'service', y: 'latencyMs', size: 'density' },
      style: { fillOpacity: 0.35 },
      tooltip: false,
    },
    {
      // 第二层：violin 形状的箱线骨架，给出中位数与四分位
      type: 'boxplot',
      encode: { x: 'service', y: 'latencyMs', shape: 'violin' },
      style: { opacity: 0.6, strokeOpacity: 0.6, point: false },
    },
  ],
  axis: {
    x: { title: '服务' },
    y: { title: '响应耗时（ms）' },
  },
});

chart.render();
```

## 常见变体

| 变体 | 关键改动 | 完整案例 |
|---|---|---|
| 同类别多系列并排 | 两层都加 `color` + `series`，kde 的 `groupBy` 加系列字段 | [grouped.ts](../examples/violin/grouped.ts) |
| 极坐标环形排布 | view 级 `coordinate: { type: 'polar' }` | [polar.ts](../examples/violin/polar.ts) |
| 横向小提琴 | view 级 `coordinate: { transform: [{ type: 'transpose' }] }` | [horizontal.ts](../examples/violin/horizontal.ts) |
| 品牌配色 + 标题定制 | `scale.color.range`、`title` 对象、`style` 透明度 | [custom-style.ts](../examples/violin/custom-style.ts) |
| 纯密度轮廓 | 只保留 `density` 子层，去掉 `boxplot` 子层 | 见下方片段 |

只保留密度层时，KDE 使用默认输出字段 `y` 与 `size`；顶层 chart 必须显式给出 `data.value`（`view` 的子层可只写 `data.transform` 继承父级数据）：

```ts-snippet
chart.options({
  type: 'density',
  data: {
    value: data,
    transform: [{ type: 'kde', field: 'latencyMs', groupBy: ['service'], size: 30 }],
  },
  // 默认输出字段为 y（取值轴）与 size（密度大小）
  encode: { x: 'service', y: 'y', size: 'size' },
  tooltip: false,
});
```

转置只改变视觉方向，轴配置仍跟随 `encode` 通道：`axis.x` 是类别轴（显示在纵向）、`axis.y` 是数值轴（显示在横向）：

```ts-snippet
coordinate: { transform: [{ type: 'transpose' }] },
axis: {
  x: { title: '指标' },
  y: { title: '耗时（ms）' },
},
```

## 样式自定义

小提琴图的两层各自接受样式键：`density` 层用 `fillOpacity` 控制密度轮廓的填充透明度，`boxplot` 的 violin 形状用 `opacity` / `strokeOpacity` 调节骨架，`point` 控制是否显示离群点层（显示离群点需把形状改用 `boxShape`，见下表）。完整示例见 [custom-style.ts](../examples/violin/custom-style.ts)：

| 定制项 | 写法 | 说明 |
|---|---|---|
| 密度轮廓透明度 | `density` 层 `style: { fillOpacity: 0.35 }` | 轮廓与骨架重叠，不透明会盖住骨架 |
| 骨架透明度 | `boxplot` 层 `style: { opacity: 0.6, strokeOpacity: 0.6 }` | violin 形状支持通用透明度键 |
| 关闭离群点层 | `boxplot` 层 `style: { point: false }` | 数据有长尾离群值时生效；须从 1.5×IQR 的下须/上须改为原始最小/最大值，会影响 tooltip 中 `y` / `y4` 的含义；轮廓内部的小圆点来自 violin 形状自带的四分位标记，不受该配置影响 |
| 显示离群点 | 去掉 `encode.shape`，`boxplot` 层写 `style: { point: true, boxShape: 'violin' }` | 保留 `encode.shape: 'violin'` 时直接开启 `point` 会有离群值时报错（G2 5.4.9 下离群点层无法渲染）；`boxShape` 是带前缀的样式键，只作用于箱体层 |
| 分类调色板 | `scale: { color: { range: ['#FF6B35', '#1D39C4', '#5AD8A6'] } }` | 两层共用同一 color 比例尺，轮廓与骨架同色 |
| 密度采样点数 | kde `size: 30`（常用 10 ~ 50） | 密度曲线上的采样点数量，影响曲线细腻程度；与轮廓宽窄没有必然的单调关系 |
| 核宽 | kde `width: 2`（默认） | KDE 采样网格上相邻的格数（不是原始观测个数），数值越大曲线越平滑；轮廓宽窄以实际渲染为准 |
| 坐标轴标题 | `axis: { y: { title: '响应耗时（ms）' } }` | x 轴同理；转置后仍按通道配置 |
| 图例位置 | `legend: { color: { position: 'top' } }` | `'top'` / `'bottom'` / `'left'` / `'right'` |
| 关闭图例 | `legend: false` | `color` 与 x 使用同一字段时图例是重复信息 |
| 图表标题 | `title: '分布对比'` 或 `title: { title: '分布对比', subtitle: '单位：ms', align: 'left' }` | 简单场景直接写字符串；需要副标题或对齐时用对象 |
| 内置主题 | `theme: 'classicDark'` | 暗色场景自动适配坐标轴、图例文字颜色 |

复合视图里只需要一层提供 tooltip：density 层固定写 `tooltip: false`，交互信息由 boxplot 层给出：

```ts-snippet
{
  type: 'density',
  // ...
  tooltip: false,
},
```

复合 mark 的提示配置使用 `box*` 前缀键：`boxTitle` 接收原始数据行，可把类别与系列名一起显示；`boxItems` 覆盖默认统计项，可同时加上单位（完整写法见 [grouped.ts](../examples/violin/grouped.ts)）。下面的写法配合 `style: { point: false }`，此时须退化为原始极值，`y` / `y4` 才能命名为最小值 / 最大值：

```ts-snippet
// point: false 时须为原始极值，y / y4 即最小值 / 最大值
style: { point: false },
tooltip: {
  boxTitle: (d) => `${d.month} · ${d.region}`,
  boxItems: [
    { channel: 'y', name: '最小值', valueFormatter: (v) => `${v} 元` },
    { channel: 'y1', name: 'Q1', valueFormatter: (v) => `${v} 元` },
    { channel: 'y2', name: '中位数', valueFormatter: (v) => `${v} 元` },
    { channel: 'y3', name: 'Q3', valueFormatter: (v) => `${v} 元` },
    { channel: 'y4', name: '最大值', valueFormatter: (v) => `${v} 元` },
  ],
},
```

统计项通道顺序固定：`y1` = Q1、`y2` = 中位数、`y3` = Q3；`y` 与 `y4` 取决于离群点层：

- `style: { point: false }`（本示例）：须为原始极值，`y` = 最小值、`y4` = 最大值
- 显示离群点：须按 1.5×IQR 截断，`y` = 下须、`y4` = 上须，不要命名为最小值 / 最大值；注意**不要**在保留 `encode.shape: 'violin'` 时直接开启 `point`（有离群值时会报错），应去掉 `encode.shape`，改用 `style: { point: true, boxShape: 'violin' }`

不写 `boxItems` 时沿用默认的五数摘要。

需要显示离群点时，去掉 `encode.shape`，把 violin 形状放到 `style.boxShape`：

```ts-snippet
{
  type: 'boxplot',
  encode: { x: 'service', y: 'latencyMs' },
  style: { point: true, boxShape: 'violin' },
},
```

## 易错点（v4 → v5）

| ❌ 错误（幻觉高发） | ✅ 正确 |
|---|---|
| `type: 'violin'` / `new Violin(...)` / `violinPlot()` | G2 v5 没有小提琴 mark：`type: 'view'` + `density`（kde）+ `boxplot`（`shape: 'violin'`） |
| `transform: [{ type: 'kde', ... }]` 写在 mark 上 | 必须写在 density 子层的 `data.transform` 中；mark 级 transform 不执行 KDE |
| 单层 `density` 的 `data` 只写 `transform` | 顶层 chart 要写 `data: { value: data, transform: [...] }`；只有 view 的子层才能只写 `transform` 继承父级数据 |
| kde 只写 `field`，不写 `groupBy` | `groupBy` 是必选参数，至少包含 x 字段与系列字段 |
| `encode: { y: 'latencyMs' }` 直接引用原始字段 | 引用 KDE 的输出字段名：默认 `y` / `size`，或用 `as` 自定义后引用自定义名 |
| 分组时只写 `encode: { color: 'region' }` | `color` 只负责配色，`series` 才负责并排偏移；两层都要给，否则小提琴重叠 |
| 只画 `boxplot` + `shape: 'violin'` 就当作小提琴图 | 单层只有骨架轮廓，没有真正的密度形状；要叠加 `density` 子层 |
| `bandWidth` / `seriesField` / `xField`（G2Plot v2） | 平滑与采样用 kde 的 `width` / `size`；分组用 `series` 通道；字段用 `encode` |
| 每组只有 2~3 个观测值 | 少量样本的密度形状不稳，可能只生成少量采样点，轮廓不可靠；改用 column 或 scatter 展示原始值 |
| 组内取值全部相同（零方差） | 常量组没有可解释的分布宽度：KDE 默认只返回 1 个有效采样点、轮廓退化（不是 NaN）；这类组改用 boxplot 或 column，并说明该组没有分布信息 |
| density 层不设 `tooltip: false` | 两层提示重复；`tooltip: false` 关掉密度层，只保留 boxplot 的统计信息 |
| tooltip 直接写 `title` / `items` | 复合 mark 用 `box*` 前缀键：`boxTitle` 读取原始行（月份、地区等），`boxItems` 配置统计项，直接写 `items` 会被丢弃 |
| 保留 `encode.shape: 'violin'` 时直接把 `point` 设为 `true` 显示离群点 | 有离群值时会报错（G2 5.4.9 中离群点层继承 `shape: 'violin'`）；去掉 `encode.shape`，改用 `style: { point: true, boxShape: 'violin' }` |
| 保留离群点（默认）却把 `boxItems` 的 `y` / `y4` 命名为「最小值 / 最大值」 | 默认 `point: true` 时 `y` / `y4` 是 1.5×IQR 截断的下须 / 上须；要命名为最小值 / 最大值需同时设 `style: { point: false }` |
| 转置后把 `axis.x` / `axis.y` 对调 | 轴配置跟随 `encode` 通道，不随视觉方向互换：x 是类别、y 是数值 |

更多对照见 [v4-to-v5-migration.md](../references/v4-to-v5-migration.md)。

## 完整案例

每个案例的元信息（场景与关键配置），代码均通过 `npm run validate` 校验：

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/violin/basic.ts) | 各服务响应耗时分布，最简起步 | `type: 'view'` + `density`（kde）+ `boxplot` `shape: 'violin'`、`tooltip: false` |
| [grouped.ts](../examples/violin/grouped.ts) | 地区 × 月份的订单金额分布并排对比 | 两层 `encode.color` + `encode.series`、kde `groupBy: ['month', 'region']`、`legend.color.position`、`tooltip.boxTitle/boxItems` |
| [polar.ts](../examples/violin/polar.ts) | 极坐标环形看板中的分布对比 | view 级 `coordinate: { type: 'polar' }`、`legend: false` |
| [horizontal.ts](../examples/violin/horizontal.ts) | 类别名称长，横向小提琴 | view 级 `transpose`、`axis.x` 类别标题与 `axis.y` 数值标题 |
| [custom-style.ts](../examples/violin/custom-style.ts) | 品牌配色、标题与透明度定制 | `scale.color.range`、`title` 对象、`style.fillOpacity/opacity` |