/**
 * 按类别分组着色的词云图
 * 场景：按技术分层（编排与协议 / 检索与数据 / 工程与护栏）为关键词着色，兼顾词频大小与归属分类
 * 要点：
 * - encode.color 绑定分类字段 category，scale.color.range 指定语义色板
 * - 显式开启图例（legend: { color: { position: 'top' } }），让读者能按颜色反查类别
 * - tooltip 展示词语、类别与热度分值，避免悬停时丢失分类信息
 */
import { Chart } from '@antv/g2';

const data = [
  { word: 'LangGraph', score: 96, category: '编排与协议' },
  { word: 'MCP Server', score: 90, category: '编排与协议' },
  { word: 'Supervisor', score: 74, category: '编排与协议' },
  { word: 'Tool Calling', score: 82, category: '编排与协议' },
  { word: 'Interrupt', score: 62, category: '编排与协议' },
  { word: 'Multi-Agent', score: 68, category: '编排与协议' },
  { word: 'Hybrid RAG', score: 88, category: '检索与数据' },
  { word: 'BM25', score: 70, category: '检索与数据' },
  { word: 'RRF Fusion', score: 66, category: '检索与数据' },
  { word: 'DuckDB', score: 64, category: '检索与数据' },
  { word: 'Vector Index', score: 76, category: '检索与数据' },
  { word: 'Rerank', score: 58, category: '检索与数据' },
  { word: 'FastAPI', score: 78, category: '工程与护栏' },
  { word: 'Pydantic', score: 72, category: '工程与护栏' },
  { word: 'Idempotency', score: 54, category: '工程与护栏' },
  { word: 'HMAC Auth', score: 48, category: '工程与护栏' },
  { word: 'Eval Suite', score: 60, category: '工程与护栏' },
  { word: 'Rate Limit', score: 46, category: '工程与护栏' },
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
    value: 'score',
    color: 'category',
  },
  scale: {
    color: {
      range: ['#1D4ED8', '#0F766E', '#D97706'],
    },
  },
  layout: {
    fontSize: [14, 46],
    spiral: 'archimedean',
    padding: 4,
  },
  legend: {
    color: {
      position: 'top',
    },
  },
  tooltip: {
    title: (d: { word: string }) => d.word,
    items: [
      { field: 'category', name: '技术分层' },
      { field: 'score', name: '热度指数' },
    ],
  },
  style: {
    fontFamily: 'sans-serif',
    fontWeight: 600,
  },
});

chart.render();
