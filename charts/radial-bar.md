# Radial Bar 玉珏图

> 组件用途：把每个分类画成一条同心环带，用圆心角表达数值（等值在不同半径上圆心角相同，外圈视觉上更长）；适合在紧凑空间里对比同量纲的多个分类，或做进度环。

## 何时使用

- 同量纲分类对比：各渠道订单量、各区域销售额、各服务 QPS
- 进度/占用率：CPU、内存、磁盘等指标的「已用 / 总量」，一条环带一个指标
- 周期性分类：一天内各时段请求量、一周各天的活跃度
- 希望在仪表盘、大屏页头里紧凑排布；分类超过 12～15 个时环带会变窄，应改用 bar 或先做 Top-N 聚合

## 何时不用

- 表达占比/构成（各部分之和为 100%）→ 用 pie 饼图（`theta` 坐标系）
- 需要精确比较相邻数值差异 → 用 bar 条形图或 column 柱状图。玉珏图存在半径反馈效应：外圈环带看起来比相同圆心角的内圈更长
- 分类超过 12～15 个 → 环带过窄、标签重叠，改用 bar 条形图或先做 Top-N 聚合
- 两个量级不同的指标同屏 → 用 dual-axes 双轴图
- 时间趋势（连续变化）→ 用 line 折线图

## 数据要求

- 长表数据，每行一个分类，见 [数据模式](../references/data-patterns.md)
- `x` 字段：分类字符串（渠道、区域、服务名），映射为**半径**（一个分类一条环带）；**不要**传数值或时间戳
- `y` 字段：数值（number），映射为**圆心角**（圆心角与数值成正比，等值在不同半径上角度相同）；字符串数字先 `Number()` 转换
- 数值需为同量纲（同一单位），否则圆心角失去可比性
- 环带由内到外按数据顺序排布，若要固定顺序，先对数据排序或用 `scale.x.domain`

## 基础实现（G2 v5）

```ts
import { Chart } from '@antv/g2';

const data = [
  { channel: 'App', orders: 1860 },
  { channel: '小程序', orders: 1420 },
  { channel: 'H5', orders: 980 },
  { channel: 'Web', orders: 760 },
  { channel: '线下门店', orders: 540 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'interval',
  data,
  encode: { x: 'channel', y: 'orders', color: 'channel' },
  coordinate: { type: 'radial', innerRadius: 0.2 },
  scale: { y: { domainMin: 0, domainMax: 2000 } },
  axis: {
    x: { title: false, zIndex: 2 },
    y: { title: false, tickCount: 4, labelFormatter: (d: number) => (d === 0 ? '' : d) },
  },
  legend: false,
});

chart.render();
```

要点：

- **坐标系必须是 `type: 'radial'`**，它是唯一能把分类铺成同心环带、把数值转成圆心角的坐标系
- `innerRadius` 只控制中心孔大小（`0`～`1` 占半径比例），**不决定图表类型**
- `scale.y.domainMax` 留 10% 左右余量：最大值的环带若首尾相接，分类标签会压在自己的色块上
- `axis.x.zIndex: 2` 把分类标签抬到环带之上，否则标签会被环带盖住
- 角度轴的 `0` 与最大值落在同一位置，用 `labelFormatter` 隐藏 `0` 避免数字重叠

坐标系对照（三者都是 `interval`，差别只在 `coordinate`）：

| coordinate | x 通道 | y 通道 | 图形 |
|---|---|---|---|
| `radial` | 半径（同心环带） | 圆心角（与数值成正比） | 玉珏图 / 径向柱状图 |
| `polar` | 角度（等分扇区） | 半径（放射长度） | 玫瑰图 |
| `theta` | 无 x（`stackY` 累加） | 角度（扇形角度） | 饼图 / 环形图 |

## 常见变体

| 变体 | 关键改动 | 完整案例 |
|---|---|---|
| 背景轨道进度环 | `type: 'view'` + 两层 interval：底层 `y` 取满量程常量做灰轨道 | [progress-ring.ts](../examples/radial-bar/progress-ring.ts) |
| 分组 | `transform: [{ type: 'dodgeX' }]`，系列沿半径方向并排 | [grouped.ts](../examples/radial-bar/grouped.ts) |
| 堆叠 | `transform: [{ type: 'stackY' }]`，系列沿角度方向累加 | [stacked.ts](../examples/radial-bar/stacked.ts) |
| 环带数值标签 | `labels: [{ text: 'y 字段', position: 'inside' }]` | [with-label.ts](../examples/radial-bar/with-label.ts) |
| 圆角环带 | `style: { radius: 8 }` + 更大的 `innerRadius` | [rounded.ts](../examples/radial-bar/rounded.ts) |
| 品牌配色与标题 | `scale.color.range`、`title`（字符串或对象） | [custom-style.ts](../examples/radial-bar/custom-style.ts) |
| 暗色大屏 | `type: 'view'` + `theme: 'classicDark'` + `style: { viewFill }` | [dark-theme.ts](../examples/radial-bar/dark-theme.ts) |

分组与堆叠的差别：`dodgeX` 让系列沿**半径**方向并排（每个分类裂成多条细环带），`stackY` 让系列沿**角度**方向累加（每个分类仍是一条环带，分段表示构成）：

```ts-snippet
// 分组
transform: [{ type: 'dodgeX' }],

// 堆叠
transform: [{ type: 'stackY' }],
```

## 样式自定义

| 定制项 | 写法 | 说明 |
|---|---|---|
| 中心孔大小 | `coordinate.innerRadius: 0.2` | `0`～`1`，占半径比例；越大环带越靠外、越细 |
| 外径比例 | `coordinate.outerRadius: 0.95` | 给外圈标签留出空间 |
| 弧段起止角度 | `coordinate.startAngle` / `endAngle` | 默认 `-π/2` → `3π/2`（整圈）。截取部分弧段后图形会偏向一侧，非必要不用 |
| 环带圆角 | `style: { radius: 8 }` | 也可用 `radiusTopLeft` / `radiusTopRight` 只圆外端 |
| 分类调色板 | `scale: { color: { range: ['#5B8FF9', '#F6BD16'] } }` | 按分类顺序固定颜色 |
| 数值轴余量 | `scale: { y: { domainMin: 0, domainMax: 2000 } }` | 留 10% 余量避免环带首尾相接 |
| 分类标签层级 | `axis: { x: { zIndex: 2 } }` | 标签压在环带上时必需 |
| 角度轴刻度 | `axis: { y: { tickCount: 4, labelFormatter } }` | 刻度沿圆周排布，`labelFormatter` 常用于隐藏 `0` |
| 关闭图例 | `legend: false` | 单系列（颜色只为区分分类）时通常冗余 |
| 图表标题 | `title: '订单量'` 或 `title: { title, subtitle, align }` | 字符串标题可用；需要副标题或对齐设置时再用对象 |
| 内置主题 | `theme: 'light' \| 'dark' \| 'classic' \| 'classicDark' \| 'academy'` | 暗色场景用 `'classicDark'`，并配合 view 层 `style.viewFill` 提供深色画布 |

数据标签与提示格式化：

```ts-snippet
labels: [{ text: 'tasks', position: 'inside', style: { fill: '#fff', fontWeight: 600 } }],
tooltip: { title: 'stage', items: [{ channel: 'y', name: '任务数' }] },
```

## 易错点（v4 → v5）

| ❌ 错误（幻觉高发） | ✅ 正确 |
|---|---|
| `coordinate: { type: 'polar', innerRadius }` 当作玉珏图 | `coordinate: { type: 'radial', innerRadius }`。`polar` + `interval` 是玫瑰图：x 映射角度、y 映射半径，画不出同心环带 |
| 认为 `innerRadius` 是玉珏图的开关，不写就变饼图 | `innerRadius` 只控制中心孔大小；图表类型由 `coordinate.type` 决定，不写 `innerRadius` 依然是玉珏图（只是中心孔为 0） |
| `type: 'radial-bar'` / `new RadialBar(...)`（G2Plot v2） | `type: 'interval'` + `coordinate: { type: 'radial' }` |
| `angleField: 'value'` / `radiusField: 'value'`（v2 配置） | `encode: { x: 'channel', y: 'value' }`，x 是分类，y 是数值 |
| `innerRadius: 0.4` 写在 spec 顶层 | 写在 `coordinate: { type: 'radial', innerRadius: 0.4 }` 内 |
| 用 `theta` + `stackY` 画玉珏图 | `theta` 是饼图/环形图：分类占不同角度、半径固定，没有同心环带 |
| 玉珏图靠 `axis.y.title` 标注量纲 | radial 下 `axis.y.title` 不渲染，量纲写进 `title.subtitle` |
| 以为需要额外安装布局插件 | `radial` 由 `@antv/g2` 内置，无需 `@antv/g2-extension-plot` |
| `chart.coordinate('radial')`（v4 链式） | `chart.options({ coordinate: { type: 'radial' } })` |
| 分类标签被环带盖住 / 数字重叠 | `axis: { x: { zIndex: 2 } }` 提升标签层级；角度轴用 `labelFormatter` 隐藏 `0` |
| 只设 `theme: 'classicDark'` 就以为画布变暗 | 主题只改文字与网格颜色；画布背景需用 `type: 'view'` 包一层并设 `style: { viewFill: '#0f172a' }` |
| 多个系列直接堆在同一 interval 上 | 分组用 `transform: [{ type: 'dodgeX' }]`，堆叠用 `transform: [{ type: 'stackY' }]`，否则系列互相覆盖 |
| 分类数过多导致环带过窄、标签重叠 | 先 Top-N 聚合，或改用 bar 条形图 |

更多对照见 [v4-to-v5-migration.md](../references/v4-to-v5-migration.md)。

## 完整案例

每个案例的元信息（场景与关键配置），代码均通过 `npm run validate` 校验：

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/radial-bar/basic.ts) | 各渠道订单量对比，最简起步 | `coordinate: { type: 'radial' }`、`scale.y.domainMax`、`axis.x.zIndex` |
| [progress-ring.ts](../examples/radial-bar/progress-ring.ts) | 资源占用/目标达成率，背景轨道 + 进度弧 | `type: 'view'` + 两层 interval（轨道 `y: MAX` 且 `tooltip: false`，进度层绑定 `usage`）、`style.radius` |
| [grouped.ts](../examples/radial-bar/grouped.ts) | 一周各天订单量按新老客对比 | `transform: [{ type: 'dodgeX' }]`、`scale.x.padding` |
| [stacked.ts](../examples/radial-bar/stacked.ts) | 各产品线订单量按流量来源拆分 | `transform: [{ type: 'stackY' }]`、`scale.color.range` |
| [with-label.ts](../examples/radial-bar/with-label.ts) | 环带上直接标注数值 | `labels`（`position: 'inside'`）、`tooltip.items` |
| [rounded.ts](../examples/radial-bar/rounded.ts) | 大屏指标分布，圆角弱化硬边 | `innerRadius: 0.35`、`style: { radius: 8 }` |
| [custom-style.ts](../examples/radial-bar/custom-style.ts) | 品牌配色 + 标题 + 量纲说明 | `scale.color.range`、`title`（字符串或对象，示例用对象带 subtitle） |
| [dark-theme.ts](../examples/radial-bar/dark-theme.ts) | 监控大屏暗色模式 | `type: 'view'` + `theme: 'classicDark'` + `style: { viewFill }` |
