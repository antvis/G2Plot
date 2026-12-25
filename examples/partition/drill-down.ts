/**
 * 可下钻矩形分区图：企业多层级成本结构探索
 * 场景：先总览公司各部门成本分布，点击任意非叶节点下钻查看子项，再通过顶部面包屑返回上级
 * 要点：
 * - 在 G2 5.4.9 中通过 type: 'view' 包裹 partition，自定义 interaction.drillDown.breadCrumb 才会生效
 * - 搭配 marginTop 预留顶部空间，并将 breadCrumb.y 设为负值，避免面包屑文字遮挡首行矩形
 * - 显式保留 elementHighlight: true，支持悬停高亮与下钻同时生效
 * - 点击叶子节点不会继续下钻，点击面包屑中的“全部成本”可恢复完整视图
 */
import { Chart } from '@antv/g2';

const costData = [
  {
    name: '年度运营成本',
    value: 2000,
    children: [
      {
        name: '研发成本',
        value: 900,
        children: [
          {
            name: '人力投入',
            value: 520,
            children: [
              { name: '后端团队', value: 280 },
              { name: '前端与端侧', value: 140 },
              { name: '算法团队', value: 100 },
            ],
          },
          {
            name: '算力与云',
            value: 380,
            children: [
              { name: '生产集群', value: 230 },
              { name: '训练算力', value: 150 },
            ],
          },
        ],
      },
      {
        name: '销售与市场',
        value: 600,
        children: [
          {
            name: '渠道拓展',
            value: 360,
            children: [
              { name: '大客户直销', value: 220 },
              { name: '生态合作', value: 140 },
            ],
          },
          {
            name: '品牌投放',
            value: 240,
            children: [
              { name: '数字广告', value: 140 },
              { name: '市场活动', value: 100 },
            ],
          },
        ],
      },
      {
        name: '交付与运维',
        value: 500,
        children: [
          {
            name: '客户支持',
            value: 300,
            children: [
              { name: '实施交付', value: 180 },
              { name: '技术支持', value: 120 },
            ],
          },
          {
            name: '安全合规',
            value: 200,
            children: [
              { name: '安全审计', value: 120 },
              { name: '容灾演练', value: 80 },
            ],
          },
        ],
      },
    ],
  },
];

const totalCost = costData[0].value;

type PartitionDatum = {
  name: string;
  value: number;
  depth: number;
  path: string[];
  childNodeCount: number;
};

const chart = new Chart({
  container: 'container',
  autoFit: true,
});

chart.options({
  type: 'view',
  marginTop: 32,
  children: [
    {
      type: 'partition',
      data: costData,
      encode: {
        name: 'name',
        value: 'value',
        color: (d: PartitionDatum) => d.path[1] || d.path[0],
      },
      scale: {
        y: { range: [0, 1] },
        color: {
          domain: ['年度运营成本', '研发成本', '销售与市场', '交付与运维'],
          range: ['#334155', '#1D4ED8', '#0F766E', '#B45309'],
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
        x: { title: '成本金额（万元，点击非叶节点下钻）' },
        y: false,
      },
      legend: false,
      interaction: {
        drillDown: {
          breadCrumb: {
            rootText: '全部成本',
            y: -12,
            style: {
              fill: '#334155',
              fontSize: 12,
              textBaseline: 'bottom',
            },
            active: {
              fill: '#1D4ED8',
            },
          },
        },
        elementHighlight: true,
      },
      tooltip: {
        title: (d: PartitionDatum) => d.path.join(' / '),
        items: [
          (d: PartitionDatum) => ({
            name: '成本金额',
            value: `${d.value} 万元`,
          }),
          (d: PartitionDatum) => ({
            name: '占总成本',
            value: `${((d.value / totalCost) * 100).toFixed(1)}%`,
          }),
          (d: PartitionDatum) => ({
            name: '交互提示',
            value: d.childNodeCount > 0 ? '点击下钻查看子项' : '叶子节点',
          }),
        ],
      },
    },
  ],
});

chart.render();
