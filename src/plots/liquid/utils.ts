const CAT_VALUE = 'liquid';

/**
 * 获取水波图数据
 */
export function getLiquidData(percent: number) {
  return [{ percent, type: CAT_VALUE }];
}

/** 比例为 0 时不绘制水波，避免波峰露出。 */
export function shouldDrawWave(percent: number): boolean {
  return percent > 0;
}
