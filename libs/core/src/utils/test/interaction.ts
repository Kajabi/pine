/* istanbul ignore file -- page.evaluate runs in the browser; coverage globals are unavailable there */
import type { E2EPage } from '@stencil/core/testing';

/**
 * Assertions for the shared interaction rule in
 * `global/styles/utils/interaction.scss`: hover eases color, background and
 * border, hover only applies on hover-capable devices, and press shows an
 * instant tint layer.
 *
 * Like `reduced-motion.ts`, the browser-side code is a string-evaluated IIFE
 * rather than a function passed to `page.$eval`, so Jest's coverage
 * instrumentation can't inject `cov_*` counters the browser doesn't have.
 */

interface Target {
  /** Custom element tag; its shadow root is searched when it has one. */
  hostTag: string;
  /** Element inside `hostTag`, or `null` to read the host itself. */
  innerSelector: string | null;
}

async function readStyle(
  page: E2EPage,
  { hostTag, innerSelector }: Target,
  pseudoElement: string | null,
  properties: string[],
): Promise<Record<string, string>> {
  const argsJson = JSON.stringify({ hostTag, innerSelector, pseudoElement, properties });
  return page.evaluate(`
    (() => {
      const args = ${argsJson};
      const host = document.querySelector(args.hostTag);
      const root = host.shadowRoot || host;
      const target = args.innerSelector ? root.querySelector(args.innerSelector) : host;
      const style = getComputedStyle(target, args.pseudoElement);
      return Object.fromEntries(args.properties.map((property) => [property, style.getPropertyValue(property)]));
    })()
  `) as Promise<Record<string, string>>;
}

/**
 * Asserts that the target eases `color`, `background-color` and
 * `border-color` over `--pine-motion-duration-fast` (120ms) on
 * `--pine-motion-easing-out`.
 */
export async function expectHoverTransition(page: E2EPage, hostTag: string, innerSelector: string | null = null): Promise<void> {
  const target = { hostTag, innerSelector };
  const style = await readStyle(page, target, null, ['transition-property', 'transition-duration', 'transition-timing-function']);
  const properties = style['transition-property'].split(',').map((part) => part.trim());

  expect(properties).toEqual(expect.arrayContaining(['color', 'background-color', 'border-color']));
  // Chrome lists one duration when every property shares it; either way each must be the token value.
  expect(style['transition-duration'].split(',').every((part) => part.trim() === '0.12s')).toBe(true);
  expect(style['transition-timing-function']).toContain('cubic-bezier(0.23, 1, 0.32, 1)');
}

/**
 * Asserts that pressing the target shows the tint layer at once: its
 * `::before` (or `::after`, for a control whose `::before` is a hit area) is
 * transparent at rest, turns opaque to 0.08 (or `expected.opacity`) while the
 * pointer is down, has no transition, and clears on release. Pass
 * `expected.color` to check the layer's color too.
 */
export async function expectPressTint(
  page: E2EPage,
  hostTag: string,
  innerSelector: string | null = null,
  pseudo: 'before' | 'after' = 'before',
  expected: { opacity?: string; color?: string } = {},
): Promise<void> {
  const target = { hostTag, innerSelector };
  const pseudoElement = `::${pseudo}`;

  const rest = await readStyle(page, target, pseudoElement, ['opacity', 'transition-duration', 'content', 'background-color']);
  if (expected.color) expect(rest['background-color']).toBe(expected.color);
  expect(rest['content']).not.toBe('none');
  expect(rest['opacity']).toBe('0');
  // `transition: none` computes to a zero duration; any non-zero value would fade the tint.
  expect(rest['transition-duration'].split(',').every((part) => parseFloat(part) === 0)).toBe(true);

  const argsJson = JSON.stringify(target);
  const box = (await page.evaluate(`
    (() => {
      const args = ${argsJson};
      const host = document.querySelector(args.hostTag);
      const root = host.shadowRoot || host;
      const target = args.innerSelector ? root.querySelector(args.innerSelector) : host;
      const rect = target.getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    })()
  `)) as { x: number; y: number };

  await page.mouse.move(box.x, box.y);
  await page.mouse.down();
  const pressed = await readStyle(page, target, pseudoElement, ['opacity']);
  await page.mouse.up();
  const released = await readStyle(page, target, pseudoElement, ['opacity']);

  expect(pressed['opacity']).toBe(expected.opacity ?? '0.08');
  expect(released['opacity']).toBe('0');
}

/**
 * Asserts that the target has no press layer: its `::before` doesn't render.
 */
export async function expectNoPressTint(page: E2EPage, hostTag: string, innerSelector: string | null = null): Promise<void> {
  const style = await readStyle(page, { hostTag, innerSelector }, '::before', ['content']);
  expect(style['content']).toBe('none');
}

/** The media query `pds-hover-gate` wraps hover styles in. */
const HOVER_GATE = '(hover: hover) and (pointer: fine)';

/**
 * Emulates a touch screen, whose primary pointer can't hover, so
 * `@media (hover: hover) and (pointer: fine)` stops matching. Puppeteer's `emulateMediaFeatures`
 * doesn't accept `hover`, and Chrome ignores a `hover` entry in
 * `Emulation.setEmulatedMedia`, so this turns on touch emulation through the
 * DevTools protocol instead. Returns whether the hover gate stopped matching.
 */
export async function emulateNoHover(page: E2EPage): Promise<boolean> {
  const session = await page.createCDPSession();
  await session.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
  await page.waitForChanges();
  return page.evaluate(`!window.matchMedia('${HOVER_GATE}').matches`) as Promise<boolean>;
}

/**
 * Makes the hover gate's `@media (hover: hover) and (pointer: fine)` rules
 * apply on a host whose headless Chrome reports no fine, hover-capable pointer, as Linux CI runners do, so a test can check
 * a hover style there. Chrome offers no way to emulate a hover-capable pointer,
 * so this rewrites the media of every hover-gated rule on the page, including
 * the stylesheets in shadow roots, to `all`. Where the gate already matches it
 * changes nothing. Call it after the components render.
 */
export async function ensureHoverStyles(page: E2EPage): Promise<void> {
  await page.evaluate(`(() => {
    if (window.matchMedia('${HOVER_GATE}').matches) return;
    const visit = (rules) => {
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSMediaRule && rule.media.mediaText.includes('hover: hover')) {
          rule.media.mediaText = 'all';
        }
        if (rule.cssRules) visit(rule.cssRules);
      }
    };
    const sheetsOf = (root) => [...Array.from(root.styleSheets || []), ...(root.adoptedStyleSheets || [])];
    const walk = (root) => {
      for (const sheet of sheetsOf(root)) visit(sheet.cssRules);
      for (const el of Array.from(root.querySelectorAll('*'))) {
        if (el.shadowRoot) walk(el.shadowRoot);
      }
    };
    walk(document);
  })()`);
  await page.waitForChanges();
}
