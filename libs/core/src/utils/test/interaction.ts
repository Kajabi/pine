/* istanbul ignore file -- page.evaluate runs in the browser; coverage globals are unavailable there */
import { E2EPage, newE2EPage } from '@stencil/core/testing';

/**
 * Assertions for the shared interaction rule in
 * `global/styles/utils/interaction.scss`: hover eases color, background and
 * border, hover only applies on hover-capable devices, and press shows the
 * hover style at once, on every device.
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

async function centerOf(page: E2EPage, target: Target): Promise<{ x: number; y: number }> {
  const argsJson = JSON.stringify(target);
  return page.evaluate(`
    (() => {
      const args = ${argsJson};
      const host = document.querySelector(args.hostTag);
      const root = host.shadowRoot || host;
      const target = args.innerSelector ? root.querySelector(args.innerSelector) : host;
      const rect = target.getBoundingClientRect();
      return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
    })()
  `) as Promise<{ x: number; y: number }>;
}

/**
 * Asserts that pressing the target shows its hover style at once, even on a
 * device that can't hover. It reads the hover value of `property` on a
 * hover-capable page, then emulates a touch screen, where hover styles don't
 * apply, and presses the target there: while the pointer is down the property
 * equals the hover value and the transition duration is 0s.
 */
export async function expectPressShowsHover(
  html: string,
  hostTag: string,
  innerSelector: string | null,
  property: string,
): Promise<void> {
  const target = { hostTag, innerSelector };

  const hoverPage = await newE2EPage();
  // Reduced motion, so the hover value is read at its end state rather than mid-transition.
  await hoverPage.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
  await hoverPage.setContent(html);
  await ensureHoverStyles(hoverPage);
  const hoverCenter = await centerOf(hoverPage, target);
  await hoverPage.mouse.move(hoverCenter.x, hoverCenter.y);
  const hovered = (await readStyle(hoverPage, target, null, [property]))[property];

  const page = await newE2EPage();
  expect(await emulateNoHover(page)).toBe(true);
  await page.setContent(html);
  const center = await centerOf(page, target);
  await page.mouse.move(center.x, center.y);
  const rest = (await readStyle(page, target, null, [property]))[property];
  await page.mouse.down();
  const pressed = await readStyle(page, target, null, [property, 'transition-duration']);
  await page.mouse.up();

  expect(rest).not.toBe(hovered);
  expect(pressed[property]).toBe(hovered);
  expect(pressed['transition-duration'].split(',').every((part) => parseFloat(part) === 0)).toBe(true);
}

/** The media query `pds-hover-press` wraps hover styles in. */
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
