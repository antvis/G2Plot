import { Pie } from '../../../../src';
import { DEFAULT_OPTIONS } from '../../../../src/plots/pie/contants';
import { POSITIVE_NEGATIVE_DATA } from '../../../data/common';
import { createDiv } from '../../../utils/dom';

describe('pie', () => {
  const data = POSITIVE_NEGATIVE_DATA.filter((o) => o.value > 0).map((d, idx) =>
    idx === 1 ? { ...d, type: 'item1' } : d
  );

  it('angleField with colorField: multiple colors', () => {
    const pie = new Pie(createDiv(), {
      width: 400,
      height: 300,
      data,
      angleField: 'value',
      colorField: 'type',
      color: ['blue', 'red', 'yellow', 'lightgreen', 'lightblue', 'pink'],
      radius: 0.8,
    });

    pie.render();
    expect(pie.type).toBe('pie');
    // @ts-ignore
    expect(pie.getDefaultOptions()).toBe(Pie.getDefaultOptions());

    const geometry = pie.chart.geometries[0];
    const elements = geometry.elements;
    // @ts-ignore
    expect(elements.length).toBe(data.length);
    // 绘图数据
    expect(elements[0].getModel().style?.fill || elements[0].getModel().color).toBe('blue');
    expect(elements[1].getModel().style?.fill || elements[1].getModel().color).toBe('red');
    // @ts-ignore
    expect(geometry.zIndexReversed).toBe(true);

    pie.destroy();
  });

  it('no radius', () => {
    const pie = new Pie(createDiv(), {
      width: 400,
      height: 300,
      data,
      angleField: 'value',
      colorField: 'type',
    });

    pie.render();

    const coordinate = pie.chart.getCoordinate();
    const { radius } = coordinate;
    const polarRadius = coordinate.getRadius();
    expect(radius).toBeUndefined();
    expect(polarRadius).toBeGreaterThan(0);

    pie.destroy();
  });

  it('innerRadius', () => {
    const pie = new Pie(createDiv(), {
      width: 400,
      height: 300,
      data,
      angleField: 'value',
      colorField: 'type',
      color: ['blue', 'red', 'yellow', 'lightgreen', 'lightblue', 'pink'],
      radius: 0.8,
      innerRadius: 0.5,
    });

    pie.render();

    const coordinate = pie.chart.getCoordinate();
    const { innerRadius, radius } = coordinate;
    expect(innerRadius).toBe((radius / 0.8) * 0.5);

    pie.destroy();
  });

  it('pieStyle: custom style of pie', () => {
    const pie = new Pie(createDiv(), {
      width: 400,
      height: 300,
      data,
      angleField: 'value',
      colorField: 'type',
      color: ['blue', 'red', 'yellow', 'lightgreen', 'lightblue', 'pink'],
      radius: 0.8,
      innerRadius: 0.5,
      pieStyle: {
        fill: 'red',
        lineWidth: 3,
        stroke: 'yellow',
      },
    });

    pie.render();

    const geometry = pie.chart.geometries[0];
    const elements = geometry.elements;
    expect(elements[0].getModel().style?.fill).toBe('red');
    expect(elements[1].getModel().style?.fill).toBe('red');
    expect(elements[1].getModel().style?.lineWidth).toBe(3);
    expect(elements[1].getModel().style?.stroke).toBe('yellow');

    pie.destroy();
  });

  it('pieStyle: with callback', () => {
    const pie = new Pie(createDiv(), {
      width: 400,
      height: 300,
      data,
      angleField: 'value',
      colorField: 'type',
      color: ['blue', 'red', 'yellow', 'lightgreen', 'lightblue', 'pink'],
      radius: 0.8,
      innerRadius: 0.5,
      pieStyle: ({ type }) => ({
        fill: type === 'item1' ? 'blue' : 'red',
        lineWidth: 3,
        stroke: 'yellow',
      }),
    });

    pie.render();

    const geometry = pie.chart.geometries[0];
    const elements = geometry.elements;
    expect(elements[0].getModel().style?.fill).toBe('red');
    expect(elements[1].getModel().style?.fill).toBe('blue');
    expect(elements[2].getModel().style?.fill).toBe('red');

    pie.destroy();
  });

  it('pie: annotation animate default to false', () => {
    const pie = new Pie(createDiv(), {
      width: 400,
      height: 300,
      data,
      angleField: 'value',
      colorField: 'type',
    });
    pie.render();
    expect(pie.chart.getTheme().components.annotation.text.animate).toBe(false);

    pie.update({ ...pie.options, theme: { color: 'red' } });
    expect(pie.chart.getTheme().components.annotation.text.animate).toBe(false);

    pie.update({ ...pie.options, theme: { components: { annotation: { text: { animate: true } } } } });
    expect(pie.chart.getTheme().components.annotation.text.animate).toBe(true);

    pie.destroy();
  });

  it('tooltip, enforce shared to false', () => {
    const pie = new Pie(createDiv(), {
      width: 400,
      height: 300,
      data,
      angleField: 'value',
      colorField: 'type',
      tooltip: { shared: true },
    });
    pie.render();
    // @ts-ignore
    expect(pie.options.tooltip.shared).toBe(true);

    // @ts-ignore
    expect(pie.chart.getController('tooltip').getTooltipCfg().shared).toBe(false);

    pie.destroy();
  });

  it('update annotations', () => {
    const plot = new Pie(createDiv(), {
      data,
      angleField: 'value',
      colorField: 'type',
    });

    plot.render();

    expect(plot.chart.getController('annotation').getComponents().length).toBe(0);

    plot.addAnnotations([{ type: 'image', start: ['min', 'median'], end: ['max', 'median'], src: 'xx', id: 'ID' }]);

    const annotations = plot.chart.getController('annotation').getComponents();
    expect(annotations.length).toBe(1);
    expect(annotations.find((co) => co.extra.id === 'ID').component.get('type')).toBe('image');

    plot.addAnnotations([{ type: 'image', start: ['min', 'median'], end: ['max', 'median'], src: 'xx' }]);
    expect(plot.chart.getController('annotation').getComponents().length).toBe(2);

    plot.addAnnotations([{ type: 'image', start: ['min', 'median'], end: ['max', 'median'], src: 'xx', id: 'ID2' }]);
    expect(plot.chart.getController('annotation').getComponents().length).toBe(3);

    plot.removeAnnotations([{ id: 'ID' }]);
    expect(plot.chart.getController('annotation').getComponents().length).toBe(2);

    plot.removeAnnotations([{ id: '' }]);
    expect(plot.chart.getController('annotation').getComponents().length).toBe(2);

    plot.destroy();
  });

  it('render pie when value difference is huge', () => {
    const pie = new Pie(createDiv(), {
      width: 400,
      height: 300,
      data: [
        { type: 'Category1', value: 15623893765821.97 },
        { type: 'Category2', value: 2453.72 },
      ],
      angleField: 'value',
      colorField: 'type',
      radius: 0.8,
      animation: false,
    });

    pie.render();

    const geometry = pie.chart.geometries[0];
    const elements = geometry.elements;
    expect(elements.length).toBe(2);
    // 大扇区应渲染为完整圆形，而不是退化为空白
    expect(elements[0].getBBox().width).toBeGreaterThan(100);
    const path = elements[0].shape.attr('path') as any[];
    expect(path.filter((command) => command[0] === 'A').length).toBeGreaterThanOrEqual(2);

    // 小扇区不可见，但图例仍然保留
    const legendComponent = pie.chart.getController('legend').getComponents()[0].component;
    expect(legendComponent.get('items').length).toBe(2);

    pie.destroy();
  });

  it('pieStyle: lineCap round keeps rounded ends for regular slices', () => {
    const data = [
      { type: 'a', value: 70 },
      { type: 'b', value: 30 },
    ];
    const options = {
      width: 400,
      height: 300,
      data,
      angleField: 'value',
      colorField: 'type',
      radius: 0.8,
      innerRadius: 0.5,
      pieStyle: { lineCap: 'round' as const },
      animation: false,
    };
    const pie = new Pie(createDiv(), options);
    pie.render();
    const piePaths = pie.chart.geometries[0].elements.map((element) => element.shape.attr('path'));
    pie.destroy();

    // 对照 G2 内置 rect shape（原始扇形 path）
    const rectPie = new Pie(createDiv(), { ...options, shape: 'rect' });
    rectPie.render();
    const rectPaths = rectPie.chart.geometries[0].elements.map((element) => element.shape.attr('path'));
    rectPie.destroy();

    expect(piePaths).toEqual(rectPaths);
  });

  it('defaultOptions 保持从 constants 中获取', () => {
    expect(Pie.getDefaultOptions()).toEqual(DEFAULT_OPTIONS);
  });
});
