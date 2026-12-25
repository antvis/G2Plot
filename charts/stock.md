# Stock K 线图

> 组件用途：展示单个金融标的在各交易周期的开盘、最高、最低、收盘价格，支持常用样式、传入均值、范围区域与成交量组合。

## 何时使用

- 需要同时查看开、高、低、收（OHLC）价格及周期内波动
- 需要在 K 线上叠加数据提供的均值或参考价格区间
- 需要上下分区查看价格和成交量，并联动筛选涨跌状态

## 何时不用

- 只有收盘价、仅关注趋势 → 用 [line 折线图](line.md)
- 仅展示成交量或其他类别数值 → 用 [column 柱状图](column.md)
- 展示股票板块市值与涨跌幅分布 → 用 [treemap 矩形树图](treemap.md)
- 需要两个普通指标的独立数值轴，但没有 OHLC 数据 → 用 [dual-axes 双轴图](dual-axes.md)

## 数据要求

每行表示同一标的的一个交易周期。示例数据内联，均为合成行情；数据字段约定如下，其他数据源应显式转换或修改映射。

| 字段 | 类型 | 含义与使用场景 |
|---|---|---|
| `time` | `string` | 交易日期；基础案例使用 `YYYY-MM-DD` |
| `start` | `number` | 开盘价 |
| `max` | `number` | 最高价 |
| `min` | `number` | 最低价 |
| `end` | `number` | 收盘价 |
| `volumn` | `number` | 成交量；成交量案例必需，保留官方示例的字段拼写 |
| `money` | `number` | 成交额；现有数据保留此字段，当前图形没有映射它 |
| `mean` | `number` | 均值线与范围区域案例使用的传入数值，其计算口径由数据提供方定义 |
| `range` | `[number, number]` | 范围区域案例的 `[下界, 上界]`，与价格使用相同单位 |

基础 K 线绘制只需要 `time/start/max/min/end`；示例接口同时保留 `volumn/money` 以便复用行情数据。均值与范围字段按案例增加，不要求所有数据都提供。

- 数值必须为有限的 `number`；字符串数字先转换，缺失价格不能直接补成 0。见 [数据模式](../references/data-patterns.md)。
- 每行应满足 `min <= Math.min(start, end)`、`Math.max(start, end) <= max`；成交量和成交额不得为负；范围下界不得大于上界。
- 绘制前按时间升序排序。固定宽度 ISO 日期可用 `localeCompare`；其他日期格式先规范化。一个案例只展示一个标的，同一周期应唯一。
- 涨跌根据本周期 `end` 与 `start` 比较，不是与上一周期收盘价比较。基础案例按“下跌、不变、上涨”固定图例顺序。
- `mean` 直接传入，不在图表内计算 MA5、MA10；`range` 也直接传入。不能仅根据字段名将其解释为布林带或置信区间。
- 成交量的单位可能是股、手等，成交额的币种与单位由数据源定义，不能根据数值大小猜测。

## 基础实现（G2 v5）

使用 `view` 叠加 `link` 影线与 `interval` 实体，共用同一价格轴。先在宿主页面提供有明确高度的 `#container`，例如 600px；`autoFit` 根据容器自适应。

以下完整代码与 [basic.ts](../examples/stock/basic.ts) 一致：

```ts
/**
 * 基础 K 线图
 * 场景：展示单个标的的开、高、低、收价格
 * 要点：link 影线 + interval 实体；红涨绿跌灰平；仅实体提供 OHLC tooltip
 */
import { Chart } from '@antv/g2';

interface StockDatum {
  time: string;
  start: number;
  max: number;
  min: number;
  end: number;
  volumn: number;
  money: number;
}

const data: StockDatum[] = [
  { time: '2026-11-02', start: 100, max: 104, min: 98, end: 103, volumn: 1200, money: 121800 },
  { time: '2026-11-03', start: 103, max: 105, min: 99, end: 100, volumn: 1800, money: 182700 },
  { time: '2026-11-04', start: 100, max: 102, min: 98, end: 100, volumn: 900, money: 90000 },
  { time: '2026-11-05', start: 100, max: 106, min: 99, end: 105, volumn: 2300, money: 235750 },
  { time: '2026-11-06', start: 105, max: 108, min: 103, end: 107, volumn: 2600, money: 275600 },
  { time: '2026-11-09', start: 107, max: 109, min: 104, end: 105, volumn: 1700, money: 180200 },
  { time: '2026-11-10', start: 105, max: 110, min: 104, end: 109, volumn: 3100, money: 331700 },
  { time: '2026-11-11', start: 109, max: 111, min: 106, end: 107, volumn: 2400, money: 259200 },
  { time: '2026-11-12', start: 107, max: 112, min: 106, end: 111, volumn: 3200, money: 348800 },
  { time: '2026-11-13', start: 111, max: 113, min: 108, end: 110, volumn: 2100, money: 232050 },
  { time: '2026-11-16', start: 110, max: 115, min: 109, end: 114, volumn: 3600, money: 403200 },
  { time: '2026-11-17', start: 114, max: 116, min: 111, end: 112, volumn: 2800, money: 316400 },
  { time: '2026-11-18', start: 112, max: 114, min: 110, end: 112, volumn: 1600, money: 179200 },
  { time: '2026-11-19', start: 112, max: 117, min: 111, end: 116, volumn: 3900, money: 444600 },
  { time: '2026-11-20', start: 116, max: 119, min: 114, end: 118, volumn: 4100, money: 479700 },
];

data.sort((a, b) => a.time.localeCompare(b.time));
const dates = data.map((d) => d.time);
const trend = (d: StockDatum) =>
  d.end > d.start ? '上涨' : d.end < d.start ? '下跌' : '不变';
const colors = { 上涨: '#e41a1c', 下跌: '#4daf4a', 不变: '#999999' };
const colorScale = {
  domain: ['下跌', '不变', '上涨'],
  range: [colors.下跌, colors.不变, colors.上涨],
};
const priceTooltip = {
  title: 'time',
  items: [
    { field: 'start', name: '开盘价' },
    { field: 'max', name: '最高价' },
    { field: 'min', name: '最低价' },
    { field: 'end', name: '收盘价' },
  ],
};

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'view',
  data,
  scale: {
    x: { type: 'band', domain: dates, padding: 0.3 },
    y: { zero: false, nice: true },
    color: colorScale,
  },
  axis: {
    x: { title: 'time', labelTransform: 'rotate(90)', labelAutoRotate: false, labelAutoHide: false },
    y: { title: false },
  },
  legend: { color: { position: 'top' } },
  children: [
    {
      type: 'link',
      encode: { x: 'time', y: ['min', 'max'], color: trend },
      style: { lineWidth: 1 },
      tooltip: false,
    },
    {
      type: 'interval',
      encode: { x: 'time', y: ['start', 'end'], color: trend },
      style: {
        minHeight: 1,
        maxWidth: 24,
        stroke: (d: StockDatum) => colors[trend(d)],
        lineWidth: 1,
        fillOpacity: 1,
      },
      tooltip: priceTooltip,
    },
  ],
});

chart.render();
```

## 常见变体

| 变体 | 关键改动 | 完整案例 |
|---|---|---|
| 常用样式 | 调整涨跌颜色、空心开关、网格虚线和线宽 | [custom-style.ts](../examples/stock/custom-style.ts) |
| K 线 + 均值线 | 新增 `mean`，叠加 `line`，`encode.y: 'mean'` | [with-ma.ts](../examples/stock/with-ma.ts) |
| K 线 + 范围区域 | 新增 `range` 和 `mean`，依次绘制 area、link、interval、line | [with-range.ts](../examples/stock/with-range.ts) |
| K 线 + 成交量 | 一个 Chart 上下排列两个 view，共享图例，分别绘制价格与 `volumn` | [with-volume.ts](../examples/stock/with-volume.ts) |

### 传入均值

`with-ma.ts` 保留原文件名，当前只绘制一条传入的均值线。名称和数值直接由 `mean` 的业务含义决定，不因文件名推断移动平均周期。

在 `view` 上设置 `interaction: { tooltip: { groupName: false } }`，避免共享颜色比例尺的涨跌分组名覆盖单个提示项的 `name`。例如 11 月 2 日开盘 100、收盘 103，均值线应显示“均值 101.00”。

```ts-snippet
{
  type: 'line',
  encode: { x: 'time', y: 'mean' },
  style: { stroke: '#2563eb', lineWidth: 1.5 },
  tooltip: {
    title: 'time',
    items: [{ field: 'mean', name: '均值', valueFormatter: (v: number) => v.toFixed(2) }],
  },
}
```

### 范围区域

`area` 使用 `encode: { y: 'range' }` 映射上下界，先绘制半透明区域，再绘制 K 线，最后以黄色 `line` 绘制 `mean`。四层共用价格轴，`interaction.tooltip.shared` 开启同一横坐标的共享提示。

当前范围案例沿用官方变体的 `down/flat/up` 分类和本地化日期格式；它们分别表示下跌、不变、上涨。需要中文图例和固定格式的竖排日期时，参照基础案例的分类映射与坐标轴配置。共享提示同样设置 `groupName: false`。`area` 分别显示 `range[0]`（区间下界）和 `range[1]`（区间上界），`line` 显示均值，`interval` 显示开高低收。影线设置 `tooltip: false`，避免重复显示最高价和最低价。

### 成交量分区

`with-volume.ts` 使用一个 `Chart`，通过 `spaceFlex` 按列排列共享图例、价格 view 和成交量 view。`ratio: [1, 5, 5]` 为图例和底部完整日期标签留出空间；宿主容器应提供明确高度。

- 上图绘制 OHLC，下图直接绘制原始 `volumn`；两个 view 的 y 轴独立，不能把成交量乘一个系数后塞进价格轴。
- 两图共用完整交易日 `scale.x.domain`、间距和颜色映射；相同的 `axis.y.size` 保持绘图区横向对齐。
- 上图隐藏 x 轴，下图显示完整日期和一个 `time` 标题；纵轴均隐藏标题。
- 顶部 `type: 'legends'` 配置与子图相同的颜色域和颜色范围，两个子图设 `legend: false`。共享图例的内置筛选同时作用于两个面板，恢复时也同步，无需手动转发事件。

## 样式自定义

参照 [custom-style.ts](../examples/stock/custom-style.ts)，只覆盖常见定制项：

| 定制项 | 配置 | 说明 |
|---|---|---|
| 涨跌颜色 | `colors`、`scale.color.domain/range` | 影线与实体保持同色；颜色数组与分类顺序对应 |
| 实体是否空心 | `hollowRise`、`hollowFall`、`style.fill` | 上涨、下跌分别控制；均为 false 时使用实心 |
| 影线粗细 | `link.style.lineWidth` | 最高价与最低价之间的线宽 |
| 实体描边 | `interval.style.stroke/lineWidth` | 描边颜色与涨跌状态一致 |
| 网格虚线 | `axis.y.gridLineDash` | `[4, 4]` 为虚线，`[]` 为实线 |
| 网格粗细 | `axis.y.gridLineWidth` | 控制网格线宽度 |

空心案例用白色填充遮住实体内部的影线，适用于白色背景；更换背景色时应同步调整填充。`style.minHeight: 1` 让开收相等的实体仍然可见，不改变真实价格。

## 易错点（v4 → v5）

| 错误或隐患 | 正确做法 |
|---|---|
| `import { Stock } from '@antv/g2plot'`、`new Stock()` | 使用 `@antv/g2` 的 `Chart`，在 view 内组合 mark |
| `.position('time*price')`、`.shape('candle')` | 使用 `encode`；link 映射 min/max，interval 映射 start/end |
| 将 `volumn` 改名后仍使用旧字段映射 | 数据、接口、encode 和 tooltip 一起修改 |
| 给影线和实体分别设置 `y.independent` | 同一价格 view 内共用 y 比例尺；成交量另用 view |
| 使用固定的示例价格域裁掉新数据 | 根据实际数据确定 y 域，基础案例使用 `zero: false` 和 `nice: true` |
| `mean` 被重新计算成 MA5 或 MA10 | 直接读取传入的 `mean`，计算口径由数据提供方定义 |
| 将范围区域当作从 0 开始的面积 | `range` 提供 `[下界, 上界]`，映射给 area 的 y 通道 |
| 开盘价等于收盘价时实体不可见 | 配置 `minHeight: 1`，并覆盖不变状态的颜色 |
| 把 `down/up` 当作均值线的名称 | 在视图上设置 `interaction.tooltip.groupName: false`，均值提示使用 `field: 'mean', name: '均值'` |
| 父容器没有高度，自适应图表无法正常布局 | 宿主设置明确高度，再启用 autoFit |
| 多视图分别生成图例并重复转发事件 | 成交量案例使用独立的共享 legends，两个价格/成交量 view 隐藏各自图例 |

更多 API 对照见 [v4-to-v5-migration.md](../references/v4-to-v5-migration.md)。

## 完整案例

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/stock/basic.ts) | 展示单个标的的开、高、低、收价格 | link 影线 + interval 实体；红涨绿跌灰平；仅实体提供 OHLC tooltip |
| [custom-style.ts](../examples/stock/custom-style.ts) | 定制 K 线图的常用样式 | 涨跌颜色、实体是否空心、网格虚线、影线与描边粗细 |
| [with-ma.ts](../examples/stock/with-ma.ts) | 对比 OHLC 价格与数据提供的 mean 走势 | 直接映射 mean，不在图表中计算均值；均值线与 K 线共用价格轴 |
| [with-range.ts](../examples/stock/with-range.ts) | 提供价格波动范围的可视化，辅助判断行情波动幅度 | 直接映射 range 和 mean；area 范围区域、均值线与 K 线共用价格轴 |
| [with-volume.ts](../examples/stock/with-volume.ts) | 上下分区查看 OHLC 价格与成交量 | 一个 Chart；价格与成交量分区；共享交易日域及涨跌图例，独立数值轴 |
