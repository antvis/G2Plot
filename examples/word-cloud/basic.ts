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
