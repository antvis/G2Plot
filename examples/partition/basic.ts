/**
 * 基础矩形分区图（冰柱图）：企业年度预算构成
 * 场景：按深度对齐展示“总预算 → 一级部门 → 二级团队 → 业务专项”的层级预算分配
 * 要点：
 * - data 为树根数组 [root]，所有层级的节点都显式给出正数 budget
 * - 使用 encode.name / encode.value 映射自定义业务字段（而非 layout.nameField / valueField）
 * - 通过 scale.y.range: [0, 1] 让根节点位于顶部、子节点逐层向下展开
 * - 通过 d.path[1] || d.path[0] 按一级部门统一着色（避免 d['ancestor-node'] 仅返回自身名称）
 * - 覆盖默认 axis.x.title（否则会显示 "Time/Order"），并保留 labels 的 pointerEvents: 'none'
 */
import { Chart } from '@antv/g2';

const budgetData = [
  {
    unit: '年度总预算',
    budget: 1600,
    children: [
      {
        unit: '产品研发',
        budget: 640,
        children: [
          {
            unit: '前端平台',
            budget: 260,
            children: [
              { unit: 'Web 应用', budget: 150 },
              { unit: '设计系统', budget: 110 },
            ],
          },
          {
            unit: '核心后端',
            budget: 220,
            children: [
              { unit: '交易引擎', budget: 130 },
              { unit: '数据服务', budget: 90 },
            ],
          },
          {
            unit: '移动端',
            budget: 160,
            children: [
              { unit: 'iOS', budget: 90 },
              { unit: 'Android', budget: 70 },
            ],
          },
        ],
      },
      {
        unit: '市场营销',
        budget: 400,
        children: [
          {
            unit: '数字获客',
            budget: 220,
            children: [
              { unit: '搜索广告', budget: 130 },
              { unit: '内容投放', budget: 90 },
            ],
          },
          {
            unit: '品牌活动',
            budget: 180,
            children: [
              { unit: '行业峰会', budget: 100 },
              { unit: '品牌传播', budget: 80 },
            ],
          },
        ],
      },
      {
        unit: '运营支持',
        budget: 320,
        children: [
          {
            unit: '客户成功',
            budget: 180,
            children: [
              { unit: '企业服务', budget: 110 },
              { unit: '技术支持', budget: 70 },
            ],
          },
          { unit: '职能保障', budget: 140 },
        ],
      },
      {
        unit: '基础设施',
        budget: 240,
        children: [
          { unit: '云资源', budget: 140 },
          { unit: '研发效能', budget: 100 },
        ],
      },
    ],
  },
];

const totalBudget = budgetData[0].budget;

type PartitionDatum = {
  name: string;
  value: number;
  depth: number;
  path: string[];
};

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'partition',
  data: budgetData,
  encode: {
    name: 'unit',
    value: 'budget',
    color: (d: PartitionDatum) => d.path[1] || d.path[0],
  },
  scale: {
    y: { range: [0, 1] },
    color: {
      domain: ['年度总预算', '产品研发', '市场营销', '运营支持', '基础设施'],
      range: ['#334155', '#1D4ED8', '#0F766E', '#B45309', '#6D28D9'],
    },
  },
  labels: [
    {
      text: (d: PartitionDatum) => d.name,
      position: 'inside',
      style: {
        fill: '#FFFFFF',
        fontSize: 12,
        fontWeight: 500,
        pointerEvents: 'none',
      },
      transform: [{ type: 'overflowHide' }],
    },
  ],
  style: {
    inset: 1,
    stroke: '#FFFFFF',
    lineWidth: 1,
  },
  axis: {
    x: { title: '预算金额（万元）' },
    y: false,
  },
  legend: false,
  tooltip: {
    title: (d: PartitionDatum) => d.path.join(' / '),
    items: [
      (d: PartitionDatum) => ({
        name: '预算金额',
        value: `${d.value} 万元`,
      }),
      (d: PartitionDatum) => ({
        name: '占总预算',
        value: `${((d.value / totalBudget) * 100).toFixed(1)}%`,
      }),
    ],
  },
});

chart.render();
