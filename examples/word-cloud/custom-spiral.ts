/**
 * 自定义布局螺旋与旋转角度的词云图
 * 场景：用户反馈高频标签看板，使用矩形螺旋布局并限制仅水平/垂直旋转，同时过滤低频噪声词
 * 要点：
 * - data.transform 先过滤低频词（count >= 20），再交由 wordCloud 布局，减少画布拥挤
 * - layout.spiral 设为 'rectangular' 适合紧凑矩形容器
 * - layout.rotate 使用确定性函数（基于索引奇偶）控制 0°/90° 排布，避免随机角度影响可读性
 */
import { Chart } from '@antv/g2';

const rawFeedbackTags = [
  { word: '响应速度', mentions: 132 },
  { word: '工具调用准确', mentions: 118 },
  { word: '上下文记忆', mentions: 104 },
  { word: '报错信息清晰', mentions: 92 },
  { word: '多轮追问', mentions: 86 },
  { word: '文档示例', mentions: 79 },
  { word: '权限审批', mentions: 71 },
  { word: '导出报表', mentions: 65 },
  { word: '流式输出', mentions: 58 },
  { word: '移动端适配', mentions: 52 },
  { word: '快捷键', mentions: 45 },
  { word: '暗色主题', mentions: 39 },
  { word: '中文分词', mentions: 34 },
  { word: '超时重试', mentions: 28 },
  { word: 'Webhook', mentions: 22 },
  { word: '偶发抖动', mentions: 12 },
  { word: '冷启动', mentions: 9 },
];

const data = rawFeedbackTags.filter((item) => item.mentions >= 20);

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'wordCloud',
  data,
  encode: {
    text: 'word',
    value: 'mentions',
    color: 'mentions',
  },
  scale: {
    color: {
      range: ['#3B82F6', '#1E3A8A'],
    },
  },
  layout: {
    spiral: 'rectangular',
    fontSize: [14, 46],
    padding: 4,
    rotate: (_datum: unknown, index: number) => (index % 4 === 1 ? 90 : 0),
  },
  legend: false,
  tooltip: {
    title: (d: { word: string }) => d.word,
    items: [{ field: 'mentions', name: '提及次数' }],
  },
  style: {
    fontFamily: 'sans-serif',
    fontWeight: 700,
  },
});

chart.render();
