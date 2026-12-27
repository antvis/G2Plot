import { getActionClass, getInteraction } from '@antv/g2';
import InteractionContext from '@antv/g2/lib/interaction/context';
import { deepMix } from '@antv/util';
import { Pie } from '../../../../src';
import { transformStatisticOptions } from '../../../../src/plots/pie/adaptor';
import { PieLegendAction } from '../../../../src/plots/pie/interactions/actions/legend-active';
import { StatisticAction } from '../../../../src/plots/pie/interactions/actions/statistic-active';
import { delay } from '../../../utils/delay';
import { createDiv } from '../../../utils/dom';

describe('register interaction', () => {
  it('创建 "pie-statistic" action', () => {
    const action = getActionClass('pie-statistic');
    expect(action).toBe(StatisticAction);
    expect(action.name).toBe('StatisticAction');
  });

  it('注册 "pie-statistic-active" 交互', () => {
    const statisticInteraction = getInteraction('pie-statistic-active');
    expect(statisticInteraction).toBeDefined();
  });

  const pie = new Pie(createDiv(), {
    width: 400,
    height: 300,
    data: [
      { type: 'item1', value: 10 },
      { type: 'item2', value: 13 },
    ],
    angleField: 'value',
    colorField: 'type',
    radius: 0.8,
    innerRadius: 0.64,
    statistic: {
      title: { formatter: (item) => (item ? item.type : 'Total') },
    },
  });

  pie.render();

  const context = new InteractionContext(pie.chart);
  const action = new StatisticAction(context);

  it('触发 pie-statistic:change', async () => {
    context.event = { type: 'custom', data: { data: { type: 'item3', value: 13 } } };
    const { statistic, annotations } = transformStatisticOptions(pie.options);
    action.change({ statistic, annotations });

    await delay(50);

    const htmlAnnotations = document.querySelectorAll('.g2-html-annotation');
    expect((htmlAnnotations[0] as HTMLElement).innerText).toBe('item3' /** 中心文本指标卡，默认title */);
    expect((htmlAnnotations[1] as HTMLElement).innerText).toBe('13');
  });

  it('触发 pie-statistic:reset', async () => {
    action.reset();

    delay(500);
    const htmlAnnotations = document.querySelectorAll('.g2-html-annotation');
    expect((htmlAnnotations[0] as HTMLElement).innerText).toBe('Total' /** 中心文本指标卡，默认title */);
  });

  afterAll(() => {
    pie.destroy();
  });
});

describe('G2 内置interactions', () => {
  const pie = new Pie(createDiv(), {
    width: 400,
    height: 300,
    data: [
      { type: 'item1', value: 10 },
      { type: 'item2', value: 13 },
    ],
    angleField: 'value',
    colorField: 'type',
    radius: 0.8,
    innerRadius: 0.64,
    statistic: {
      title: { formatter: (item) => (item ? item.type : 'Total') },
    },
    interactions: [{ type: 'pie-statistic-active' }],
  });

  pie.render();
  it('交互: element-single-selected', () => {
    pie.update(
      deepMix({}, pie.options, {
        interactions: [{ type: 'element-single-selected' }],
      })
    );

    expect(pie.chart.interactions['element-single-selected']).toBeDefined();
  });

  it('交互: pie-legend-active', () => {
    pie.update(
      deepMix({}, pie.options, {
        label: { content: '{name}: {percentage}' },
        interactions: [{ type: 'pie-legend-active' }],
      })
    );

    expect(pie.chart.interactions['pie-legend-active']).toBeDefined();
  });

  afterAll(() => {
    pie.destroy();
  });
});

it('pie-legend-active: 同一图例对应多个扇区时，按数据移动标签', async () => {
  const pie = new Pie(createDiv(), {
    width: 400,
    height: 300,
    data: [
      { type: 'Asia', value: 10 },
      { type: 'Asia', value: 20 },
      { type: 'Europe', value: 30 },
    ],
    angleField: 'value',
    colorField: 'type',
    label: { type: 'outer', content: '{value}' },
    animation: false,
    interactions: [{ type: 'pie-legend-active' }],
  });
  pie.render();
  await delay(0);

  const geometry = pie.chart.geometries[0];
  const [first, second, other] = geometry.elements;
  const label = geometry.labelsContainer.getChildren().find((item) => item.get('data').value === 20);
  const legend = pie.chart.getController('legend').getComponents()[0].component;
  const context = new InteractionContext(pie.chart);
  context.event = { target: legend.get('container').findById('-legend-item-Asia-name') };
  const action = new PieLegendAction(context);
  const otherMatrix = other.shape.getMatrix();

  action.active();
  expect(first.shape.getMatrix()).not.toEqual(otherMatrix);
  expect(first.shape.getMatrix()).not.toEqual(second.shape.getMatrix());
  expect(label.getMatrix()).toEqual(second.shape.getMatrix());
  expect(other.shape.getMatrix()).toEqual(otherMatrix);

  action.reset();
  expect(first.shape.getMatrix()).toEqual([1, 0, 0, 0, 1, 0, 0, 0, 1]);
  expect(second.shape.getMatrix()).toEqual(first.shape.getMatrix());
  expect(label.getMatrix()).toEqual(second.shape.getMatrix());
  pie.destroy();
});
