const FULL_CIRCLE_EPSILON = 1e-6;

interface Point {
  x: number;
  y: number;
}

interface SectorCoordinate {
  isTransposed?: boolean;
  convertDim(percent: number, dim: 'x' | 'y'): number;
  getCenter(): Point;
}

function polarToCartesian(centerX: number, centerY: number, radius: number, angle: number): Point {
  return {
    x: centerX + radius * Math.cos(angle),
    y: centerY + radius * Math.sin(angle),
  };
}

/**
 * 生成扇形 path，兼容差值极大时角度无限接近 2π 的场景
 */
export function getSectorPath(
  centerX: number,
  centerY: number,
  radius: number,
  startAngle: number,
  endAngle: number,
  innerRadius = 0
): any[] {
  const angleDiff = endAngle - startAngle;
  const start = polarToCartesian(centerX, centerY, radius, startAngle);
  const end = polarToCartesian(centerX, centerY, radius, endAngle);
  const innerStart = polarToCartesian(centerX, centerY, innerRadius, startAngle);
  const innerEnd = polarToCartesian(centerX, centerY, innerRadius, endAngle);

  if (Math.abs(angleDiff - Math.PI * 2) < FULL_CIRCLE_EPSILON) {
    // 整个圆拆成两个圆弧绘制，避免起止点几乎重合导致弧线退化为空白
    const middlePoint = polarToCartesian(centerX, centerY, radius, startAngle + Math.PI);
    const innerMiddlePoint = polarToCartesian(centerX, centerY, innerRadius, startAngle + Math.PI);
    const path = [
      ['M', start.x, start.y],
      ['A', radius, radius, 0, 1, 1, middlePoint.x, middlePoint.y],
      ['A', radius, radius, 0, 1, 1, start.x, start.y],
      ['M', innerStart.x, innerStart.y],
    ];
    if (innerRadius) {
      path.push(['A', innerRadius, innerRadius, 0, 1, 0, innerMiddlePoint.x, innerMiddlePoint.y]);
      path.push(['A', innerRadius, innerRadius, 0, 1, 0, innerStart.x, innerStart.y]);
    }
    path.push(['M', start.x, start.y]);
    path.push(['Z']);
    return path;
  }

  const arcSweep = angleDiff <= Math.PI ? 0 : 1;
  const path = [
    ['M', start.x, start.y],
    ['A', radius, radius, 0, arcSweep, 1, end.x, end.y],
    ['L', innerEnd.x, innerEnd.y],
  ];
  if (innerRadius) {
    path.push(['A', innerRadius, innerRadius, 0, arcSweep, 0, innerStart.x, innerStart.y]);
  }
  path.push(['L', start.x, start.y]);
  path.push(['Z']);
  return path;
}

/**
 * 根据归一化后的图形顶点和坐标系，计算扇形 path
 * 仅当扇形接近整圆时返回特殊 path，常规扇区返回 null，由调用方沿用 G2 默认 shape 的 path
 */
export function getSectorPathFromPoints(points: Point[], coordinate: SectorCoordinate): any[] | null {
  if (!points || !points.length) {
    return null;
  }

  let minX = points[0].x;
  let maxX = points[0].x;
  let minY = points[0].y;
  let maxY = points[0].y;
  points.forEach((point) => {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  });

  const isTransposed = coordinate.isTransposed;
  const angleMin = isTransposed ? minY : minX;
  const angleMax = isTransposed ? maxY : maxX;
  const radiusMin = isTransposed ? minX : minY;
  const radiusMax = isTransposed ? maxX : maxY;

  const angleA = coordinate.convertDim(angleMin, 'x');
  const angleB = coordinate.convertDim(angleMax, 'x');
  const radiusA = coordinate.convertDim(radiusMin, 'y');
  const radiusB = coordinate.convertDim(radiusMax, 'y');

  const startAngle = Math.min(angleA, angleB);
  const endAngle = Math.max(angleA, angleB);
  if (Math.abs(endAngle - startAngle - Math.PI * 2) >= FULL_CIRCLE_EPSILON) {
    return null;
  }
  const rawInnerRadius = Math.max(0, Math.min(radiusA, radiusB));
  // 小于 1px 的内圆在图像上无法识别，与 G2 极坐标路径转换保持一致
  const innerRadius = rawInnerRadius < 0.5 ? 0 : rawInnerRadius;
  const outerRadius = Math.max(0, Math.max(radiusA, radiusB));
  const center = coordinate.getCenter();

  return getSectorPath(center.x, center.y, outerRadius, startAngle, endAngle, innerRadius);
}
