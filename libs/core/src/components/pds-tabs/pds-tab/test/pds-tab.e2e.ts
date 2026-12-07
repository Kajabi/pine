import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../../utils/test/axe';

describe('pds-tab', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-tab></pds-tab>');

    const element = await page.find('pds-tab');
    expect(element).toHaveClass('hydrated');
  });

  describe('reconnecting over an already-hydrated snapshot', () => {
    // Re-parses an already-hydrated tab's outerHTML, the way a Turbo/bfcache restore reconnects it.
    it('does not nest a second anchor around an already-hydrated nav tab', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-tabs nav component-id="reconnect-test" tablist-label="Tabs">
          <pds-tab slot="tabs" href="/a" name="a" active="true">A</pds-tab>
        </pds-tabs>
      `);

      const hydratedHtml = await page.evaluate(
        () => document.querySelector('pds-tab').outerHTML
      );
      await page.evaluate((html: string) => {
        document.querySelector('pds-tabs').innerHTML = html;
      }, hydratedHtml);
      await page.waitForChanges();

      const anchors = await page.findAll('pds-tab a');
      expect(anchors.length).toBe(1);
      const content = await page.find('pds-tab .pds-tab__content');
      expect(content.textContent.trim()).toBe('A');
    });

    // Guards against a follow-on concern: clearing the content div in componentDidRender
    // could detach whatever Stencil uses to relocate content on a later reconnect.
    it('survives a second reconnect after the first cleanup already ran', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-tabs nav component-id="reconnect-test-2" tablist-label="Tabs">
          <pds-tab slot="tabs" href="/a" name="a" active="true">A</pds-tab>
        </pds-tabs>
      `);

      for (let i = 0; i < 2; i++) {
        const html = await page.evaluate(() => document.querySelector('pds-tab').outerHTML);
        await page.evaluate((h: string) => {
          document.querySelector('pds-tabs').innerHTML = h;
        }, html);
        await page.waitForChanges();
      }

      const anchors = await page.findAll('pds-tab a');
      expect(anchors.length).toBe(1);
      const content = await page.find('pds-tab .pds-tab__content');
      expect(content.textContent.trim()).toBe('A');
    });

    // Native bfcache restores the same element instance rather than reparsing new
    // markup (unlike Turbo's cache), so this exercises a genuine disconnectedCallback/
    // connectedCallback cycle on the same object, twice in a row.
    it('survives the same instance being disconnected and reconnected twice', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-tabs nav component-id="reconnect-test-3" tablist-label="Tabs">
          <pds-tab slot="tabs" href="/a" name="a" active="true">A</pds-tab>
        </pds-tabs>
      `);

      for (let i = 0; i < 2; i++) {
        await page.evaluate(() => {
          const tabs = document.querySelector('pds-tabs');
          const tab = document.querySelector('pds-tab');
          tabs.removeChild(tab);
          tabs.appendChild(tab);
        });
        await page.waitForChanges();
      }

      const anchors = await page.findAll('pds-tab a');
      expect(anchors.length).toBe(1);
      const content = await page.find('pds-tab .pds-tab__content');
      expect(content.textContent.trim()).toBe('A');
    });
  });

  describe('padding', () => {
    type Padding = { blockStart: string; inlineStart: string; inlineEnd: string; blockEnd: string; label: string };

    const strip = (id: string, attributes: string, tabs: string) => `
      <pds-tabs component-id="${id}" tablist-label="${id}" ${attributes}>${tabs}</pds-tabs>
    `;
    const panelTabs = `
      <pds-tab name="one">One</pds-tab>
      <pds-tab name="two">Two</pds-tab>
      <pds-tabpanel name="one">One</pds-tabpanel>
      <pds-tabpanel name="two">Two</pds-tabpanel>
    `;
    const fixture = [
      strip('primary', 'variant="primary" active-tab-name="one"', panelTabs),
      strip('pill', 'variant="pill" active-tab-name="one"', panelTabs),
      strip('availability', 'variant="availability" active-tab-name="one"', panelTabs),
      strip('filter', 'variant="filter" active-tab-name="one"', panelTabs),
      strip('nav', 'nav', '<pds-tab name="one" href="#one" active>One</pds-tab><pds-tab name="two" href="#two">Two</pds-tab>'),
    ].join('');

    const box = (blockStart: string, inline: string, blockEnd: string, label: string): Padding => ({
      blockStart,
      inlineStart: inline,
      inlineEnd: inline,
      blockEnd,
      label,
    });

    const defaults: Record<string, Padding> = {
      primary: box('0px', '0px', '0px', '12px'),
      pill: box('0px', '0px', '0px', '0px'),
      availability: box('8px', '16px', '12px', '8px'),
      filter: box('8px', '16px', '8px', '0px'),
      nav: box('0px', '0px', '0px', '12px'),
    };

    const renderStrips = async (): Promise<E2EPage> => {
      const page = await newE2EPage();
      await page.setContent(fixture);
      await page.waitForFunction(() =>
        [...document.querySelectorAll('pds-tabs, pds-tab')].every((el) => el.classList.contains('hydrated')),
      );
      return page;
    };

    const readPadding = (page: E2EPage, strip: string, tab: string): Promise<Padding> =>
      page.$eval(`pds-tabs[component-id="${strip}"] pds-tab[name="${tab}"] .pds-tab`, (el: HTMLElement) => {
        const style = getComputedStyle(el);
        return {
          blockStart: style.paddingBlockStart,
          inlineStart: style.paddingInlineStart,
          inlineEnd: style.paddingInlineEnd,
          blockEnd: style.paddingBlockEnd,
          label: getComputedStyle(el.querySelector('.pds-tab__content')).paddingBlockEnd,
        };
      });

    const setProperty = (page: E2EPage, selector: string, property: string, value: string) =>
      page.$$eval(
        selector,
        (els: HTMLElement[], name: string, val: string) => els.forEach((el) => el.style.setProperty(name, val)),
        property,
        value,
      );

    it('pads every variant and navigation tabs from Pine dimension tokens by default', async () => {
      const page = await renderStrips();

      for (const [id, expected] of Object.entries(defaults)) {
        expect({ id, ...(await readPadding(page, id, 'one')) }).toEqual({ id, ...expected });
        expect({ id, ...(await readPadding(page, id, 'two')) }).toEqual({ id, ...expected });
      }
    });

    const properties: Array<[string, Array<keyof Padding>]> = [
      ['--pds-tab-padding-block-start', ['blockStart']],
      ['--pds-tab-padding-inline', ['inlineStart', 'inlineEnd']],
      ['--pds-tab-padding-block-end', ['blockEnd']],
    ];

    it.each(properties)('changes only its own padding when %s is set on pds-tabs', async (property, sides) => {
      const page = await renderStrips();
      await setProperty(page, 'pds-tabs', property, '20px');

      for (const [id, expected] of Object.entries(defaults)) {
        const changed = { ...expected, ...Object.fromEntries(sides.map((side) => [side, '20px'])) };
        expect({ id, ...(await readPadding(page, id, 'one')) }).toEqual({ id, ...changed });
      }
    });

    it('changes only the pds-tab it is set on', async () => {
      const page = await renderStrips();
      await setProperty(page, 'pds-tabs[component-id="availability"] pds-tab[name="two"]', '--pds-tab-padding-inline', '4px');

      expect(await readPadding(page, 'availability', 'two')).toEqual({ ...defaults.availability, inlineStart: '4px', inlineEnd: '4px' });
      expect(await readPadding(page, 'availability', 'one')).toEqual(defaults.availability);
    });

    it('has no axe violations with custom padding set', async () => {
      const page = await renderStrips();
      for (const [property] of properties) {
        await setProperty(page, 'pds-tabs', property, '4px');
      }

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });
});
