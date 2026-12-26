import { IGroup } from '@antv/g-base';
import { registerShape, Types } from '@antv/g2';
import { getSectorPathFromPoints } from '../../utils/sector';

function getStyleAttrs(cfg: Types.ShapeInfo) {
  const style = cfg.style || {};
  const attrs = { ...(cfg.defaultStyle || {}), ...style };
  if (cfg.color && !style.fill) {
    attrs.fill = cfg.color;
  }
  return attrs;
}

registerShape('interval', 'rose', {
  draw(cfg: Types.ShapeInfo, container: IGroup) {
    if (!cfg.points || !cfg.points.length) {
      return;
    }
    const path = getSectorPathFromPoints(cfg.points as any, this.coordinate as any);
    return container.addShape('path', {
      attrs: { ...getStyleAttrs(cfg), path },
      name: 'interval',
    });
  },
});
