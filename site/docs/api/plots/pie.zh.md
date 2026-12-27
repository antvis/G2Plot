---
title: 饼图
order: 4
---

### 图表容器

<embed src="@/docs/common/chart-options.zh.md"></embed>

### 数据映射

#### data

<description>**required** _array object_</description>

设置图表数据源。数据源为对象集合，例如：`[{ time: '1991'，value: 20 }, { time: '1992'，value: 20 }]`。

#### meta

<embed src="@/docs/common/meta.zh.md"></embed>

```ts
const data = [
  { country: 'Asia', year: '1750', value: 502 },
  { country: 'Asia', year: '1800', value: 635 },
  { country: 'Europe', year: '1750', value: 163 },
  { country: 'Europe', year: '1800', value: 203 },
];

const piePlot = new Pie('container', {
  data,
  // highlight-start
  meta: {
    country: {
      alias: '国家',
      range: [0, 1],
    },
    value: {
      alias: '数量',
      formatter: (v) => {
        return `${v}个`;
      },
    },
  },
  // highlight-end
  angleField: 'value',
  colorField: 'country',
});
piePlot.render();
```

#### angleField 

<description>**required** _string_</description>

扇形切片大小（弧度）所对应的数据字段名。

#### colorField 

<description>**required** _string_</description>

扇形颜色映射对应的数据字段名。

### 图形样式

#### radius 

<description>**optional** _number_</description>

饼图的半径，原点为画布中心。配置值域为 (0,1]，1 代表饼图撑满绘图区域。

#### innerRadius 

<description>**optional** _number_</description>

饼图的内半径，原点为画布中心。配置值域为 (0,1]
#### startAngle 

<description>**optional** _number_</description>

配置坐标系的起始角度。

#### endAngle 

<description>**optional** _number_</description>

配置坐标系的结束角度。

<Playground rid="quarter-circle" path="pie/basic/demo/quarter-circle.ts"></playground>

<embed src="@/docs/common/color.zh.md"></embed>

#### pattern ✨

<description>**optional** _object | Function_</description>

<embed src="@/docs/common/pattern.zh.md"></embed>

#### statistic ✨

<description>**optional** _object_</description>

统计内容组件。当内半径(`innerRadius`) 大于 0 时才生效，默认展示汇总值，可以通过 `formatter` 格式化展示内容，也可以通过 `customHtml` 自定义更多的内容。

![image](https://gw.alipayobjects.com/zos/bmw-prod/860bbf6e-cf20-4bdf-88bd-e8d685d12e9a.svg)

<embed src="@/docs/common/statistic.zh.md"></embed>

#### pieStyle 

<description>**optional** _object_</description>

设置扇形样式。pieStyle 中的`fill`会覆盖 `color` 的配置。pieStyle 可以直接指定，也可以通过 callback 的方式，根据数据为每个扇形切片指定单独的样式。

<embed src="@/docs/common/shape-style.zh.md"></embed>

#### state

<description>**可选** _object_</description>

<embed src="@/docs/common/state-style.zh.md"></embed>

### 图表组件

<img src="https://gw.alipayobjects.com/mdn/rms_d314dd/afts/img/A*TBHtTY6RmHIAAAAAAAAAAAAAARQnAQ" alt="加载失败" width="600">

<embed src="@/docs/common/component-no-axis.zh.md"></embed>

### 图表事件

<embed src="@/docs/common/events.zh.md"></embed>

### 图表方法

<embed src="@/docs/common/chart-methods.zh.md"></embed>

### 图表主题

<embed src="@/docs/common/theme.zh.md"></embed>

### 图表交互

启用 `pie-legend-active` 后，悬停图例项会移出所有对应的扇区。即使部分扇区没有标签，已显示的标签也会随各自的扇区移动。

<embed src="@/docs/common/interactions.zh.md"></embed>
