import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../../utils/test/axe';
import { emulateNoHover, ensureHoverStyles, expectHoverTransition, expectPressShowsHover } from '../../../../utils/test/interaction';
import { expectRespectsReducedMotion } from '../../../../utils/test/reduced-motion';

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

    const panelStrip = (variant: string) => `
      <pds-tabs component-id="${variant}" variant="${variant}" active-tab-name="one" tablist-label="${variant}">
        <pds-tab name="one">One</pds-tab>
        <pds-tab name="two">Two</pds-tab>
        <pds-tabpanel name="one">One</pds-tabpanel>
        <pds-tabpanel name="two">Two</pds-tabpanel>
      </pds-tabs>
    `;
    const navStrip = `
      <pds-tabs component-id="nav" nav tablist-label="nav">
        <pds-tab name="one" href="#one" active>One</pds-tab>
        <pds-tab name="two" href="#two">Two</pds-tab>
      </pds-tabs>
    `;
    const fixture = ['primary', 'pill', 'availability', 'filter'].map(panelStrip).join('') + navStrip;

    const renderStrips = async (html = fixture): Promise<E2EPage> => {
      const page = await newE2EPage();
      await page.setContent(html);
      await page.waitForFunction(() =>
        [...document.querySelectorAll('pds-tabs, pds-tab')].every((el) => el.classList.contains('hydrated')),
      );
      return page;
    };

    const readPadding = (page: E2EPage): Promise<Record<string, Padding>> =>
      page.evaluate(() =>
        Object.fromEntries(
          Array.from(document.querySelectorAll('pds-tab'), (tab) => {
            const style = getComputedStyle(tab.querySelector('.pds-tab'));
            return [
              `${tab.closest('pds-tabs').getAttribute('component-id')}/${tab.getAttribute('name')}`,
              {
                blockStart: style.paddingBlockStart,
                inlineStart: style.paddingInlineStart,
                inlineEnd: style.paddingInlineEnd,
                blockEnd: style.paddingBlockEnd,
                label: getComputedStyle(tab.querySelector('.pds-tab__content')).paddingBlockEnd,
              },
            ];
          }),
        ),
      );

    const perTab = (padding: Record<string, Padding>) =>
      Object.fromEntries(Object.entries(padding).flatMap(([id, value]) => [[`${id}/one`, value], [`${id}/two`, value]]));

    const setProperty = (page: E2EPage, selector: string, property: string, value: string) =>
      page.$$eval(
        selector,
        (els: HTMLElement[], name: string, val: string) => els.forEach((el) => el.style.setProperty(name, val)),
        property,
        value,
      );

    it('gives every variant and navigation tabs their default padding', async () => {
      const page = await renderStrips();

      expect(await readPadding(page)).toEqual(perTab(defaults));
    });

    const inline: Array<keyof Padding> = ['inlineStart', 'inlineEnd'];
    const sidesByProperty: Record<string, Record<string, Array<keyof Padding>>> = {
      '--pds-tab-padding-block-start': { primary: ['blockStart'], availability: ['blockStart'], filter: ['blockStart'], nav: ['blockStart'] },
      '--pds-tab-padding-inline': { primary: inline, pill: inline, availability: inline, filter: inline, nav: inline },
      '--pds-tab-padding-block-end': { primary: ['label'], availability: ['blockEnd'], filter: ['blockEnd'], nav: ['label'] },
    };

    it.each(Object.entries(sidesByProperty))('changes only its own padding when %s is set on pds-tabs', async (property, sidesByVariant) => {
      const page = await renderStrips();
      await setProperty(page, 'pds-tabs', property, '20px');

      const expected = Object.fromEntries(
        Object.entries(defaults).map(([id, value]) => [
          id,
          { ...value, ...Object.fromEntries((sidesByVariant[id] ?? []).map((side) => [side, '20px'])) },
        ]),
      );
      expect(await readPadding(page)).toEqual(perTab(expected));
    });

    it('keeps the primary indicator on the divider when block-end padding is set', async () => {
      const page = await renderStrips(`
        <pds-tabs component-id="primary" divider active-tab-name="one" tablist-label="primary" style="--pds-tab-padding-block-end: 20px">
          <pds-tab name="one">One</pds-tab>
          <pds-tabpanel name="one">One</pds-tabpanel>
        </pds-tabs>
      `);

      const edges = await page.evaluate(() => {
        const tabs = document.querySelector('pds-tabs');
        const tablist = tabs.shadowRoot.querySelector('.pds-tabs__tablist');
        return {
          indicator: tabs.querySelector('.pds-tab__content').getBoundingClientRect().bottom,
          divider: tablist.getBoundingClientRect().bottom - parseFloat(getComputedStyle(tablist).borderBlockEndWidth),
        };
      });
      expect(edges.indicator).toBe(edges.divider);
    });

    it('keeps padding set on pds-tabs off a strip nested in its panel', async () => {
      const page = await renderStrips(`
        <pds-tabs component-id="outer" active-tab-name="one" tablist-label="outer" style="--pds-tab-padding-block-start: 2px; --pds-tab-padding-inline: 4px; --pds-tab-padding-block-end: 6px">
          <pds-tab name="one">One</pds-tab>
          <pds-tab name="two">Two</pds-tab>
          <pds-tabpanel name="one">${panelStrip('filter')}</pds-tabpanel>
          <pds-tabpanel name="two">Two</pds-tabpanel>
        </pds-tabs>
      `);
      const outer = { ...defaults.primary, blockStart: '2px', inlineStart: '4px', inlineEnd: '4px', label: '6px' };

      expect(await readPadding(page)).toEqual(perTab({ outer, filter: defaults.filter }));

      await setProperty(page, 'pds-tabs[component-id="filter"]', '--pds-tab-padding-inline', '2px');
      expect(await readPadding(page)).toEqual(perTab({ outer, filter: { ...defaults.filter, inlineStart: '2px', inlineEnd: '2px' } }));
    });

    it('changes only the pds-tab it is set on, over a value on its pds-tabs', async () => {
      const page = await renderStrips();
      await setProperty(page, 'pds-tabs[component-id="availability"]', '--pds-tab-padding-inline', '20px');
      await setProperty(page, 'pds-tabs[component-id="availability"] pds-tab[name="two"]', '--pds-tab-padding-inline', '4px');

      expect(await readPadding(page)).toEqual({
        ...perTab(defaults),
        'availability/one': { ...defaults.availability, inlineStart: '20px', inlineEnd: '20px' },
        'availability/two': { ...defaults.availability, inlineStart: '4px', inlineEnd: '4px' },
      });
    });

    it('has no axe violations in any variant', async () => {
      const page = await renderStrips();

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });
});

describe('pds-tab interaction states', () => {
  it('eases on the fast token', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-tabs component-id="motion" tablist-label="Tabs" active-tab-name="a"><pds-tab slot="tabs" name="a">A</pds-tab><pds-tab slot="tabs" name="b">B</pds-tab></pds-tabs>`);
    await expectHoverTransition(page, 'pds-tab[name="b"]', '.pds-tab');
    await expectRespectsReducedMotion(page, 'pds-tab[name="b"]', '.pds-tab');
  });

  it('shows the hover color while an unselected tab is pressed', async () => {
    await expectPressShowsHover(
      `<pds-tabs component-id="motion" tablist-label="Tabs" active-tab-name="a"><pds-tab slot="tabs" name="a">A</pds-tab><pds-tab slot="tabs" name="b">B</pds-tab></pds-tabs>`,
      'pds-tab[name="b"]',
      '.pds-tab',
      'color',
    );
  });

  const HTML = `<pds-tabs component-id="motion" tablist-label="Tabs" active-tab-name="a"><pds-tab slot="tabs" name="a">A</pds-tab><pds-tab slot="tabs" name="b">B</pds-tab></pds-tabs>`;
  const HOVER_TARGET = 'pds-tab[name="b"] .pds-tab';
  const hoverStyleOf = (page: E2EPage) => page.evaluate(`getComputedStyle(document.querySelector('pds-tab[name=\\'b\\'] .pds-tab')).color`) as Promise<string>;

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
