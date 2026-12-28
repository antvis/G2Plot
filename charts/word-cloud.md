# WordCloud 词云图

> 组件用途：按词频或权重将词语字号映射到二维云状布局中，快速传达文本数据中最突出的高频主题与权重对比。

## 何时使用

- 展示搜索热词、用户评价标签、技术关键词或文档高频词的相对热度
- 读者主要关注「哪些词最突出」，而非精确比较任意两词的数值差
- 数据包含明确的非负权重字段（词频、提及次数、热度分），词数建议控制在 15~60 个以内

## 何时不用

- 需要精确比较每个类别的数值大小与排序名次 → 用 `bar` 条形图（长词标签尤佳）或 `column` 柱状图
- 词语数量极少（少于 8 个）→ 词云会显得稀疏失衡，直接用 `bar` 条形图更清晰
- 需要展示词频随时间的变化趋势 → 用 `line` 折线图或 `area` 面积图
- 数据只有词语列表、没有权重字段 → 无法体现字体大小差异，应先统计词频或改用标签列表

## 数据要求

- 标准对象数组，每行代表一个独立词语记录，至少包含文本字段和权重字段：
  - `encode.text`：词语文本字段（`string`），默认字段名为 `text`
  - `encode.value`：非负权重数值字段（`number`），默认字段名为 `value`（用于计算字号缩放）
- 可选分类/着色字段：`encode.color` 可绑定词语本身、分类字段或数值字段
- 词数过多（> 80 个）或权重跨度极大时，建议先过滤低频长尾词或限制 `layout.fontSize` 范围，避免小字不可读或部分词因放不下被布局丢弃

## 基础实现（G2 v5）

```ts
/**
 * 基础词云图
 * 场景：展示 AI Agent 技术栈高频关键词权重分布，字号随词频自动缩放
 * 要点：
 * - G2 v5 使用 type: 'wordCloud'，通过 encode.text 与 encode.value 指定词语和权重字段
 * - layout.fontSize 控制最小与最大字号范围 [min, max]，避免大词裁切或小词不可读
 * - 默认为每词按 encode.color 分配颜色，词数控制在 20~60 个以内布局最稳定
 */
import { Chart } from '@antv/g2';

const data = [
  { word: 'LangGraph', count: 96 },
  { word: 'MCP', count: 88 },
  { word: 'RAG', count: 84 },
  { word: 'Tool Calling', count: 78 },
  { word: 'FastAPI', count: 72 },
  { word: 'Pydantic', count: 68 },
  { word: 'DuckDB', count: 62 },
  { word: 'TypeScript', count: 60 },
  { word: 'Prompt Engineering', count: 58 },
  { word: 'Vector Search', count: 54 },
  { word: 'BM25', count: 50 },
  { word: 'RRF', count: 46 },
  { word: 'Checkpoint', count: 44 },
  { word: 'Human-in-the-Loop', count: 42 },
  { word: 'Eval', count: 40 },
  { word: 'Streaming', count: 38 },
  { word: 'Structured Output', count: 36 },
  { word: 'Multi-Agent', count: 34 },
  { word: 'Memory', count: 32 },
  { word: 'Guardrails', count: 28 },
];

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'wordCloud',
  data,
  encode: {
    text: 'word',
    value: 'count',
    color: 'word',
  },
  layout: {
    fontSize: [14, 48],
    padding: 3,
  },
  legend: false,
  style: {
    fontFamily: 'sans-serif',
    fontWeight: 600,
  },
});

chart.render();
```

## 常见变体

| 变体 | 关键改动 | 完整案例 |
|---|---|---|
| 按类别分组着色 | `encode.color` 绑定分类字段，`scale.color.range` 指定色板并开启 `legend` | [grouped-category.ts](../examples/word-cloud/grouped-category.ts) |
| 矩形螺旋与旋转控制 | `layout.spiral: 'rectangular'` + `layout.rotate` 确定性返回 `0` / `90` 度 | [custom-spiral.ts](../examples/word-cloud/custom-spiral.ts) |
| 图片遮罩 | `layout.imageMask` 传入图片 URL、Base64 / Data URL 或 `HTMLImageElement`，按遮罩轮廓排布词语 | [image-mask.ts](../examples/word-cloud/image-mask.ts) |

## 样式自定义

| 需求 | G2 v5 配置 |
|---|---|
| 限制字号上下限 | `layout: { fontSize: [14, 48] }` |
| 调整词语间距 | `layout: { padding: 4 }` |
| 切换螺旋排布形状 | `layout: { spiral: 'archimedean' \| 'rectangular' }` |
| 控制文字旋转角度 | `layout: { rotate: (_d, i) => (i % 4 === 1 ? 90 : 0) }`（或固定 `() => 0` 全部水平） |
| 按图片轮廓排布（遮罩） | `layout: { imageMask: '...' }`（支持 URL、Base64 / Data URL、`HTMLImageElement`） |
| 按分类自定义色板 | `encode: { color: 'category' }` + `scale: { color: { range: ['#1D4ED8', '#0F766E', '#D97706'] } }` |
| 字体与字重 | `style: { fontFamily: 'sans-serif', fontWeight: 600 }` |

## 易错点

1. **禁止使用 G2Plot v2 `WordCloud` API**：不能写 `new WordCloud(container, { wordField, weightField, wordStyle })`，G2 v5 统一使用 `new Chart({ container: 'container', autoFit: true })` 搭配 `chart.options({ type: 'wordCloud', ... })`。
2. **字段映射必须写 `encode.text` 与 `encode.value`，并避免字段名 `tag` 冲突**：若数据字段不是默认的 `text` 和 `value`（例如 `word` / `count` 或 `label` / `mentions`），必须通过 `encode: { text: 'word', value: 'count' }` 映射，否则布局引擎读取不到权重会导致字号失效或无法渲染。此外，G2 v5 `wordCloud` 内部默认将 `encode.shape` 设为 `'tag'`，如果数据中直接有名为 `tag` 的字段会与形状通道冲突，导致字号缩小与旋转失效；建议改名为 `word` / `label`，若必须保留 `tag` 字段名，需显式设置 `encode: { shape: { type: 'constant', value: 'tag' } }` 或 `encode: { shape: () => 'tag' }`。
3. **布局参数写在 `layout` 下而非 `wordStyle`**：字号范围 `fontSize: [min, max]`、间距 `padding`、螺旋形状 `spiral`、旋转 `rotate` 与图片遮罩 `imageMask` 属于 `layout` 配置，不是 `style` 或 `wordStyle`。
4. **词数过多或最大字号过大导致词语被丢弃**：词云布局会在画布内逐个碰撞放置，若词数超过 80 或 `fontSize` 上限过大（如 `[20, 84]`），部分词语会因无法放入画布而被静默跳过。建议先过滤低频长尾词，并将字号上限控制在 `40~56` 左右。
5. **全词着色时记得关闭图例**：当 `encode.color` 绑定到词语字段（每词一色）时，默认图例会列出几十个词项占满画布，应显式设置 `legend: false`；仅按真实业务分类着色时才开启图例。
6. **连续色板避免接近白底的浅色端点**：白底画布下使用 `palette: 'blues'` 时，低值端会落到接近白色的 `#f7fbff`，导致低频词几乎不可读；建议改用 `scale.color.range: ['#3B82F6', '#1E3A8A']` 显式指定有足够对比度的起止色。
7. **`layout.imageMask` 像素语义与加载要求**：G2 v5 底层将接近纯白（`R/G/B >= 250`）的像素视为**禁放区**，非白色像素（如黑色 `#000000`）才是**可放词区域**；使用内嵌 SVG Data URL 时需声明明确的整数 `width` / `height`，使用远程图片 URL 时需确保服务端支持 CORS（`crossOrigin = 'anonymous'`）。

## 完整案例

| 案例 | 场景说明 | 关键配置 |
|---|---|---|
| [basic.ts](../examples/word-cloud/basic.ts) | AI Agent 技术栈高频关键词基础词云 | `type: 'wordCloud'`、`encode: { text, value, color }`、`layout.fontSize`、`legend: false` |
| [grouped-category.ts](../examples/word-cloud/grouped-category.ts) | 按技术分层分组着色的词云 | `encode.color: 'category'`、`scale.color.range`、`legend.color.position: 'top'`、自定义 `tooltip` |
| [custom-spiral.ts](../examples/word-cloud/custom-spiral.ts) | 矩形螺旋布局与 0°/90° 旋转词云 | 前置过滤低频词、`layout.spiral: 'rectangular'`、`layout.rotate` 确定性函数、`scale.color.range` |
| [image-mask.ts](../examples/word-cloud/image-mask.ts) | 自包含 SVG 图片遮罩词云 | `layout.imageMask`（内嵌 SVG Data URL）、白底黑形轮廓、`encode.color: 'group'`、零外部请求 |
