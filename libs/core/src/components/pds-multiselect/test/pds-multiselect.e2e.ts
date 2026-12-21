import { newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../utils/test/axe';

type Page = Awaited<ReturnType<typeof newE2EPage>>;

const tagOptions = [
  { id: '1', text: 'Bestsellers', dotColor: '--pine-color-purple-600' },
  { id: '2', text: 'Webinar', dotColor: '--pine-color-red-600' },
];

const actionOptions = tagOptions.map(option => ({ ...option, actionIcon: 'pen' }));

const isPanelOpen = (page: Page) =>
  page.evaluate(() => !!document.querySelector('pds-multiselect')?.shadowRoot?.querySelector('.pds-multiselect__panel'));

const waitForSearchFocus = (page: Page) =>
  page.waitForFunction(() =>
    document
      .querySelector('pds-multiselect')
      ?.shadowRoot?.activeElement?.classList.contains('pds-multiselect__search-input')
  );

// Focus-out closes the panel from a zero-delay timeout, so give it a beat before asserting.
const settle = (ms = 50) => new Promise(resolve => setTimeout(resolve, ms));

const activeId = (page: Page) => page.evaluate(() => document.activeElement?.id);

const openBuiltInTrigger = async (page: Page) => {
  await (await page.find('pds-multiselect >>> .pds-multiselect__trigger')).click();
  await waitForSearchFocus(page);
};

const setOptions = async (page: Page, options: unknown) => {
  await page.$eval(
    'pds-multiselect',
    (el: HTMLElement & { options?: unknown }, value) => {
      el.options = value;
    },
    options,
  );
  await page.waitForChanges();
};

// Headless Chrome on Linux has no hover-capable pointer and can't emulate one, so pin `(hover: none)` before load.
const pinHover = (page: Page, canHover: boolean) =>
  page.evaluateOnNewDocument(canHover => {
    const matchMedia = window.matchMedia.bind(window);
    window.matchMedia = query =>
      query === '(hover: none)' ? ({ matches: !canHover, media: query } as MediaQueryList) : matchMedia(query);
  }, canHover);

const openWith = async (attributes: string, options: unknown, { canHover = true } = {}) => {
  const page = await newE2EPage();
  await pinHover(page, canHover);
  await page.setContent(`<pds-multiselect component-id="tags" label="Tags" ${attributes}></pds-multiselect>`);
  await setOptions(page, options);
  await openBuiltInTrigger(page);
  return page;
};

const axOptions = async (page: Page) => {
  const client = await page.createCDPSession();
  const { nodes } = await client.send('Accessibility.getFullAXTree');
  return nodes
    .filter(node => !node.ignored && node.role?.value === 'option')
    .map(node => [node.name?.value, node.description?.value]);
};

// Every open panel nests pds-checkbox's focusable input inside each role="option", which axe
// reports as nested-interactive. That predates these features, so the rule is off here.
// Each option takes its name from its pds-checkbox's label, so wait for every checkbox to render it first.
const axeViolations = async (page: Page) => {
  await page.waitForFunction(() =>
    Array.from(document.querySelectorAll('pds-multiselect')).every(multiselect =>
      Array.from(multiselect.shadowRoot?.querySelectorAll('pds-checkbox') ?? []).every(
        checkbox => !!checkbox.shadowRoot?.querySelector('label')
      )
    )
  );
  return formatViolations(await runAxe(page, { rules: { 'nested-interactive': { enabled: false } } }));
};

describe('pds-multiselect', () => {
  for (const [name, disable] of [
    ['a fieldset around it is disabled', "document.querySelector('fieldset').disabled = true"],
    ['its disabled property is set', "document.querySelector('pds-multiselect').disabled = true"],
  ]) {
    it(`closes when ${name} while open`, async () => {
      const page = await newE2EPage();
      await page.setContent('<fieldset><pds-multiselect component-id="tags" label="Tags"></pds-multiselect></fieldset>');
      await setOptions(page, tagOptions);
      await page.waitForChanges();
      await openBuiltInTrigger(page);
      expect(await isPanelOpen(page)).toBe(true);

      await page.evaluate(disable);
      await page.waitForChanges();
      expect(await isPanelOpen(page)).toBe(false);

      expect(await axeViolations(page)).toBe('');
    });
  }

  // The built-in trigger goes natively disabled and can't take focus back (falls to <body>, as a
  // disabled <select> would). A slotted trigger without its own `disabled` property only gets
  // aria-disabled and stays focusable, so it should get focus back rather than leave it stranded.
  it('returns focus to a slotted trigger when it is disabled while open', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-multiselect component-id="tags" label="Tags">
        <div slot="trigger" id="custom-trigger" tabindex="0" role="button">Pick tags</div>
      </pds-multiselect>
    `);
    await setOptions(page, tagOptions);
    await page.waitForChanges();

    await page.click('#custom-trigger');
    await waitForSearchFocus(page);
    expect(await isPanelOpen(page)).toBe(true);

    await page.evaluate(() => ((document.querySelector('pds-multiselect') as HTMLElement & { disabled: boolean }).disabled = true));
    await page.waitForChanges();

    expect(await isPanelOpen(page)).toBe(false);
    expect(await activeId(page)).toBe('custom-trigger');
  });

  it('renders the built-in trigger and text-only options, ignoring dot colors and action icons, and closes on Tab by default', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-multiselect component-id="tags" label="Tags">
        <option value="1" data-dot-color="--pine-color-purple-600">Bestsellers</option>
        <option value="2" data-action-icon="pen">Webinar</option>
      </pds-multiselect>
    `);
    await openBuiltInTrigger(page);

    const panel = await page.evaluate(() => {
      const root = document.querySelector('pds-multiselect')!.shadowRoot!;
      return {
        triggerSlot: !!root.querySelector('slot[name="trigger"]'),
        footer: !!root.querySelector('.pds-multiselect__footer'),
        chips: root.querySelectorAll('.pds-multiselect__option pds-chip').length,
        actions: root.querySelectorAll('.pds-multiselect__option-action').length,
        describedOptions: root.querySelectorAll('.pds-multiselect__option[aria-describedby]').length,
      };
    });
    expect(panel).toEqual({ triggerSlot: false, footer: false, chips: 0, actions: 0, describedOptions: 0 });

    await page.keyboard.press('Tab');
    await page.waitForChanges();
    expect(await isPanelOpen(page)).toBe(false);
  });

  describe('trigger slot', () => {
    const setContent = async (page: Page) => {
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags" hide-label>
          <option value="1">Bestsellers</option>
          <option value="2">Webinar</option>
          <button slot="trigger" type="button" id="cell">Add tag</button>
        </pds-multiselect>
      `);
      await page.waitForChanges();
    };

    const triggerState = (page: Page) =>
      page.$eval('#cell', el => [el.getAttribute('aria-haspopup'), el.getAttribute('aria-expanded')]);

    it('opens from a click and returns focus to the slotted trigger on Escape', async () => {
      const page = await newE2EPage();
      await setContent(page);
      expect(await triggerState(page)).toEqual(['listbox', 'false']);

      await page.click('#cell');
      await waitForSearchFocus(page);
      expect(await triggerState(page)).toEqual(['listbox', 'true']);

      await page.keyboard.press('Escape');
      await page.waitForChanges();
      expect(await isPanelOpen(page)).toBe(false);
      expect(await triggerState(page)).toEqual(['listbox', 'false']);
      expect(await activeId(page)).toBe('cell');
    });

    it('opens from Enter on the focused slotted trigger', async () => {
      const page = await newE2EPage();
      await setContent(page);

      await page.focus('#cell');
      await page.keyboard.press('Enter');
      await waitForSearchFocus(page);

      expect(await isPanelOpen(page)).toBe(true);
    });

    it('closes, rather than closing and reopening, when the open slotted trigger is clicked', async () => {
      const page = await newE2EPage();
      await setContent(page);
      await page.click('#cell');
      await waitForSearchFocus(page);
      // Focus-out is ignored while the panel is opening; click once that window has passed.
      await settle(100);

      // Hold the button like a person does, so focus-out runs between mousedown and click.
      await page.click('#cell', { delay: 100 });
      await page.waitForChanges();
      await settle();

      expect(await isPanelOpen(page)).toBe(false);
    });

    it('wires a trigger added after load, and brings back the built-in trigger when it is removed', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags" hide-label>
          <option value="1">Bestsellers</option>
        </pds-multiselect>
      `);
      await page.waitForChanges();
      const builtInTriggerShown = (shown: boolean) =>
        page.waitForFunction(
          expected =>
            !!document.querySelector('pds-multiselect')!.shadowRoot!.querySelector('.pds-multiselect__trigger') === expected,
          {},
          shown
        );

      await page.evaluate(() => {
        const trigger = document.createElement('button');
        trigger.type = 'button';
        trigger.id = 'cell';
        trigger.slot = 'trigger';
        trigger.textContent = 'Add tag';
        document.querySelector('pds-multiselect')!.appendChild(trigger);
      });
      await builtInTriggerShown(false);
      expect(await triggerState(page)).toEqual(['listbox', 'false']);

      await page.click('#cell');
      await waitForSearchFocus(page);
      expect(await triggerState(page)).toEqual(['listbox', 'true']);
      await page.keyboard.press('Escape');
      await page.waitForChanges();

      await page.evaluate(() => document.getElementById('cell')!.remove());
      await builtInTriggerShown(true);
    });

    it('anchors the panel below the slotted trigger', async () => {
      const page = await newE2EPage();
      await setContent(page);
      await page.click('#cell');
      await waitForSearchFocus(page);
      await page.waitForFunction(
        () =>
          (document.querySelector('pds-multiselect')!.shadowRoot!.querySelector('.pds-multiselect__panel') as HTMLElement)
            .style.top !== ''
      );

      const rects = await page.evaluate(() => {
        const trigger = document.getElementById('cell')!.getBoundingClientRect();
        const panel = document
          .querySelector('pds-multiselect')!
          .shadowRoot!.querySelector('.pds-multiselect__panel')!
          .getBoundingClientRect();
        return { triggerLeft: trigger.left, triggerBottom: trigger.bottom, panelLeft: panel.left, panelTop: panel.top };
      });

      expect(rects.panelLeft).toBeCloseTo(rects.triggerLeft, 0);
      expect(rects.panelTop).toBeGreaterThan(rects.triggerBottom);
    });

    it('disables a custom element trigger that is defined after the multiselect loads', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags" hide-label disabled>
          <option value="1">Bestsellers</option>
          <late-trigger slot="trigger">Add tag</late-trigger>
        </pds-multiselect>
      `);
      const isDisabled = () => page.$eval('late-trigger', (el: HTMLElement & { disabled?: boolean }) => el.disabled);
      expect(await isDisabled()).toBeUndefined();

      await page.evaluate(() => {
        customElements.define(
          'late-trigger',
          class extends HTMLElement {
            disabled = false;
          }
        );
      });
      await settle();
      expect(await isDisabled()).toBe(true);
    });
  });

  describe('footer slot', () => {
    const openWithFooter = async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags">
          <option value="1">Bestsellers</option>
          <option value="2">Webinar</option>
          <button slot="footer" type="button" id="manage">Manage tags</button>
        </pds-multiselect>
        <button type="button" id="after">After</button>
      `);
      await openBuiltInTrigger(page);
      return page;
    };

    it('runs a footer click without dismissing the panel first', async () => {
      const page = await openWithFooter();
      const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');
      const manageClicks = await (await page.find('#manage')).spyOnEvent('click');

      await page.click('#manage');
      await page.waitForChanges();
      await settle();

      expect(manageClicks).toHaveReceivedEventTimes(1);
      expect(await isPanelOpen(page)).toBe(true);
      expect(dismiss).not.toHaveReceivedEvent();
    });

    it('tabs from the search input to the footer and back, and closes without a dismiss when Tab leaves it', async () => {
      const page = await openWithFooter();
      const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');

      await page.keyboard.press('Tab');
      await settle();
      expect(await activeId(page)).toBe('manage');
      expect(await isPanelOpen(page)).toBe(true);

      await page.keyboard.down('Shift');
      await page.keyboard.press('Tab');
      await page.keyboard.up('Shift');
      await waitForSearchFocus(page);
      expect(await isPanelOpen(page)).toBe(true);

      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.waitForChanges();
      await settle();
      expect(await activeId(page)).toBe('after');
      expect(await isPanelOpen(page)).toBe(false);
      expect(dismiss).not.toHaveReceivedEvent();
    });

    it('skips hidden footer controls when tabbing to and from the footer', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags">
          <option value="1">Bestsellers</option>
          <div slot="footer">
            <button type="button" id="create" hidden>Create tag</button>
            <button type="button" id="manage">Manage tags</button>
          </div>
        </pds-multiselect>
      `);
      await openBuiltInTrigger(page);

      await page.keyboard.press('Tab');
      await settle();
      expect(await activeId(page)).toBe('manage');
      expect(await isPanelOpen(page)).toBe(true);

      await page.keyboard.down('Shift');
      await page.keyboard.press('Tab');
      await page.keyboard.up('Shift');
      await waitForSearchFocus(page);
      expect(await isPanelOpen(page)).toBe(true);
    });
  });

  it('tabs into and back out of a pds-link footer, whose link lives in its own shadow root', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-multiselect component-id="tags" label="Tags">
        <option value="1">Bestsellers</option>
        <pds-link slot="footer" href="#manage" variant="plain" font-size="md">Manage tags</pds-link>
      </pds-multiselect>
      <button type="button" id="after">After</button>
    `);
    await openBuiltInTrigger(page);
    const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');
    const focusedTag = () => page.evaluate(() => document.activeElement?.tagName.toLowerCase());

    await page.keyboard.press('Tab');
    await settle();
    expect(await focusedTag()).toBe('pds-link');
    expect(await isPanelOpen(page)).toBe(true);

    await page.keyboard.down('Shift');
    await page.keyboard.press('Tab');
    await page.keyboard.up('Shift');
    await waitForSearchFocus(page);

    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await page.waitForChanges();
    await settle();
    expect(await activeId(page)).toBe('after');
    expect(await isPanelOpen(page)).toBe(false);
    expect(dismiss).not.toHaveReceivedEvent();
  });

  describe('open list spacing', () => {
    it('spaces the list and its rows as pds-combobox does', async () => {
      const page = await openWith('', [
        { id: '1', text: 'Bestsellers', group: 'Tags' },
        { id: '2', text: 'Webinar', group: 'Tags' },
      ]);

      const spacing = await page.evaluate(() => {
        const root = document.querySelector('pds-multiselect')!.shadowRoot!;
        const pad = (selector: string) => {
          const style = getComputedStyle(root.querySelector(selector)!);
          return [style.paddingTop, style.paddingRight, style.paddingBottom, style.paddingLeft].join(' ');
        };
        return {
          listbox: pad('.pds-multiselect__listbox'),
          option: pad('.pds-multiselect__option'),
          groupHeader: pad('.pds-multiselect__group-header'),
        };
      });

      expect(spacing).toEqual({
        listbox: '8px 8px 8px 8px',
        option: '8px 16px 8px 16px',
        // The first header's top padding is tighter; its sides line up with the options' text.
        groupHeader: '8px 16px 4px 16px',
      });
    });
  });

  describe('single selection in the trigger', () => {
    const longText = `Contact_${'x'.repeat(120)}`;

    const renderWith = async (value: string[]) => {
      const page = await newE2EPage();
      await page.setContent('<pds-multiselect component-id="tags" label="Tags" style="width: 240px"></pds-multiselect>');
      await setOptions(page, [
        { id: '1', text: longText },
        { id: '2', text: 'Webinar' },
      ]);
      await page.$eval('pds-multiselect', (el: HTMLElement & { value?: string[] }, v) => { el.value = v; }, value);
      await page.waitForChanges();
      return page;
    };

    const measure = (page: Page) =>
      page.evaluate(() => {
        const root = document.querySelector('pds-multiselect')!.shadowRoot!;
        const trigger = root.querySelector('.pds-multiselect__trigger')!;
        const text = root.querySelector('.pds-multiselect__trigger-text')!;
        const rect = trigger.getBoundingClientRect();
        return {
          text: text.textContent,
          clipped: text.scrollWidth > text.clientWidth,
          width: rect.width,
          height: rect.height,
        };
      });

    it('truncates a long name instead of growing the trigger, with no axe violations', async () => {
      const empty = await measure(await renderWith([]));
      const page = await renderWith(['1']);
      const single = await measure(page);

      expect(single.text).toBe(longText);
      expect(single.clipped).toBe(true);
      expect(single.width).toBe(empty.width);
      expect(single.height).toBe(empty.height);
      expect(formatViolations(await runAxe(page))).toBe('');
    });

    // With no width of its own, in a row that sizes to its content (as docs previews and
    // content-sized popovers do), the name must still truncate rather than set the width.
    it('keeps a long name from widening a multiselect that sizes to its content', async () => {
      const widthWith = async (value: string[]) => {
        const page = await newE2EPage();
        await page.setContent(
          '<div style="display: inline-flex"><pds-multiselect component-id="tags" label="Tags"></pds-multiselect></div>',
        );
        await setOptions(page, [
          { id: '1', text: longText },
          { id: '2', text: 'Webinar' },
        ]);
        await page.$eval('pds-multiselect', (el: HTMLElement & { value?: string[] }, v) => { el.value = v; }, value);
        await page.waitForChanges();
        return measure(page);
      };

      const long = await widthWith(['1']);
      const short = await widthWith(['2']);

      expect(long.text).toBe(longText);
      expect(long.clipped).toBe(true);
      expect(long.width).toBe(short.width);
      expect(long.width).toBeLessThan(300);
    });

    it('names an unlabeled trigger by the selected item, and a labeled one by its label', async () => {
      const triggerName = async (labelAttribute: string) => {
        const page = await newE2EPage();
        await page.setContent(`<pds-multiselect component-id="tags" ${labelAttribute}></pds-multiselect>`);
        await setOptions(page, [{ id: '1', text: 'Marketing' }]);
        await page.$eval('pds-multiselect', (el: HTMLElement & { value?: string[] }) => { el.value = ['1']; });
        await page.waitForChanges();
        const client = await page.createCDPSession();
        const { nodes } = await client.send('Accessibility.getFullAXTree');
        return nodes.find(node => !node.ignored && node.role?.value === 'button')?.name?.value;
      };

      expect(await triggerName('')).toBe('Marketing');
      expect(await triggerName('label="Tags"')).toBe('Tags');
    });

    it('shows the count again once a second item is selected', async () => {
      const page = await renderWith(['1', '2']);
      expect((await measure(page)).text).toBe('2 items');
    });
  });

  describe('chip display', () => {
    it('colors each option dot with its dotColor', async () => {
      const page = await openWith('option-display="chip"', [{ id: '1', text: 'Bestsellers', dotColor: 'rgb(128, 0, 128)' }]);

      const dot = await page.evaluate(() => {
        const chip = document
          .querySelector('pds-multiselect')!
          .shadowRoot!.querySelector('.pds-multiselect__option pds-checkbox pds-chip[slot="label"]')!;
        return {
          color: getComputedStyle(chip.shadowRoot!.querySelector('.pds-chip__dot')!).backgroundColor,
          text: chip.textContent,
        };
      });

      expect(dot).toEqual({ color: 'rgb(128, 0, 128)', text: 'Bestsellers' });
    });

    it('keeps each option named by its text', async () => {
      const page = await openWith('option-display="chip"', tagOptions);

      expect((await axOptions(page)).map(([name]) => name)).toEqual(['Bestsellers', 'Webinar']);
    });

    describe('with a name too long for the panel', () => {
      const longText = `Tag_${'x'.repeat(96)}`;

      const openNarrow = (attributes = '') =>
        openWith(`option-display="chip" style="width: 250px" ${attributes}`, [{ id: '1', text: longText, actionIcon: 'pen' }]);

      it('truncates the chip and keeps the option action inside the panel, with no axe violations', async () => {
        const page = await openNarrow('option-actions');
        await page.keyboard.press('ArrowDown');
        await page.waitForChanges();

        const layout = await page.evaluate(() => {
          const root = document.querySelector('pds-multiselect')!.shadowRoot!;
          const listbox = root.querySelector('.pds-multiselect__listbox')!;
          const label = root.querySelector('pds-chip')!.shadowRoot!.querySelector('.pds-chip__label-text')!;
          return {
            clipped: label.scrollWidth > label.clientWidth,
            listboxOverflow: listbox.scrollWidth - listbox.clientWidth,
            actionOverflow:
              root.querySelector('.pds-multiselect__option-action pds-icon')!.getBoundingClientRect().right -
              listbox.getBoundingClientRect().right,
          };
        });

        expect(layout.clipped).toBe(true);
        expect(layout.listboxOverflow).toBe(0);
        expect(layout.actionOverflow).toBeLessThan(0);
        expect(await axeViolations(page)).toBe('');
      });

      it('shows the full name beside the panel on hover, without adding a tab stop', async () => {
        const page = await openNarrow();
        await (await page.find('pds-multiselect >>> pds-chip')).hover();
        await page.waitForSelector('.pds-truncation-tooltip--visible');

        const result = await page.evaluate(() => {
          const root = document.querySelector('pds-multiselect')!.shadowRoot!;
          const chip = root.querySelector('pds-chip')!;
          const tooltip = document.querySelector('.pds-truncation-tooltip')!;
          const tip = tooltip.getBoundingClientRect();
          const row = chip.closest('li')!.getBoundingClientRect();
          return {
            tabindex: chip.shadowRoot!.querySelector('.pds-chip__label-text')!.getAttribute('tabindex'),
            text: tooltip.textContent?.trim(),
            besidePanel: tip.left >= root.querySelector('.pds-multiselect__panel')!.getBoundingClientRect().right,
            rowOffset: Math.abs(tip.top + tip.height / 2 - (row.top + row.height / 2)),
          };
        });

        expect(result).toEqual(expect.objectContaining({ tabindex: null, text: longText, besidePanel: true }));
        expect(result.rowOffset).toBeLessThan(1);
      });

      it('toggles once on a chip click, keeping the checkbox in step', async () => {
        const page = await openNarrow();
        const state = () =>
          page.$eval('pds-multiselect', (el: HTMLElement & { value?: string[] }) => ({
            value: el.value,
            checked: el.shadowRoot!.querySelector('pds-checkbox')!.shadowRoot!.querySelector('input')!.checked,
          }));

        await (await page.find('pds-multiselect >>> pds-chip')).click();
        await page.waitForChanges();
        expect(await state()).toEqual({ value: ['1'], checked: true });

        await (await page.find('pds-multiselect >>> pds-chip')).click();
        await page.waitForChanges();
        expect(await state()).toEqual({ value: [], checked: false });
      });
    });
  });

  describe('option descriptions', () => {
    const pageOptions = [
      { id: '1', text: 'Offer', description: '/admin/offers/:id/edit' },
      { id: '2', text: 'Offer Details', description: '/admin/offers/:id/details/edit' },
    ];

    const layout = (page: Page) =>
      page.evaluate(() => {
        const content = document.querySelector('pds-multiselect')!.shadowRoot!.querySelector('.pds-multiselect__option-content')!;
        const checkbox = content.querySelector('pds-checkbox')!;
        const label = checkbox.shadowRoot!.querySelector('label > span')!;
        const text = checkbox.querySelector('pds-chip') ?? label;
        const box = checkbox.shadowRoot!.querySelector('input')!.getBoundingClientRect();
        const textBox = text.getBoundingClientRect();
        const description = content.querySelector('.pds-multiselect__option-description')!;
        const descriptionBox = description.getBoundingClientRect();
        return {
          descriptionBelowText: descriptionBox.top >= textBox.bottom,
          boxAboveDescription: box.bottom <= descriptionBox.top,
          descriptionAlignedWithText: Math.abs(descriptionBox.left - label.getBoundingClientRect().left) < 1,
          textWidth: textBox.width,
          labelWidth: content.getBoundingClientRect().width,
          fontFamily: getComputedStyle(description).fontFamily,
        };
      });

    it('shows the description below the text, names the option by its text and passes axe', async () => {
      const page = await openWith('', pageOptions);

      expect(await layout(page)).toEqual(
        expect.objectContaining({ descriptionBelowText: true, boxAboveDescription: true, descriptionAlignedWithText: true })
      );
      expect(await axOptions(page)).toEqual([
        ['Offer', '/admin/offers/:id/edit'],
        ['Offer Details', '/admin/offers/:id/details/edit'],
      ]);
      expect(await axeViolations(page)).toBe('');
    });

    it('keeps a chip as wide as its text', async () => {
      const page = await openWith('option-display="chip"', pageOptions);
      const { textWidth, labelWidth, boxAboveDescription } = await layout(page);

      expect(textWidth).toBeLessThan(labelWidth);
      expect(boxAboveDescription).toBe(true);
    });

    it('shows the description in a monospace font when optionDescriptionDisplay is code', async () => {
      const page = await openWith('option-description-display="code"', pageOptions);

      expect((await layout(page)).fontFamily).toContain('monospace');
    });
  });

  describe('option actions', () => {
    const actionIcons = (page: Page) =>
      page.evaluate(() =>
        Array.from(
          document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('.pds-multiselect__option-action')
        ).map(action => action.querySelector<HTMLElement & { name?: string }>('pds-icon')?.name ?? null)
      );

    it('shows the action icon only on the highlighted or hovered option', async () => {
      const page = await openWith('option-actions', actionOptions);
      expect(await actionIcons(page)).toEqual([null, null]);

      await page.keyboard.press('ArrowDown');
      await page.waitForChanges();
      expect(await actionIcons(page)).toEqual(['pen', null]);

      const options = await page.findAll('pds-multiselect >>> .pds-multiselect__option');
      await options[1].hover();
      await page.waitForChanges();
      expect(await actionIcons(page)).toEqual([null, 'pen']);
    });

    it('shows every action icon on a device without hover', async () => {
      const page = await openWith('option-actions', actionOptions, { canHover: false });

      expect(await actionIcons(page)).toEqual(['pen', 'pen']);
    });

    it("keeps each option named by its text and describes the option's own action", async () => {
      const page = await openWith('option-actions', [
        { id: '1', text: 'Bestsellers', actionIcon: 'pen' },
        { id: '2', text: 'Archived', actionIcon: 'info-circle', actionLabel: 'View {text}' },
      ]);

      expect(await axOptions(page)).toEqual([
        ['Bestsellers', 'Press Right Arrow to Edit Bestsellers'],
        ['Archived', 'Press Right Arrow to View Archived'],
      ]);
    });

    it('emits pdsMultiselectOptionAction on click without toggling the option, and focuses the trigger', async () => {
      const page = await openWith('option-actions', actionOptions);
      const action = await page.spyOnEvent('pdsMultiselectOptionAction');
      const change = await page.spyOnEvent('pdsMultiselectChange');
      const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');

      const options = await page.findAll('pds-multiselect >>> .pds-multiselect__option');
      await options[0].hover();
      await page.waitForChanges();
      await (await page.find('pds-multiselect >>> .pds-multiselect__option-action')).click();
      await page.waitForChanges();
      await settle();

      expect(action).toHaveReceivedEventTimes(1);
      expect(action.firstEvent.detail.option).toEqual(expect.objectContaining({ id: '1', text: 'Bestsellers' }));
      expect(change).not.toHaveReceivedEvent();
      expect(dismiss).not.toHaveReceivedEvent();
      expect(await isPanelOpen(page)).toBe(false);
      expect(
        await page.evaluate(() =>
          document.querySelector('pds-multiselect')!.shadowRoot!.activeElement?.classList.contains('pds-multiselect__trigger')
        )
      ).toBe(true);
    });

    it('runs the action from Right Arrow on the highlighted option', async () => {
      const page = await openWith('option-actions', actionOptions);
      const action = await page.spyOnEvent('pdsMultiselectOptionAction');

      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowRight');
      await page.waitForChanges();

      expect(action).toHaveReceivedEventTimes(1);
      expect(action.firstEvent.detail.option.id).toBe('2');
    });

    it('moves the caret on Right Arrow inside typed text, and runs the action from the end', async () => {
      const page = await openWith('option-actions', actionOptions);
      const action = await page.spyOnEvent('pdsMultiselectOptionAction');

      await page.keyboard.type('Best');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowLeft');
      await page.keyboard.press('ArrowRight');
      await page.waitForChanges();
      expect(action).not.toHaveReceivedEvent();

      await page.keyboard.press('ArrowRight');
      await page.waitForChanges();
      expect(action).toHaveReceivedEventTimes(1);
    });
  });

  describe('Tab out of the open panel', () => {
    // The innermost id on the focus path into shadow roots, so a pds-button reports its own id; a
    // built-in trigger's id is its component-id.
    const focusedId = (page: Page) =>
      page.evaluate(() => {
        let el = document.activeElement;
        let id = el?.id;
        while (el?.shadowRoot?.activeElement) {
          el = el.shadowRoot.activeElement;
          id = el.id || id;
        }
        return id || el?.localName;
      });

    // Pauses between keys as a person does, so the closed panel has re-rendered before the next one.
    const pressTabs = async (page: Page, keys: Array<'Tab' | 'Shift+Tab'>) => {
      const order: string[] = [];
      for (const key of keys) {
        if (key === 'Shift+Tab') await page.keyboard.down('Shift');
        await page.keyboard.press('Tab');
        if (key === 'Shift+Tab') await page.keyboard.up('Shift');
        await settle(300);
        order.push(await focusedId(page));
      }
      return order;
    };

    const waitForSearchFocusIn = (page: Page, componentId: string) =>
      page.waitForFunction(
        id =>
          document
            .querySelector(`pds-multiselect[component-id="${id}"]`)
            ?.shadowRoot?.activeElement?.classList.contains('pds-multiselect__search-input'),
        {},
        componentId,
      );

    for (const [name, attributes, trigger, triggerId] of [
      ['the built-in trigger', '', '', 'tags'],
      ['the inline-pill trigger', 'selected-display="pill" pill-position="inline"', '', 'tags'],
      ['a slotted trigger', '', '<button slot="trigger" type="button" id="slotted">Add tag</button>', 'slotted'],
      ['a slotted pds-button trigger', '', '<pds-button slot="trigger" id="slotted">Add tag</pds-button>', 'slotted'],
    ]) {
      describe(`with ${name}`, () => {
        const openFromKeyboard = async () => {
          const page = await newE2EPage();
          await page.setContent(`
            <button type="button" id="before">Before</button>
            <pds-multiselect component-id="tags" label="Tags" ${attributes}>
              ${trigger}
              <option value="1">Bestsellers</option>
              <option value="2">Webinar</option>
            </pds-multiselect>
            <button type="button" id="after">After</button>
          `);
          await page.focus('#before');
          await page.keyboard.press('Tab');
          await page.keyboard.press('Enter');
          await waitForSearchFocus(page);
          return page;
        };

        it('returns focus to the trigger on Tab, and the next Tab moves on', async () => {
          const page = await openFromKeyboard();
          const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');

          expect(await pressTabs(page, ['Tab', 'Tab'])).toEqual([triggerId, 'after']);
          expect(await isPanelOpen(page)).toBe(false);
          expect(dismiss).not.toHaveReceivedEvent();
          expect(await axeViolations(page)).toBe('');
        });

        it('returns focus to the trigger on Shift+Tab, and the next Shift+Tab moves back', async () => {
          const page = await openFromKeyboard();

          expect(await pressTabs(page, ['Shift+Tab', 'Shift+Tab'])).toEqual([triggerId, 'before']);
          expect(await isPanelOpen(page)).toBe(false);
          expect(await axeViolations(page)).toBe('');
        });
      });
    }

    describe('in a pds-popover', () => {
      const footer = '<a slot="footer" href="#manage" id="manage">Manage tags</a>';

      const popover = (footerOn?: 'tags' | 'location') => `
        <pds-popover component-id="filters">
          <button type="button" slot="trigger" id="trigger">Filters</button>
          <div>
            <pds-multiselect component-id="tags" label="Tags">
              <option value="1">Bestsellers</option>${footerOn === 'tags' ? footer : ''}
            </pds-multiselect>
            <pds-multiselect component-id="location" label="Location">
              <option value="1">Course</option>${footerOn === 'location' ? footer : ''}
            </pds-multiselect>
          </div>
        </pds-popover>
        <button type="button" id="after">After</button>
      `;

      const openInPanel = async (page: Page, componentId: 'tags' | 'location') => {
        await page.focus('#trigger');
        await page.keyboard.press('Enter');
        await page.waitForFunction(() => document.getElementById('filters-portal')?.style.display === 'block');
        await pressTabs(page, componentId === 'tags' ? ['Tab'] : ['Tab', 'Tab']);
        await page.keyboard.press('Enter');
        await waitForSearchFocusIn(page, componentId);
      };

      for (const [where, inModal] of [
        ['at the end of the page', false],
        ['inside a pds-modal', true],
      ] as const) {
        describe(where, () => {
          const setUp = async (footerOn?: 'tags' | 'location') => {
            const page = await newE2EPage();
            await page.setContent(
              inModal
                ? `<pds-modal component-id="modal"><div slot="header">Filters</div><div>${popover(footerOn)}</div></pds-modal>`
                : popover(footerOn),
            );
            if (inModal) {
              await (await page.find('pds-modal')).callMethod('showModal');
              await page.waitForChanges();
            }
            return page;
          };

          it('goes from an open multiselect to its trigger, then on to the next control', async () => {
            const page = await setUp();
            await openInPanel(page, 'tags');

            expect(await pressTabs(page, ['Tab', 'Tab', 'Tab'])).toEqual(['tags', 'location', 'after']);
            expect(await axeViolations(page)).toBe('');
          });

          it('leaves the panel on the second Tab when the open multiselect is its last control', async () => {
            const page = await setUp();
            await openInPanel(page, 'location');

            expect(await pressTabs(page, ['Tab', 'Tab'])).toEqual(['location', 'after']);
            expect(await axeViolations(page)).toBe('');
          });

          it('moves on from the last footer control to the next control', async () => {
            const page = await setUp('tags');
            await openInPanel(page, 'tags');

            expect(await pressTabs(page, ['Tab', 'Tab', 'Tab'])).toEqual(['manage', 'location', 'after']);
            expect(await axeViolations(page)).toBe('');
          });

          it('leaves the panel from the last footer control when the open multiselect is its last control', async () => {
            const page = await setUp('location');
            await openInPanel(page, 'location');

            expect(await pressTabs(page, ['Tab', 'Tab'])).toEqual(['manage', 'after']);
            expect(await axeViolations(page)).toBe('');
          });
        });
      }
    });
  });

  describe('open and close events', () => {
    const setUp = async ({ attributes = '', options = tagOptions as unknown, content = '' } = {}) => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags" ${attributes}>${content}</pds-multiselect>
        <button type="button" id="outside">Outside</button>
      `);
      await setOptions(page, options);
      const open = await page.spyOnEvent('pdsMultiselectOpen');
      const close = await page.spyOnEvent('pdsMultiselectClose');
      return { page, open, close };
    };

    const clickInShadow = async (page: Page, selector: string) => {
      await (await page.find(`pds-multiselect >>> ${selector}`)).click();
    };

    for (const [name, key] of [['Enter', 'Enter'], ['Space', ' '], ['ArrowDown', 'ArrowDown'], ['ArrowUp', 'ArrowUp']]) {
      it(`emits one pdsMultiselectOpen when ${name} on the trigger opens the panel`, async () => {
        const { page, open, close } = await setUp();

        await page.keyboard.press('Tab');
        await page.keyboard.press(key as 'Enter');
        await waitForSearchFocus(page);
        await settle();

        expect(open).toHaveReceivedEventTimes(1);
        expect(close).not.toHaveReceivedEvent();
      });
    }

    it('emits one pdsMultiselectOpen when a slotted trigger opens the panel', async () => {
      const { page, open } = await setUp({ content: '<button slot="trigger" type="button" id="custom-trigger">Pick tags</button>' });

      await page.click('#custom-trigger');
      await waitForSearchFocus(page);
      await settle();

      expect(open).toHaveReceivedEventTimes(1);
    });

    it('emits pdsMultiselectOpen once the panel is positioned, so the handler can measure it', async () => {
      const { page, open } = await setUp();
      await page.evaluate(() => {
        const host = document.querySelector('pds-multiselect')!;
        host.addEventListener('pdsMultiselectOpen', () => {
          const panel = host.shadowRoot!.querySelector<HTMLElement>('[part~="panel"]')!;
          document.body.dataset.measured = JSON.stringify({ height: panel.getBoundingClientRect().height, top: panel.style.top });
        });
      });

      await openBuiltInTrigger(page);
      await settle();

      expect(open).toHaveReceivedEventTimes(1);
      const measured = JSON.parse(await page.evaluate(() => document.body.dataset.measured ?? '{}'));
      expect(measured.height).toBeGreaterThan(0);
      expect(measured.top).toMatch(/px$/);
    });

    const closePaths: { name: string; dismisses: boolean; close: (page: Page) => Promise<unknown>; setUp?: Parameters<typeof setUp>[0] }[] = [
      { name: 'a click on the trigger', dismisses: false, close: page => clickInShadow(page, '.pds-multiselect__trigger') },
      { name: 'Escape', dismisses: true, close: page => page.keyboard.press('Escape') },
      { name: 'a click outside', dismisses: true, close: page => page.click('#outside') },
      { name: 'Tab from the search input', dismisses: false, close: page => page.keyboard.press('Tab') },
      {
        name: 'Tab from the last footer control',
        dismisses: false,
        close: async page => {
          await page.keyboard.press('Tab');
          await page.keyboard.press('Tab');
        },
        setUp: { content: '<button slot="footer" type="button" id="manage">Manage tags</button>' },
      },
      {
        name: 'a selection with close-panel-on-select',
        dismisses: false,
        close: page => clickInShadow(page, '.pds-multiselect__option'),
        setUp: { attributes: 'close-panel-on-select' },
      },
      {
        name: 'an option action',
        dismisses: false,
        close: async page => {
          await (await page.find('pds-multiselect >>> .pds-multiselect__option')).hover();
          await page.waitForChanges();
          await clickInShadow(page, '.pds-multiselect__option-action');
        },
        setUp: { attributes: 'option-actions', options: actionOptions },
      },
      {
        name: 'disabling the multiselect',
        dismisses: false,
        close: page => page.evaluate(() => ((document.querySelector('pds-multiselect') as HTMLElement & { disabled: boolean }).disabled = true)),
      },
    ];

    for (const { name, dismisses, close, setUp: options } of closePaths) {
      it(`emits one pdsMultiselectOpen and one pdsMultiselectClose when ${name} closes the panel`, async () => {
        const { page, open, close: closeEvents } = await setUp(options);
        const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');
        await openBuiltInTrigger(page);
        await settle();

        await close(page);
        await page.waitForChanges();
        await settle();

        expect(await isPanelOpen(page)).toBe(false);
        expect(open).toHaveReceivedEventTimes(1);
        expect(closeEvents).toHaveReceivedEventTimes(1);
        expect(dismiss).toHaveReceivedEventTimes(dismisses ? 1 : 0);
      });
    }

    // A removed element's events don't reach page.spyOnEvent on the document, so these listen on the host.
    const toggleThen = (page: Page, action: 'remove' | 'move', { waitForOpen = false } = {}) =>
      page.evaluate(
        async (action, waitForOpen) => {
          const host = document.querySelector('pds-multiselect')!;
          const log: string[] = [];
          for (const name of ['pdsMultiselectOpen', 'pdsMultiselectClose', 'pdsMultiselectDismiss']) {
            host.addEventListener(name, () => log.push(name.replace('pdsMultiselect', '').toLowerCase()));
          }
          const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));
          host.shadowRoot!.querySelector<HTMLElement>('.pds-multiselect__trigger')!.click();
          if (waitForOpen) await wait(200);
          if (action === 'remove') host.remove();
          else host.parentElement!.appendChild(host);
          await wait(200);
          return { log, panelOpen: !!host.shadowRoot!.querySelector('[part~="panel"]') };
        },
        action,
        waitForOpen,
      );

    it('emits one pdsMultiselectClose and no dismiss when removed from the page while open', async () => {
      const { page } = await setUp();

      expect((await toggleThen(page, 'remove', { waitForOpen: true })).log).toEqual(['open', 'close']);
    });

    it('emits pdsMultiselectOpen then pdsMultiselectClose when removed before the panel is positioned', async () => {
      const { page } = await setUp();

      expect((await toggleThen(page, 'remove')).log).toEqual(['open', 'close']);
    });

    it('stays open without a pdsMultiselectClose when moved in one operation', async () => {
      const { page } = await setUp();

      expect(await toggleThen(page, 'move')).toEqual({ log: ['open'], panelOpen: true });
    });

    it('styles the panel through ::part(panel)', async () => {
      const { page } = await setUp();
      await page.addStyleTag({ content: 'pds-multiselect::part(panel) { z-index: 1234; }' });

      await openBuiltInTrigger(page);

      expect(
        await page.evaluate(() => {
          const panel = document.querySelector('pds-multiselect')!.shadowRoot!.querySelector('[part~="panel"]')!;
          return getComputedStyle(panel).zIndex;
        })
      ).toBe('1234');
      expect(await axeViolations(page)).toBe('');
    });
  });

  describe('required validation message', () => {
    const DEFAULT_MESSAGE = 'Please select at least one option.';
    type WithInternals = HTMLElement & { testInternals?: ElementInternals };

    // A form-associated element's validity lives on its ElementInternals, which the host doesn't expose.
    const exposeInternals = (page: Page) =>
      page.evaluateOnNewDocument(() => {
        const attach = HTMLElement.prototype.attachInternals;
        HTMLElement.prototype.attachInternals = function (this: WithInternals) {
          const internals = attach.call(this);
          this.testInternals = internals;
          return internals;
        };
      });

    const setUp = async (attributes = '') => {
      const page = await newE2EPage();
      const errors: string[] = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.type() === 'error') errors.push(message.text());
      });
      await exposeInternals(page);
      await page.setContent(`
        <form>
          <pds-multiselect component-id="tags" label="Tags" name="tags" required ${attributes}>
            <option value="1">Bestsellers</option>
          </pds-multiselect>
        </form>
      `);
      await page.waitForChanges();
      return { page, errors };
    };

    const validity = (page: Page) =>
      page.$eval('pds-multiselect', (el: WithInternals) => ({
        valueMissing: el.testInternals?.validity.valueMissing,
        message: el.testInternals?.validationMessage,
      }));

    const setRequiredMessage = async (page: Page, message: string | null) => {
      await page.$eval(
        'pds-multiselect',
        (el: HTMLElement & { requiredMessage: string | null }, value) => {
          el.requiredMessage = value;
        },
        message,
      );
      await page.waitForChanges();
    };

    it('reports the default message when nothing is selected', async () => {
      const { page, errors } = await setUp();

      expect(await validity(page)).toEqual({ valueMissing: true, message: DEFAULT_MESSAGE });
      expect(errors).toEqual([]);
      expect(formatViolations(await runAxe(page))).toBe('');
    });

    it('reports required-message, and its new text when it changes', async () => {
      const { page } = await setUp('required-message="Choisissez au moins une option."');
      expect(await validity(page)).toEqual({ valueMissing: true, message: 'Choisissez au moins une option.' });

      await setRequiredMessage(page, 'Choisissez une option.');
      expect(await validity(page)).toEqual({ valueMissing: true, message: 'Choisissez une option.' });
    });

    it('falls back to the default, without throwing, for an empty or null required-message', async () => {
      const { page, errors } = await setUp('required-message=""');
      expect(await validity(page)).toEqual({ valueMissing: true, message: DEFAULT_MESSAGE });

      await setRequiredMessage(page, 'Choose one.');
      await setRequiredMessage(page, null);
      expect(await validity(page)).toEqual({ valueMissing: true, message: DEFAULT_MESSAGE });
      expect(errors).toEqual([]);
    });

    it('updates when required is turned off and back on', async () => {
      const { page } = await setUp();

      await page.$eval('pds-multiselect', (el: HTMLPdsMultiselectElement) => {
        el.required = false;
      });
      await page.waitForChanges();
      expect(await validity(page)).toEqual({ valueMissing: false, message: '' });

      await page.$eval('pds-multiselect', (el: HTMLPdsMultiselectElement) => {
        el.required = true;
      });
      await page.waitForChanges();
      expect(await validity(page)).toEqual({ valueMissing: true, message: DEFAULT_MESSAGE });
    });

    it('clears once an option is selected', async () => {
      const { page } = await setUp('required-message="Choose one."');

      await page.$eval('pds-multiselect', (el: HTMLPdsMultiselectElement) => {
        el.value = ['1'];
      });
      await page.waitForChanges();

      expect(await validity(page)).toEqual({ valueMissing: false, message: '' });
    });
  });

  describe('required trigger', () => {
    const render = async (attributes: string) => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags" ${attributes}>
          <option value="1">Bestsellers</option>
          <option value="2">Webinar</option>
        </pds-multiselect>
      `);
      await page.waitForChanges();
      return page;
    };

    for (const [variant, attributes, selector] of [
      ['built-in trigger', '', '.pds-multiselect__trigger'],
      ['inline-pill toggle', 'selected-display="pill" pill-position="inline"', '.pds-multiselect__pill-toggle'],
    ]) {
      const trigger = `pds-multiselect >>> ${selector}`;

      describe(`with the ${variant}`, () => {
        it('exposes the same trigger, with no axe violations, whether or not it is required', async () => {
          const page = await render(`${attributes} required`);
          const exposed = async () => {
            const root = (await page.$(trigger)) ?? undefined;
            const { role, name, expanded, haspopup, required } =
              (await page.accessibility.snapshot({ root, interestingOnly: false })) ?? {};
            return { role, name, expanded, haspopup, required };
          };
          const button = { role: 'button', name: 'Tags', expanded: false, haspopup: 'listbox' };

          expect(await exposed()).toEqual(button);
          expect(formatViolations(await runAxe(page))).toBe('');

          await page.$eval('pds-multiselect', (el: HTMLPdsMultiselectElement) => {
            el.required = false;
          });
          await page.waitForChanges();

          expect(await exposed()).toEqual(button);
          expect(formatViolations(await runAxe(page))).toBe('');
        });

        it('opens, selects and closes from the keyboard when required', async () => {
          const page = await render(`${attributes} required`);
          await page.focus(trigger);

          await page.keyboard.press('ArrowDown');
          await waitForSearchFocus(page);
          await page.keyboard.press('ArrowDown');
          await page.keyboard.press('Enter');
          await page.waitForChanges();
          expect(await page.$eval('pds-multiselect', (el: HTMLPdsMultiselectElement) => el.value)).toEqual(['1']);

          await page.keyboard.press('Escape');
          await page.waitForChanges();
          expect(await isPanelOpen(page)).toBe(false);
          expect(await page.$eval(trigger, el => (el.getRootNode() as ShadowRoot).activeElement === el)).toBe(true);
        });
      });
    }
  });

  describe('axe', () => {
    it('finds no violations when open from the built-in trigger', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags" value='["1"]'>
          <option value="1">Bestsellers</option>
          <option value="2">Webinar</option>
        </pds-multiselect>
      `);
      await openBuiltInTrigger(page);

      expect(await axeViolations(page)).toBe('');
    });

    it('finds no violations when open with an error message', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags" invalid error-message="Choose at least one tag">
          <option value="1">Bestsellers</option>
        </pds-multiselect>
      `);
      await openBuiltInTrigger(page);

      expect(await axeViolations(page)).toBe('');
    });

    it('finds no violations when open from a slotted trigger', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags" hide-label>
          <option value="1">Bestsellers</option>
          <button slot="trigger" type="button" id="cell">Add tag</button>
        </pds-multiselect>
      `);
      await page.click('#cell');
      await waitForSearchFocus(page);

      expect(await axeViolations(page)).toBe('');
    });

    it('finds no violations with chip display, a highlighted option action and a footer', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-multiselect component-id="tags" label="Tags" hide-label option-display="chip" option-actions>
          <button slot="trigger" type="button" id="cell">Add tag</button>
          <button slot="footer" type="button">Manage tags</button>
        </pds-multiselect>
      `);
      await setOptions(page, [
        ...actionOptions,
        { id: '3', text: 'Archived', actionIcon: 'info-circle', actionLabel: 'View {text}' },
        { id: '4', text: 'Free' },
      ]);
      await page.click('#cell');
      await waitForSearchFocus(page);
      await page.keyboard.press('ArrowDown');
      await page.waitForChanges();

      expect(await axeViolations(page)).toBe('');
    });
  });
});

describe('pds-multiselect truncation', () => {
  const longPlaceholder = 'Choose the tags that apply to this product';
  const firstTag = `First_${'x'.repeat(60)}`;
  const secondTag = `Second_${'x'.repeat(60)}`;

  const tooltips = (page: Page) =>
    page.$$eval('.pds-truncation-tooltip', els => els.map(el => el.textContent.trim()));

  const narrow = async (value: string[] = []) => {
    const page = await newE2EPage();
    await pinHover(page, true);
    await page.setContent(
      `<pds-multiselect component-id="tags" label="Tags" style="width: 180px" placeholder="${longPlaceholder}"></pds-multiselect>`,
    );
    await setOptions(page, [{ id: '1', text: firstTag }, { id: '2', text: secondTag }]);
    if (value.length > 0) {
      await page.$eval('pds-multiselect', (el: HTMLElement & { value?: string[] }, ids) => { el.value = ids; }, value);
      await page.waitForChanges();
    }
    return page;
  };

  describe('trigger text', () => {
    // Shown while nothing is selected, and permanently when pills sit below the trigger, so it is
    // the field's only visible description rather than filler over a field being typed into.
    it('reveals the whole placeholder on hover while the trigger clips it', async () => {
      const page = await narrow();

      expect(
        await page.$eval('pds-multiselect', el => {
          const text = el.shadowRoot.querySelector('.pds-multiselect__trigger-text');
          return text.scrollWidth > text.clientWidth;
        }),
      ).toBe(true);

      await (await page.find('pds-multiselect >>> .pds-multiselect__trigger')).hover();
      await page.waitForSelector('.pds-truncation-tooltip--visible');

      expect(await tooltips(page)).toEqual([longPlaceholder]);
    });

    // The trigger button is the tab stop; a second one on the text inside it would be nameless.
    it('reveals it on keyboard focus, adding no tab stop of its own', async () => {
      const page = await narrow();

      // Focus the way a key press does, not with one: every worker's page shares one browser, and a page
      // another worker just opened takes window focus, so a Tab here can land nowhere.
      await page.$eval('pds-multiselect', el =>
        el.shadowRoot.querySelector<HTMLElement>('button.pds-multiselect__trigger').focus({ focusVisible: true } as FocusOptions),
      );
      await page.waitForSelector('.pds-truncation-tooltip--visible');

      expect(await tooltips(page)).toEqual([longPlaceholder]);
      expect(
        await page.$eval('pds-multiselect', el =>
          el.shadowRoot.querySelector('.pds-multiselect__trigger-text').getAttribute('tabindex'),
        ),
      ).toBeNull();
    });

    it('follows the text the trigger shows now, so a count that fits reveals nothing', async () => {
      const page = await narrow(['1', '2']);

      expect(
        await page.$eval('pds-multiselect', el =>
          el.shadowRoot.querySelector('.pds-multiselect__trigger-text').textContent,
        ),
      ).toBe('2 items');

      await (await page.find('pds-multiselect >>> .pds-multiselect__trigger')).hover();
      await settle(200);

      expect(await tooltips(page)).toEqual([]);
    });

    // There the placeholder sits beside the chevron button rather than inside it, so the
    // surface around both is what hover and the chevron's focus have in common.
    it('reveals the placeholder the inline pill trigger clips, on hover and on focus', async () => {
      const page = await newE2EPage();
      await pinHover(page, true);
      await page.setContent(
        `<pds-multiselect component-id="tags" label="Tags" style="width: 180px" selected-display="pill" placeholder="${longPlaceholder}"></pds-multiselect>`,
      );
      await setOptions(page, [{ id: '1', text: firstTag }]);

      await (await page.find('pds-multiselect >>> .pds-multiselect__trigger--pill-inline')).hover();
      await page.waitForSelector('.pds-truncation-tooltip--visible');
      expect(await tooltips(page)).toEqual([longPlaceholder]);

      await page.mouse.move(0, 0);
      await settle(300);
      // The chevron is the tab stop here; focused as a key press would, for the reason given above.
      await page.$eval('pds-multiselect', el =>
        el.shadowRoot.querySelector<HTMLElement>('.pds-multiselect__pill-toggle').focus({ focusVisible: true } as FocusOptions),
      );
      await page.waitForSelector('.pds-truncation-tooltip--visible');

      expect(await tooltips(page)).toEqual([longPlaceholder]);
      expect(
        await page.$eval('pds-multiselect', el =>
          el.shadowRoot.querySelector('.pds-multiselect__trigger-text').getAttribute('tabindex'),
        ),
      ).toBeNull();
    });

    it('shows nothing while the pointer is in the open panel, a child of the same host', async () => {
      const page = await narrow();
      await openBuiltInTrigger(page);

      await (await page.find('pds-multiselect >>> .pds-multiselect__option')).hover();
      await settle(200);

      expect(await tooltips(page)).toEqual([]);
    });
  });

  describe('selected items list', () => {
    const openWithSelections = async () => {
      const page = await narrow(['1', '2']);
      await openBuiltInTrigger(page);
      return page;
    };

    const rows = (page: Page) => page.$$('pds-multiselect >>> .pds-multiselect__selected-item');

    // Nothing around them takes focus, so each clipped row carries the tab stop its tooltip needs.
    it('gives every clipped row its own tab stop', async () => {
      const page = await openWithSelections();

      expect(
        await page.$eval('pds-multiselect', el =>
          Array.from(el.shadowRoot.querySelectorAll('.pds-multiselect__selected-item')).map(item => ({
            clipped: item.scrollWidth > item.clientWidth,
            tabindex: item.getAttribute('tabindex'),
          })),
        ),
      ).toEqual([
        { clipped: true, tabindex: '0' },
        { clipped: true, tabindex: '0' },
      ]);
    });

    it('reveals the hovered row beside that row, not the list', async () => {
      const page = await openWithSelections();

      await (await rows(page))[1].hover();
      await page.waitForSelector('.pds-truncation-tooltip--visible');

      // It opens above its anchor, so an anchor on the hovered row leaves it between the two
      // rows; anchored to the list instead it would clear the first row's top edge as well.
      const placement = await page.evaluate(() => {
        const items = document
          .querySelector('pds-multiselect')
          .shadowRoot.querySelectorAll('.pds-multiselect__selected-item');
        const tip = document.querySelector('.pds-truncation-tooltip').getBoundingClientRect();
        return {
          aboveHoveredRow: tip.bottom <= items[1].getBoundingClientRect().top,
          belowFirstRowTop: tip.bottom > items[0].getBoundingClientRect().top,
        };
      });

      expect(await tooltips(page)).toEqual([secondTag]);
      expect(placement).toEqual({ aboveHoveredRow: true, belowFirstRowTop: true });
    });

    it('rebinds the rows a changed selection renders', async () => {
      const page = await openWithSelections();

      await page.$eval('pds-multiselect', (el: HTMLElement & { value?: string[] }) => { el.value = ['2']; });
      await page.waitForChanges();

      const remaining = await rows(page);
      expect(remaining).toHaveLength(1);

      await remaining[0].hover();
      await page.waitForSelector('.pds-truncation-tooltip--visible');

      expect(await tooltips(page)).toEqual([secondTag]);
    });

    // The panel re-renders on every keystroke, and re-binding then would tear down a tooltip the
    // pointer is still inside.
    it('keeps the rows bound while searching re-renders the panel', async () => {
      const page = await openWithSelections();

      await page.keyboard.type('First');
      await page.waitForChanges();

      await (await rows(page))[0].hover();
      await page.waitForSelector('.pds-truncation-tooltip--visible');

      expect(await tooltips(page)).toEqual([firstTag]);
    });

    // The rows sit between the search input and the options, whose checkboxes Tab jumps past.
    describe('by keyboard', () => {
      const focused = (page: Page) =>
        page.evaluate(() => {
          const inner = document.querySelector('pds-multiselect').shadowRoot.activeElement;
          if (inner?.classList.contains('pds-multiselect__selected-item')) return inner.textContent;
          if (inner?.classList.contains('pds-multiselect__search-input')) return 'search';
          if (inner?.classList.contains('pds-multiselect__trigger')) return 'trigger';
          return document.activeElement?.id;
        });

      const press = async (page: Page, key: 'Tab' | 'Shift+Tab') => {
        if (key === 'Shift+Tab') await page.keyboard.down('Shift');
        await page.keyboard.press('Tab');
        if (key === 'Shift+Tab') await page.keyboard.up('Shift');
        await page.waitForChanges();
        await settle();
        return focused(page);
      };

      it('tabs from the search input through each clipped row to the footer, and back', async () => {
        const page = await narrow(['1', '2']);
        await page.$eval('pds-multiselect', el => {
          el.insertAdjacentHTML('beforeend', '<div slot="footer"><button type="button" id="manage">Manage tags</button></div>');
        });
        await page.waitForChanges();
        await openBuiltInTrigger(page);

        expect(await press(page, 'Tab')).toBe(firstTag);
        await page.waitForSelector('.pds-truncation-tooltip--visible');
        expect(await tooltips(page)).toEqual([firstTag]);

        expect(await press(page, 'Tab')).toBe(secondTag);
        expect(await press(page, 'Tab')).toBe('manage');
        expect(await press(page, 'Shift+Tab')).toBe(secondTag);
        expect(await press(page, 'Shift+Tab')).toBe(firstTag);
        expect(await press(page, 'Shift+Tab')).toBe('search');
        expect(await isPanelOpen(page)).toBe(true);
      });

      it('closes onto the trigger when Tab leaves the last row with no footer', async () => {
        const page = await openWithSelections();

        expect(await press(page, 'Tab')).toBe(firstTag);
        expect(await press(page, 'Tab')).toBe(secondTag);
        expect(await press(page, 'Tab')).toBe('trigger');
        expect(await isPanelOpen(page)).toBe(false);
      });
    });

    it('has no axe violations while the rows are clipped', async () => {
      const page = await openWithSelections();

      expect(await axeViolations(page)).toBe('');
    });
  });
});

describe('pds-multiselect form reset', () => {
  const EMPTY = { value: [], shown: 'Select...', submitted: [], valid: true };

  const setUp = async (attributes = '') => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <pds-multiselect component-id="tags" label="Tags" name="tags" ${attributes}>
          <option value="1">Bestsellers</option>
          <option value="2">Webinar</option>
        </pds-multiselect>
      </form>
    `);
    await page.waitForChanges();
    const changes = await page.spyOnEvent('pdsMultiselectChange');
    return { page, changes };
  };

  const state = (page: Page) =>
    page.$eval('pds-multiselect', (el: HTMLPdsMultiselectElement) => {
      const form = el.closest('form')!;
      return {
        value: el.value,
        shown: el.shadowRoot!.querySelector('.pds-multiselect__trigger-text')!.textContent!.trim(),
        submitted: new FormData(form).getAll('tags'),
        valid: form.checkValidity(),
      };
    });

  const reset = async (page: Page) => {
    await page.$eval('form', (form: HTMLFormElement) => form.reset());
    await page.waitForChanges();
  };

  it('empties the selection after a pick, without emitting pdsMultiselectChange', async () => {
    const { page, changes } = await setUp();
    expect(await state(page)).toEqual(EMPTY);

    await openBuiltInTrigger(page);
    await (await page.findAll('pds-multiselect >>> .pds-multiselect__option'))[1].click();
    await page.keyboard.press('Escape');
    await page.waitForChanges();
    expect(await state(page)).toEqual({ value: ['2'], shown: 'Webinar', submitted: ['2'], valid: true });
    expect(changes).toHaveReceivedEventTimes(1);

    await reset(page);
    expect(await state(page)).toEqual(EMPTY);
    expect(changes).toHaveReceivedEventTimes(1);
  });

  it('empties a selection it started with, rather than restoring it', async () => {
    const { page, changes } = await setUp(`value='["1","2"]'`);
    expect(await state(page)).toEqual({ value: ['1', '2'], shown: '2 items', submitted: ['1', '2'], valid: true });

    await reset(page);
    expect(await state(page)).toEqual(EMPTY);
    expect(changes).toHaveReceivedEventTimes(0);
  });

  it("fires the form's reset event while it still holds the old selection", async () => {
    const { page } = await setUp(`value='["1"]'`);

    const valueAtReset = await page.$eval('form', (form: HTMLFormElement) => {
      let seen: string[] = [];
      form.addEventListener('reset', () => (seen = [...form.querySelector('pds-multiselect')!.value]), { once: true });
      form.reset();
      return seen;
    });
    await page.waitForChanges();

    expect(valueAtReset).toEqual(['1']);
    expect((await state(page)).value).toEqual([]);
  });

  it('stays empty when reset after clear()', async () => {
    const { page, changes } = await setUp(`value='["1"]'`);
    await page.$eval('pds-multiselect', (el: HTMLPdsMultiselectElement) => el.clear());
    await page.waitForChanges();
    expect(changes).toHaveReceivedEventTimes(1);

    await reset(page);
    expect(await state(page)).toEqual(EMPTY);
    expect(changes).toHaveReceivedEventTimes(1);
  });

  it('leaves a field that was never picked from as it was', async () => {
    const { page, changes } = await setUp();

    await reset(page);
    expect(await state(page)).toEqual(EMPTY);
    expect(changes).toHaveReceivedEventTimes(0);
  });

  it('is invalid after a reset when required, even if it started with a selection', async () => {
    const { page } = await setUp(`required value='["1"]'`);
    expect((await state(page)).valid).toBe(true);

    await reset(page);
    expect(await state(page)).toEqual({ ...EMPTY, valid: false });
  });

  it('closes an open panel, clears its search and gives focus back to the trigger', async () => {
    const { page } = await setUp(`value='["1"]'`);
    const closes = await page.spyOnEvent('pdsMultiselectClose');
    await openBuiltInTrigger(page);
    await page.keyboard.type('web');
    await page.waitForChanges();

    await reset(page);

    expect(await isPanelOpen(page)).toBe(false);
    expect(closes).toHaveReceivedEventTimes(1);
    expect(await state(page)).toEqual(EMPTY);
    expect(
      await page.$eval('pds-multiselect', el => {
        const trigger = el.shadowRoot!.querySelector('.pds-multiselect__trigger')!;
        return { focused: el.shadowRoot!.activeElement === trigger, expanded: trigger.getAttribute('aria-expanded') };
      }),
    ).toEqual({ focused: true, expanded: 'false' });
    expect(await axeViolations(page)).toBe('');

    await openBuiltInTrigger(page);
    expect(
      await page.$eval('pds-multiselect', el => ({
        search: el.shadowRoot!.querySelector<HTMLInputElement>('.pds-multiselect__search-input')!.value,
        options: el.shadowRoot!.querySelectorAll('.pds-multiselect__option').length,
      })),
    ).toEqual({ search: '', options: 2 });
  });

  it('gives focus back to the trigger when it sits in another shadow root', async () => {
    const page = await newE2EPage();
    await page.setContent('<main></main>');
    await page.evaluate(() => {
      customElements.define(
        'reset-host',
        class extends HTMLElement {
          constructor() {
            super();
            this.attachShadow({ mode: 'open' }).innerHTML = `
              <form>
                <pds-multiselect component-id="tags" label="Tags" name="tags" value='["1"]'>
                  <option value="1">Bestsellers</option>
                  <option value="2">Webinar</option>
                </pds-multiselect>
              </form>`;
          }
        },
      );
      document.querySelector('main')!.appendChild(document.createElement('reset-host'));
    });
    const multiselect = await page.waitForFunction(() => {
      const el = document.querySelector('reset-host')?.shadowRoot?.querySelector('pds-multiselect');
      return el?.shadowRoot?.querySelector('.pds-multiselect__trigger') ? el : null;
    });
    const trigger = await multiselect.evaluateHandle(el => el!.shadowRoot!.querySelector('.pds-multiselect__trigger'));
    await trigger.asElement()!.click();
    await page.waitForFunction(
      el => el!.shadowRoot!.activeElement?.classList.contains('pds-multiselect__search-input'),
      {},
      multiselect,
    );

    await multiselect.evaluate(el => el!.closest('form')!.reset());
    await page.waitForChanges();

    expect(
      await multiselect.evaluate(el => ({
        open: !!el!.shadowRoot!.querySelector('.pds-multiselect__panel'),
        trigger: !!el!.shadowRoot!.activeElement?.classList.contains('pds-multiselect__trigger'),
        value: (el as HTMLPdsMultiselectElement).value,
      })),
    ).toEqual({ open: false, trigger: true, value: [] });
  });

  it("leaves focus on a control inside the slotted trigger", async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <pds-multiselect component-id="tags" label="Tags" name="tags" hide-label value='["1"]'>
          <option value="1">Bestsellers</option>
          <option value="2">Webinar</option>
          <div slot="trigger" id="trigger" tabindex="0"><button type="button" id="inner">Pick tags</button></div>
        </pds-multiselect>
      </form>
    `);
    await page.waitForChanges();
    await page.click('#inner');
    await waitForSearchFocus(page);

    await page.evaluate(() => document.getElementById('inner')!.focus());
    await page.waitForChanges();
    await settle();
    expect(await isPanelOpen(page)).toBe(true);

    await page.$eval('form', (form: HTMLFormElement) => form.reset());
    await page.waitForChanges();

    expect(await isPanelOpen(page)).toBe(false);
    expect(await activeId(page)).toBe('inner');
  });

  it('leaves focus where it is when it was outside the open panel', async () => {
    const { page } = await setUp(`value='["1"]'`);
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button type="button" id="outside">Outside</button>'));
    await openBuiltInTrigger(page);

    await page.evaluate(() => {
      document.getElementById('outside')!.focus();
      document.querySelector('form')!.reset();
    });
    await page.waitForChanges();
    await settle();

    expect(await activeId(page)).toBe('outside');
  });

  it('has no axe violations after a reset', async () => {
    const { page } = await setUp(`value='["1"]'`);
    await reset(page);

    expect(await axeViolations(page)).toBe('');
  });
});

describe('pds-multiselect inside another shadow root', () => {
  const setUp = async ({ slottedTrigger = false, latency = 0 } = {}) => {
    const page = await newE2EPage();
    await page.setContent('<button type="button" id="page-outside">Page outside</button><main></main>');
    if (latency > 0) await page.emulateNetworkConditions({ download: 10_000_000, upload: 10_000_000, latency });
    await page.evaluate(slottedTrigger => {
      customElements.define(
        'multiselect-shadow-host',
        class extends HTMLElement {
          constructor() {
            super();
            this.attachShadow({ mode: 'open' }).innerHTML = `
              <input id="before" aria-label="Before" />
              <pds-multiselect component-id="tags" label="Tags">
                <option value="1">Bestsellers</option>
                <option value="2">Webinar</option>
                ${slottedTrigger ? '<button slot="trigger" type="button" id="trigger">Pick tags</button>' : ''}
                <a slot="footer" href="#tags" id="footer-link">Manage tags</a>
              </pds-multiselect>
              <input id="after" aria-label="After" />`;
          }
        },
      );
      document.querySelector('main')!.appendChild(document.createElement('multiselect-shadow-host'));
    }, slottedTrigger);
    await page.waitForFunction(
      () =>
        !!document
          .querySelector('multiselect-shadow-host')!
          .shadowRoot!.querySelector('pds-multiselect')
          ?.shadowRoot?.querySelector('.pds-multiselect__wrapper'),
    );
    return page;
  };

  const find = (page: Page, selector: string) => page.find(`multiselect-shadow-host >>> ${selector}`);

  const isOpen = async (page: Page) => !!(await find(page, '.pds-multiselect__panel'));

  const trigger = async (page: Page) =>
    (await find(page, '[slot="trigger"]')) ?? (await find(page, '.pds-multiselect__trigger'));

  const focused = (page: Page) =>
    page.evaluate(() => {
      const active = document.querySelector('multiselect-shadow-host')!.shadowRoot!.activeElement;
      if (active?.localName !== 'pds-multiselect') return active?.id ?? document.activeElement?.id;
      const inner = active.shadowRoot!.activeElement!;
      if (inner.classList.contains('pds-multiselect__search-input')) return 'search';
      if (inner.classList.contains('pds-multiselect__trigger')) return 'trigger';
      return inner.localName;
    });

  const focusInside = async (page: Page, target: 'pds-checkbox' | 'trigger' | 'search') => {
    const selectors = { 'pds-checkbox': '.pds-multiselect__option pds-checkbox >>> input', search: '.pds-multiselect__search-input' };
    await (target === 'trigger' ? await trigger(page) : await find(page, selectors[target]))!.focus();
    await settle();
  };

  const press = async (page: Page, keys: ('Tab' | 'Shift+Tab')[]) => {
    const visited: string[] = [];
    for (const key of keys) {
      if (key === 'Shift+Tab') await page.keyboard.down('Shift');
      await page.keyboard.press('Tab');
      if (key === 'Shift+Tab') await page.keyboard.up('Shift');
      await page.waitForChanges();
      await settle();
      visited.push(await focused(page));
    }
    return visited;
  };

  const open = async (page: Page) => {
    await (await trigger(page))!.click();
    await page.waitForFunction(() => {
      const active = document.querySelector('multiselect-shadow-host')!.shadowRoot!.activeElement;
      return active?.shadowRoot?.activeElement?.classList.contains('pds-multiselect__search-input');
    });
    // Focus-out is ignored while the panel is opening; move focus once that window has passed.
    await settle(100);
    expect(await isOpen(page)).toBe(true);
  };

  it.each([
    ['the built-in trigger', false],
    ['a slotted trigger', true],
  ])('stays open as focus moves between the search field, the footer, an option and %s, and closes to it on Escape', async (_, slottedTrigger) => {
    const page = await setUp({ slottedTrigger });
    await open(page);

    expect(await press(page, ['Tab', 'Shift+Tab'])).toEqual(['footer-link', 'search']);
    expect(await isOpen(page)).toBe(true);

    for (const target of ['pds-checkbox', 'trigger', 'search'] as const) {
      await focusInside(page, target);
      expect(await focused(page)).toBe(target);
      expect(await isOpen(page)).toBe(true);
    }
    expect(await axeViolations(page)).toBe('');

    await page.keyboard.press('Escape');
    await page.waitForChanges();
    expect(await isOpen(page)).toBe(false);
    expect(await focused(page)).toBe('trigger');
  });

  it('closes on Tab past the footer without a dismiss, and focus moves on to the next field', async () => {
    const page = await setUp();
    const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');
    const close = await page.spyOnEvent('pdsMultiselectClose');
    await open(page);

    expect(await press(page, ['Tab', 'Tab'])).toEqual(['footer-link', 'after']);
    expect(await isOpen(page)).toBe(false);
    expect(dismiss).toHaveReceivedEventTimes(0);
    expect(close).toHaveReceivedEventTimes(1);
  });

  it('closes with a dismiss on a click on a field in the same shadow root or on the page', async () => {
    const page = await setUp();
    const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');
    const close = await page.spyOnEvent('pdsMultiselectClose');
    await open(page);

    await (await find(page, '#after'))!.click();
    await page.waitForChanges();
    await settle();
    expect(await isOpen(page)).toBe(false);
    expect(await focused(page)).toBe('after');
    expect(dismiss).toHaveReceivedEventTimes(1);
    expect(close).toHaveReceivedEventTimes(1);

    await open(page);
    await page.click('#page-outside');
    await page.waitForChanges();
    await settle();
    expect(await isOpen(page)).toBe(false);
    expect(await focused(page)).toBe('page-outside');
    expect(dismiss).toHaveReceivedEventTimes(2);
    expect(close).toHaveReceivedEventTimes(2);
  });

  // The page's styles hide a multiselect until it loads, but not in another shadow root. Latency keeps
  // pds-icon loading after the first render, and Stencil holds the next render, adding the panel, until it loads.
  it('focuses the search input when the trigger is clicked before its child components have loaded', async () => {
    const page = await setUp({ latency: 800 });
    expect((await find(page, 'pds-multiselect'))!.classList.contains('hydrated')).toBe(false);

    await open(page);
    expect(await focused(page)).toBe('search');
  });

  it('closes with a dismiss when focus leaves the search input while the panel is still opening', async () => {
    const page = await setUp();
    await page.waitForFunction(() => document.querySelector('multiselect-shadow-host')!.shadowRoot!.querySelector('pds-multiselect')!.classList.contains('hydrated'));
    const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');
    const focusedSearchFirst = await page.evaluate(async () => {
      const root = document.querySelector('multiselect-shadow-host')!.shadowRoot!;
      const multiselectRoot = root.querySelector('pds-multiselect')!.shadowRoot!;
      const trigger = multiselectRoot.querySelector<HTMLButtonElement>('.pds-multiselect__trigger')!;
      trigger.focus();
      trigger.click();
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      const searchFocused = !!multiselectRoot.activeElement?.classList.contains('pds-multiselect__search-input');
      root.querySelector<HTMLInputElement>('#after')!.focus();
      return searchFocused;
    });
    expect(focusedSearchFirst).toBe(true);

    await settle(100);
    expect(await isOpen(page)).toBe(false);
    expect(await focused(page)).toBe('after');
    expect(dismiss).toHaveReceivedEventTimes(1);
  });

  describe('before the panel has finished opening', () => {
    const builtInTrigger = 'multiselect-shadow-host >>> .pds-multiselect__trigger';

    const hydrated = (page: Page, selector: string) =>
      page.evaluate(
        selector =>
          Array.from(
            document.querySelector('multiselect-shadow-host')!.shadowRoot!.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll(selector),
          ).map(el => el.classList.contains('hydrated')),
        selector,
      );

    const settleLoads = async (page: Page) => {
      await page.waitForFunction(() =>
        document.querySelector('multiselect-shadow-host')!.shadowRoot!.querySelector('pds-multiselect')!.classList.contains('hydrated'),
      );
      await page.waitForChanges();
      await settle();
    };

    it('stays closed with focus where it moved when focus leaves before the panel renders', async () => {
      const page = await setUp({ latency: 800 });
      const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');
      await page.click(builtInTrigger);
      await settle(100);
      expect(await hydrated(page, '.pds-multiselect__icon')).toEqual([false]);

      await page.click('#page-outside');
      await settleLoads(page);
      expect(await isOpen(page)).toBe(false);
      expect(await focused(page)).toBe('page-outside');
      expect(dismiss).toHaveReceivedEventTimes(1);
    });

    it('closes with focus where it moved when focus leaves the trigger while opening, before the panel renders', async () => {
      const page = await setUp({ latency: 800 });
      const dismiss = await page.spyOnEvent('pdsMultiselectDismiss');
      await page.evaluate(() => {
        const root = document.querySelector('multiselect-shadow-host')!.shadowRoot!;
        const trigger = root.querySelector('pds-multiselect')!.shadowRoot!.querySelector<HTMLButtonElement>('.pds-multiselect__trigger')!;
        trigger.focus();
        trigger.click();
        root.querySelector<HTMLInputElement>('#after')!.focus();
      });
      expect(await hydrated(page, '.pds-multiselect__icon')).toEqual([false]);

      await settleLoads(page);
      expect(await isOpen(page)).toBe(false);
      expect(await focused(page)).toBe('after');
      expect(dismiss).toHaveReceivedEventTimes(1);
    });

    it('keeps focus on the trigger when Escape closes it before its options load', async () => {
      const page = await setUp({ latency: 800 });
      await page.click(builtInTrigger);
      await page.waitForFunction(
        () =>
          !!document.querySelector('multiselect-shadow-host')!.shadowRoot!.querySelector('pds-multiselect')!.shadowRoot!.querySelector('.pds-multiselect__panel'),
      );
      expect(await hydrated(page, 'pds-checkbox')).toEqual([false, false]);

      await page.keyboard.press('Escape');
      await settleLoads(page);
      expect(await isOpen(page)).toBe(false);
      expect(await focused(page)).toBe('trigger');
    });
  });
});

describe('pds-multiselect after a move', () => {
  const setUp = async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div>
        <pds-multiselect component-id="tags" label="Tags" hide-label>
          <optgroup label="Topics">
            <option value="1">Bestsellers</option>
            <option value="2">Webinar</option>
          </optgroup>
          <button slot="trigger" type="button" id="first-trigger">Pick tags</button>
        </pds-multiselect>
      </div>
      <div id="second"></div>
    `);
    await page.waitForChanges();
    return page;
  };

  // None of these change what the default slot holds, so only the observer can see them.
  const changeAround = (page: Page, moveFirst: boolean) =>
    page.evaluate(moveFirst => {
      const host = document.querySelector('pds-multiselect')!;
      const second = document.getElementById('second')!;
      if (moveFirst) second.appendChild(host);
      else host.remove();

      const group = host.querySelector('optgroup')!;
      group.querySelector('option[value="1"]')!.textContent = 'Best sellers';
      group.querySelector('option[value="2"]')!.remove();
      group.append(new Option('Course', '3'));
      const trigger = document.createElement('button');
      trigger.type = 'button';
      trigger.slot = 'trigger';
      trigger.id = 'second-trigger';
      trigger.textContent = 'Choose tags';
      host.querySelector('#first-trigger')!.replaceWith(trigger);

      if (!moveFirst) second.appendChild(host);
    }, moveFirst);

  const triggerState = (page: Page) =>
    page.$eval('#second-trigger', el => [el.getAttribute('aria-haspopup'), el.getAttribute('aria-expanded')]);

  it.each([
    ['after a move', true],
    ['while out of the page', false],
  ])('picks up option and trigger changes made %s', async (_, moveFirst) => {
    const page = await setUp();

    await changeAround(page, moveFirst);
    await page.waitForChanges();
    expect(await triggerState(page)).toEqual(['listbox', 'false']);

    await page.click('#second-trigger');
    await waitForSearchFocus(page);
    expect(await triggerState(page)).toEqual(['listbox', 'true']);
    expect(
      await page.$eval('pds-multiselect', el =>
        Array.from(el.shadowRoot!.querySelectorAll<HTMLPdsCheckboxElement>('.pds-multiselect__option pds-checkbox')).map(
          checkbox => checkbox.label,
        ),
      ),
    ).toEqual(['Best sellers', 'Course']);
    // An option is named by its checkbox's label, which renders in the checkbox's own shadow root a
    // tick after the rebuilt options do; axe run before that finds options without a name.
    await page.waitForFunction(() =>
      Array.from(document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('.pds-multiselect__option pds-checkbox')).every(
        checkbox => (checkbox.shadowRoot?.querySelector('label')?.textContent ?? '').trim() !== '',
      ),
    );
    expect(await axeViolations(page)).toBe('');

    await page.keyboard.press('Escape');
    await page.waitForChanges();
    expect(await activeId(page)).toBe('second-trigger');
    expect(await triggerState(page)).toEqual(['listbox', 'false']);

    await page.keyboard.press('Enter');
    await waitForSearchFocus(page);
    expect(await triggerState(page)).toEqual(['listbox', 'true']);
  });
});

describe('pds-multiselect moved in one operation', () => {
  const DEFAULT_DEBOUNCE = 300;

  type TestWindow = Window & {
    searches: string[];
    fetches: { search: string | null; result: string }[];
  };
  type MoveTarget = HTMLElement & { moveBefore(node: Node, child: Node | null): void };

  const setUp = async (attributes = '', children = '') => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 320px">
        <pds-multiselect component-id="tags" label="Tags" ${attributes}>${children}</pds-multiselect>
      </div>
      <div id="scroller" style="height: 240px; margin-top: 40px; overflow: auto">
        <div id="second" style="width: 320px; margin-top: 40px"></div>
        <div style="height: 1000px"></div>
      </div>
      <div style="height: 2000px"></div>
    `);
    await page.waitForSelector('pds-multiselect.hydrated');
    // A removed element's events don't reach the document, so this listens on the host.
    await page.$eval('pds-multiselect', el => {
      const win = window as unknown as TestWindow;
      win.searches = [];
      el.addEventListener('pdsMultiselectSearch', event => win.searches.push(event.detail.query));
    });
    return page;
  };

  // Holds each /api/tags request until the returned release() runs. Stencil's setContent handler continues
  // every request, and two handlers can't both settle one, so it gives way to this one.
  const holdTagRequests = async (page: Page) => {
    let holding = true;
    const held: (() => void)[] = [];
    page.removeAllListeners('request');
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname !== '/api/tags') {
        void request.continue();
        return;
      }
      const search = (url.searchParams.get('search') ?? '').toLowerCase();
      const body = JSON.stringify({ results: tagOptions.filter(option => option.text.toLowerCase().includes(search)) });
      const answer = () => void request.respond({ status: 200, contentType: 'application/json', body }).catch(() => undefined);
      if (holding) held.push(answer);
      else answer();
    });
    await page.evaluate(() => {
      const win = window as unknown as TestWindow;
      const realFetch = window.fetch.bind(window);
      win.fetches = [];
      window.fetch = (input, init) => {
        const url = new URL(String(input), location.href);
        if (url.pathname !== '/api/tags') return realFetch(input, init);
        const entry = { search: url.searchParams.get('search'), result: 'loading' };
        win.fetches.push(entry);
        return realFetch(input, init).then(
          response => {
            entry.result = 'answered';
            return response;
          },
          error => {
            entry.result = error.name;
            throw error;
          },
        );
      };
    });
    return () => {
      holding = false;
      held.splice(0).forEach(answer => answer());
    };
  };

  const fetches = (page: Page) => page.evaluate(() => (window as unknown as TestWindow).fetches);
  const searches = (page: Page) => page.evaluate(() => (window as unknown as TestWindow).searches);
  const fetchStarted = (page: Page) =>
    page.waitForFunction(() => (window as unknown as TestWindow).fetches.length > 0);
  const fetchesSettled = (page: Page) =>
    page.waitForFunction(() => (window as unknown as TestWindow).fetches.every(entry => entry.result !== 'loading'));

  const triggerText = (page: Page) =>
    page.$eval('pds-multiselect', el => el.shadowRoot!.querySelector('.pds-multiselect__trigger-text')!.textContent!.trim());

  const focusAndExpanded = (page: Page) =>
    page.$eval('pds-multiselect', el => {
      const trigger = el.querySelector('[slot="trigger"]') ?? el.shadowRoot!.querySelector('.pds-multiselect__trigger')!;
      const active = el.shadowRoot!.activeElement ?? document.activeElement;
      const focus =
        active === trigger ? 'trigger' : active?.classList.contains('pds-multiselect__search-input') ? 'search' : active?.tagName;
      return { focus, expanded: trigger.getAttribute('aria-expanded') };
    });

  const optionLabels = (page: Page) =>
    page.$eval('pds-multiselect', el =>
      Array.from(el.shadowRoot!.querySelectorAll<HTMLPdsCheckboxElement>('.pds-multiselect__option pds-checkbox')).map(
        checkbox => checkbox.label,
      ),
    );

  // moveBefore keeps focus in the search field, as a DOM morph does. appendChild would blur it, which closes the panel.
  const move = (page: Page) =>
    page.$eval('pds-multiselect', el => (document.getElementById('second') as MoveTarget).moveBefore(el, null));

  // In one step, so the search is still waiting on its debounce when the multiselect moves or goes.
  const typeSearchThen = (page: Page, action: 'move' | 'remove') =>
    page.$eval(
      'pds-multiselect',
      (el, action) => {
        const input = el.shadowRoot!.querySelector<HTMLInputElement>('.pds-multiselect__search-input')!;
        input.value = 'web';
        input.dispatchEvent(new Event('input'));
        if (action === 'remove') el.remove();
        else (document.getElementById('second') as MoveTarget).moveBefore(el, null);
      },
      action,
    );

  // Read in the frame after a scroll, so a panel that catches up a frame late fails.
  const panelPlacement = (page: Page, scroll?: 'container' | 'page') =>
    page.$eval(
      'pds-multiselect',
      async (el, scroll) => {
        if (scroll === 'container') document.getElementById('scroller')!.scrollTop += 30;
        if (scroll === 'page') window.scrollBy(0, 20);
        await new Promise(resolve => requestAnimationFrame(resolve));
        const panel = el.shadowRoot!.querySelector('[part~="panel"]')?.getBoundingClientRect();
        const trigger = el.shadowRoot!.querySelector('.pds-multiselect__trigger')!.getBoundingClientRect();
        return panel && {
          left: Math.round(panel.left - trigger.left),
          top: Math.round(panel.top - trigger.bottom),
          width: Math.round(panel.width - trigger.width),
        };
      },
      scroll,
    );

  it('keeps its panel under the trigger as a new scroll container, the page and the trigger change', async () => {
    const page = await setUp();
    await setOptions(page, tagOptions);
    await openBuiltInTrigger(page);
    const before = await panelPlacement(page);
    expect(before).toEqual({ left: 0, top: 12, width: 0 });

    await move(page);
    expect(await panelPlacement(page)).toEqual(before);
    expect(await axeViolations(page)).toBe('');
    expect(await panelPlacement(page, 'container')).toEqual(before);
    expect(await panelPlacement(page, 'page')).toEqual(before);

    await page.evaluate(() => {
      document.getElementById('second')!.style.width = '400px';
    });
    await settle(100);
    expect(await panelPlacement(page)).toEqual(before);
  });

  it.each([
    ['its own trigger', '', 'pds-multiselect >>> .pds-multiselect__trigger'],
    ['a slotted trigger', '<button slot="trigger" type="button" id="slotted">Add tag</button>', '#slotted'],
  ])('keeps focus in the search and closes on Escape with %s', async (_, children, triggerSelector) => {
    const page = await setUp('', children);
    await setOptions(page, tagOptions);
    const open = await page.spyOnEvent('pdsMultiselectOpen');
    const close = await page.spyOnEvent('pdsMultiselectClose');
    await (await page.find(triggerSelector)).click();
    await waitForSearchFocus(page);

    await move(page);
    expect(await focusAndExpanded(page)).toEqual({ focus: 'search', expanded: 'true' });

    await page.keyboard.press('Escape');
    await page.waitForChanges();
    expect(await isPanelOpen(page)).toBe(false);
    expect(await focusAndExpanded(page)).toEqual({ focus: 'trigger', expanded: 'false' });

    await page.keyboard.press('Enter');
    await waitForSearchFocus(page);
    await settle();
    expect(await isPanelOpen(page)).toBe(true);
    expect(open).toHaveReceivedEventTimes(2);
    expect(close).toHaveReceivedEventTimes(1);
  });

  it('shows the results of an async search that was still loading', async () => {
    const page = await setUp('async-url="/api/tags" debounce="0"');
    const release = await holdTagRequests(page);
    await openBuiltInTrigger(page);
    await fetchStarted(page);

    await move(page);
    release();
    await fetchesSettled(page);
    await page.waitForChanges();

    expect(await fetches(page)).toEqual([{ search: '', result: 'answered' }]);
    expect(await optionLabels(page)).toEqual(['Bestsellers', 'Webinar']);
  });

  it('resolves a selection whose async lookup was still loading when moved while closed', async () => {
    const page = await setUp('async-url="/api/tags"');
    const release = await holdTagRequests(page);
    await page.$eval('pds-multiselect', (el: HTMLPdsMultiselectElement) => {
      el.value = ['1'];
    });
    await fetchStarted(page);

    await move(page);
    release();
    await fetchesSettled(page);
    await page.waitForChanges();

    expect(await fetches(page)).toEqual([{ search: '', result: 'answered' }]);
    expect(await triggerText(page)).toBe('Bestsellers');
  });

  it('sends a pending pdsMultiselectSearch once and runs its async search', async () => {
    const page = await setUp('async-url="/api/tags"');
    const release = await holdTagRequests(page);
    release();
    await openBuiltInTrigger(page);
    await fetchStarted(page);
    await fetchesSettled(page);

    await typeSearchThen(page, 'move');
    await page
      .waitForFunction(() => (window as unknown as TestWindow).fetches.length === 2, { timeout: 2000 })
      .catch(() => undefined);
    await fetchesSettled(page);
    await page.waitForChanges();

    expect(await searches(page)).toEqual(['web']);
    expect(await fetches(page)).toEqual([
      { search: '', result: 'answered' },
      { search: 'web', result: 'answered' },
    ]);
    expect(await optionLabels(page)).toEqual(['Webinar']);
  });

  it('drops a pending pdsMultiselectSearch and aborts its async search when removed instead', async () => {
    const page = await setUp('async-url="/api/tags"');
    await holdTagRequests(page);
    await openBuiltInTrigger(page);
    await fetchStarted(page);

    await typeSearchThen(page, 'remove');
    await settle(DEFAULT_DEBOUNCE + 100);

    expect(await searches(page)).toEqual([]);
    expect(await fetches(page)).toEqual([{ search: '', result: 'AbortError' }]);
  });
});

describe('pds-multiselect native change event', () => {
  it('reaches a change listener on its form once when the user picks an option, and not from clear()', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-multiselect component-id="tags" label="Tags" name="tags"></pds-multiselect></form>');
    await setOptions(page, [
      { id: '1', text: 'Bestsellers' },
      { id: '2', text: 'New' },
    ]);
    await page.$eval('form', (form: HTMLFormElement) => {
      (window as unknown as { changes: string[] }).changes = [];
      form.addEventListener('change', (event) => {
        const target = event.target as HTMLPdsMultiselectElement;
        (window as unknown as { changes: string[] }).changes.push(`${target.tagName.toLowerCase()}:${[target.value].flat().join(',')}`);
      });
    });

    await openBuiltInTrigger(page);
    await (await page.find('pds-multiselect >>> .pds-multiselect__option')).click();
    await page.waitForChanges();
    await page.$eval('pds-multiselect', (el: HTMLPdsMultiselectElement) => el.clear());
    await page.waitForChanges();

    expect(await page.evaluate(() => (window as unknown as { changes: string[] }).changes)).toEqual(['pds-multiselect:1']);
  });
});

describe('pds-multiselect async search with options listed', () => {
  // A search refetches while the last results are still listed. A loading row above them would push them down
  // on every keystroke, so they have to stay put until the answer arrives.
  it('keeps the listed options in place while a search loads', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 320px">
        <pds-multiselect component-id="tags" label="Tags" async-url="/api/tags" debounce="0"></pds-multiselect>
      </div>
    `);
    await page.waitForSelector('pds-multiselect.hydrated');

    // Answers the unsearched first page and holds every search. Stencil's setContent handler continues every
    // request, and two handlers can't both settle one, so it gives way to this one.
    const held: (() => void)[] = [];
    page.removeAllListeners('request');
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname !== '/api/tags') {
        void request.continue();
        return;
      }
      const search = (url.searchParams.get('search') ?? '').toLowerCase();
      const body = JSON.stringify({ results: tagOptions.filter(option => option.text.toLowerCase().includes(search)) });
      const answer = () => void request.respond({ status: 200, contentType: 'application/json', body }).catch(() => undefined);
      if (search === '') answer();
      else held.push(answer);
    });

    const listed = () =>
      page.$eval('pds-multiselect', el => {
        const listbox = el.shadowRoot!.querySelector('.pds-multiselect__listbox')!;
        return {
          firstOptionTop: listbox.querySelector('[role="option"]')!.getBoundingClientRect().top,
          options: listbox.querySelectorAll('[role="option"]').length,
          loadingRow: !!listbox.querySelector('.pds-multiselect__loading'),
          searchLoader: !!el.shadowRoot!.querySelector('.pds-multiselect__search-loader'),
        };
      });

    await openBuiltInTrigger(page);
    await page.waitForFunction(
      () => document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('[role="option"]').length === 2
    );
    const before = await listed();

    await page.keyboard.type('e');
    for (let tries = 0; tries < 50 && held.length === 0; tries++) await settle(20);
    await page.waitForChanges();

    expect(held.length).toBe(1);
    expect(await listed()).toEqual({
      firstOptionTop: before.firstOptionTop,
      options: 2,
      loadingRow: false,
      searchLoader: true,
    });
    expect(await axeViolations(page)).toBe('');
    // It keeps its size beside a long query rather than shrinking away.
    expect(
      await page.$eval('pds-multiselect', el =>
        getComputedStyle(el.shadowRoot!.querySelector('.pds-multiselect__search-loader')!).flexShrink
      )
    ).toBe('0');

    held.forEach(answer => answer());
  });

  // With create-url, a search the server found nothing for lists only the "Create" row. While the next keystroke's
  // search loads, it stays where the options were instead of a loading row pushing it down.
  it('keeps a lone "Create" row in place while a search loads', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 320px">
        <pds-multiselect component-id="tags" label="Tags" async-url="/api/tags" create-url="/api/tags/create" debounce="0"></pds-multiselect>
      </div>
    `);
    await page.waitForSelector('pds-multiselect.hydrated');

    const held: (() => void)[] = [];
    page.removeAllListeners('request');
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname !== '/api/tags') {
        void request.continue();
        return;
      }
      const search = (url.searchParams.get('search') ?? '').toLowerCase();
      const body = JSON.stringify({ results: tagOptions.filter(option => option.text.toLowerCase().includes(search)) });
      const answer = () => void request.respond({ status: 200, contentType: 'application/json', body }).catch(() => undefined);
      if (search === '' || search === 'z') answer();
      else held.push(answer);
    });

    const firstRow = () =>
      page.$eval('pds-multiselect', el => {
        const listbox = el.shadowRoot!.querySelector('.pds-multiselect__listbox')!;
        const row = listbox.querySelector('[role="option"]')!;
        return {
          top: row.getBoundingClientRect().top,
          create: row.classList.contains('pds-multiselect__option--create'),
          loadingRow: !!listbox.querySelector('.pds-multiselect__loading'),
          searchLoader: !!el.shadowRoot!.querySelector('.pds-multiselect__search-loader'),
        };
      });

    await openBuiltInTrigger(page);
    await page.waitForFunction(
      () => document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('[role="option"]').length === 2
    );
    const before = await firstRow();

    await page.keyboard.type('z');
    await page.waitForFunction(() =>
      document.querySelector('pds-multiselect')!.shadowRoot!.querySelector('[role="option"].pds-multiselect__option--create')
    );
    await page.keyboard.type('q');
    for (let tries = 0; tries < 50 && held.length === 0; tries++) await settle(20);
    await page.waitForChanges();

    expect(held.length).toBe(1);
    expect(await firstRow()).toEqual({ top: before.top, create: true, loadingRow: false, searchLoader: true });
    expect(await axeViolations(page)).toBe('');

    held.forEach(answer => answer());
  });
});

describe('pds-multiselect highlight scrolling', () => {
  const options = Array.from({ length: 30 }, (_, i) => ({ id: `${i}`, text: `Tag ${i}` }));

  // The behavior each scroll asked for as the keys moved the highlight down the list. Each move
  // scrolls the highlight into view.
  const scrollBehaviorsWhileArrowing = async (page: Page) => {
    await page.evaluate(() => {
      const calls: string[] = [];
      (window as unknown as { scrollCalls: string[] }).scrollCalls = calls;
      const scrollIntoView = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = function (this: Element, arg?: boolean | ScrollIntoViewOptions) {
        calls.push(typeof arg === 'object' ? (arg.behavior ?? 'auto') : 'auto');
        return scrollIntoView.call(this, arg);
      };
    });
    for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    // The scroll waits a frame.
    await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    return page.evaluate(() => (window as unknown as { scrollCalls: string[] }).scrollCalls);
  };

  it('asks for a smooth scroll as the keys move the highlight', async () => {
    const page = await openWith('max-height="160px"', options);

    expect(await scrollBehaviorsWhileArrowing(page)).toContain('smooth');
  });

  it('asks for an instant scroll as the keys move the highlight under prefers-reduced-motion', async () => {
    const page = await openWith('max-height="160px"', options);
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);

    const behaviors = await scrollBehaviorsWhileArrowing(page);
    expect(behaviors.length).toBeGreaterThan(0);
    expect(behaviors).not.toContain('smooth');
  });
});

describe('multiselect keyboard paging', () => {
  // With a list too tall to scroll, only the keyboard can ask for the next page.
  it('loads the next page when the keyboard reaches the last loaded option', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<pds-multiselect component-id="paged" label="Items" async-url="/api/paged" debounce="0" max-height="4000px"></pds-multiselect>'
    );
    await page.waitForChanges();

    const pages: string[] = [];
    page.removeAllListeners('request');
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname !== '/api/paged') {
        void request.continue();
        return;
      }
      const pageNumber = Number(url.searchParams.get('page') ?? '1');
      pages.push(String(pageNumber));
      const results = Array.from({ length: 20 }, (_, i) => {
        const id = (pageNumber - 1) * 20 + i + 1;
        return { id: String(id), text: `Item ${id}` };
      });
      void request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ results, totalCount: 100 }) });
    });

    const optionCount = (count: number) =>
      page.waitForFunction(
        expected => document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('[role="option"]').length === expected,
        {},
        count,
      );

    await openBuiltInTrigger(page);
    await optionCount(20);
    const listScrolls = await page.$eval('pds-multiselect', el => {
      const list = el.shadowRoot!.querySelector('[role="listbox"]')!;
      return list.scrollHeight > list.clientHeight;
    });
    expect(listScrolls).toBe(false);

    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowDown');
    await optionCount(40);

    // The highlight stays on the option the keyboard reached, so the next arrow moves into the new page.
    await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    const highlighted = await page.$eval('pds-multiselect', el =>
      el.shadowRoot!.querySelector('[aria-activedescendant]')?.getAttribute('aria-activedescendant')
    );
    // The 21st option, the first of the new page.
    expect(highlighted).toBe('paged-option-20');

    expect(pages).toEqual(['1', '2']);
    expect(await axeViolations(page)).toBe('');
  });
});

describe('multiselect highlight under a still pointer', () => {
  const optionCenter = (page: Page, index: number) =>
    page.$eval(
      'pds-multiselect',
      (el, i) => {
        const rect = el.shadowRoot!.querySelector(`[data-index="${i}"]`)!.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      },
      index,
    );

  const setUp = async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-multiselect component-id="items" label="Items" async-url="/api/items" debounce="0"></pds-multiselect>');
    await page.waitForChanges();
    page.removeAllListeners('request');
    page.on('request', request => {
      if (new URL(request.url()).pathname !== '/api/items') {
        void request.continue();
        return;
      }
      const results = Array.from({ length: 30 }, (_, i) => ({ id: String(i + 1), text: `Item ${i + 1}` }));
      void request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ results, totalCount: 30 }) });
    });
    await openBuiltInTrigger(page);
    await page.waitForFunction(
      () => document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('[role="option"]').length === 30,
    );
    // The pointer rests on the second option, then the keys move on past the rows in view, scrolling the list under it.
    const { x, y } = await optionCenter(page, 1);
    await page.mouse.move(x, y, { steps: 4 });
    await page.waitForChanges();
    for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    // The list scrolls smoothly; wait until it stops.
    await page.waitForFunction(() => {
      const list = document.querySelector('pds-multiselect')!.shadowRoot!.querySelector('[role="listbox"]')!;
      const w = window as unknown as { lastScrollTop?: number };
      const settled = w.lastScrollTop === list.scrollTop;
      w.lastScrollTop = list.scrollTop;
      return settled;
    }, { polling: 100 });
    return { page, x, y };
  };

  const highlighted = (page: Page) =>
    page.$eval('pds-multiselect', el => el.shadowRoot!.querySelector('.pds-multiselect__option--highlighted')?.id);

  it('keeps the option the keyboard reached when the list scrolls another under the pointer', async () => {
    const { page } = await setUp();

    const listScrolled = await page.$eval('pds-multiselect', el => el.shadowRoot!.querySelector('[role="listbox"]')!.scrollTop > 0);
    expect(listScrolled).toBe(true);
    expect(await highlighted(page)).toBe('items-option-16');
  });

  it('gives the highlight to the pointer once it moves', async () => {
    const { page, x, y } = await setUp();

    await page.mouse.move(x, y + 4, { steps: 2 });
    await page.waitForChanges();
    const underPointer = await page.$eval(
      'pds-multiselect',
      (el, px, py) => (el.shadowRoot!.elementFromPoint(px as number, py as number)?.closest('[data-index]') as HTMLElement | null)?.id,
      x,
      y + 4,
    );

    expect(underPointer).not.toBe('items-option-16');
    expect(await highlighted(page)).toBe(underPointer);
  });
});

// The server may match a search on more than an option's text, such as its id, so the multiselect lists what it
// returned for the search rather than filtering it by the text again.
describe('multiselect async-url results for the current search', () => {
  it('lists a result the server matched on something other than its text', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<pds-multiselect component-id="offers" label="Offers" async-url="/api/offers" debounce="0"></pds-multiselect>'
    );
    await page.waitForSelector('pds-multiselect.hydrated');

    page.removeAllListeners('request');
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname !== '/api/offers') {
        void request.continue();
        return;
      }
      const search = url.searchParams.get('search') ?? '';
      // Only the search's answer lists Course, so it can't show from the unsearched results still listed.
      const results =
        search === '' ? [{ id: '1', text: 'Bestsellers' }] : search === 'tok-7' ? [{ id: '7', text: 'Course' }] : [];
      void request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ results }) });
    });

    await openBuiltInTrigger(page);
    await page.keyboard.type('tok-7');
    await page.waitForFunction(() => {
      const options = document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('[role="option"]');
      // An option's text is its checkbox's label.
      return Array.from(options).some(option => (option.querySelector('pds-checkbox') as HTMLPdsCheckboxElement | null)?.label === 'Course');
    });

    expect(await axeViolations(page)).toBe('');
  });
});

describe('multiselect async-url values named by slotted options', () => {
  type TestWindow = Window & {
    offerFetches: number;
    answerOffers: (results: { id: string; text: string }[]) => void;
  };

  // Holds every /api/offers fetch until answerOffers() runs. It's in place before the page loads, since the
  // multiselect fetches as it loads, and Stencil's setContent handler continues every request it intercepts.
  const holdOfferFetches = (page: Page) =>
    page.evaluateOnNewDocument(() => {
      const win = window as unknown as TestWindow;
      const realFetch = window.fetch.bind(window);
      const held: ((body: string) => void)[] = [];
      win.offerFetches = 0;
      win.answerOffers = results => held.splice(0).forEach(answer => answer(JSON.stringify({ results })));
      window.fetch = (input, init) => {
        if (new URL(String(input), location.href).pathname !== '/api/offers') return realFetch(input, init);
        win.offerFetches++;
        return new Promise(resolve =>
          held.push(body => resolve(new Response(body, { headers: { 'Content-Type': 'application/json' } }))),
        );
      };
    });

  const setUp = async (attributes: string) => {
    const page = await newE2EPage();
    await holdOfferFetches(page);
    await page.setContent(`
      <form style="width: 360px">
        <pds-multiselect component-id="offers" label="Offers" name="offers" async-url="/api/offers" ${attributes}>
          <option value="1" selected>Bestsellers</option>
          <option value="2" selected>Webinar</option>
          <option value="3">Course</option>
        </pds-multiselect>
      </form>
    `);
    await page.waitForSelector('pds-multiselect.hydrated');
    return page;
  };

  const pillTexts = (page: Page) =>
    page.$eval('pds-multiselect', el =>
      Array.from(el.shadowRoot!.querySelectorAll('pds-chip')).map(chip => chip.textContent!.trim()),
    );

  const offerFetches = (page: Page) => page.evaluate(() => (window as unknown as TestWindow).offerFetches);

  const triggerText = (page: Page) =>
    page.$eval('pds-multiselect', el => el.shadowRoot!.querySelector('.pds-multiselect__trigger-text')!.textContent);

  it('names each pill while the first fetch is held, and keeps a name the fetched page lacks', async () => {
    const page = await setUp(`selected-display="pill" value='["1","2"]'`);

    expect(await offerFetches(page)).toBeGreaterThan(0);
    expect(await pillTexts(page)).toEqual(['Bestsellers', 'Webinar']);
    expect(await page.$eval('form', form => new FormData(form as HTMLFormElement).getAll('offers'))).toEqual(['1', '2']);
    expect(await axeViolations(page)).toBe('');

    await page.evaluate(() =>
      (window as unknown as TestWindow).answerOffers([
        { id: '2', text: 'Webinar (live)' },
        { id: '4', text: 'Coaching' },
      ]),
    );
    await page.waitForFunction(() =>
      Array.from(document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('pds-chip')).some(
        chip => chip.textContent?.trim() === 'Webinar (live)',
      ),
    );

    expect(await pillTexts(page)).toEqual(['Bestsellers', 'Webinar (live)']);
    expect(await axeViolations(page)).toBe('');
  });

  it('names a single selection in the trigger while the first fetch is held', async () => {
    const page = await setUp(`value='["2"]'`);

    expect(await offerFetches(page)).toBeGreaterThan(0);
    expect(await triggerText(page)).toBe('Webinar');
    expect(await axeViolations(page)).toBe('');
  });

  it.each([
    ['as a child', false],
    ['inside an existing optgroup', true],
  ])('names a value from an option added %s while the first fetch is held', async (_where, inGroup) => {
    const page = await setUp(`value='["5"]'`);
    if (inGroup) {
      await page.evaluate(async () => {
        const group = document.createElement('optgroup');
        group.label = 'Tiers';
        document.querySelector('pds-multiselect')!.append(group);
        // Let the group's slotchange pass, so only the observer sees the option added to it.
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      });
    }
    expect(await triggerText(page)).not.toBe('VIP');

    await page.evaluate(parentSelector => {
      const option = document.createElement('option');
      option.value = '5';
      option.textContent = 'VIP';
      document.querySelector(parentSelector)!.append(option);
    }, inGroup ? 'pds-multiselect optgroup' : 'pds-multiselect');
    await page.waitForFunction(
      () => document.querySelector('pds-multiselect')!.shadowRoot!.querySelector('.pds-multiselect__trigger-text')?.textContent === 'VIP',
    );

    expect(await offerFetches(page)).toBeGreaterThan(0);
  });

  it('names a value from an option a wrapper forwards through its own slot while the first fetch is held', async () => {
    const page = await newE2EPage();
    await holdOfferFetches(page);
    await page.setContent('<offers-picker><option value="5">VIP</option></offers-picker>');
    await page.evaluate(() => {
      customElements.define(
        'offers-picker',
        class extends HTMLElement {
          constructor() {
            super();
            this.attachShadow({ mode: 'open' }).innerHTML = `
              <pds-multiselect component-id="offers" label="Offers" async-url="/api/offers" value='["5"]'><slot></slot></pds-multiselect>`;
          }
        },
      );
    });

    await page.waitForFunction(
      () =>
        document
          .querySelector('offers-picker')!
          .shadowRoot!.querySelector('pds-multiselect')
          ?.shadowRoot?.querySelector('.pds-multiselect__trigger-text')?.textContent === 'VIP',
    );
    expect(await offerFetches(page)).toBeGreaterThan(0);
  });
});

describe('pds-multiselect disabled option', () => {
  const options = [
    { id: '1', text: 'Offer', description: '/admin/offers/:id/edit' },
    { id: '2', text: 'Archived offer', description: '/admin/offers/:id/archive', disabled: true },
  ];

  const optionStyles = (page: Page) =>
    page.evaluate(() => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--pine-color-text-label-disabled)';
      document.body.appendChild(probe);
      const token = getComputedStyle(probe).color;
      probe.remove();
      const rows = Array.from(document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('.pds-multiselect__option'));
      return {
        token,
        rows: rows.map(row => {
          const checkbox = row.querySelector('pds-checkbox')!;
          const chip = checkbox.querySelector('pds-chip');
          return {
            opacity: getComputedStyle(row).opacity,
            label: getComputedStyle(checkbox.shadowRoot!.querySelector('label')!).color,
            description: getComputedStyle(row.querySelector('.pds-multiselect__option-description')!).color,
            chipOpacity: chip ? getComputedStyle(chip).opacity : null,
          };
        }),
      };
    });

  it('dims a disabled option once, greying its label and description without fading the row, as pds-combobox does', async () => {
    const page = await openWith('', options);
    await page.waitForFunction(() =>
      Array.from(document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('pds-checkbox')).every(
        checkbox => !!checkbox.shadowRoot?.querySelector('label')
      )
    );

    const { token, rows } = await optionStyles(page);
    const [enabled, disabled] = rows;
    expect(disabled.opacity).toBe('1');
    expect(disabled.label).toBe(token);
    expect(disabled.description).toBe(token);
    expect(enabled.label).not.toBe(token);
    expect(enabled.description).not.toBe(token);
  });

  it('fades a disabled option chip, which sets its own colors', async () => {
    const page = await openWith('option-display="chip"', options);
    await page.waitForFunction(() =>
      Array.from(document.querySelector('pds-multiselect')!.shadowRoot!.querySelectorAll('pds-checkbox')).every(
        checkbox => !!checkbox.shadowRoot?.querySelector('label')
      )
    );

    const { rows } = await optionStyles(page);
    expect(rows.map(row => row.chipOpacity)).toEqual(['1', '0.5']);
    expect(rows[1].opacity).toBe('1');
  });
});
