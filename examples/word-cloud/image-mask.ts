/**
 * 图片遮罩词云图（自包含 SVG Data URL）
 * 场景：展示 AI Agent 开源生态高频关键词，词语仅排布在带缺口的云朵/徽章轮廓遮罩内
 * 要点：
 * - G2 v5 使用 layout.imageMask 指定遮罩（支持 URL、Base64 / Data URL、HTMLImageElement），零外部网络请求
 * - 底层像素语义：纯白（R/G/B >= 250）为禁放区，非白色像素（如 #000000）为允许放词区域
 * - 内嵌 SVG 需声明明确的整数 width、height 与 viewBox，保证各环境渲染尺寸一致
 */
import { Chart } from '@antv/g2';

const MASK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="400" viewBox="0 0 640 400">
  <rect width="640" height="400" fill="#ffffff"/>
  <path d="M180 315 H470 C530 315 572 276 572 222 C572 174 539 138 493 130 C478 82 432 50 378 50 C332 50 293 74 274 111 C258 103 240 99 221 99 C165 99 120 140 112 194 C83 206 64 233 64 264 C64 295 110 315 180 315 Z" fill="#000000"/>
</svg>`;

const MASK_IMAGE = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(MASK_SVG)}`;

const data = [
  { word: 'LangGraph', weight: 98, group: '编排框架' },
  { word: 'MCP', weight: 92, group: '协议标准' },
  { word: 'RAG', weight: 88, group: '检索增强' },
  { word: 'ToolUse', weight: 84, group: '编排框架' },
  { word: 'FastAPI', weight: 78, group: '服务工程' },
  { word: 'Pydantic', weight: 74, group: '服务工程' },
  { word: 'VectorDB', weight: 70, group: '检索增强' },
  { word: 'Rerank', weight: 66, group: '检索增强' },
  { word: 'BM25', weight: 62, group: '检索增强' },
  { word: 'RRF', weight: 58, group: '检索增强' },
  { word: 'Checkpoint', weight: 56, group: '编排框架' },
  { word: 'Supervisor', weight: 54, group: '编排框架' },
  { word: 'Streaming', weight: 52, group: '服务工程' },
  { word: 'Guardrail', weight: 50, group: '安全护栏' },
  { word: 'Tracing', weight: 48, group: '可观测性' },
  { word: 'Eval', weight: 46, group: '可观测性' },
  { word: 'Memory', weight: 45, group: '编排框架' },
  { word: 'Planner', weight: 44, group: '编排框架' },
  { word: 'Critic', weight: 42, group: '编排框架' },
  { word: 'Router', weight: 41, group: '编排框架' },
  { word: 'Sandbox', weight: 40, group: '安全护栏' },
  { word: 'Approval', weight: 39, group: '安全护栏' },
  { word: 'Audit', weight: 38, group: '安全护栏' },
  { word: 'HMAC', weight: 37, group: '安全护栏' },
  { word: 'RBAC', weight: 36, group: '安全护栏' },
  { word: 'Retry', weight: 35, group: '服务工程' },
  { word: 'Timeout', weight: 34, group: '服务工程' },
  { word: 'Idempotent', weight: 33, group: '服务工程' },
  { word: 'Webhook', weight: 32, group: '服务工程' },
  { word: 'Schema', weight: 31, group: '协议标准' },
  { word: 'JSONRPC', weight: 30, group: '协议标准' },
  { word: 'OAuth', weight: 29, group: '安全护栏' },
  { word: 'SSE', weight: 28, group: '协议标准' },
  { word: 'Stdio', weight: 27, group: '协议标准' },
  { word: 'Embedding', weight: 26, group: '检索增强' },
  { word: 'Chunking', weight: 25, group: '检索增强' },
  { word: 'Hybrid', weight: 25, group: '检索增强' },
  { word: 'Prompt', weight: 24, group: '编排框架' },
  { word: 'Metrics', weight: 24, group: '可观测性' },
  { word: 'Latency', weight: 23, group: '可观测性' },
  { word: 'Token', weight: 22, group: '可观测性' },
  { word: 'Cost', weight: 22, group: '可观测性' },
  { word: 'Recall', weight: 21, group: '可观测性' },
  { word: 'MRR', weight: 20, group: '可观测性' },
  { word: 'State', weight: 20, group: '编排框架' },
  { word: 'Interrupt', weight: 19, group: '编排框架' },
  { word: 'Resume', weight: 18, group: '编排框架' },
  { word: 'Fallback', weight: 18, group: '服务工程' },
  { word: 'Cache', weight: 17, group: '服务工程' },
  { word: 'Queue', weight: 16, group: '服务工程' },
  { word: 'Async', weight: 16, group: '服务工程' },
  { word: 'Typed', weight: 15, group: '服务工程' },
  { word: 'OpenAPI', weight: 14, group: '协议标准' },
  { word: 'Mock', weight: 14, group: '可观测性' },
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
    value: 'weight',
    color: 'group',
  },
  scale: {
    color: {
      range: ['#1D4ED8', '#0F766E', '#B45309', '#6D28D9', '#BE123C'],
    },
  },
  layout: {
    imageMask: MASK_IMAGE,
    fontSize: [12, 30],
    padding: 2,
    rotate: () => 0,
  },
  legend: {
    color: {
      position: 'top',
    },
  },
  tooltip: {
    title: (d: { word: string }) => d.word,
    items: [
      { field: 'group', name: '分类' },
      { field: 'weight', name: '热度' },
    ],
  },
  style: {
    fontFamily: 'sans-serif',
    fontWeight: 600,
  },
});

chart.render();
