/**
 * 径向树图：从馆藏中心向外浏览学科与主题。
 * 各学科及其下属主题共享颜色，节点和连线端点共用径向投影。
 * 标签保持水平，外圈的主题名称沿半径向外偏移。
 */
import { Chart } from '@antv/g2';

const subject = (name: string, color: string, topics: string[]) => ({
  name,
  color,
  children: topics.map((name) => ({ name, color })),
});

const catalog = {
  name: '馆藏',
  color: '#20334A',
  children: [
    subject('自然', '#087F73', ['天文', '地理', '生态']),
    subject('技术', '#3462BD', ['机械', '电子', '计算']),
    subject('人文', '#8153B3', ['历史', '哲学', '语言']),
    subject('艺术', '#BC446A', ['绘画', '音乐', '舞蹈']),
    subject('社会', '#B9531C', ['经济', '法律', '教育']),
    subject('医学', '#60812E', ['解剖', '药理', '护理']),
  ],
};

type Topic = { x: number; y: number; depth: number; data: { color: string } };
type Branch = { source: Topic; target: Topic };
const x = (d: Topic) => d.y * Math.sin(2 * Math.PI * d.x);
const y = (d: Topic) => d.y * Math.cos(2 * Math.PI * d.x);
// 外圈标签较长时增加侧边空间，水平分量也要避开圆点。
const ruler = document.createElement('canvas').getContext('2d')!;
ruler.font = '600 13px sans-serif';
const topics = catalog.children.flatMap(group => group.children);
const half = Math.ceil(Math.max(...topics.map(d => ruler.measureText(d.name).width)) / 2);
const offset = half + 11;
const extent = { domain: [-1.27, 1.27] };

// 将外圈标签放在节点外侧，窄容器保留完整的圆周空间。
// 将滚动限制在图表区域，保留原容器供 G2 自适应。
const container = document.getElementById('container')!;
const viewport = document.createElement('div');
viewport.style.cssText = 'max-width:100%;height:100%;overflow:auto';
container.before(viewport);
viewport.append(container);
container.style.minWidth = `${Math.max(380, 2 * (145 + offset + half))}px`;
container.style.minHeight = '380px';

const chart = new Chart({ container: 'container', autoFit: true });

chart.options({
  type: 'tree',
  data: { type: 'inline', value: catalog },
  insetLeft: Math.max(0, half - 14) * 2,
  insetRight: Math.max(0, half - 14) * 2,
  encode: {
    nodeX: x,
    nodeY: y,
    linkX: (d: Branch) => [x(d.source), x(d.target)],
    linkY: (d: Branch) => [y(d.source), y(d.target)],
    nodeSize: 5,
    linkShape: 'link',
  },
  scale: { nodeX: extent, nodeY: extent, linkX: extent, linkY: extent },
  style: {
    nodeFill: (d: Topic) => d.data.color,
    linkStroke: (d: Branch) => d.target.data.color,
    linkLineWidth: (d: Branch) => d.target.depth === 1 ? 3 : 1.6,
    linkOpacity: 0.6,
  },
  nodeLabels: [
    {
      text: 'name',
      style: {
        textAlign: 'center',
        textBaseline: 'middle',
        fillOpacity: 1,
        dx: (d: Topic) => d.depth === 2 ? offset * x(d) : 0,
        dy: (d: Topic) => d.depth === 2 ? 5 - 20 * y(d) : 5,
        fontSize: (d: Topic) => [17, 14, 13][d.depth],
        fontWeight: 600,
        fill: (d: Topic) => d.depth === 2 ? d.data.color : '#FFF',
        background: true,
        backgroundFill: (d: Topic) => d.depth === 2 ? 'transparent' : d.data.color,
        backgroundPadding: [6, 9],
        backgroundRadius: 16,
      },
    },
  ],
  linkLabels: [],
  tooltip: false,
  animate: false,
});

chart.render();
