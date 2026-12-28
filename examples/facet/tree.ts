/**
 * 全校、年级、班级三层构成汇总，一个例子同时展示父级汇总与子级明细
 * 以班级明细为唯一数据源，按完整层级路径分别汇总年级与全校，不重复累计
 * spaceLayer 定位各节点小图，theta 环图展示构成比例，link 连接真实父子关系
 */
import { Chart } from '@antv/g2';

const classes = [
  { grade: 'Grade 1', class: 'Class 1', boys: 14, girls: 12 },
  { grade: 'Grade 1', class: 'Class 2', boys: 11, girls: 15 },
  { grade: 'Grade 2', class: 'Class 1', boys: 16, girls: 10 },
  { grade: 'Grade 2', class: 'Class 2', boys: 12, girls: 13 },
  { grade: 'Grade 3', class: 'Class 1', boys: 13, girls: 14 },
  { grade: 'Grade 3', class: 'Class 2', boys: 15, girls: 11 },
];
// 按完整层级路径分层汇总：同名班级不跨年级合并，父级合计只由子级求和一次
const grades = ['Grade 1', 'Grade 2', 'Grade 3'];
const gradeNodes = grades.map((grade) => ({
  grade,
  parts: classes
    .filter((row) => row.grade === grade)
    .map((row) => ({ key: row.class, total: row.boys + row.girls })),
}));
const schoolParts = gradeNodes.map((node) => ({
  key: node.grade,
  total: node.parts.reduce((sum, part) => sum + part.total, 0),
}));

const palette = ['#2563EB', '#0F766E', '#B45309', '#7C3AED'];

const donut = (data: { key: string; total: number }[], range: string[]) => ({
  type: 'view',
  data,
  axis: false,
  legend: false,
  coordinate: { type: 'theta' },
  children: [
    {
      type: 'interval',
      transform: [{ type: 'stackY' }],
      encode: { y: 'total', color: 'key' },
      scale: { color: { domain: data.map((row) => row.key), range } },
      tooltip: { items: ['key', 'total'] },
    },
  ],
});

// spaceLayer boxes and link endpoints are absolute pixels; measure the container
// so the same composition stays correct at any size.
const container = document.getElementById('container');
const width = container?.clientWidth ?? 1200;
const height = container?.clientHeight ?? 620;
// The y position scale grows upward, so link endpoints are given in
// bottom-up pixels: school bottom (0.36 from top) and grade tops (0.60 from top).
const links = grades.map((grade, i) => ({
  x: width * 0.5,
  y: height * 0.64,
  x1: width * (0.15 + i * 0.35),
  y1: height * 0.4,
}));
const linkLayer = {
  type: 'view',
  x: 0,
  y: 0,
  width,
  height,
  axis: false,
  legend: false,
  data: links,
  children: [
    {
      type: 'link',
      encode: { x: 'x', y: 'y', x1: 'x1', y1: 'y1' },
      scale: {
        x: { domain: [0, width] },
        y: { domain: [0, height] },
      },
      style: { stroke: '#94A3B8', lineWidth: 1.5 },
    },
  ],
};
const schoolNode = {
  ...donut(schoolParts, palette),
  title: 'School',
  x: width * 0.4,
  y: height * 0.02,
  width: width * 0.2,
  height: height * 0.34,
};
const classNodeViews = gradeNodes.map((node, i) => ({
  ...donut(node.parts, ['#2563EB', '#B45309']),
  title: node.grade,
  x: width * (0.04 + i * 0.35),
  y: height * 0.54,
  width: width * 0.22,
  height: height * 0.4,
}));

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'spaceLayer',
  children: [linkLayer, schoolNode, ...classNodeViews],
});

chart.render();
