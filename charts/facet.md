# Facet 分面图

> 组件用途：按一个或两个分类字段拆分数据，为每个子集复用同一种图形和编码，便于在小多图中比较；也覆盖换行、散点矩阵、树状汇总与镜像对比等复合场景

## 何时使用

- 同一指标要跨地区、渠道、设备或批次对照，但重叠到一幅图会遮挡或造成图例过多
- 希望保持相同的时间顺序、单位与刻度，比较各组水平或走势
- 有两个分类字段，想同时比较列与行的组合，例如渠道 × 设备

## 何时不用

- 数据只有一个组，或两三个序列在同一坐标系已经清晰，优先单图或多系列图
- 目标是比较同一类别下的精确组间差值，可以改用分组条形图或同轴散点
- 多个指标单位不同、图形规则也不同，不能假定它们可共用轴；优先明确标注的独立视图
- 类别过多导致每个面板不可读，先筛选、聚合或分批展示，而不是把全部类别塞进同一网格

## 数据要求

- 长表每行是一条观测，保留分面字段、子图使用的类别或时间字段、可比较的有限数值，见 [数据模式](../references/data-patterns.md)
- 分面字段负责分区，子图字段负责单个面板内的图形位置；明确两层字段和域
- 同一指标在各面板的单位、时间窗和统计口径一致；对照绝对量时给子图明确一致的线性域和类别顺序
- 若子图是条形图，公共量轴从零开始；如使用折线并选择非零起点，必须在所有可比面板上明确且一致
- 缺失值不等于零；无观测组合可留空并标注，不能合成零来填满网格；折线遇缺测时保留对应刻度并断开，不把缺测两侧直接连线

## 基础实现（G2 v5）

顶层使用 `facetRect`，以 `encode.x` 指定面板列，子图 `children` 中的 `encode` 和 `scale` 独立描述每个区域内的周次和数量；为每个面板应用同一个 `[0, 50]` 数值域，确保 24 单在所有面板上等高

```ts
/**
 * 按三个区域分面比较每周工单数量
 * 每个面板只显示本区域，子图共用周序和零起点数量轴
 * 合成数据：各区域 W2 都是 24 单，正确同步的面板中等量柱应等高
 */
import { Chart } from '@antv/g2';

const weeks = ['W1', 'W2', 'W3', 'W4'];
const regions = [
  { region: 'North', totals: [18, 24, 33, 42] },
  { region: 'Central', totals: [22, 24, 20, 30] },
  { region: 'South', totals: [9, 24, 29, 36] },
];
const data = regions.flatMap(({ region, totals }) =>
  totals.map((tickets, i) => ({ region, week: weeks[i], tickets })),
);

// Leave room for labels of the nested panel axes.
const chart = new Chart({
  container: 'container',
  autoFit: true,
  paddingLeft: 56,
  paddingBottom: 36,
});

chart.options({
  type: 'facetRect',
  title: 'Weekly tickets (count)',
  data,
  encode: { x: 'region' },
  scale: {
    x: { domain: regions.map(({ region }) => region) },
  },
  axis: { x: { title: false } },
  legend: false,
  children: [
    {
      type: 'interval',
      encode: { x: 'week', y: 'tickets', color: 'region' },
      scale: {
        x: { type: 'band', domain: weeks, padding: 0.25 },
        color: { domain: ['North', 'Central', 'South'], range: ['#2563EB', '#0F766E', '#B45309'] },
        y: { type: 'linear', domain: [0, 50], nice: false, tickCount: 6 },
      },
      axis: { x: { title: false }, y: { title: false } },
      tooltip: { title: 'week', items: ['region', 'tickets'] },
    },
  ],
});

chart.render();
```

## 常见变体

| 变体 | 关键改动 | 完整案例 |
|---|---|---|
| 单字段列分面 | 顶层 `encode.x` 分区，子层画同样的区间标记 | [basic.ts](../examples/facet/basic.ts) |
| 双字段行列网格 | 顶层 `encode.x` 和 `encode.y` 分区，每格复用同一折线 | [grid.ts](../examples/facet/grid.ts) |
| 单字段换行分面 | `spaceFlex` 按列分行、行内放固定个数面板，末行空占位 | [wrap.ts](../examples/facet/wrap.ts) |
| 散点矩阵 | `repeatMatrix` 复用同一份数据，children 回调区分对角频数与散点 | [scatter-matrix.ts](../examples/facet/scatter-matrix.ts) |
| 树状层级汇总 | `spaceLayer` 定位节点小图，theta 环图展示构成，link 连接真实父子 | [tree.ts](../examples/facet/tree.ts) |
| 镜像对比 | 横向 `spaceFlex` 双条形面板共享域，仅反转其中一侧 range 实现镜像 | [mirror.ts](../examples/facet/mirror.ts) |

```ts
/**
 * 用渠道与设备组成 2 × 2 分面，比较每周会话走势
 * 两个字段只负责面板分区；每个面板用同一种折线图
 * 子图共享周序与 0 至 60 的数量轴；Direct 桌面端 W3 缺测，保留刻度且折线断开
 */
import { Chart } from '@antv/g2';

const weeks = ['W1', 'W2', 'W3', 'W4', 'W5'];
const groups = [
  { channel: 'Direct', device: 'Desktop', counts: [12, 18, null, 24, 39] },
  { channel: 'Direct', device: 'Mobile', counts: [19, 26, 22, 41, 52] },
  { channel: 'Referral', device: 'Desktop', counts: [8, 12, 10, 18, 23] },
  { channel: 'Referral', device: 'Mobile', counts: [10, 15, 14, 20, 17] },
];
const data = groups.flatMap(({ channel, device, counts }) =>
  counts.map((sessions, i) => ({ channel, device, week: weeks[i], sessions })),
);

// Leave room for labels of the nested panel axes.
const chart = new Chart({
  container: 'container',
  autoFit: true,
  paddingLeft: 56,
  paddingBottom: 36,
});

chart.options({
  type: 'facetRect',
  title: 'Weekly sessions (count)',
  data,
  encode: { x: 'channel', y: 'device' },
  scale: {
    x: { domain: ['Direct', 'Referral'] },
    y: { domain: ['Desktop', 'Mobile'] },
  },
  axis: { x: { title: false }, y: { title: false } },
  children: [
    {
      type: 'line',
      encode: { x: 'week', y: 'sessions' },
      scale: {
        x: { type: 'point', domain: weeks },
        y: { type: 'linear', domain: [0, 60], nice: false, tickCount: 4 },
      },
      axis: { x: { title: false }, y: { title: false } },
      style: { stroke: '#2563EB', lineWidth: 2.5 },
      tooltip: { title: 'week', items: ['channel', 'device', 'sessions'] },
    },
  ],
});

chart.render();
```

```ts
/**
 * 五个地区做单字段换行分面，每行固定放三个面板
 * 外层 spaceFlex 按列分成两行，行内再按行排列地区面板
 * 末行补一个空视图占位，避免剩余两个面板被拉伸；各面板共用周序与数值域
 */
import { Chart } from '@antv/g2';

const weeks = ['W1', 'W2', 'W3', 'W4'];
const regions = [
  { region: 'North', totals: [18, 24, 33, 42] },
  { region: 'Central', totals: [22, 24, 20, 30] },
  { region: 'South', totals: [9, 24, 29, 36] },
  { region: 'East', totals: [15, 19, 26, 31] },
  { region: 'West', totals: [11, 17, 22, 28] },
];
const palette = ['#2563EB', '#0F766E', '#B45309', '#7C3AED', '#BE185D'];

const panel = ({ region, totals }: { region: string; totals: number[] }) => ({
  type: 'view',
  title: region,
  data: totals.map((tickets, i) => ({ week: weeks[i], tickets, region })),
  children: [
    {
      type: 'interval',
      encode: { x: 'week', y: 'tickets', color: 'region' },
      scale: {
        x: { type: 'band', domain: weeks, padding: 0.25 },
        y: { type: 'linear', domain: [0, 50], nice: false, tickCount: 6 },
        color: { domain: regions.map((row) => row.region), range: palette },
      },
      axis: { x: { title: false }, y: { title: false } },
      legend: false,
      tooltip: { title: 'week', items: ['region', 'tickets'] },
    },
  ],
});

// An empty view fills the last cell so the two remaining panels keep normal width.
const placeholder = { type: 'view', axis: false, legend: false };

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'spaceFlex',
  direction: 'col',
  children: [
    {
      type: 'spaceFlex',
      direction: 'row',
      children: [panel(regions[0]), panel(regions[1]), panel(regions[2])],
    },
    {
      type: 'spaceFlex',
      direction: 'row',
      children: [panel(regions[3]), panel(regions[4]), placeholder],
    },
  ],
});

chart.render();
```

```ts
/**
 * 三个体测指标组成散点矩阵，同时看两两关系与单变量分布
 * repeatMatrix 让每个格子复用同一份数据，children 回调按行列字段区分图形
 * 非对角格画散点，轴标题标注行列变量；对角格用 binX 分箱统计频数
 * 直方格独立计数轴：槽内留白并向右显示数字，最高刻度标注 count
 * 散点仍用变量轴；悬停显示分箱频数
 */
import { Chart } from '@antv/g2';

const metrics = ['height', 'weight', 'score'];
const people = Array.from({ length: 40 }, (_, i) => {
  const height = 150 + ((i * 7) % 40);
  const weight = 40 + Math.round((height - 150) * 0.7) + ((i * 5) % 9);
  const score = 55 + ((i * 13) % 45);
  return { height, weight, score };
});

// Keep nearby columns' endpoint labels from colliding in a narrow matrix.
const variableXAxis = (title: string) => ({
  title,
  tickCount: 3,
  labelFontSize: 10,
  tickFilter: (_value: unknown, index: number, ticks: unknown[]) =>
    ticks.length < 4 || index % 2 === 1,
});

const chart = new Chart({
  container: 'container',
  autoFit: true,
  paddingLeft: 56,
  paddingBottom: 36,
});

chart.options({
  type: 'repeatMatrix',
  title: 'Body metrics scatter matrix',
  data: people,
  encode: { position: metrics },
  children: (facet: { columnField?: string | number; rowField?: string | number }) => {
    const columnField = String(facet.columnField);
    const rowField = String(facet.rowField);
    if (columnField === rowField) {
      return {
        type: 'interval',
        // Reserve a label gutter inside the cell, not over the adjacent scatter plot.
        insetLeft: 40,
        insetTop: 7,
        insetBottom: 4,
        scale: {
          x: { nice: true },
          y: {
            independent: true,
            nice: true,
            guide: () => ({
              title: false,
              label: true,
              tick: true,
              grid: false,
              tickCount: 3,
              labelFontSize: 9,
              labelFontWeight: 600,
              labelFill: '#1E293B',
              labelFillOpacity: 1,
              labelDirection: 'positive',
              tickDirection: 'positive',
              tickLength: 2,
              labelSpacing: 2,
              labelFormatter: (value: number, index: number, ticks: number[]) =>
                index === ticks.length - 1 ? value + ' count' : String(value),
            }),
          },
        },
        encode: { x: columnField },
        transform: [{ type: 'binX', y: 'count' }],
        axis: { x: variableXAxis(columnField) },
        tooltip: { items: [{ channel: 'y', name: 'Frequency (count)' }] },
      };
    }
    return {
      type: 'point',
      encode: { x: columnField, y: rowField },
      scale: { x: { nice: true }, y: { nice: true } },
      axis: { x: variableXAxis(columnField), y: { title: rowField } },
    };
  },
});

chart.render();
```

```ts
/**
 * 全校、年级、班级三层构成汇总，一个例子同时展示父级汇总与子级明细
 * 以班级明细为唯一数据源，按完整层级路径分别汇总年级与全校，不重复累计
 * spaceLayer 定位各节点小图，theta 环图展示构成比例，link 连接真实父子关系
 */
import { Chart } from '@antv/g2';

const classes = [
  { grade: 'Grade 1', class: 'Class 1', boys: 14, girls: 12 },
  { grade: 'Grade 1', class: 'Class 2', boys: 11, girls: 15 },
  { grade: 'Grade 2', class: 'Class 1', boys: 16, girls: 10 },
  { grade: 'Grade 2', class: 'Class 2', boys: 12, girls: 13 },
  { grade: 'Grade 3', class: 'Class 1', boys: 13, girls: 14 },
  { grade: 'Grade 3', class: 'Class 2', boys: 15, girls: 11 },
];
// 按完整层级路径分层汇总：同名班级不跨年级合并，父级合计只由子级求和一次
const grades = ['Grade 1', 'Grade 2', 'Grade 3'];
const gradeNodes = grades.map((grade) => ({
  grade,
  parts: classes
    .filter((row) => row.grade === grade)
    .map((row) => ({ key: row.class, total: row.boys + row.girls })),
}));
const schoolParts = gradeNodes.map((node) => ({
  key: node.grade,
  total: node.parts.reduce((sum, part) => sum + part.total, 0),
}));

const palette = ['#2563EB', '#0F766E', '#B45309', '#7C3AED'];

const donut = (data: { key: string; total: number }[], range: string[]) => ({
  type: 'view',
  data,
  axis: false,
  legend: false,
  coordinate: { type: 'theta' },
  children: [
    {
      type: 'interval',
      transform: [{ type: 'stackY' }],
      encode: { y: 'total', color: 'key' },
      scale: { color: { domain: data.map((row) => row.key), range } },
      tooltip: { items: ['key', 'total'] },
    },
  ],
});

// spaceLayer boxes and link endpoints are absolute pixels; measure the container
// so the same composition stays correct at any size.
const container = document.getElementById('container');
const width = container?.clientWidth ?? 1200;
const height = container?.clientHeight ?? 620;
// The y position scale grows upward, so link endpoints are given in
// bottom-up pixels: school bottom (0.36 from top) and grade tops (0.60 from top).
const links = grades.map((grade, i) => ({
  x: width * 0.5,
  y: height * 0.64,
  x1: width * (0.15 + i * 0.35),
  y1: height * 0.4,
}));
const linkLayer = {
  type: 'view',
  x: 0,
  y: 0,
  width,
  height,
  axis: false,
  legend: false,
  data: links,
  children: [
    {
      type: 'link',
      encode: { x: 'x', y: 'y', x1: 'x1', y1: 'y1' },
      scale: {
        x: { domain: [0, width] },
        y: { domain: [0, height] },
      },
      style: { stroke: '#94A3B8', lineWidth: 1.5 },
    },
  ],
};
const schoolNode = {
  ...donut(schoolParts, palette),
  title: 'School',
  x: width * 0.4,
  y: height * 0.02,
  width: width * 0.2,
  height: height * 0.34,
};
const classNodeViews = gradeNodes.map((node, i) => ({
  ...donut(node.parts, ['#2563EB', '#B45309']),
  title: node.grade,
  x: width * (0.04 + i * 0.35),
  y: height * 0.54,
  width: width * 0.22,
  height: height * 0.4,
}));

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'spaceLayer',
  children: [linkLayer, schoolNode, ...classNodeViews],
});

chart.render();
```

```ts
/**
 * 左右镜像对比同一组年龄段上两类用户的规模差异
 * 横向 spaceFlex 并排两个条形面板，共享年龄顺序、面板宽度与 0 至 20 的数值域
 * group 作为字段写入每条观测记录，color: 'group' 按字段编码，两面板共用同一色域
 * 仅把左侧面板数值轴 range 反向实现镜像；提示读取原始正值，不展示负数
 */
import { Chart } from '@antv/g2';

const ages = ['0-9', '10-19', '20-29', '30-39', '40-49'];
const groups = [
  { group: 'Weekday', counts: [12, 18, 16, 9, 5] },
  { group: 'Weekend', counts: [6, 14, 19, 13, 8] },
];
const limit = 20;

const panel = ({ group, counts }: { group: string; counts: number[] }, flip: boolean) => ({
  type: 'view',
  title: group,
  data: counts.map((count, i) => ({ age: ages[i], count, group })),
  coordinate: { transform: [{ type: 'transpose' as const }] },
  children: [
    {
      type: 'interval',
      encode: { x: 'age', y: 'count', color: 'group' },
      scale: {
        x: { type: 'band', domain: ages },
        y: { type: 'linear', domain: [0, limit], nice: false, range: flip ? [0, 1] : [1, 0] },
        color: { domain: groups.map((row) => row.group), range: ['#2563EB', '#0F766E'] },
      },
      axis: { x: { position: flip ? 'left' : 'right', title: false }, y: false },
      legend: false,
      tooltip: { title: 'age', items: ['count', 'group'] },
    },
  ],
});

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'spaceFlex',
  direction: 'row',
  ratio: [1, 1],
  children: [panel(groups[0], true), panel(groups[1], false)],
});

chart.render();
```

## 样式自定义

| 定制项 | 对应配置 | 注意 |
|---|---|---|
| 面板排序 | 顶层 `scale.x.domain` 和 `scale.y.domain` | 只控制分面列和行，不是子图的周序或数值域 |
| 时间与数量轴 | 子层 `scale.x.domain` 和 `scale.y.domain` | 共用类别顺序和数值域；有业务上相同的值，应该对应相同长度或高度 |
| 面板间距 | 顶层分类轴的 `paddingInner` | 改变面板间距，不会同步子图尺度 |
| 固定组别颜色 | 子图明确 `scale.color.domain` / `range` | 配色不能替代面板标题、单位或图例 |
| 轴标签留白 | 图表构造配置的 `paddingLeft` 和 `paddingBottom` | 实例为内层坐标轴专门留空间，容器宽高仍由 `autoFit` 根据容器决定 |
| 单一折线样式 | 子图 `style.stroke` 与 `style.lineWidth` | 统一笔画便于比较，避免让不同线宽暗示权重 |

## 易错点

1. 顶层 `encode.x/y` 控制分区，子层 `encode.x/y` 控制位置；不要把区域名当作两层的同一个字段
2. 绝对量对照时在子图明确固定全局域，不让每个面板按自身极值独立放大；固定域应覆盖全量有效数据
3. `shareSize` 影响面板尺寸分配，不等于同步子图的数值轴；固定大小与固定域是不同约束
4. 保留 G2 按边缘位置减少内侧轴标签的默认设计；少标签并不表示尺度可以不同
5. 两个分面字段会生成网格，空组合不是零；保留空白或标明无观测
6. 用 G2 v5 的 `facetRect` + `children`，不使用 G2 v4 的 `chart.facet(..., { eachView })` 或 G2Plot v2 API
7. 换行分面的行列只是排版位置，不新增业务分组字段；末行不足时补空视图占位，避免剩余面板被拉伸
8. 散点矩阵对角线是单变量分布：用 binX 统计频数，用格内留白与独立数字刻度标注频数，避免窄屏覆盖相邻散点；提示标注频数，不沿用原变量单位
9. 树状汇总以最细粒度明细为唯一数据源，按完整层级路径分别汇总各级；同名子类不跨父合并，父级合计只由子级求和一次
10. 镜像对比两侧共享类别顺序、面板宽度与数值域，仅反转其中一侧数值轴 range；提示与标签始终读取原始正值

## 完整案例

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/facet/basic.ts) | 三个区域的每周工单 | 列分面 + 每格条形图 + 公共周序和零基数值轴 |
| [grid.ts](../examples/facet/grid.ts) | 两渠道 × 两设备的周会话走势 | 行列分面 + 每格折线 + 公共周序和数值域 |
| [wrap.ts](../examples/facet/wrap.ts) | 五个地区的每周工单换行分面 | spaceFlex 列行嵌套 + 末行空占位 + 公共周序和数值域 |
| [scatter-matrix.ts](../examples/facet/scatter-matrix.ts) | 三个体测指标的关系矩阵 | repeatMatrix + children 回调 + 对角 binX 频数 |
| [tree.ts](../examples/facet/tree.ts) | 全校、年级、班级三层构成 | spaceLayer + theta 环图 + link 父子连线 |
| [mirror.ts](../examples/facet/mirror.ts) | 两类用户的年龄段镜像对比 | 横向 spaceFlex + 左侧 range 反转 + 原始正值提示 |

参考：[G2 官方 Chart API](https://g2.antv.antgroup.com/en/manual/api) · [G2 v4 到 v5 迁移](https://g2.antv.antgroup.com/en/manual/whats-new/migration-from-g2v4/)
