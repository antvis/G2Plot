import { IGroup } from '@antv/g-base';
import { getShapeFactory, registerShape, Types } from '@antv/g2';
import { getSectorPathFromPoints } from '../../utils/sector';

function getStyleAttrs(cfg: Types.ShapeInfo) {
  const style = cfg.style || {};
  const attrs = { ...(cfg.defaultStyle || {}), ...style };
  if (cfg.color) {
    if (!style.stroke) {
      attrs.stroke = cfg.color;
    }
    if (!style.fill) {
      attrs.fill = cfg.color;
    }
  }
  return attrs;
}

registerShape('polygon', 'sunburst', {
  draw(cfg: Types.ShapeInfo, container: IGroup) {
    if (!cfg.points || !cfg.points.length) {
      return;
    }
    const path = getSectorPathFromPoints(cfg.points as any, this.coordinate as any);
    if (!path) {
      // 常规扇区沿用 G2 内置 polygon shape
      const polygonShape = getShapeFactory('polygon').getShape('polygon');
      return polygonShape.draw.call(this, cfg, container);
    }
    return container.addShape('path', {
      attrs: { ...getStyleAttrs(cfg), path },
      name: 'polygon',
    });
  },
});
