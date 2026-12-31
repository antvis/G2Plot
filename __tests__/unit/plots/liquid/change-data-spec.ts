import { Liquid } from '../../../../src';
import { createDiv } from '../../../utils/dom';

describe('liquid changeData', () => {
  it('从 0 更新时绘制水波，归零后移除水波', () => {
    const liquid = new Liquid(createDiv(), {
      width: 300,
      height: 300,
      autoFit: false,
      percent: 0,
      wave: { count: 2 },
    });

    liquid.render();
    const waves = () => liquid.chart.middleGroup.findAllByName('waterwave-path');
    expect(waves()).toHaveLength(0);

    liquid.changeData(0.25);
    expect(waves()).toHaveLength(2);
    const wave = waves()[0];
    const level = wave.attr('path')[0][2];
    liquid.changeData(0.75);
    expect(waves()).toHaveLength(2);
    expect(waves()[0]).toBe(wave);
    expect(waves()[0].attr('path')[0][2]).toBeLessThan(level);

    liquid.changeData(0);
    expect(waves()).toHaveLength(0);
    expect(liquid.chart.middleGroup.findAllByName('wrap')).toHaveLength(1);

    liquid.changeData(0.5);
    expect(waves()).toHaveLength(2);
    liquid.destroy();
  });

  it('将初始非零的水波图清空时保留背景和轮廓', () => {
    const liquid = new Liquid(createDiv(), {
      width: 300,
      height: 300,
      autoFit: false,
      percent: 0.5,
      shapeStyle: { fill: '#eee' },
      animation: false,
    });

    liquid.render();
    const changes = [];
    liquid.on('beforechangedata', () => changes.push(liquid.options.percent));
    liquid.on('afterchangedata', () => changes.push(liquid.options.percent));
    expect(liquid.chart.middleGroup.findAllByName('waves')).toHaveLength(1);
    liquid.changeData(0);
    expect(changes).toEqual([0.5, 0]);
    expect(liquid.chart.middleGroup.findAllByName('waves')).toHaveLength(0);
    expect(liquid.chart.middleGroup.findAllByName('shape')).toHaveLength(1);
    expect(liquid.chart.middleGroup.findAllByName('wrap')).toHaveLength(1);
    liquid.destroy();
  });
});
