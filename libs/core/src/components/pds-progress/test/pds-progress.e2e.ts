import { newE2EPage } from '@stencil/core/testing';
import type { Protocol } from 'puppeteer';
import { expectStylingSurvivesStrip } from '../../../utils/test/host-strip';
import { formatViolations, runAxe } from '../../../utils/test/axe';

describe('pds-progress', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-progress></pds-progress>');

    const element = await page.find('pds-progress');
    expect(element).toHaveClass('hydrated');
  });

  it('renders with a custom percent values', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-progress percent="25"></pds-progress>');

    const element = await page.find('pds-progress >>> progress');
    expect(element.getAttribute('value')).toBe('25');
  });

  it('updates the percent value properly', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-progress percent="50"></pds-progress>`);

    const element = await page.find('pds-progress');
    expect(await element.getProperty('percent')).toBe(50);

    element.setProperty('percent', 75);
    await page.waitForChanges();

    expect(await element.getProperty('percent')).toBe(75);
  });

  it('renders with a custom label', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-progress label="custom label test"></pds-progress>');

    const element = await page.find('pds-progress >>> label');
    expect(element.textContent).toBe('custom label test');
  });

  it('renders with visible percent text', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-progress show-percent="true" percent="23"></pds-progress>');

    const element = await page.find('pds-progress >>> .pds-progress__percentage');
    expect(element.textContent).toBe('23%');
  });
});

describe('pds-progress animated', () => {
  const descendants = (node: Protocol.DOM.Node): Protocol.DOM.Node[] => [
    node,
    ...[...(node.children ?? []), ...(node.shadowRoots ?? [])].flatMap(descendants),
  ];

  // getComputedStyle and getAnimations() can't see <progress>'s ::-webkit-progress-bar, so CDP measures it.
  const loadBar = async (attributes: string, { animated = true, reduce = false, finish = false } = {}) => {
    const page = await newE2EPage();
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: reduce ? 'reduce' : 'no-preference' }]);
    const cdp = await page.createCDPSession();
    await page.setContent(
      `<pds-progress component-id="animated" label="Uploading" percent="50"${animated ? ' animated' : ''} ${attributes}></pds-progress>`,
    );
    if (finish) {
      await cdp.send('Animation.enable');
      await cdp.send('Animation.setPlaybackRate', { playbackRate: 1000 });
      await page.waitForFunction(() => {
        const animations = document.querySelector('pds-progress')!.shadowRoot!.getAnimations();
        return animations.length > 0 && animations.every((animation) => animation.playState === 'finished');
      }, { timeout: 3000 });
    } else {
      // The track is a percentage of the bar, so holding the bar's own animation at its first frame holds both.
      await page.$eval('pds-progress', (host) =>
        host.shadowRoot!.getAnimations().forEach((animation) => {
          animation.pause();
          animation.currentTime = 0;
        }),
      );
    }

    const animation = await page.$eval('pds-progress', (host) => {
      const computed = getComputedStyle(host.shadowRoot!.querySelector('progress')!);
      return `${computed.animationName} ${computed.animationDuration} ${computed.animationTimingFunction} ${computed.animationFillMode}`;
    });
    const nodes = descendants((await cdp.send('DOM.getDocument', { depth: -1, pierce: true })).root);
    const widthOf = async (node: Protocol.DOM.Node) => (await cdp.send('DOM.getBoxModel', { nodeId: node.nodeId })).model.width;
    const bar = nodes.find((node) => node.nodeName === 'PROGRESS')!;
    const track = nodes.find((node) => node.attributes?.includes('-webkit-progress-bar'));
    if (!track) throw new Error('<progress> has no ::-webkit-progress-bar node to measure');
    return { animation, widths: { bar: await widthOf(bar), track: await widthOf(track) } };
  };

  it('grows the bar from 0 over 3s with no reduced-motion preference', async () => {
    const { animation, widths } = await loadBar('');

    expect(animation).toBe('progressBar 3s ease forwards');
    expect(widths).toEqual({ bar: 0, track: 0 });
  });

  const sizes = [
    ['the default width', ''],
    ['a percentage --sizing-progress-bar-width', 'style="--sizing-progress-bar-width: 50%"'],
    ['a px --sizing-progress-bar-width beside the percent text', 'style="--sizing-progress-bar-width: 150px" show-percent'],
  ];

  it.each(sizes)('ends the animation where a static bar sits, at %s', async (_, attributes) => {
    const finished = await loadBar(attributes, { finish: true });
    const still = await loadBar(attributes, { animated: false });

    expect(finished.widths.track).toBeGreaterThan(0);
    expect(finished.widths).toEqual(still.widths);
  });

  it.each(sizes)('shows the bar at once where the animation ends under prefers-reduced-motion, at %s', async (_, attributes) => {
    const finished = await loadBar(attributes, { finish: true });
    const reduced = await loadBar(attributes, { reduce: true });

    expect(finished.widths.track).toBeGreaterThan(0);
    expect(reduced.widths).toEqual(finished.widths);
  });
});

describe('pds-progress accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-progress component-id="upload" label="Upload progress" percent="25"></pds-progress>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

// A DOM morph makes the host match the server's HTML, which has none of the classes and styles
// pds-progress wrote, including the ones its CSS selects on.
describe('pds-progress after its host classes and styles are stripped', () => {
  it('keeps its styling', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-progress class="consumer" component-id="progress" label="Progress" percent="50" animated></pds-progress>');

    await expectStylingSurvivesStrip(page, 'pds-progress');
  });
});
