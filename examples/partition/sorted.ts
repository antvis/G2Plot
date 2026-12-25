/**
 * 排序汇总矩形分区图：电商商品类目销售贡献
 * 场景：仅维护叶节点销售额作为唯一事实源，分析各级类目排序、不等深层级与不同父级下的同名子节点
 * 要点：
 * - 渲染前自底向上递归汇总父节点 value，避免父子数值重复累计
 * - 使用 layout.sort 对同级节点按销售额降序排列（sort 回调接收原始节点对象）
 * - 用完整路径 path.join(' / ') 区分同名节点（如“数码家电 / 配件”与“户外运动 / 配件”）
 * - Tooltip 同时区分“占上级比例”和“占总销售额”，避免口径混淆
 */
import { Chart } from '@antv/g2';

interface RawCategory {
  name: string;
  value?: number;
  children?: RawCategory[];
}

interface AggregatedCategory {
  name: string;
  value: number;
  children?: AggregatedCategory[];
}

const rawSalesTree: RawCategory = {
  name: '全站销售额',
  children: [
    {
      name: '家居日用',
      children: [
        { name: '收纳用品', value: 100 },
        { name: '厨具餐具', value: 80 },
      ],
    },
    {
      name: '数码家电',
      children: [
        {
          name: '手机电脑',
          children: [
            { name: '笔记本', value: 200 },
            { name: '手机', value: 140 },
          ],
        },
        {
          name: '配件',
          children: [
            { name: '充电器', value: 90 },
            { name: '耳机', value: 70 },
          ],
        },
        { name: '小家电', value: 100 },
      ],
    },
    {
      name: '户外运动',
      children: [
        {
          name: '露营装备',
          children: [
            { name: '帐篷', value: 120 },
            { name: '睡袋', value: 80 },
          ],
        },
        {
          name: '配件',
          children: [
            { name: '水壶', value: 70 },
            { name: '头灯', value: 50 },
          ],
        },
        { name: '运动服饰', value: 100 },
      ],
    },
  ],
};

function aggregateTree(node: RawCategory): AggregatedCategory {
  if (!node.children || node.children.length === 0) {
    return { name: node.name, value: node.value ?? 0 };
  }
  const children = node.children.map(aggregateTree);
  const value = children.reduce((sum, child) => sum + child.value, 0);
  return { name: node.name, value, children };
}

const salesRoot = aggregateTree(rawSalesTree);
const totalSales = salesRoot.value;

const valueByPath = new Map<string, number>();
function indexPaths(node: AggregatedCategory, prefix: string[] = []): void {
  const path = [...prefix, node.name];
  valueByPath.set(path.join(' / '), node.value);
  node.children?.forEach((child) => indexPaths(child, path));
}
indexPaths(salesRoot);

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
  data: [salesRoot],
  encode: {
    name: 'name',
    value: 'value',
    color: (d: PartitionDatum) => d.path[1] || d.path[0],
  },
  layout: {
    sort: (a, b) => b.value - a.value,
  },
  scale: {
    y: { range: [0, 1] },
    color: {
      domain: ['全站销售额', '数码家电', '户外运动', '家居日用'],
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
    x: { title: '销售额（万元）' },
    y: false,
  },
  legend: false,
  tooltip: {
    title: (d: PartitionDatum) => d.path.join(' / '),
    items: [
      (d: PartitionDatum) => ({
        name: '销售额',
        value: `${d.value} 万元`,
      }),
      (d: PartitionDatum) => {
        if (d.depth === 0) {
          return { name: '占上级比例', value: '—（根节点）' };
        }
        const parentKey = d.path.slice(0, -1).join(' / ');
        const parentValue = valueByPath.get(parentKey) ?? 0;
        const pct = parentValue > 0 ? `${((d.value / parentValue) * 100).toFixed(1)}%` : '—';
        return { name: '占上级比例', value: pct };
      },
      (d: PartitionDatum) => ({
        name: '占总销售额',
        value: `${((d.value / totalSales) * 100).toFixed(1)}%`,
      }),
    ],
  },
});

chart.render();
