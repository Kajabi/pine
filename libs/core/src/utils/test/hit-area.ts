/* istanbul ignore file -- page.evaluate runs in the browser; coverage globals are unavailable there */
import type { E2EPage } from '@stencil/core/testing';

export interface HitAreaMeasurement {
  /** The control's drawn size, `[width, height]` in CSS px, rounded. */
  box: [number, number];
  /** The size of the area a pointer hits the control in, `[width, height]` in whole px. */
  target: [number, number];
  /** How far the target reaches from the center pixel, `[left, right, up, down]` in whole px. */
  reach: [number, number, number, number];
  /** The target's edges, `[left, right, top, bottom]` in viewport px, on whole pixels. */
  edges: [number, number, number, number];
  /** The control's center in viewport px, for clicking near or on it. */
  center: [number, number];
  /** The control's drawn box, `[left, top, width, height]` in viewport px, unrounded. */
  rect: [number, number, number, number];
}

/**
 * Asserts a measured target is `size` and centered on the control. Chrome hit-tests a box as the
 * whole pixels it touches, so a target from `start` to `start + size` measures
 * `ceil(start + size) - floor(start)`: 24 on whole pixels, 25 when its edges land between them
 * (a control on a fractional pixel, or a 19px handle in a 24px target, 2.5px in on each side).
 * Centered means the reach on either side of the center pixel differs by at most that pixel.
 */
export function expectTarget(measurement: HitAreaMeasurement, size: [number, number]): void {
  const [left, top, width, height] = measurement.rect;
  const starts = [left - (size[0] - width) / 2, top - (size[1] - height) / 2];
  measurement.target.forEach((measured, axis) => {
    expect(measured).toBe(Math.ceil(starts[axis] + size[axis]) - Math.floor(starts[axis]));
  });
  const [reachLeft, reachRight, reachUp, reachDown] = measurement.reach;
  expect(Math.abs(reachLeft - reachRight)).toBeLessThanOrEqual(1);
  expect(Math.abs(reachUp - reachDown)).toBeLessThanOrEqual(1);
}

/**
 * Measures the pointer target of the first `targetSelector` inside the first `hostSelector`. It
 * walks out from the control's center a pixel at a time with `elementFromPoint`, through shadow
 * roots, and counts the pixels that still land on the control or something inside it, so a
 * `hit-area` ::before (or any other extension) counts and anything covering the control doesn't.
 * Works whether the host renders a shadow root or light DOM; the target must be in that root,
 * not slotted into it. Throws when the target is missing or something covers its center.
 *
 * Waits for web fonts first. They load with `font-display: swap`, so a label measured before its
 * font arrives changes width afterwards and moves the control and its host's edges.
 *
 * Embeds its arguments in a string-evaluated IIFE rather than passing a function to
 * `page.evaluate`, the same workaround `runAxe` uses: under Jest's coverage instrumentation, a
 * function reference is serialized with `cov_*` counter calls that don't exist in the browser.
 */
export async function measureHitArea(
  page: E2EPage,
  hostSelector: string,
  targetSelector: string,
): Promise<HitAreaMeasurement> {
  await page.evaluate('document.fonts.ready.then(() => undefined)');
  const argsJson = JSON.stringify({ hostSelector, targetSelector });
  const measurement = (await page.evaluate(`
    (() => {
      const args = ${argsJson};
      const host = document.querySelector(args.hostSelector);
      if (!host) throw new Error('measureHitArea: no ' + args.hostSelector + ' on the page');
      const target = (host.shadowRoot || host).querySelector(args.targetSelector);
      if (!target) throw new Error('measureHitArea: no ' + args.targetSelector + ' in ' + args.hostSelector);
      target.scrollIntoView({ block: 'center', inline: 'center' });
      const rect = target.getBoundingClientRect();

      const deepest = (x, y) => {
        let el = document.elementFromPoint(x, y);
        while (el && el.shadowRoot) {
          const inner = el.shadowRoot.elementFromPoint(x, y);
          if (!inner || inner === el) break;
          el = inner;
        }
        return el;
      };
      // Up through parents and shadow hosts, so a hit on a pds-icon inside the control counts.
      const isInTarget = (el) => {
        let node = el;
        while (node) {
          if (node === target) return true;
          node = node.parentNode instanceof ShadowRoot ? node.parentNode.host : node.parentNode;
        }
        return false;
      };
      const hits = (x, y) => isInTarget(deepest(x, y));

      // Walk in whole pixels from the center. A control on a fractional pixel can measure 1px over
      // its true target, because Chrome hit-tests it as the whole pixels it touches; see expectTarget.
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const x = Math.floor(cx);
      const y = Math.floor(cy);
      if (!hits(x, y)) throw new Error('measureHitArea: something covers the center of ' + args.targetSelector);
      let start = x;
      while (hits(start - 1, y) && x - start < 100) start -= 1;
      let end = x;
      while (hits(end + 1, y) && end - x < 100) end += 1;
      let top = y;
      while (hits(x, top - 1) && y - top < 100) top -= 1;
      let bottom = y;
      while (hits(x, bottom + 1) && bottom - y < 100) bottom += 1;

      return {
        box: [Math.round(rect.width), Math.round(rect.height)],
        // The last pixel hit sits one short of each far edge.
        target: [end + 1 - start, bottom + 1 - top],
        reach: [x - start, end - x, y - top, bottom - y],
        edges: [start, end + 1, top, bottom + 1],
        center: [cx, cy],
        rect: [rect.left, rect.top, rect.width, rect.height],
      };
    })()
  `)) as HitAreaMeasurement;
  return measurement;
}
