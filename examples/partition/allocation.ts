/**
 * 绝对宽度矩形分区图：部门批准预算与项目已分配金额
 * 场景：父节点表示“批准预算”，子节点表示“已分配项目”；当子节点合计小于父节点时保留未分配留白
 * 要点：
 * - 设置 layout.fillParent: false，让子节点按原始数值占据宽度而非铺满父级
 * - 业务数据须满足各层子节点合计 ≤ 父节点数值，避免子节点向右越界并重叠相邻分支
 * - 使用 type: 'view' 包裹 partition 以可靠关闭默认 drillDown（G2 5.4.9 顶层直接传 false 会被覆盖）
 * - Tooltip 明确展示已分配合计、未分配余额与分配率，避免将留白误解为缺失数据
 */
import { Chart } from '@antv/g2';

interface BudgetNode {
  name: string;
  value: number;
  children?: BudgetNode[];
}

const allocationData: BudgetNode[] = [
  {
    name: '总批准预算',
    value: 1000,
    children: [
      {
        name: '研发中心',
        value: 400,
        children: [
          { name: 'AI 平台建设', value: 180 },
          { name: '基础架构升级', value: 120 },
        ],
      },
      {
        name: '市场中心',
        value: 350,
        children: [
          { name: '线上增长投放', value: 150 },
          { name: '品牌联合活动', value: 100 },
        ],
      },
      {
        name: '交付中心',
        value: 150,
        children: [
          { name: '重点客户实施', value: 120 },
        ],
      },
    ],
  },
];

interface AllocationStats {
  budget: number;
  allocated: number;
  unallocated: number;
  isLeaf: boolean;
}

const statsByPath = new Map<string, AllocationStats>();
function indexAllocation(node: BudgetNode, prefix: string[] = []): void {
  const path = [...prefix, node.name];
  const isLeaf = !node.children || node.children.length === 0;
  const allocated = isLeaf
    ? node.value
    : node.children!.reduce((sum, child) => sum + child.value, 0);
  statsByPath.set(path.join(' / '), {
    budget: node.value,
    allocated,
    unallocated: Math.max(0, node.value - allocated),
    isLeaf,
  });
  node.children?.forEach((child) => indexAllocation(child, path));
}
allocationData.forEach((root) => indexAllocation(root));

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
      data: allocationData,
      encode: {
        name: 'name',
        value: 'value',
        color: (d: PartitionDatum) => d.path[1] || d.path[0],
      },
      layout: {
        fillParent: false,
      },
      scale: {
        y: { range: [0, 1] },
        color: {
          domain: ['总批准预算', '研发中心', '市场中心', '交付中心'],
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
        x: { title: '批准预算与已分配金额（万元，右侧留白为未分配余额）' },
        y: false,
      },
      legend: false,
      interaction: {
        drillDown: false,
        elementHighlight: true,
      },
      tooltip: {
        title: (d: PartitionDatum) => d.path.join(' / '),
        items: [
          (d: PartitionDatum) => {
            const stat = statsByPath.get(d.path.join(' / '));
            return {
              name: stat?.isLeaf ? '项目已分配' : '批准预算',
              value: `${d.value} 万元`,
            };
          },
          (d: PartitionDatum) => {
            const stat = statsByPath.get(d.path.join(' / '));
            if (!stat || stat.isLeaf) {
              return { name: '分配状态', value: '执行中项目' };
            }
            return {
              name: '已分配合计',
              value: `${stat.allocated} 万元`,
            };
          },
          (d: PartitionDatum) => {
            const stat = statsByPath.get(d.path.join(' / '));
            if (!stat || stat.isLeaf) {
              return { name: '未分配余额', value: '—' };
            }
            const rate = stat.budget > 0 ? ((stat.allocated / stat.budget) * 100).toFixed(1) : '—';
            return {
              name: '未分配余额',
              value: `${stat.unallocated} 万元（分配率 ${rate}%）`,
            };
          },
        ],
      },
    },
  ],
});

chart.render();
