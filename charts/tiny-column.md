# Tiny Column 迷你柱形图

> 组件用途：在紧凑空间里展示一小段有序数据的数值高低，例如指标卡中的每日调用量。

## 何时使用

- 指标卡、表格行或列表项旁空间有限，需要快速扫一眼一周内各天的调用量。
- 每次观测对应独立的柱子，需要辨认峰值或相邻记录的大小关系。
- 相同单位和统计口径的多个指标卡需要直接比较柱高，可以共用量程与绘图区高度。

## 何时不用

- 需要阅读轴刻度、长类别名称或详细比较多个系列时，使用 [column 柱状图](column.md)。
- 主要关注连续趋势而非单个观测的大小时，使用 [line 折线图](line.md)。
- 需要展示构成比例、分布频率或多层关系时，选择与数据语义对应的图表。

## 数据要求

- 使用长表，每条记录包含一个有序类别和一个非负有限数值。示例用 `day` 和 `requestCount`。同一天有多条记录时，按业务口径聚合后再绘制。
- 日期使用可排序的 ISO 格式，绘图前按日期升序排列。用 `scale.x.domain` 固定显示顺序。
- 将缺测日期写入 x 轴值域并留空。真实的零值应保留在数据中，柱长为零。缺测表示未知，不能据此推断零次调用。
- y 轴由零起步。跨卡片比较时，给同单位的图设置相同的显式上限和绘图区高度。示例共用 `[0, 30]`。实际数据超出上限时，先统一调整量程。

## 基础实现（G2 v5）

用纵向 `interval` 映射日期和次数，隐藏坐标轴和图例，通过悬停查看准确值。

三个示例都在 `Chart` 中设置 `height: 84` 和 `autoFit: true`。即使只提供空的 `#container`，图表也会保持 84 px 高，宽度随容器调整。如果页面已控制容器的宽高，去掉 `height` 即可。

```ts
/**
 * 基础迷你柱形图
 * 场景：在指标卡中查看最近 7 天的 Agent 调用量。
 * 要点：日期从左到右，隐藏坐标轴与图例，悬停查看日期和次数。
 */
import { Chart } from '@antv/g2';

const data = [
  { day: '2026-11-19', requestCount: 12 },
  { day: '2026-11-20', requestCount: 18 },
  { day: '2026-11-21', requestCount: 15 },
  { day: '2026-11-22', requestCount: 26 },
  { day: '2026-11-23', requestCount: 20 },
  { day: '2026-11-24', requestCount: 17 },
  { day: '2026-11-25', requestCount: 22 },
];

const chart = new Chart({ container: 'container', autoFit: true, height: 84 });

chart.options({
  type: 'interval',
  data,
  encode: { x: 'day', y: 'requestCount' },
  scale: {
    x: { domain: data.map(({ day }) => day) },
    y: { domain: [0, 30], nice: false },
  },
  axis: false,
  legend: false,
  style: { fill: '#4F6EB8' },
  tooltip: {
    title: 'day',
    items: [{ channel: 'y', name: '调用量', valueFormatter: (value) => `${value} 次` }],
  },
});

chart.render();
```

## 常见变体

| 变体 | 关键做法 | 完整案例 |
|---|---|---|
| 峰值高亮 | 从可用数据计算最大值，按是否达到正峰值映射颜色。并列峰值使用相同强调色，全零时全部使用普通色。 | [highlight-peak.ts](../examples/tiny-column/highlight-peak.ts) |
| 均值参考线 | 在同一 `view` 叠加 `interval` 和 `lineY`，共用 y 域，参考线关闭 tooltip。 | [average-line.ts](../examples/tiny-column/average-line.ts) |

### 峰值高亮的迷你柱形图

```ts
/**
 * 峰值高亮的迷你柱形图
 * 场景：在最近 7 天的 Agent 调用量中快速定位峰值。
 * 要点：从数据计算最大值，并列峰值共享强调色，全零时使用普通颜色。
 */
import { Chart } from '@antv/g2';

const dailyRequests = [
  { day: '2026-11-19', requestCount: 12 },
  { day: '2026-11-20', requestCount: 18 },
  { day: '2026-11-21', requestCount: 15 },
  { day: '2026-11-22', requestCount: 26 },
  { day: '2026-11-23', requestCount: 20 },
  { day: '2026-11-24', requestCount: 17 },
  { day: '2026-11-25', requestCount: 22 },
];
const peak = dailyRequests.reduce((max, { requestCount }) => Math.max(max, requestCount), 0);
const data = dailyRequests.map((item) => ({
  ...item,
  highlight: peak > 0 && item.requestCount === peak ? 'peak' : 'normal',
}));

const chart = new Chart({ container: 'container', autoFit: true, height: 84 });

chart.options({
  type: 'interval',
  data,
  encode: { x: 'day', y: 'requestCount', color: 'highlight' },
  scale: {
    x: { domain: data.map(({ day }) => day) },
    y: { domain: [0, 30], nice: false },
    color: { domain: ['normal', 'peak'], range: ['#8498BF', '#254FC4'] },
  },
  axis: false,
  legend: false,
  tooltip: {
    title: 'day',
    items: [{ channel: 'y', name: '调用量', valueFormatter: (value) => `${value} 次` }],
  },
});

chart.render();
```

## 样式自定义

| 定制项 | 配置 | 作用 |
|---|---|---|
| 单系列柱色 | `style: { fill: '#4F6EB8' }` | 为所有柱子设置同一颜色 |
| 峰值与普通柱 | `encode.color` 配合显式 `scale.color.domain` 和 `range` | 让颜色含义不随数据顺序变化 |
| 均值参考线 | `lineY.style` 配置 `stroke` 和 `lineDash`，用 `labels` 标注均值 | 用虚线区分参考值和逐日调用量 |
| 紧凑布局 | `axis: false`、`legend: false` | 在容器有限时给柱形留出空间 |
| 悬停提示 | `tooltip.title` 使用日期，`tooltip.items` 指定 y 通道和值的单位 | 在隐藏轴刻度后保留精确读数 |

## 易错点

| 易错写法 | 建议 |
|---|---|
| 为了放大差异，将 y 轴下限设为样本最小值 | 从零绘制柱形，高度才能保留真实比例 |
| 分别使用各卡片当期最大值缩放 | 用同一量程与绘图区高度比较同单位的数据 |
| 只按现有记录生成全部日期，或把缺测填成零 | 用完整日期域留出缺测位置，真实零值保留在记录里 |
| 按数组索引或固定的数值染色 | 根据数据计算正的最大值，并高亮所有并列峰值 |
| 柱形和均值线各自使用 y 域 | 将两层放入同一个 `view`，在该 `view` 上设置统一的 y 域 |
| 使用 G2Plot v2 的 `TinyColumn` 或 `xField` | 导入 `@antv/g2` 的 `Chart`，在 Spec 中配置 `interval` 与 `encode` |

## 完整案例

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/tiny-column/basic.ts) | 查看最近 7 天的 Agent 调用量 | 日期域保持时间顺序，y 域为 0–30，隐藏轴和图例，悬停查看日期和次数 |
| [highlight-peak.ts](../examples/tiny-column/highlight-peak.ts) | 定位最近 7 天内的调用峰值 | 动态计算峰值，显式映射普通色与强调色，覆盖并列峰值和全零规则 |
| [average-line.ts](../examples/tiny-column/average-line.ts) | 比较 19 至 22 日的 Agent 调用量与有效观测日的均值 | 保留四天的日期域，零值计入日均，缺测留空，`interval` 与 `lineY` 共用 y 域 |

### 带均值参考线的迷你柱形图

先用全部日期设置 `scale.x.domain`，再过滤掉调用量为 `null` 的记录。绘制柱形和计算日均值使用同一组有效记录，保留真实的零值。没有有效记录时省略参考线。

19 至 22 日的调用量依次为 12 次、0 次、缺测、24 次。20 日有记录，计入分母。21 日保留空位，排除在计算之外。日均调用量为 `(12 + 0 + 24) / 3 = 12` 次，虚线与 19 日的柱顶对齐。

在缺测空位悬停时，G2 可能显示相邻日期的提示。请以提示框中的日期为准。

```ts
/**
 * 带均值参考线的迷你柱形图
 * 场景：比较 19 至 22 日的 Agent 调用量与有效观测日的均值。
 * 要点：保留四天的日期域，零值计入日均，缺测留空，interval 与 lineY 共用 y 域。
 */
import { Chart } from '@antv/g2';

const dailyRequests = [
  { day: '2026-11-19', requestCount: 12 },
  { day: '2026-11-20', requestCount: 0 },
  { day: '2026-11-21', requestCount: null },
  { day: '2026-11-22', requestCount: 24 },
];
const days = dailyRequests.map(({ day }) => day);
const data = dailyRequests.flatMap(({ day, requestCount }) =>
  requestCount === null ? [] : [{ day, requestCount }],
);
const average = data.length
  ? data.reduce((sum, { requestCount }) => sum + requestCount, 0) / data.length
  : null;

const chart = new Chart({ container: 'container', autoFit: true, height: 84 });

chart.options({
  type: 'view',
  scale: {
    x: { domain: days },
    y: { domain: [0, 30], nice: false },
  },
  axis: false,
  legend: false,
  children: [
    {
      type: 'interval',
      data,
      encode: { x: 'day', y: 'requestCount' },
      style: { fill: '#4F6EB8' },
      tooltip: {
        title: 'day',
        items: [{ channel: 'y', name: '调用量', valueFormatter: (value) => `${value} 次` }],
      },
    },
    {
      type: 'lineY',
      data: average === null ? [] : [average],
      style: { stroke: '#A54A18', strokeOpacity: 1, lineWidth: 2, lineDash: [4, 3] },
      labels: [
        {
          text: average === null ? '' : `日均 ${average.toFixed(1)} 次`,
          position: 'top-left',
          style: { fill: '#873A11', fontSize: 11, textBaseline: 'bottom', dy: -3 },
        },
      ],
      tooltip: false,
    },
  ],
});

chart.render();
```
