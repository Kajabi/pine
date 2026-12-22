import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../utils/test/axe';
import { emulateNoHover, ensureHoverStyles, expectHoverTransition, expectPressShowsHover } from '../../../utils/test/interaction';
import { expectRespectsReducedMotion } from '../../../utils/test/reduced-motion';

describe('pds-accordion', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-accordion></pds-accordion>');

    const element = await page.find('pds-accordion');
    expect(element).toHaveClass('hydrated');
  });

  it('renders with open attribute when prop is set', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-accordion open></pds-accordion>');

    const hostEl = await page.find('pds-accordion');
    const details = await page.find('pds-accordion >>> details');

    expect(hostEl).toHaveAttribute('open');
    expect(details).toHaveAttribute('open');
  });

  it('should toggle open attribute when clicked', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-accordion></pds-accordion>');

    const hostEl = await page.find('pds-accordion');
    const details = await page.find('pds-accordion >>> details');

    expect(hostEl).not.toHaveAttribute('open');
    expect(details).not.toHaveAttribute('open');

    await details.click();

    expect(hostEl).toHaveAttribute('open');
    expect(details).toHaveAttribute('open');

    await details.click();

    expect(hostEl).not.toHaveAttribute('open');
    expect(details).not.toHaveAttribute('open');
  });

  it('emits pdsAccordionToggle event when clicked', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-accordion></pds-accordion>');

    const el = await page.find('pds-accordion');
    const toggleEvent = await el.spyOnEvent('pdsAccordionToggle');
    const details = await page.find('pds-accordion >>> details');

    await details.click();
    await page.waitForChanges();

    expect(toggleEvent).toHaveReceivedEventTimes(1);
    expect(toggleEvent).toHaveReceivedEventDetail(true);

    await details.click();
    await page.waitForChanges();

    expect(toggleEvent).toHaveReceivedEventTimes(2);
    expect(toggleEvent).toHaveReceivedEventDetail(false);
  });

  it('updates isOpen property when value is set', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-accordion></pds-accordion>');

    const el = await page.find('pds-accordion');
    expect(el).not.toHaveProperty('isOpen');

    el.setProperty('isOpen', true);
    await page.waitForChanges();

    expect(el.getProperty('isOpen')).toBeTruthy();
    expect(el).toHaveAttribute('open');
  });
});

describe('pds-accordion accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-accordion open>
        <span slot="label">Section title</span>
        <p>Panel content</p>
      </pds-accordion>
    `);
    await page.waitForChanges();
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-accordion interaction states', () => {
  it('eases the summary on the fast token', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-accordion><span slot="label">Shipping</span><p>Body</p></pds-accordion>');
    await expectHoverTransition(page, 'pds-accordion', 'summary');
    await expectRespectsReducedMotion(page, 'pds-accordion', 'summary');
  });

  it('shows the hover style while the summary is pressed', async () => {
    await expectPressShowsHover('<pds-accordion><span slot="label">Shipping</span><p>Body</p></pds-accordion>', 'pds-accordion', 'summary', 'background-color');
  });

  const HTML = `<pds-accordion><span slot="label">Shipping</span><p>Body</p></pds-accordion>`;
  const HOVER_TARGET = 'pds-accordion';
  const hoverStyleOf = (page: E2EPage) => page.evaluate(`getComputedStyle(document.querySelector('pds-accordion').shadowRoot.querySelector('summary')).backgroundColor`) as Promise<string>;

  it('skips the hover style on a device that can\'t hover', async () => {
    const page = await newE2EPage();
    // Reduced motion first, so no transition is still running when the styles are read.
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.setContent(HTML);
    const rest = await hoverStyleOf(page);
    await ensureHoverStyles(page);
    await page.hover(HOVER_TARGET);
    const hovered = await hoverStyleOf(page);
    expect(hovered).not.toBe(rest);

    const touchPage = await newE2EPage();
    await touchPage.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    expect(await emulateNoHover(touchPage)).toBe(true);
    await touchPage.setContent(HTML);
    await touchPage.hover(HOVER_TARGET);
    expect(await hoverStyleOf(touchPage)).toBe(rest);
  });
});
