/**
 * 横向矩形分区图：云平台各模块月度资源费用
 * 场景：节点名称较长时，将层级改为从左到右展开，利用横向矩形宽度完整呈现业务名称
 * 要点：
 * - 在 G2 5.4.9 中通过 encode: { x: 'y', y: 'x' } 交换展平后的深度与数值轴（比 coordinate.transform transpose 更可靠）
 * - 搭配 scale.y.range: [0, 1]，让同级节点从上到下按数据顺序排列
 * - 关闭 x 轴（深度轴），在左侧 y 轴显示费用刻度与单位
 * - 使用 type: 'view' 包裹 partition 以可靠关闭默认 drillDown，避免与横向布局冲突
 */
import { Chart } from '@antv/g2';

const cloudCostData = [
  {
    module: '云平台月度费用',
    cost: 800,
    children: [
      {
        module: '计算与容器服务',
        cost: 360,
        children: [
          { module: '弹性 Kubernetes 集群', cost: 210 },
          { module: '无服务器函数计算', cost: 150 },
        ],
      },
      {
        module: '数据存储与检索',
        cost: 260,
        children: [
          { module: '分布式关系数据库', cost: 140 },
          { module: '对象存储与归档', cost: 120 },
        ],
      },
      {
        module: '网络与安全防护',
        cost: 180,
        children: [
          { module: '全球负载均衡与 CDN', cost: 110 },
          { module: 'DDoS 与零信任网关', cost: 70 },
        ],
      },
    ],
  },
];

const totalCost = cloudCostData[0].cost;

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
  type: 'view',
  children: [
    {
      type: 'partition',
      data: cloudCostData,
      encode: {
        name: 'module',
        value: 'cost',
        x: 'y',
        y: 'x',
        color: (d: PartitionDatum) => d.path[1] || d.path[0],
      },
      scale: {
        y: { range: [0, 1] },
        color: {
          domain: ['云平台月度费用', '计算与容器服务', '数据存储与检索', '网络与安全防护'],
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
        x: false,
        y: { title: '月度费用（万元）' },
      },
      legend: false,
      interaction: {
        drillDown: false,
        elementHighlight: true,
      },
      tooltip: {
        title: (d: PartitionDatum) => d.path.join(' / '),
        items: [
          (d: PartitionDatum) => ({
            name: '月度费用',
            value: `${d.value} 万元`,
          }),
          (d: PartitionDatum) => ({
            name: '占总费用',
            value: `${((d.value / totalCost) * 100).toFixed(1)}%`,
          }),
        ],
      },
    },
  ],
});

chart.render();
