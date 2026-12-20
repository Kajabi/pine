import { newE2EPage } from '@stencil/core/testing';
import { expectStylingSurvivesStrip } from '../../../utils/test/host-strip';
import { formatViolations, runAxe } from '../../../utils/test/axe';

describe('pds-loader', () => {
  it('is not visible when isLoading prop is false', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader is-loading="false"></pds-loader>');

    const element = await page.find('pds-loader');
    expect(element).toHaveClass('pds-loader--hidden');
  });

  it('exposes loader-svg part for color customization', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <style>
        .custom-color::part(loader-svg) {
          color: rgb(0, 255, 255) !important;
        }
      </style>
      <pds-loader class="custom-color" variant="spinner" is-loading="true"></pds-loader>
    `);

    const loader = await page.find('pds-loader');
    expect(loader).toHaveClass('hydrated');

    await page.waitForChanges();

    // Test that the SVG part is accessible and can be styled
    const svgColor = await page.evaluate(() => {
      const loader = document.querySelector('pds-loader');
      const svg = loader?.shadowRoot?.querySelector('svg[part="loader-svg"]');
      return svg ? window.getComputedStyle(svg).color : null;
    });

    expect(svgColor).toBe('rgb(0, 255, 255)');
  });

  it('only exposes loader-svg part for spinner variant', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-loader variant="spinner" is-loading="true"></pds-loader>
      <pds-loader variant="typing" is-loading="true"></pds-loader>
    `);

    await page.waitForChanges();

    const hasSpinnerPart = await page.evaluate(() => {
      const spinnerLoader = document.querySelectorAll('pds-loader')[0];
      const svg = spinnerLoader?.shadowRoot?.querySelector('svg[part="loader-svg"]');
      return !!svg;
    });

    const hasTypingPart = await page.evaluate(() => {
      const typingLoader = document.querySelectorAll('pds-loader')[1];
      const svg = typingLoader?.shadowRoot?.querySelector('svg[part="loader-svg"]');
      return !!svg;
    });

    expect(hasSpinnerPart).toBe(true);
    expect(hasTypingPart).toBe(false);
  });

  it('loader-svg part can be styled with different colors', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <style>
        .red-loader::part(loader-svg) {
          color: rgb(255, 0, 0) !important;
        }
        .blue-loader::part(loader-svg) {
          color: rgb(0, 0, 255) !important;
        }
        .green-loader::part(loader-svg) {
          color: rgb(0, 128, 0) !important;
        }
      </style>
      <pds-loader class="red-loader" variant="spinner" is-loading="true"></pds-loader>
      <pds-loader class="blue-loader" variant="spinner" is-loading="true"></pds-loader>
      <pds-loader class="green-loader" variant="spinner" is-loading="true"></pds-loader>
    `);

    await page.waitForChanges();

    const colors = await page.evaluate(() => {
      const loaders = document.querySelectorAll('pds-loader');
      const colors: (string | null)[] = [];

      loaders.forEach((loader) => {
        const svg = loader.shadowRoot?.querySelector('svg[part="loader-svg"]');
        colors.push(svg ? window.getComputedStyle(svg).color : null);
      });

      return colors;
    });

    expect(colors[0]).toBe('rgb(255, 0, 0)'); // red
    expect(colors[1]).toBe('rgb(0, 0, 255)'); // blue
    expect(colors[2]).toBe('rgb(0, 128, 0)'); // green
  });

  it('turns once every 0.8s', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader></pds-loader>');

    const duration = await page.$eval('pds-loader', (el) => getComputedStyle(el.shadowRoot!.querySelector('svg')!).animationDuration);

    expect(duration).toBe('0.8s');
  });

  it('slows to one turn every 2s under reduced motion', async () => {
    const page = await newE2EPage();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.setContent('<pds-loader></pds-loader>');

    const duration = await page.$eval('pds-loader', (el) => getComputedStyle(el.shadowRoot!.querySelector('svg')!).animationDuration);

    expect(duration).toBe('2s');
  });

  it('draws the track in the loader color at 25% by default', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader style="--loader-color: rgb(255, 0, 0)"></pds-loader>');

    const track = await page.$eval('pds-loader', (el) => getComputedStyle(el.shadowRoot!.querySelector('.pds-loader__track')!).stroke);

    expect(track).toBe('color(srgb 1 0 0 / 0.25)');
  });

  it('draws a round-capped arc in the loader color over a track', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader style="--loader-color: rgb(255, 0, 0); --loader-track-color: rgb(0, 0, 255)"></pds-loader>');

    const strokes = await page.$eval('pds-loader', (el) => {
      const read = (selector: string) => {
        const style = getComputedStyle(el.shadowRoot!.querySelector(selector)!);
        return { stroke: style.stroke, linecap: style.strokeLinecap };
      };
      return { track: read('.pds-loader__track').stroke, indicator: read('.pds-loader__indicator') };
    });

    expect(strokes).toEqual({ track: 'rgb(0, 0, 255)', indicator: { stroke: 'rgb(255, 0, 0)', linecap: 'round' } });
  });

  // A tenth of the size, capped at 4px so large loaders don't turn into a thick ring.
  it.each([
    ['xs', '2.4px'],
    ['md', '4px'],
    ['100px', '4px'],
  ])('draws size "%s" with a %s stroke', async (size, expected) => {
    const page = await newE2EPage();
    await page.setContent(`<pds-loader size="${size}"></pds-loader>`);

    const widths = await page.$eval('pds-loader', (el) =>
      ['.pds-loader__track', '.pds-loader__indicator'].map((s) => getComputedStyle(el.shadowRoot!.querySelector(s)!).strokeWidth)
    );

    expect(widths).toEqual([expected, expected]);
  });

  // The dash is in screen pixels, so it has to scale with the size to stay a quarter turn.
  it.each(['xs', 'md', '100px'])('draws a quarter-turn arc at size "%s"', async (size) => {
    const page = await newE2EPage();
    await page.setContent(`<pds-loader size="${size}"></pds-loader>`);

    const share = await page.$eval('pds-loader', (el) => {
      const svg = el.shadowRoot!.querySelector('svg')!;
      const [dash, gap] = getComputedStyle(el.shadowRoot!.querySelector('.pds-loader__indicator')!)
        .strokeDasharray.split(/[\s,]+/)
        .map(parseFloat);
      const circumference = 0.9 * Math.PI * parseFloat(getComputedStyle(svg).width);
      return { dash: dash / circumference, total: (dash + gap) / circumference };
    });

    expect(share.dash).toBeCloseTo(0.25, 2);
    expect(share.total).toBeCloseTo(1, 2);
  });

  // A percentage size resolves against the loader's container, and the stroke and arc follow the rendered size.
  it('keeps the stroke and the quarter-turn arc at a percentage size', async () => {
    const page = await newE2EPage();
    await page.setContent('<div style="width: 40px"><pds-loader size="50%"></pds-loader></div>');

    const geometry = await page.$eval('pds-loader', (el) => {
      const width = parseFloat(getComputedStyle(el.shadowRoot!.querySelector('svg')!).width);
      const indicator = getComputedStyle(el.shadowRoot!.querySelector('.pds-loader__indicator')!);
      const [dash, gap] = indicator.strokeDasharray.split(/[\s,]+/).map(parseFloat);
      const circumference = 0.9 * Math.PI * width;
      return { width, stroke: indicator.strokeWidth, dash: dash / circumference, total: (dash + gap) / circumference };
    });

    expect(geometry.width).toBe(20);
    expect(geometry.stroke).toBe('2px');
    expect(geometry.dash).toBeCloseTo(0.25, 2);
    expect(geometry.total).toBeCloseTo(1, 2);
  });

  it('restores the default size when the size attribute is removed', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader size="xs"></pds-loader>');
    const element = await page.find('pds-loader');

    element.removeAttribute('size');
    await page.waitForChanges();

    expect(element).toEqualAttribute('size', 'md');
  });

  it('takes a new size after the default size attribute is removed', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader></pds-loader>');
    const element = await page.find('pds-loader');

    // The attribute holds Pine's reflected default, the case a DOM morph hits.
    element.removeAttribute('size');
    await page.waitForChanges();

    expect(element).toEqualAttribute('size', 'md');

    element.setProperty('size', 'xs');
    await page.waitForChanges();

    expect(await element.getProperty('size')).toBe('xs');
    expect(element).toEqualAttribute('size', 'xs');
  });

  it('resets a size set to null, and takes the next value', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader size="xs"></pds-loader>');
    const element = await page.find('pds-loader');

    element.setProperty('size', null);
    await page.waitForChanges();

    expect(await element.getProperty('size')).toBe('md');
    expect(element).toEqualAttribute('size', 'md');

    element.setProperty('size', 'lg');
    await page.waitForChanges();

    expect(await element.getProperty('size')).toBe('lg');
  });
});

describe('pds-loader with an unknown size', () => {
  // Passed straight to the SVG, an unknown name was an invalid length and the spinner collapsed to nothing.
  it('still renders a visible spinner, at md', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader size="small"></pds-loader>');
    await page.waitForChanges();

    const box = await page.$eval('pds-loader', el => {
      const svg = el.shadowRoot!.querySelector('svg')!;
      const style = getComputedStyle(svg);
      return { width: style.width, height: style.height };
    });

    expect(box).toEqual({ width: '48px', height: '48px' });
  });

  it.each([
    ['+24px', '24px'],
    ['1e1px', '10px'],
    ['24bananas', '48px'],
  ])('renders size "%s" at %s', async (size, expected) => {
    const page = await newE2EPage();
    await page.setContent(`<pds-loader size="${size}"></pds-loader>`);
    await page.waitForChanges();

    const width = await page.$eval('pds-loader', el => getComputedStyle(el.shadowRoot!.querySelector('svg')!).width);

    expect(width).toBe(expected);
  });

  // The browser's CSS.supports decides here, so a valid CSS function of custom properties is kept as given.
  it('keeps a calc() of custom properties', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<pds-loader size="calc(var(--pine-dimension-md) + var(--pine-dimension-xs))" style="--pine-dimension-md: 24px; --pine-dimension-xs: 8px"></pds-loader>'
    );
    await page.waitForChanges();

    const width = await page.$eval('pds-loader', el => getComputedStyle(el.shadowRoot!.querySelector('svg')!).width);

    expect(width).toBe('32px');
  });
});

describe('pds-loader accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader is-loading="true"></pds-loader>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

// A DOM morph makes the host match the server's HTML, which has none of the classes and styles
// pds-loader wrote, including the ones its CSS selects on.
describe('pds-loader after its host classes and styles are stripped', () => {
  it('keeps its styling', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader class="consumer" is-loading="false"></pds-loader>');

    await expectStylingSurvivesStrip(page, 'pds-loader', { removeAttributes: ['aria-hidden', 'aria-busy', 'aria-live'] });
  });

  it('keeps aria-busy while loading', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-loader class="consumer" is-loading="true"></pds-loader>');
    expect(await page.find('pds-loader')).toEqualAttribute('aria-busy', 'true');

    await expectStylingSurvivesStrip(page, 'pds-loader', { removeAttributes: ['aria-hidden', 'aria-busy', 'aria-live'] });
  });
});
