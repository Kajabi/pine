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
  const animatedProgress = (style: string) =>
    `<pds-progress component-id="animated" label="Uploading" percent="50" animated style="${style}"></pds-progress>`;

  const descendants = (node: Protocol.DOM.Node): Protocol.DOM.Node[] => [
    node,
    ...[...(node.children ?? []), ...(node.shadowRoots ?? [])].flatMap(descendants),
  ];

  const pseudoOf = ({ attributes = [] }: Protocol.DOM.Node) => {
    const index = attributes.indexOf('pseudo');
    return index % 2 === 0 ? attributes[index + 1] : undefined;
  };

  // CDP reaches the track the fill draws in, <progress>'s ::-webkit-progress-bar, which getAnimations()
  // leaves out. A playbackRate of 0 holds any running animation at its first frame.
  const loadBar = async (style: string, { reduce = false, playbackRate = 0 } = {}) => {
    const page = await newE2EPage();
    if (reduce) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    const cdp = await page.createCDPSession();
    await cdp.send('Animation.enable');
    await cdp.send('Animation.setPlaybackRate', { playbackRate });
    await page.setContent(animatedProgress(style));
    if (playbackRate > 0) {
      await page.waitForFunction(() =>
        document.querySelector('pds-progress')!.shadowRoot!.getAnimations().every((animation) => animation.playState === 'finished'),
      );
    }

    const animation = await page.$eval('pds-progress', (host) => {
      const style = getComputedStyle(host.shadowRoot!.querySelector('progress')!);
      return `${style.animationName} ${style.animationDuration} ${style.animationTimingFunction} ${style.animationFillMode}`;
    });
    const nodes = descendants((await cdp.send('DOM.getDocument', { depth: -1, pierce: true })).root);
    const widthOf = async (node: Protocol.DOM.Node) => (await cdp.send('DOM.getBoxModel', { nodeId: node.nodeId })).model.width;
    const progress = nodes.find((node) => node.nodeName === 'PROGRESS')!;
    const track = nodes.find((node) => pseudoOf(node) === '-webkit-progress-bar')!;
    return { animation, width: await widthOf(progress), trackWidth: await widthOf(track) };
  };

  it('grows the bar and its track from 0 over 3s with no reduced-motion preference', async () => {
    const bar = await loadBar('');

    expect(bar.animation).toBe('progressBar 3s ease forwards');
    expect({ width: bar.width, trackWidth: bar.trackWidth }).toEqual({ width: 0, trackWidth: 0 });
  });

  it.each([
    ['the default width', ''],
    ['a custom --sizing-progress-bar-width', '--sizing-progress-bar-width: 50%'],
  ])('shows the bar at once where the animation ends under prefers-reduced-motion, at %s', async (_, style) => {
    const finished = await loadBar(style, { playbackRate: 1000 });
    const bar = await loadBar(style, { reduce: true });

    expect(finished.trackWidth).toBeGreaterThan(0);
    expect({ width: bar.width, trackWidth: bar.trackWidth }).toEqual({ width: finished.width, trackWidth: finished.trackWidth });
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
