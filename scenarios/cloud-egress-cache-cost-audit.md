# 对象存储与 CDN 回源流量成本优化诊断

## 适用场景

面向后端工程师、SRE 与 FinOps 负责人，回答“近 14 天对象存储出口与 CDN 回源账单突然飙升，问题出在哪几天、哪几条路径，先改哪 3 条路径能省下最多钱？”

单看总流量账单无法区分“业务自然增长”与“缓存配置失效”，单看回源费用又容易把大流量但高命中的健康路径当成故障点。本场景将 5 张 KPI 摘要卡与三张互补图表、一张可排序改造清单表串联为闭环诊断工作台：

- **[双轴图](../charts/dual-axes.md)（14 天趋势）**：左轴柱形展示日回源流量（TB），右轴折线叠加日加权缓存命中率（0%–100%）与 85% SLA 参考线，锁定账单突增与命中率跌破 SLA 的精确窗口。
- **[散点图](../charts/scatter.md)（路径四象限气泡图）**：横轴为 14 天加权缓存命中率（百分比格式），纵轴为 14 天回源费用（元），气泡面积映射总出口流量（TB），以 85% SLA 与 10,000 元高费用线划分四象限，分离“低命中高费用优先改造区”与“高命中大流量健康区”。
- **[条形图](../charts/bar.md)（费用结构堆叠条形图）**：按区域或资产类型横向堆叠对比 CDN 边缘流量费与 OSS 回源流量费，直观暴露回源单价溢价带来的区域拉流异常。
- **优先改造路径清单表**：按预期月度节省金额排序，给出逐路径治理动作，并通过底部合计行与顶部 KPI 精确对账。

## 输入与数据口径

示例内置 10 条核心路径前缀 × 14 天（2026/03/01 至 2026/03/14）共 140 条确定性模拟日维度记录 `DAILY_RECORDS`，覆盖 4 类资产（`视频切片`、`静态安装包`、`用户上传图片`、`API 动态资源`）与 4 个边缘区域（`海外-新加坡`、`华南-深圳`、`华北-北京`、`华东-上海`）。每条记录包含日期 `day`、路径 `path`、资产类型 `assetType`、区域 `region`、总出口流量 `totalTB` 与回源流量 `originTB`，可参照 [数据模式](../references/data-patterns.md) 整理长表结构。

### 核心计费与计算公式

- **单价假设（演示口径）**：CDN 边缘流出单价 `EDGE_UNIT_PRICE = 160` 元/TB；OSS 与 CDN 回源综合单价 `ORIGIN_UNIT_PRICE = 420` 元/TB（为边缘流量的 2.625 倍）；缓存命中率 SLA 阈值 `SLA_HIT_RATE = 85%`；14 天高回源费用警戒线 `HIGH_COST_THRESHOLD = 10,000` 元。
- **流量与命中率**：
  - `总出口流量 = sum(totalTB)`，`总回源流量 = sum(originTB)`
  - `回源率 = sum(originTB) / sum(totalTB)`
  - `加权缓存命中率 = (1 - sum(originTB) / sum(totalTB)) × 100%`
- **费用拆解**：
  - `CDN 边缘流量费 = totalTB × 160` 元（所有边缘下发流量均计边缘费）
  - `OSS 回源流量费 = originTB × 420` 元（缓存未命中穿透回源产生的额外成本）
  - `总流量费 = CDN 边缘流量费 + OSS 回源流量费`
- **优先改造收益测算**：
  - 仅对加权缓存命中率 `< 85%` 的路径测算改造收益；若路径命中率 `>= 85%`，可节省费用记为 `0`。
  - 假设改造后命中率提升至 85% SLA 目标（回源率降至 15%），则 `可减免回源流量 = max(0, originTB - totalTB × 0.15)`。
  - `14 天可省费用 = 可减免回源流量 × 420` 元；`月估可省费用 = 14 天可省费用 × (30 / 14)` 元。

### 基准汇总复核（全部资产 vs 单类别）

| 筛选范围 | 路径数 | 14 天总出口 | 14 天回源 | 加权命中率 | CDN 边缘费 | OSS 回源费 | 14 天可省 | 月估可省 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| 全部资产 | 10 | 1,840.0 TB | 394.4 TB | 78.6% | ¥294,400 | ¥165,648 | ¥74,277 | ¥159,165 |
| 视频切片 | 3 | 940.0 TB | 226.2 TB | 75.9% | ¥150,400 | ¥95,004 | ¥46,368 | ¥99,360 |
| 静态安装包 | 2 | 360.0 TB | 82.8 TB | 77.0% | ¥57,600 | ¥34,776 | ¥17,136 | ¥36,720 |
| 用户上传图片 | 3 | 450.0 TB | 63.3 TB | 85.9% | ¥72,000 | ¥26,586 | ¥6,048 | ¥12,960 |
| API 动态资源 | 2 | 90.0 TB | 22.1 TB | 75.4% | ¥14,400 | ¥9,282 | ¥4,725 | ¥10,125 |

统一业务配色常量 `ASSET_COLORS` 在筛选按钮、四象限气泡、图例与明细表徽标中保持一致：`视频切片`（`#D95F02`）、`静态安装包`（`#2563EB`）、`用户上传图片`（`#0D9488`）、`API 动态资源`（`#7C3AED`）。费用堆叠图统一使用石板灰（`#64748B`）表示边缘费、警示红（`#DC2626`）表示回源费。

## 实现步骤

1. **单一权威数据源实时聚合**：编写纯函数 `computeAudit(records, filter)`，从同一份 140 条 `DAILY_RECORDS` 派生按路径汇总、按日汇总、按区域/资产类型费用拆解与顶层 KPI，确保卡片、图表与明细表底部 `<tfoot>` 合计行 100% 同源对账。
2. **搭建原生 DOM/CSS 响应式工作台**：从空 `#container` 创建页面结构，为三张图表的宿主容器指定显式 CSS 高度（桌面端 `270px` / `300px`，窄屏 `245px` / `270px`），表格外层包裹 `overflow-x: auto` 滚动容器避免移动端页面横向溢出。配置规范参见 [G2 v5 API 速查](../references/g2-v5-cheatsheet.md) 与 [v4 → v5 迁移对照](../references/v4-to-v5-migration.md)。
3. **图 1（14 天双指标趋势）**：参照 [双轴图](../charts/dual-axes.md) 与 [混合图](../charts/mix.md)，使用 `type: 'view'` 叠加 `interval`（左轴日回源流量，按是否跌破 85% SLA 着色）与 `line` + `point` + 85% SLA 虚线（右轴共享 `scale.y: { key: 'hitRate', independent: true, domain: [0, 100], nice: false }`，轴标签格式化为 `0%`–`100%`）。
4. **图 2（路径四象限气泡图）**：参照 [散点图](../charts/scatter.md)，在 `type: 'view'` 中绘制 `lineX`（85% SLA）、`lineY`（10,000 元高费用线）与 `point` 气泡。横轴采用百分比格式（窗口 `50%`–`100%` 以避免 89%–95% 健康路径挤压重叠），气泡大小用 `scale.size: { type: 'sqrt', domain: [40, 400], range: [6, 20] }` 保证跨筛选面积比例可比。
5. **图 3（边缘费 vs 回源费堆叠条形图）**：参照 [条形图](../charts/bar.md)，使用 `interval` + `coordinate: { transform: [{ type: 'transpose' }] }` + `transform: [{ type: 'stackY' }]`，并提供“按区域 / 按资产类型”即时切换。
6. **交互联动与安全生命周期管理**：切换资产类型筛选时复用既有 `Chart` 实例重绘，不重复创建画布；使用 `SafeChart` 子类与 `ResizeObserver` 防抖保证视口大幅缩放后双轴与参考线位置准确；通过 `WeakMap` 登记已挂载实例，`destroy()` 中止监听、断开观察器、移除 DOM 并在渲染完成后销毁全部 3 个 `Chart` 实例，支持重复 `unmount -> remount` 无残留。

## 易错点

- **严禁用路径命中率的算术平均代替流量加权命中率**：本例 10 条路径的算术平均命中率为 79.9%，而按流量加权的真实命中率为 `1 - 394.4 / 1,840.0 = 78.6%`，算术平均会低估大流量低命中路径（如 `/vod/hls/4k-segments/*`）的拉低效应。
- **警惕“类别达标但单路径失血”的均值掩盖**：筛选 `用户上传图片` 时，整体加权命中率为 85.9%（高于 85% SLA），但明细表与四象限会暴露 `/ugc/images/raw-upload/*` 命中率仅 76.0%、14 天回源费达 ¥16,128，仍需优先治理。
- **不要单凭回源费用或最低命中率排优先级**：`/vod/short-clip/720p/*` 回源费高达 ¥12,096，但命中率已达 92.0%，属大流量正常基线（可省 ¥0）；`/api/v2/catalog/feed` 命中率全场最低（60.0%），因体量较小月估可省 ¥10,125 仅排第 5。按可节省金额排序后，Top 3 路径合计月省 ¥136,080，占全站可省总额（¥159,165）的 85.5%。
- **双轴图多图层必须绑定同一右轴比例尺键**：当 `view` 中同时存在右轴折线、数据点与 85% SLA 虚线时，各图层均需显式设置相同的 `scale.y`（含 `key: 'hitRate'`、`independent: true` 与 `domain: [0, 100]`），并关闭辅助图层的 `axis.y` 与 `tooltip`，防止参考线错绑到左轴或弹出重复提示。
- **气泡图跨筛选必须固定 `size` 定义域**：若省略 `scale.size.domain: [40, 400]`，筛选到小流量资产（如 `API 动态资源`）时小体量路径会被自动拉伸成最大气泡，造成体量误判。
- **统一百分比轴刻度与 Tooltip 口径**：缓存命中率在坐标轴刻度、Tooltip 与表格中统一使用百分数格式（如 `78.6%`），不要在坐标轴暴露 `0.786` 原始小数；且本例数据为模拟 FinOps 账单样本，不能直接等同于线上真实计费账单。

## 完整案例

在已安装 `@antv/g2` v5 的 TypeScript 浏览器环境中准备空的 `<div id="container"></div>`，导入下表案例模块即可自动挂载。如需手动控制生命周期，可调用 `mountCloudEgressAudit(container)` 获取 `{ ready, destroy }`，卸载时执行 `destroy()`。

| 案例 | 场景 | 关键配置 |
|---|---|---|
| [cloud-egress-cache-cost-audit.ts](../examples/scenarios/cloud-egress-cache-cost-audit.ts) | 诊断 14 天对象存储出口与 CDN 回源账单突增根因，输出带月度节省收益的优先改造清单 | G2 v5 双轴趋势图（`interval` + `line` + `point` + 85% SLA 参考线）、路径四象限气泡图（`point` + `sqrt` 面积比例尺 + `lineX` / `lineY`）、区域/资产堆叠条形图（`interval` + `transpose` + `stackY`）、资产联动筛选与 `unmount -> remount` 安全清理 |

```ts
/**
 * 对象存储与 CDN 回源流量成本优化诊断
 * 场景：面向后端工程师、SRE 与 FinOps 团队，诊断 14 天对象存储出口与 CDN 回源账单突增的根因，
 * 结合回源流量/缓存命中率双指标趋势、路径命中率×回源费用四象限气泡图、区域/资产费用结构堆叠条形图
 * 与优先改造路径清单表，量化各未达标路径提升至 85% SLA 后的月度成本节省。
 * 要点：全部视图与指标由同一份 10 条路径 × 14 天（140 条）自包含日维度记录实时聚合计算；
 * 使用原生 DOM/CSS 与 @antv/g2 v5（autoFit: true + 显式容器高度），支持资产类型联动筛选、
 * 复用 Chart 实例刷新及安全卸载重挂（unmount -> remount）。
 */
import { Chart } from '@antv/g2';

export type AssetType = '视频切片' | '静态安装包' | '用户上传图片' | 'API 动态资源';
export type RegionName = '海外-新加坡' | '华南-深圳' | '华北-北京' | '华东-上海';
export type FilterAsset = '全部' | AssetType;
export type CostBreakdownDim = 'region' | 'assetType';
export type TableSortKey = 'savings' | 'originCost' | 'hitRateAsc';

export interface DailyPathRecord {
  day: string;
  path: string;
  assetType: AssetType;
  region: RegionName;
  totalTB: number;
  originTB: number;
}

interface PathDefinition {
  path: string;
  assetType: AssetType;
  region: RegionName;
  action: string;
  /** 14 天逐日 [总出口流量 TB, 回源流量 TB]（03/01 至 03/14） */
  daily: ReadonlyArray<readonly [totalTB: number, originTB: number]>;
}

export const DAYS: readonly string[] = Array.from(
  { length: 14 },
  (_, index) => `03/${String(index + 1).padStart(2, '0')}`,
);

export const ASSET_TYPES: readonly AssetType[] = [
  '视频切片',
  '静态安装包',
  '用户上传图片',
  'API 动态资源',
];

export const REGIONS: readonly RegionName[] = [
  '海外-新加坡',
  '华南-深圳',
  '华北-北京',
  '华东-上海',
];

/** 统一业务色板：在筛选控件、四象限气泡、图例与表格徽标中保持一致 */
export const ASSET_COLORS: Record<AssetType, string> = {
  视频切片: '#D95F02',
  静态安装包: '#2563EB',
  用户上传图片: '#0D9488',
  'API 动态资源': '#7C3AED',
};

const COST_COLORS = {
  edge: '#64748B',
  origin: '#DC2626',
  hitLine: '#0F766E',
  slaOkBar: '#94A3B8',
  slaBreachBar: '#DC2626',
} as const;

/** 计费与 SLA 口径常量 */
export const EDGE_UNIT_PRICE = 160; // CDN 边缘流出单价（元/TB）
export const ORIGIN_UNIT_PRICE = 420; // OSS + CDN 回源综合单价（元/TB）
export const SLA_HIT_RATE = 0.85; // 缓存命中率 SLA 阈值（85%）
export const HIGH_COST_THRESHOLD = 10_000; // 14 天高回源费用警戒线（元）
const WINDOW_DAYS = 14;
const MONTHLY_DAYS = 30;

const PATH_DEFINITIONS: readonly PathDefinition[] = [
  {
    path: '/vod/hls/4k-segments/*',
    assetType: '视频切片',
    region: '海外-新加坡',
    action: '开启分片 Range 回源，分片 TTL 延至 24h',
    daily: [
      [18.0, 3.2], [18.0, 3.2], [19.0, 3.4], [19.0, 3.5], [20.0, 3.8], [20.0, 3.8], [21.0, 4.1],
      [30.0, 14.2], [34.0, 17.6], [36.0, 19.4], [35.0, 18.8], [30.0, 14.4], [26.0, 12.2], [24.0, 11.4],
    ],
  },
  {
    path: '/releases/desktop/v4.8/*',
    assetType: '静态安装包',
    region: '华北-北京',
    action: '发版前全网预热，启用大文件 Range 回源',
    daily: [
      [8.0, 1.0], [8.0, 1.0], [8.0, 1.0], [9.0, 1.1], [9.0, 1.1], [10.0, 1.3], [10.0, 1.3],
      [14.0, 3.4], [32.0, 13.8], [38.0, 17.5], [34.0, 15.2], [26.0, 10.6], [18.0, 5.2], [16.0, 3.3],
    ],
  },
  {
    path: '/vod/live-replay/hd/*',
    assetType: '视频切片',
    region: '华南-深圳',
    action: '回源过滤随机鉴权 Query，统一缓存键',
    daily: [
      [13.0, 2.2], [13.0, 2.2], [14.0, 2.4], [14.0, 2.4], [15.0, 2.7], [15.0, 2.7], [16.0, 3.0],
      [20.0, 6.8], [21.0, 7.6], [22.0, 8.2], [21.0, 7.8], [18.0, 6.4], [15.0, 5.4], [13.0, 4.6],
    ],
  },
  {
    path: '/ugc/images/raw-upload/*',
    assetType: '用户上传图片',
    region: '华南-深圳',
    action: '归一化裁切参数顺序，边缘 WebP 转码缓存',
    daily: [
      [10.0, 1.9], [10.0, 1.9], [10.0, 2.0], [11.0, 2.1], [11.0, 2.2], [11.0, 2.3], [11.0, 2.4],
      [12.0, 3.3], [13.0, 3.8], [14.0, 4.2], [13.0, 3.9], [12.0, 3.2], [11.0, 2.7], [11.0, 2.5],
    ],
  },
  {
    path: '/vod/short-clip/720p/*',
    assetType: '视频切片',
    region: '华东-上海',
    action: '已达 85% SLA，维持 7d 强缓存与热度监控',
    daily: [
      [24.0, 1.9], [24.0, 1.9], [25.0, 2.0], [25.0, 2.0], [26.0, 2.1], [26.0, 2.1], [26.0, 2.1],
      [27.0, 2.2], [27.0, 2.2], [28.0, 2.3], [27.0, 2.2], [26.0, 2.0], [25.0, 1.9], [24.0, 1.9],
    ],
  },
  {
    path: '/api/v2/catalog/feed',
    assetType: 'API 动态资源',
    region: '海外-新加坡',
    action: '移除 Vary: Cookie，按租户配置 5min 缓存',
    daily: [
      [2.8, 0.9], [2.8, 0.9], [3.0, 1.0], [3.0, 1.0], [3.1, 1.1], [3.1, 1.1], [3.2, 1.2],
      [3.5, 1.6], [3.7, 1.7], [3.8, 1.8], [3.6, 1.7], [3.4, 1.5], [3.1, 1.3], [2.9, 1.2],
    ],
  },
  {
    path: '/ugc/images/feed-thumb/*',
    assetType: '用户上传图片',
    region: '华北-北京',
    action: '命中率达标，按月抽检冷门历史图回源',
    daily: [
      [10.0, 1.1], [10.0, 1.1], [10.0, 1.1], [11.0, 1.2], [11.0, 1.2], [11.0, 1.2], [11.0, 1.2],
      [11.0, 1.2], [11.0, 1.3], [12.0, 1.3], [11.0, 1.2], [11.0, 1.2], [10.0, 1.1], [10.0, 1.1],
    ],
  },
  {
    path: '/ugc/images/avatar-webp/*',
    assetType: '用户上传图片',
    region: '华东-上海',
    action: '命中率稳定，保持内容指纹 URL 长缓存',
    daily: [
      [10.0, 0.6], [10.0, 0.6], [10.0, 0.6], [11.0, 0.6], [11.0, 0.6], [11.0, 0.6], [11.0, 0.6],
      [10.0, 0.6], [10.0, 0.6], [10.0, 0.6], [10.0, 0.6], [9.0, 0.6], [9.0, 0.6], [8.0, 0.6],
    ],
  },
  {
    path: '/releases/sdk/assets/*',
    assetType: '静态安装包',
    region: '华东-上海',
    action: '命中率优异，保持哈希文件名与 immutable',
    daily: [
      [8.0, 0.4], [8.0, 0.4], [8.0, 0.4], [9.0, 0.4], [9.0, 0.5], [9.0, 0.5], [9.0, 0.5],
      [9.0, 0.5], [9.0, 0.5], [9.0, 0.4], [9.0, 0.4], [8.0, 0.4], [8.0, 0.4], [8.0, 0.3],
    ],
  },
  {
    path: '/api/v2/config/flags',
    assetType: 'API 动态资源',
    region: '华北-北京',
    action: '命中率达标，维持 SWR 边缘缓存策略',
    daily: [
      [3.0, 0.3], [3.0, 0.3], [3.0, 0.3], [3.2, 0.3], [3.2, 0.3], [3.2, 0.3], [3.4, 0.3],
      [3.4, 0.3], [3.4, 0.3], [3.4, 0.3], [3.4, 0.3], [3.2, 0.3], [3.2, 0.3], [3.0, 0.2],
    ],
  },
];

const ACTION_BY_PATH = new Map(PATH_DEFINITIONS.map((item) => [item.path, item.action]));

/** 单一权威日维度明细事实表（10 条路径 × 14 天 = 140 条记录） */
export const DAILY_RECORDS: readonly DailyPathRecord[] = PATH_DEFINITIONS.flatMap((def) =>
  DAYS.map((day, dayIndex) => ({
    day,
    path: def.path,
    assetType: def.assetType,
    region: def.region,
    totalTB: def.daily[dayIndex][0],
    originTB: def.daily[dayIndex][1],
  })),
);

const round1 = (value: number) => Math.round((value + Number.EPSILON) * 10) / 10;
const roundInt = (value: number) => Math.round(value + Number.EPSILON);
const fmtInt = new Intl.NumberFormat('zh-CN', { maximumFractionDigits: 0 }).format;
const fmtTB = (value: number) => `${value.toLocaleString('zh-CN', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} TB`;
const fmtCNY = (value: number) => `¥${fmtInt(Math.round(value))}`;
const fmtPct = (ratio: number) => `${(ratio * 100).toFixed(1)}%`;

export interface PathAuditRow {
  path: string;
  assetType: AssetType;
  region: RegionName;
  action: string;
  totalTB: number;
  originTB: number;
  hitRate: number;
  hitRatePct: number;
  edgeCostCNY: number;
  originCostCNY: number;
  savings14dCNY: number;
  savingsMonthlyCNY: number;
  quadrant: '优先改造' | '低命中观察' | '体量达标' | '健康安全';
  priorityRank: number | null;
}

export interface DailyAuditRow {
  day: string;
  totalTB: number;
  originTB: number;
  hitRate: number;
  hitRatePct: number;
  slaStatus: '达标 (>=85%)' | '低于 85% SLA';
}

export interface CostGroupRow {
  group: string;
  totalTB: number;
  originTB: number;
  edgeCostCNY: number;
  originCostCNY: number;
  totalCostCNY: number;
  originCostShare: number;
}

export function computeAudit(records: readonly DailyPathRecord[], filter: FilterAsset) {
  const scoped = filter === '全部' ? records : records.filter((r) => r.assetType === filter);

  // 1. 按路径聚合（全部 KPI 汇总与四象限、明细表均以此为唯一口径源）
  const pathMap = new Map<string, { assetType: AssetType; region: RegionName; totalTB: number; originTB: number }>();
  for (const row of scoped) {
    const prev = pathMap.get(row.path);
    if (prev) {
      prev.totalTB = round1(prev.totalTB + row.totalTB);
      prev.originTB = round1(prev.originTB + row.originTB);
    } else {
      pathMap.set(row.path, {
        assetType: row.assetType,
        region: row.region,
        totalTB: row.totalTB,
        originTB: row.originTB,
      });
    }
  }

  const rawPaths: PathAuditRow[] = Array.from(pathMap.entries()).map(([path, agg]) => {
    const hitRate = agg.totalTB > 0 ? 1 - agg.originTB / agg.totalTB : 1;
    const hitRatePct = Number((hitRate * 100).toFixed(2));
    const edgeCostCNY = roundInt(agg.totalTB * EDGE_UNIT_PRICE);
    const originCostCNY = roundInt(agg.originTB * ORIGIN_UNIT_PRICE);
    const reducibleTB = Math.max(0, agg.originTB - agg.totalTB * (1 - SLA_HIT_RATE));
    const savings14dCNY = roundInt(reducibleTB * ORIGIN_UNIT_PRICE);
    const savingsMonthlyCNY = roundInt((savings14dCNY * MONTHLY_DAYS) / WINDOW_DAYS);
    const belowSla = hitRate < SLA_HIT_RATE;
    const highCost = originCostCNY >= HIGH_COST_THRESHOLD;
    const quadrant = belowSla
      ? highCost ? '优先改造' : '低命中观察'
      : highCost ? '体量达标' : '健康安全';
    return {
      path,
      assetType: agg.assetType,
      region: agg.region,
      action: ACTION_BY_PATH.get(path) ?? '',
      totalTB: agg.totalTB,
      originTB: agg.originTB,
      hitRate,
      hitRatePct,
      edgeCostCNY,
      originCostCNY,
      savings14dCNY,
      savingsMonthlyCNY,
      quadrant,
      priorityRank: null,
    };
  });

  // 按可节省金额降序（次序按回源费用降序）分配改造优先级
  const bySavings = [...rawPaths].sort(
    (a, b) => b.savings14dCNY - a.savings14dCNY || b.originCostCNY - a.originCostCNY,
  );
  let nextRank = 1;
  for (const item of bySavings) {
    if (item.savings14dCNY > 0) {
      item.priorityRank = nextRank++;
    }
  }

  // 2. 按日聚合（用于 14 天双指标趋势图）
  const daily: DailyAuditRow[] = DAYS.map((day) => {
    let totalTB = 0;
    let originTB = 0;
    for (const row of scoped) {
      if (row.day === day) {
        totalTB = round1(totalTB + row.totalTB);
        originTB = round1(originTB + row.originTB);
      }
    }
    const hitRate = totalTB > 0 ? 1 - originTB / totalTB : 1;
    return {
      day,
      totalTB,
      originTB,
      hitRate,
      hitRatePct: Number((hitRate * 100).toFixed(1)),
      slaStatus: hitRate < SLA_HIT_RATE ? '低于 85% SLA' : '达标 (>=85%)',
    };
  });

  // 3. 按区域或资产类型聚合费用结构
  const groupCost = (dim: CostBreakdownDim): CostGroupRow[] => {
    const keys = dim === 'region' ? REGIONS : ASSET_TYPES;
    const rows: CostGroupRow[] = [];
    for (const key of keys) {
      const matched = bySavings.filter((p) => p[dim] === key);
      if (!matched.length) continue;
      const totalTB = round1(matched.reduce((sum, p) => sum + p.totalTB, 0));
      const originTB = round1(matched.reduce((sum, p) => sum + p.originTB, 0));
      const edgeCostCNY = matched.reduce((sum, p) => sum + p.edgeCostCNY, 0);
      const originCostCNY = matched.reduce((sum, p) => sum + p.originCostCNY, 0);
      const totalCostCNY = edgeCostCNY + originCostCNY;
      rows.push({
        group: key,
        totalTB,
        originTB,
        edgeCostCNY,
        originCostCNY,
        totalCostCNY,
        originCostShare: totalCostCNY > 0 ? originCostCNY / totalCostCNY : 0,
      });
    }
    return rows.sort((a, b) => b.totalCostCNY - a.totalCostCNY);
  };

  // 4. 顶层汇总指标（与表格合计行 100% 同源）
  const totalTB = round1(bySavings.reduce((sum, p) => sum + p.totalTB, 0));
  const originTB = round1(bySavings.reduce((sum, p) => sum + p.originTB, 0));
  const weightedHitRate = totalTB > 0 ? 1 - originTB / totalTB : 1;
  const originRatio = totalTB > 0 ? originTB / totalTB : 0;
  const edgeCostCNY = bySavings.reduce((sum, p) => sum + p.edgeCostCNY, 0);
  const originCostCNY = bySavings.reduce((sum, p) => sum + p.originCostCNY, 0);
  const totalCostCNY = edgeCostCNY + originCostCNY;
  const savings14dCNY = bySavings.reduce((sum, p) => sum + p.savings14dCNY, 0);
  const savingsMonthlyCNY = bySavings.reduce((sum, p) => sum + p.savingsMonthlyCNY, 0);
  const breachPathCount = bySavings.filter((p) => p.hitRate < SLA_HIT_RATE).length;
  const breachDayCount = daily.filter((d) => d.hitRate < SLA_HIT_RATE).length;
  const peakDay = daily.reduce((best, d) => (d.originTB > best.originTB ? d : best), daily[0]);

  return {
    paths: bySavings,
    daily,
    byRegion: groupCost('region'),
    byAssetType: groupCost('assetType'),
    totals: {
      pathCount: bySavings.length,
      regionCount: new Set(bySavings.map((p) => p.region)).size,
      totalTB,
      originTB,
      weightedHitRate,
      originRatio,
      edgeCostCNY,
      originCostCNY,
      totalCostCNY,
      originCostShare: totalCostCNY > 0 ? originCostCNY / totalCostCNY : 0,
      savings14dCNY,
      savingsMonthlyCNY,
      breachPathCount,
      breachDayCount,
      peakDay,
    },
  };
}

const css = `
.ceca{background:#f8fafc;color:#0f172a;min-height:100vh;font:14px/1.55 system-ui,"Microsoft YaHei",sans-serif;font-variant-numeric:tabular-nums;--muted:#475569;--border:#e2e8f0;--card:#ffffff;--accent:#0f766e;--danger:#dc2626}
.ceca *{box-sizing:border-box}
.ceca main{max-width:1280px;margin:0 auto;padding:22px 20px 40px}
.ceca h1,.ceca h2,.ceca p{margin:0}
.ceca .topbar,.ceca .row,.ceca .filters,.ceca .legend,.ceca .meta-pills,.ceca .seg{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.ceca .topbar,.ceca .row{justify-content:space-between}
.ceca h1{font-size:22px;letter-spacing:-.01em;color:#0f172a}
.ceca h2{font-size:16px;color:#0f172a}
.ceca .sub,.ceca small{color:var(--muted);font-size:12.5px}
.ceca .pill{background:#eef2f6;color:#334155;border:1px solid #dbe3ec;border-radius:999px;padding:3px 10px;font-size:12px;white-space:nowrap}
.ceca .toolbar{margin:14px 0 12px;padding:12px 14px;background:var(--card);border:1px solid var(--border);border-radius:12px;display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap}
.ceca .filters button,.ceca .seg button,.ceca select{font:inherit;font-size:13px;color:#1e293b;background:#fff;border:1px solid #cbd5e1;border-radius:8px;padding:6px 12px;cursor:pointer;display:inline-flex;align-items:center;gap:6px}
.ceca .filters button:hover,.ceca .seg button:hover{background:#f1f5f9}
.ceca .filters button[aria-pressed=true],.ceca .seg button[aria-pressed=true]{background:#0f172a;color:#fff;border-color:#0f172a;font-weight:600}
.ceca .filters button:disabled{opacity:.45;cursor:default}
.ceca .dot{width:9px;height:9px;border-radius:999px;display:inline-block;flex:none}
.ceca .swatch{width:11px;height:9px;border-radius:2px;display:inline-block;flex:none}
.ceca .dash-line{width:16px;height:0;border-top:2px dashed var(--danger);display:inline-block;flex:none}
.ceca .solid-line{width:16px;height:0;border-top:2.5px solid var(--accent);display:inline-block;flex:none}
.ceca .callout{margin:0 0 14px;padding:13px 16px;background:linear-gradient(95deg,#fff7ed,#fef2f2);border:1px solid #fed7aa;border-left:4px solid var(--danger);border-radius:10px;color:#431407;font-size:13.5px}
.ceca .callout strong{color:#9a3412}
.ceca .callout code{white-space:nowrap}
.ceca .kpis{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:12px;margin-bottom:14px}
.ceca .kpi{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:14px 16px;min-width:0}
.ceca .kpi-val{font-size:24px;font-weight:700;margin:4px 0 2px;line-height:1.2;color:#0f172a}
.ceca .kpi-val.danger{color:var(--danger)}
.ceca .kpi-val.good{color:var(--accent)}
.ceca .panel{background:var(--card);border:1px solid var(--border);border-radius:12px;padding:16px 18px;min-width:0}
.ceca .grid-two{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px;margin:14px 0}
.ceca .chart-trend{height:270px;margin-top:8px;min-width:0}
.ceca .chart-quad,.ceca .chart-cost{height:300px;margin-top:8px;min-width:0}
.ceca .legend{gap:10px;font-size:12px;color:var(--muted)}
.ceca .legend span{display:inline-flex;align-items:center;gap:5px;white-space:nowrap}
.ceca .table-scroll{overflow-x:auto;margin-top:10px}
.ceca table{width:100%;border-collapse:collapse;font-size:12.5px;white-space:nowrap}
.ceca th,.ceca td{padding:8px 7px;border-bottom:1px solid #edf2f7;text-align:left}
.ceca thead th{background:#f8fafc;color:var(--muted);font-weight:600;font-size:12px}
.ceca tfoot td,.ceca tfoot th{background:#f1f5f9;font-weight:700;border-top:2px solid #cbd5e1;border-bottom:none}
.ceca td.num,.ceca th.num{text-align:right}
.ceca code{font:600 12px/1.4 ui-monospace,SFMono-Regular,Consolas,monospace;color:#0f172a;background:#f1f5f9;padding:2px 5px;border-radius:5px}
.ceca .tag{display:inline-flex;align-items:center;gap:4px;padding:2px 7px;border-radius:999px;font-size:11.5px;font-weight:600}
.ceca .tag-p1{background:#fef2f2;color:#b91c1c;border:1px solid #fecaca}
.ceca .tag-p2{background:#fffbeb;color:#b45309;border:1px solid #fde68a}
.ceca .tag-ok{background:#f0fdfa;color:#0f766e;border:1px solid #99f6e4}
.ceca .hit-bad{color:var(--danger);font-weight:700}
.ceca .hit-ok{color:var(--accent);font-weight:600}
.ceca .saving{color:#0f766e;font-weight:700}
.ceca .action-cell{white-space:normal;min-width:155px;max-width:215px;color:#334155}
.ceca details{margin-top:12px;font-size:12.5px;color:var(--muted)}
.ceca summary{cursor:pointer;font-weight:600;color:#0f172a}
.ceca details p{margin-top:6px;line-height:1.6}
.ceca :focus-visible{outline:2.5px solid #2563eb;outline-offset:2px}
@media(max-width:1120px){.ceca .kpis{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:920px){.ceca .grid-two{grid-template-columns:minmax(0,1fr)}}
@media(max-width:640px){.ceca main{padding:14px 10px 32px}.ceca .callout code{white-space:normal;overflow-wrap:anywhere}.ceca .kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.ceca .kpi-val{font-size:20px}.ceca .panel{padding:12px}.ceca .chart-trend{height:245px}.ceca .chart-quad,.ceca .chart-cost{height:270px}}
@media(max-width:420px){.ceca .kpis{grid-template-columns:minmax(0,1fr)}}
`;

// 防止 G2 5.4 autoFit 延迟 forceFit 在容器已卸载时继续渲染
class SafeChart extends Chart {
  override forceFit(): ReturnType<Chart['forceFit']> {
    return this.getContainer().isConnected ? super.forceFit() : Promise.resolve(this);
  }
}

const mountedRegistry = new WeakMap<HTMLElement, () => void>();

export function mountCloudEgressAudit(container: HTMLElement) {
  mountedRegistry.get(container)?.();

  const root = document.createElement('div');
  root.className = 'ceca';
  root.innerHTML = `<style>${css}</style><main>
    <header class="topbar">
      <div>
        <h1>对象存储与 CDN 回源流量成本优化诊断</h1>
        <p class="sub">2026/03/01 – 03/14 账期 · 10 条核心路径 × 14 天（140 条模拟日维度记录，全视图同源实时聚合）</p>
      </div>
      <div class="meta-pills">
        <span class="pill">边缘单价 ¥${EDGE_UNIT_PRICE}/TB</span>
        <span class="pill">回源单价 ¥${ORIGIN_UNIT_PRICE}/TB（2.625×）</span>
        <span class="pill">命中率 SLA 85%</span>
      </div>
    </header>

    <div class="toolbar">
      <div class="filters" role="group" aria-label="按资产类型筛选">
        <button type="button" data-asset="全部" aria-pressed="true">全部资产</button>
        ${ASSET_TYPES.map(
          (asset) =>
            `<button type="button" data-asset="${asset}" aria-pressed="false"><i class="dot" style="background:${ASSET_COLORS[asset]}"></i>${asset}</button>`,
        ).join('')}
        <button type="button" class="reset-btn" disabled>重置筛选</button>
      </div>
      <span class="sub scope-status" role="status"></span>
    </div>

    <div class="callout" aria-live="polite"></div>
    <div class="kpis"></div>

    <section class="panel">
      <div class="row">
        <div>
          <h2>14 天回源流量与缓存命中率趋势</h2>
          <p class="sub">左轴柱形为日回源流量（TB），右轴折线为日加权缓存命中率（0%–100%）；红色柱体表示当日跌破 85% SLA</p>
        </div>
        <div class="legend">
          <span><i class="swatch" style="background:${COST_COLORS.slaOkBar}"></i>达标日回源流量</span>
          <span><i class="swatch" style="background:${COST_COLORS.slaBreachBar}"></i>跌破 SLA 回源流量</span>
          <span><i class="solid-line"></i>缓存命中率</span>
          <span><i class="dash-line"></i>85% SLA 阈值</span>
        </div>
      </div>
      <div class="chart-trend" role="img"></div>
    </section>

    <div class="grid-two">
      <section class="panel">
        <div class="row">
          <div>
            <h2>路径「命中率 × 回源费用」四象限诊断</h2>
            <p class="sub">气泡面积映射 14 天总出口流量（TB）；左上象限（命中率 &lt; 85% 且费用 ≥ ¥10,000）为优先改造区</p>
          </div>
          <div class="legend">
            ${ASSET_TYPES.map(
              (asset) => `<span><i class="dot" style="background:${ASSET_COLORS[asset]}"></i>${asset}</span>`,
            ).join('')}
          </div>
        </div>
        <div class="chart-quad" role="img"></div>
      </section>

      <section class="panel">
        <div class="row">
          <div>
            <h2>边缘流量费 vs 回源流量费结构</h2>
            <p class="sub cost-sub"></p>
          </div>
          <div class="seg" role="group" aria-label="费用拆解维度">
            <button type="button" data-dim="region" aria-pressed="true">按区域</button>
            <button type="button" data-dim="assetType" aria-pressed="false">按资产类型</button>
          </div>
        </div>
        <div class="legend" style="margin-top:6px">
          <span><i class="swatch" style="background:${COST_COLORS.edge}"></i>CDN 边缘流量费（¥160/TB）</span>
          <span><i class="swatch" style="background:${COST_COLORS.origin}"></i>OSS 回源流量费（¥420/TB）</span>
        </div>
        <div class="chart-cost" role="img"></div>
      </section>
    </div>

    <section class="panel">
      <div class="row">
        <div>
          <h2>优先改造路径清单与收益对账</h2>
          <p class="sub">假设将未达标路径缓存命中率提升至 85% SLA 目标，按 30/14 系数折算月度预期节省；底部合计行与顶部 KPI 精确一致</p>
        </div>
        <label class="sub">排序方式
          <select class="sort-select" aria-label="改造清单排序方式">
            <option value="savings" selected>按月估可节省降序</option>
            <option value="originCost">按 14 天回源费用降序</option>
            <option value="hitRateAsc">按缓存命中率升序</option>
          </select>
        </label>
      </div>
      <div class="table-scroll" tabindex="0" role="region" aria-label="优先改造路径清单，可横向滚动">
        <table>
          <thead>
            <tr>
              <th>优先级</th>
              <th>路径前缀</th>
              <th>资产类型</th>
              <th>边缘区域</th>
              <th class="num">总出口</th>
              <th class="num">回源</th>
              <th class="num">命中率</th>
              <th class="num">回源费</th>
              <th class="num">14天可省</th>
              <th class="num">月估可省</th>
              <th>建议治理动作</th>
            </tr>
          </thead>
          <tbody></tbody>
          <tfoot></tfoot>
        </table>
      </div>
      <details>
        <summary>计算口径与对账说明</summary>
        <p>总出口流量 = sum(totalTB)，总回源流量 = sum(originTB)，加权缓存命中率 = (1 − sum(originTB) / sum(totalTB)) × 100%。CDN 边缘费 = totalTB × 160 元/TB，OSS 回源费 = originTB × 420 元/TB。对加权命中率低于 85% 的路径，假设改造后命中率提升至 85%，可减免回源流量 = originTB − totalTB × 15%，14 天可省 = 可减免回源流量 × 420 元，月估可省 = 14 天可省 × (30 / 14)。本例数据为模拟 FinOps 账单样本，用于演示归因方法。</p>
      </details>
    </section>
  </main>`;

  container.append(root);

  const el = <T extends HTMLElement = HTMLElement>(selector: string) => root.querySelector<T>(selector)!;
  const assetButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-asset]'));
  const dimButtons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-dim]'));
  const resetBtn = el<HTMLButtonElement>('.reset-btn');
  const sortSelect = el<HTMLSelectElement>('.sort-select');

  const trendChart = new SafeChart({ container: el('.chart-trend'), autoFit: true });
  const quadChart = new SafeChart({ container: el('.chart-quad'), autoFit: true });
  const costChart = new SafeChart({ container: el('.chart-cost'), autoFit: true });

  let activeAsset: FilterAsset = '全部';
  let activeDim: CostBreakdownDim = 'region';
  let activeSort: TableSortKey = 'savings';
  let ready = Promise.resolve();
  let disposed = false;

  function renderTable(audit: ReturnType<typeof computeAudit>) {
    const sorted = [...audit.paths].sort((a, b) => {
      if (activeSort === 'originCost') return b.originCostCNY - a.originCostCNY || b.savings14dCNY - a.savings14dCNY;
      if (activeSort === 'hitRateAsc') return a.hitRate - b.hitRate || b.originCostCNY - a.originCostCNY;
      return b.savings14dCNY - a.savings14dCNY || b.originCostCNY - a.originCostCNY;
    });

    el('tbody').innerHTML = sorted
      .map((row) => {
        const badge =
          row.quadrant === '优先改造'
            ? `<span class="tag tag-p1">P${row.priorityRank} 优先改造</span>`
            : row.quadrant === '低命中观察'
              ? `<span class="tag tag-p2">P${row.priorityRank} 低命中观察</span>`
              : `<span class="tag tag-ok">${row.quadrant}</span>`;
        return `<tr>
          <td>${badge}</td>
          <td><code>${row.path}</code></td>
          <td><span class="tag" style="background:${ASSET_COLORS[row.assetType]}16;color:${ASSET_COLORS[row.assetType]}"><i class="dot" style="background:${ASSET_COLORS[row.assetType]}"></i>${row.assetType}</span></td>
          <td>${row.region}</td>
          <td class="num">${fmtTB(row.totalTB)}</td>
          <td class="num">${fmtTB(row.originTB)}</td>
          <td class="num ${row.hitRate < SLA_HIT_RATE ? 'hit-bad' : 'hit-ok'}">${fmtPct(row.hitRate)}</td>
          <td class="num">${fmtCNY(row.originCostCNY)}</td>
          <td class="num ${row.savings14dCNY > 0 ? 'saving' : ''}">${row.savings14dCNY > 0 ? fmtCNY(row.savings14dCNY) : '—'}</td>
          <td class="num ${row.savingsMonthlyCNY > 0 ? 'saving' : ''}">${row.savingsMonthlyCNY > 0 ? fmtCNY(row.savingsMonthlyCNY) : '—'}</td>
          <td class="action-cell">${row.action}</td>
        </tr>`;
      })
      .join('');

    const t = audit.totals;
    el('tfoot').innerHTML = `<tr>
      <th scope="row" colspan="4">合计（当前范围 ${t.pathCount} 条路径 · ${t.regionCount} 个区域）</th>
      <td class="num">${fmtTB(t.totalTB)}</td>
      <td class="num">${fmtTB(t.originTB)}</td>
      <td class="num ${t.weightedHitRate < SLA_HIT_RATE ? 'hit-bad' : 'hit-ok'}">${fmtPct(t.weightedHitRate)}</td>
      <td class="num">${fmtCNY(t.originCostCNY)}</td>
      <td class="num saving">${fmtCNY(t.savings14dCNY)}</td>
      <td class="num saving">${fmtCNY(t.savingsMonthlyCNY)}</td>
      <td>${t.breachPathCount} 条路径低于 85% SLA</td>
    </tr>`;
  }

  function renderCostChart(audit: ReturnType<typeof computeAudit>) {
    const groups = activeDim === 'region' ? audit.byRegion : audit.byAssetType;
    const topGroup = groups[0];
    const highestOriginShare = [...groups].sort((a, b) => b.originCostShare - a.originCostShare)[0];
    el('.cost-sub').textContent = topGroup
      ? `${highestOriginShare.group} 回源费占比最高（${fmtPct(highestOriginShare.originCostShare)}）；${topGroup.group} 总费用 ${fmtCNY(topGroup.totalCostCNY)}`
      : '';

    const costData = groups.flatMap((g) => [
      { group: g.group, costType: 'CDN 边缘流量费', costCNY: g.edgeCostCNY },
      { group: g.group, costType: 'OSS 回源流量费', costCNY: g.originCostCNY },
    ]);

    el('.chart-cost').setAttribute(
      'aria-label',
      groups.map((g) => `${g.group} 边缘费 ${fmtCNY(g.edgeCostCNY)}，回源费 ${fmtCNY(g.originCostCNY)}`).join('；'),
    );

    costChart.options({
      type: 'interval',
      data: costData,
      animate: false,
      legend: false,
      coordinate: { transform: [{ type: 'transpose' }] },
      transform: [{ type: 'stackY' }],
      encode: { x: 'group', y: 'costCNY', color: 'costType' },
      scale: {
        x: { domain: groups.map((g) => g.group), padding: 0.38 },
        y: { domainMin: 0, nice: true },
        color: {
          domain: ['CDN 边缘流量费', 'OSS 回源流量费'],
          range: [COST_COLORS.edge, COST_COLORS.origin],
        },
      },
      axis: {
        x: { title: false, labelAutoHide: false },
        y: {
          title: '14 天流量费用（元）',
          labelAutoRotate: false,
          labelFormatter: (v: number) => (v >= 10_000 ? `${(v / 10_000).toFixed(1)}万` : `${v}`),
        },
      },
      style: { fillOpacity: 0.9 },
      tooltip: {
        title: 'group',
        items: [
          { field: 'costType', name: '费用项' },
          { field: 'costCNY', name: '14 天费用', valueFormatter: (v: number) => fmtCNY(v) },
        ],
      },
    });
  }

  function update(redrawCharts: boolean) {
    const audit = computeAudit(DAILY_RECORDS, activeAsset);
    const t = audit.totals;

    assetButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.asset === activeAsset)));
    dimButtons.forEach((btn) => btn.setAttribute('aria-pressed', String(btn.dataset.dim === activeDim)));
    resetBtn.disabled = activeAsset === '全部';
    el('.scope-status').textContent = `当前范围：${activeAsset}（${t.pathCount} 条路径 · ${t.regionCount} 个区域）`;

    const breachPaths = audit.paths.filter((p) => p.savings14dCNY > 0);
    const topN = breachPaths.slice(0, 3);
    const topNSavings = topN.reduce((sum, p) => sum + p.savingsMonthlyCNY, 0);
    const topShare = t.savingsMonthlyCNY > 0 ? topNSavings / t.savingsMonthlyCNY : 0;
    const highVolHealthy = audit.paths.find((p) => p.quadrant === '体量达标');

    el('.callout').innerHTML = breachPaths.length
      ? `<strong>诊断结论：</strong>回源峰值出现在 <strong>${t.peakDay.day}</strong>（单日回源 <strong>${fmtTB(t.peakDay.originTB)}</strong>，命中率跌至 <strong>${fmtPct(t.peakDay.hitRate)}</strong>），窗口内共有 <strong>${t.breachDayCount}</strong> 天跌破 85% SLA。优先改造 Top ${topN.length} 路径（${topN.map((p) => `<code>${p.path}</code>`).join('、')}）预计月省 <strong>${fmtCNY(topNSavings)}</strong>（占当前可省总额 <strong>${fmtPct(topShare)}</strong>）。${highVolHealthy ? `注意 <code>${highVolHealthy.path}</code> 回源费虽达 ${fmtCNY(highVolHealthy.originCostCNY)}，但命中率已达 ${fmtPct(highVolHealthy.hitRate)}，属大流量正常基线，无需误判。` : ''}`
      : `<strong>诊断结论：</strong>当前筛选范围内全部路径均已达到 85% 缓存命中率 SLA，暂无紧急回源改造项。`;

    const slaGapPp = (t.weightedHitRate - SLA_HIT_RATE) * 100;
    el('.kpis').innerHTML = [
      ['14 天总出口流量', fmtTB(t.totalTB), `CDN 边缘费 ${fmtCNY(t.edgeCostCNY)}`, ''],
      ['14 天回源流量', fmtTB(t.originTB), `回源率 ${fmtPct(t.originRatio)}（${t.breachDayCount} 天跌破 SLA）`, ''],
      [
        '14 天加权缓存命中率',
        fmtPct(t.weightedHitRate),
        slaGapPp < 0 ? `低于 85% SLA ${Math.abs(slaGapPp).toFixed(1)} 个百分点` : `高于 85% SLA +${slaGapPp.toFixed(1)} 个百分点`,
        slaGapPp < 0 ? 'danger' : 'good',
      ],
      ['14 天总回源费用', fmtCNY(t.originCostCNY), `占总流量费 ${fmtPct(t.originCostShare)}`, 'danger'],
      ['优先改造月估可省', fmtCNY(t.savingsMonthlyCNY), `14 天可省 ${fmtCNY(t.savings14dCNY)} · ${t.breachPathCount} 条待改造`, 'good'],
    ]
      .map(
        ([label, val, note, cls]) =>
          `<article class="kpi"><div class="sub">${label}</div><div class="kpi-val ${cls}">${val}</div><small>${note}</small></article>`,
      )
      .join('');

    renderTable(audit);
    if (!redrawCharts) return;

    // 图 1：14 天双指标趋势（左轴回源流量柱 + 右轴命中率折线 + 85% SLA 参考线）
    const maxDailyOrigin = Math.max(1, ...audit.daily.map((d) => d.originTB));
    el('.chart-trend').setAttribute(
      'aria-label',
      `14 天回源流量峰值 ${t.peakDay.day} ${fmtTB(t.peakDay.originTB)}，当日命中率 ${fmtPct(t.peakDay.hitRate)}`,
    );
    const slaLineData = audit.daily.map((d) => ({ day: d.day, sla: SLA_HIT_RATE * 100 }));
    trendChart.options({
      type: 'view',
      animate: false,
      legend: false,
      children: [
        {
          type: 'interval',
          data: audit.daily,
          encode: { x: 'day', y: 'originTB', color: 'slaStatus' },
          scale: {
            x: { domain: [...DAYS] },
            y: { domain: [0, Math.ceil(maxDailyOrigin * 1.18)], nice: true },
            color: {
              domain: ['达标 (>=85%)', '低于 85% SLA'],
              range: [COST_COLORS.slaOkBar, COST_COLORS.slaBreachBar],
            },
          },
          axis: {
            x: { title: false, labelAutoRotate: false, labelAutoHide: true },
            y: { title: '日回源流量（TB）' },
          },
          style: { fillOpacity: 0.78, radiusTopLeft: 3, radiusTopRight: 3 },
          tooltip: {
            title: 'day',
            items: [
              { field: 'originTB', name: '日回源流量', valueFormatter: (v: number) => fmtTB(v) },
              { field: 'totalTB', name: '日总出口流量', valueFormatter: (v: number) => fmtTB(v) },
            ],
          },
        },
        {
          type: 'line',
          data: slaLineData,
          encode: { x: 'day', y: 'sla' },
          scale: {
            x: { domain: [...DAYS] },
            y: { key: 'hitRate', independent: true, domain: [0, 100], nice: false },
          },
          axis: { y: false },
          style: { stroke: COST_COLORS.slaBreachBar, lineWidth: 1.5, lineDash: [5, 4] },
          tooltip: false,
        },
        {
          type: 'line',
          data: audit.daily,
          encode: { x: 'day', y: 'hitRatePct' },
          scale: {
            x: { domain: [...DAYS] },
            y: { key: 'hitRate', independent: true, domain: [0, 100], nice: false },
          },
          axis: {
            y: {
              position: 'right',
              title: '缓存命中率（%）',
              grid: false,
              labelFormatter: (v: number) => `${v}%`,
            },
          },
          style: { stroke: COST_COLORS.hitLine, lineWidth: 2.5 },
          tooltip: {
            title: 'day',
            items: [{ field: 'hitRatePct', name: '加权缓存命中率', valueFormatter: (v: number) => `${v.toFixed(1)}%` }],
          },
        },
        {
          type: 'point',
          data: audit.daily,
          encode: { x: 'day', y: 'hitRatePct' },
          scale: {
            x: { domain: [...DAYS] },
            y: { key: 'hitRate', independent: true, domain: [0, 100], nice: false },
          },
          axis: { y: false },
          style: { r: 3.5, fill: '#ffffff', stroke: COST_COLORS.hitLine, lineWidth: 2 },
          tooltip: false,
        },
      ],
    });

    // 图 2：路径「命中率 × 回源费用」四象限气泡图
    const maxOriginCost = Math.max(HIGH_COST_THRESHOLD, ...audit.paths.map((p) => p.originCostCNY));
    const quadYMax = Math.ceil((maxOriginCost * 1.18) / 5000) * 5000;
    el('.chart-quad').setAttribute(
      'aria-label',
      audit.paths.map((p) => `${p.path} 命中率 ${fmtPct(p.hitRate)} 回源费 ${fmtCNY(p.originCostCNY)}`).join('；'),
    );
    quadChart.options({
      type: 'view',
      animate: false,
      legend: false,
      scale: {
        x: { domain: [50, 100], nice: false },
        y: { domain: [0, quadYMax], nice: false },
      },
      axis: {
        x: {
          title: '14 天加权缓存命中率（%）',
          labelAutoRotate: false,
          labelFormatter: (v: number) => `${v}%`,
        },
        y: {
          title: '14 天回源费用（元）',
          labelFormatter: (v: number) => (v >= 10_000 ? `${(v / 10_000).toFixed(1)}万` : `${v}`),
        },
      },
      children: [
        {
          type: 'lineX',
          data: [SLA_HIT_RATE * 100],
          style: { stroke: COST_COLORS.slaBreachBar, lineWidth: 1.5, lineDash: [5, 4] },
          labels: [
            {
              text: '85% SLA',
              position: 'top',
              dx: -4,
              dy: 6,
              textAlign: 'end',
              fill: COST_COLORS.slaBreachBar,
              fontSize: 11,
              background: true,
              backgroundFill: '#ffffffd9',
            },
          ],
          tooltip: false,
        },
        {
          type: 'lineY',
          data: [HIGH_COST_THRESHOLD],
          style: { stroke: COST_COLORS.edge, lineWidth: 1.2, lineDash: [4, 4] },
          labels: [
            {
              text: '高费用线 ¥10,000',
              position: 'left',
              dx: 6,
              dy: -6,
              textAlign: 'start',
              fill: '#475569',
              fontSize: 11,
              background: true,
              backgroundFill: '#ffffffd9',
            },
          ],
          tooltip: false,
        },
        {
          type: 'point',
          data: audit.paths,
          encode: {
            x: 'hitRatePct',
            y: 'originCostCNY',
            size: 'totalTB',
            color: 'assetType',
            shape: 'point',
          },
          scale: {
            size: { type: 'sqrt', domain: [40, 400], range: [6, 20] },
            color: {
              domain: [...ASSET_TYPES],
              range: ASSET_TYPES.map((type) => ASSET_COLORS[type]),
            },
          },
          style: { fillOpacity: 0.8, stroke: '#ffffff', lineWidth: 1.5 },
          tooltip: {
            title: 'path',
            items: [
              { field: 'assetType', name: '资产类型' },
              { field: 'region', name: '边缘区域' },
              { field: 'hitRatePct', name: '加权命中率', valueFormatter: (v: number) => `${v.toFixed(1)}%` },
              { field: 'originCostCNY', name: '14 天回源费', valueFormatter: (v: number) => fmtCNY(v) },
              { field: 'totalTB', name: '14 天总出口', valueFormatter: (v: number) => fmtTB(v) },
              { field: 'savingsMonthlyCNY', name: '月估可节省', valueFormatter: (v: number) => fmtCNY(v) },
            ],
          },
        },
      ],
    });

    // 图 3：费用结构堆叠条形图
    renderCostChart(audit);

    ready = ready.then(async () => {
      if (disposed) return;
      await Promise.all([trendChart.render(), quadChart.render(), costChart.render()]);
    });
  }

  const controller = new AbortController();
  const signal = { signal: controller.signal };

  assetButtons.forEach((btn) =>
    btn.addEventListener(
      'click',
      () => {
        activeAsset = btn.dataset.asset as FilterAsset;
        update(true);
      },
      signal,
    ),
  );

  resetBtn.addEventListener(
    'click',
    () => {
      activeAsset = '全部';
      update(true);
    },
    signal,
  );

  dimButtons.forEach((btn) =>
    btn.addEventListener(
      'click',
      () => {
        activeDim = btn.dataset.dim as CostBreakdownDim;
        const audit = computeAudit(DAILY_RECORDS, activeAsset);
        dimButtons.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dim === activeDim)));
        renderCostChart(audit);
        ready = ready.then(async () => {
          if (!disposed) await costChart.render();
        });
      },
      signal,
    ),
  );

  sortSelect.addEventListener(
    'change',
    () => {
      activeSort = sortSelect.value as TableSortKey;
      update(false);
    },
    signal,
  );

  let resizeTimer: number | null = null;
  let lastWidth = Math.round(root.getBoundingClientRect().width);
  const observer = typeof ResizeObserver === 'undefined'
    ? null
    : new ResizeObserver(() => {
        if (disposed || !root.isConnected) return;
        const width = Math.round(root.getBoundingClientRect().width);
        if (Math.abs(width - lastWidth) < 4) return;
        lastWidth = width;
        if (resizeTimer !== null) window.clearTimeout(resizeTimer);
        resizeTimer = window.setTimeout(() => {
          resizeTimer = null;
          if (!disposed && root.isConnected) {
            ready = ready.then(async () => {
              if (disposed || !root.isConnected) return;
              await Promise.all([trendChart.forceFit(), quadChart.forceFit(), costChart.forceFit()]);
              update(true);
            });
          }
        }, 140);
      });
  observer?.observe(root);

  function destroy() {
    if (disposed) return;
    disposed = true;
    mountedRegistry.delete(container);
    if (resizeTimer !== null) window.clearTimeout(resizeTimer);
    observer?.disconnect();
    controller.abort();
    root.remove();
    const release = () => {
      trendChart.destroy();
      quadChart.destroy();
      costChart.destroy();
    };
    ready.then(release, release);
  }

  mountedRegistry.set(container, destroy);
  update(true);

  return {
    get ready() {
      return ready;
    },
    destroy,
  };
}

const defaultHost = typeof document === 'undefined' ? null : document.getElementById('container');
export const activeAudit = defaultHost ? mountCloudEgressAudit(defaultHost) : null;
```
