import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { expectStylingSurvivesStrip } from '../../../utils/test/host-strip';
import { formatViolations, runAxe } from '../../../utils/test/axe';
import { expectTarget, measureHitArea } from '../../../utils/test/hit-area';
import { emulateNoHover, ensureHoverStyles, expectHoverTransition, expectPressTint } from '../../../utils/test/interaction';
import { expectRespectsReducedMotion } from '../../../utils/test/reduced-motion';

const LONG_LABEL = 'A very long label that would otherwise overflow the chip';

const truncationTooltipText = (page: E2EPage) =>
  page.evaluate(() => document.querySelector('.pds-truncation-tooltip')?.textContent.trim() ?? null);

// The hide is delayed 100ms.
const waitOutHideDelay = () => new Promise((resolve) => setTimeout(resolve, 300));

describe('pds-chip', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip />');

    const element = await page.find('pds-chip');
    expect(element).toHaveClass('hydrated');
  });

  it('renders small size with pds-chip--sm class', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip size="sm">Small</pds-chip>');

    const element = await page.find('pds-chip');
    expect(element).toHaveClass('pds-chip--sm');
  });

  it('renders large size via size prop with pds-chip--lg class', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip size="lg">Large</pds-chip>');

    const element = await page.find('pds-chip');
    expect(element).toHaveClass('pds-chip--lg');
  });

  it('shrinks a bare-text default (text variant) label below its content width when max-width is set', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip max-width="100px">
        A very long label that would otherwise overflow the chip
      </pds-chip>
    `);

    const width = await page.$eval('pds-chip', (el) => el.getBoundingClientRect().width);

    // border-box, so the cap is the OUTER width incl. padding, not on top of it.
    expect(width).toBeLessThanOrEqual(101);
  });

  it('shrinks a bare-text tag label below its content width when max-width is set', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip variant="tag" max-width="100px">
        A very long label that would otherwise overflow the chip
      </pds-chip>
    `);

    const width = await page.$eval('pds-chip', (el) => el.getBoundingClientRect().width);

    // border-box, so the cap is the OUTER width incl. padding, not on top of it.
    expect(width).toBeLessThanOrEqual(101);
  });

  it('shrinks a bare-text dropdown label below its content width when max-width is set', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip variant="dropdown" max-width="100px">
        A very long label that would otherwise overflow the chip
      </pds-chip>
    `);

    const width = await page.$eval('pds-chip', (el) => el.getBoundingClientRect().width);

    // border-box, so the cap is the OUTER width incl. padding, not on top of it.
    expect(width).toBeLessThanOrEqual(101);
  });

  it('does not constrain width when max-width is unset', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip variant="tag">A very long label that would otherwise overflow the chip</pds-chip>
    `);

    const width = await page.$eval('pds-chip', (el) => el.getBoundingClientRect().width);

    expect(width).toBeGreaterThan(300);
  });

  it('wraps rather than truncating a long label in a narrow container when max-width is unset', async () => {
    const page = await newE2EPage();
    // Without max-width the label must not be forced to nowrap/ellipsis — it
    // wraps and the chip stays within its container instead of overflowing.
    await page.setContent(`
      <div style="width: 160px;">
        <pds-chip>Quarterly revenue report final</pds-chip>
      </div>
    `);

    const { width, whiteSpace } = await page.$eval('pds-chip', (el) => ({
      width: el.getBoundingClientRect().width,
      whiteSpace: getComputedStyle(
        el.shadowRoot.querySelector('.pds-chip__label-text'),
      ).whiteSpace,
    }));

    expect(width).toBeLessThanOrEqual(160);
    expect(whiteSpace).toBe('normal');
  });

  it('forces the label to nowrap only when max-width is set', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip max-width="120px">Quarterly revenue report final</pds-chip>');

    const whiteSpace = await page.$eval(
      'pds-chip',
      (el) => getComputedStyle(el.shadowRoot.querySelector('.pds-chip__label-text')).whiteSpace,
    );

    expect(whiteSpace).toBe('nowrap');
  });

  it('keeps the dot from shrinking when max-width squeezes the label', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<pds-chip dot max-width="120px">A very long label that would otherwise overflow the chip</pds-chip>',
    );

    const dotSize = await page.$eval('pds-chip', (el) => {
      const dot = el.shadowRoot.querySelector('.pds-chip__dot');
      const rect = dot.getBoundingClientRect();
      return { gap: getComputedStyle(dot).marginInlineEnd, height: rect.height, width: rect.width };
    });

    // The dot is 8px, including its border, with a 6px gap before the label; it
    // must not collapse into an oval when the row is squeezed.
    expect(dotSize).toEqual({ gap: '6px', height: 8, width: 8 });
  });

  // The tab stop only earns its place while there is hidden text to reveal.
  // A chip that sets max-width but whose label fits would otherwise be a dead
  // stop — and chips come in rows, so every one of them would be.
  it('makes the label focusable only while the label is actually clipped', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip max-width="80px">A very long label that would otherwise overflow the chip</pds-chip>
      <pds-chip max-width="400px">Short</pds-chip>
      <pds-chip>Plain</pds-chip>
    `);

    const [clipped, fits, plain] = await page.$$eval('pds-chip', (els) =>
      els.map((el) => el.shadowRoot.querySelector('.pds-chip__label-text').getAttribute('tabindex')),
    );

    expect(clipped).toBe('0');
    expect(fits).toBeNull();
    expect(plain).toBeNull();
  });

  it('drops the tab stop when the label stops overflowing', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<pds-chip max-width="80px">A very long label that would otherwise overflow the chip</pds-chip>',
    );

    const labelTabindex = () =>
      page.$eval('pds-chip', (el) => el.shadowRoot.querySelector('.pds-chip__label-text').getAttribute('tabindex'));

    expect(await labelTabindex()).toBe('0');

    const chip = await page.find('pds-chip');
    chip.setProperty('maxWidth', '600px');
    await page.waitForChanges();
    // The ResizeObserver re-measure is debounced by 100ms.
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(await labelTabindex()).toBeNull();
  });

  // The dropdown variant's label span sits inside `<button class="pds-chip__button">`,
  // which is already focusable. Giving the clipped span its own tabindex too
  // would nest a second tab stop inside the button — invalid HTML and an axe
  // nested-interactive violation.
  it('never gives the dropdown label its own tab stop, even while clipped', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip variant="dropdown" max-width="80px">A very long label that would otherwise overflow the chip</pds-chip>
    `);

    const labelTabindex = await page.$eval('pds-chip', (el) =>
      el.shadowRoot.querySelector('.pds-chip__label-text').getAttribute('tabindex'),
    );

    expect(labelTabindex).toBeNull();

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  // Without a tab stop of its own, the clipped label still needs to be
  // reachable by keyboard: hostEl's focusin listener catches focus bubbling
  // up from the dropdown's own button.
  it('shows the tooltip when the dropdown button itself is focused', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip variant="dropdown" max-width="80px">A very long label that would otherwise overflow the chip</pds-chip>
    `);

    await page.keyboard.press('Tab');
    await page.waitForChanges();

    const focusedClass = await page.$eval('pds-chip', (el) => el.shadowRoot.activeElement?.className);
    expect(focusedClass).toContain('pds-chip__button');
    expect(await truncationTooltipText(page)).toContain(LONG_LABEL);
  });

  // The same nesting as the dropdown variant, with the control supplied by the
  // consumer: a chip used as the label of a pds-button trigger or a link.
  it.each([
    ['pds-button', '<pds-button variant="unstyled">', '</pds-button>'],
    ['button', '<button type="button">', '</button>'],
    ['link', '<a href="#">', '</a>'],
    ['pds-link', '<pds-link href="#">', '</pds-link>'],
    ['pds-dropdown-menu-item', '<pds-dropdown-menu-item>', '</pds-dropdown-menu-item>'],
    ['listbox option', '<ul role="listbox" aria-label="Tags"><li role="option" aria-selected="false">', '</li></ul>'],
    // pds-combobox's flyout and drill-in rows.
    ['tree item', '<ul role="tree" aria-label="Tags"><li role="treeitem" aria-selected="false">', '</li></ul>'],
    // Its own <a> drops the href while disabled, so only the pds-tab entry catches it.
    [
      'disabled navigation pds-tab',
      '<pds-tabs component-id="tabs" nav><pds-tab name="one" href="#one" disabled slot="tabs">',
      '</pds-tab></pds-tabs>',
    ],
  ])('gives a clipped label no tab stop of its own inside a %s', async (_name, open, close) => {
    const page = await newE2EPage();
    await page.setContent(
      `${open}<pds-chip max-width="80px">A very long label that would otherwise overflow the chip</pds-chip>${close}`,
    );

    const labelTabindex = await page.$eval('pds-chip', (el) =>
      el.shadowRoot.querySelector('.pds-chip__label-text').getAttribute('tabindex'),
    );

    expect(labelTabindex).toBeNull();

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  // pds-combobox's inline group caption: decorative, its group named elsewhere.
  it('gives a clipped label no tab stop inside an aria-hidden container, and still shows it on hover', async () => {
    const page = await newE2EPage();
    await page.setContent(
      `<div aria-hidden="true"><pds-chip max-width="80px">A very long label that would otherwise overflow the chip</pds-chip></div>`,
    );

    const label = await page.$eval('pds-chip', (el) => {
      const text = el.shadowRoot.querySelector('.pds-chip__label-text') as HTMLElement;
      return { clipped: text.scrollWidth > text.clientWidth, tabindex: text.getAttribute('tabindex') };
    });
    expect(label).toEqual({ clipped: true, tabindex: null });
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');

    await (await page.find('pds-chip')).hover();
    await page.waitForSelector('.pds-truncation-tooltip--visible');
    expect(await truncationTooltipText(page)).toContain('A very long label');
  });

  describe('inside a listbox option', () => {
    const hoverClippedOption = async (listboxMargin: string) => {
      const page = await newE2EPage();
      await page.setContent(`
        <ul role="listbox" aria-label="Tags" style="list-style: none; margin: ${listboxMargin}; padding: 8px; width: 200px;">
          <li role="option" aria-selected="false">Short</li>
          <li role="option" aria-selected="false"><pds-chip max-width="100%">A very long label that would otherwise overflow the chip</pds-chip></li>
        </ul>
      `);

      await (await page.find('pds-chip')).hover();
      await page.waitForSelector('.pds-truncation-tooltip--visible');

      return page.evaluate(() => {
        const tip = document.querySelector('.pds-truncation-tooltip').getBoundingClientRect();
        const listbox = document.querySelector('[role="listbox"]').getBoundingClientRect();
        const option = document.querySelector('pds-chip').closest('[role="option"]').getBoundingClientRect();
        return {
          rightOfListbox: tip.left >= listbox.right,
          leftOfListbox: tip.right <= listbox.left,
          rowOffset: Math.abs(tip.top + tip.height / 2 - (option.top + option.height / 2)),
        };
      });
    };

    it('shows the tooltip beside the listbox, level with the option, so it covers no other option', async () => {
      const position = await hoverClippedOption('100px 0 0');

      expect(position.rightOfListbox).toBe(true);
      expect(position.rowOffset).toBeLessThan(1);
    });

    it('flips the tooltip to the left of the listbox at the right edge of the window', async () => {
      const position = await hoverClippedOption('100px 0 0 auto');

      expect(position.leftOfListbox).toBe(true);
      expect(position.rowOffset).toBeLessThan(1);
    });

    // pds-multiselect labels each option's checkbox with a chip, so focus on that checkbox stands for the chip.
    it('shows the tooltip while a checkbox labelled by the chip has keyboard focus', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <ul role="listbox" aria-label="Tags">
          <li role="option" aria-selected="false">
            <pds-checkbox component-id="tag"><pds-chip slot="label" max-width="60px">${LONG_LABEL}</pds-chip></pds-checkbox>
          </li>
        </ul>
      `);

      await page.keyboard.press('Tab');
      await page.waitForChanges();

      expect(await page.$eval('pds-checkbox', (el) => el.shadowRoot.activeElement?.tagName)).toBe('INPUT');
      expect(await truncationTooltipText(page)).toBe(LONG_LABEL);

      // As in pds-multiselect's own panel, the checkbox input nested in the option trips nested-interactive.
      const violations = await runAxe(page, { rules: { 'nested-interactive': { enabled: false } } });
      expect(formatViolations(violations)).toBe('');
    });
  });

  it('shows the tooltip while the wrapping control has focus, and Tab leaves without stopping on the label', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-button variant="unstyled">
        <pds-chip max-width="80px">A very long label that would otherwise overflow the chip</pds-chip>
      </pds-button>
      <button type="button" id="after">After</button>
    `);

    const tooltipText = () =>
      page.evaluate(() => {
        const portal = document.querySelector('.pds-truncation-tooltip');
        return portal ? portal.textContent.trim() : null;
      });

    await page.keyboard.press('Tab');
    await page.waitForChanges();

    expect(await page.evaluate(() => document.activeElement.tagName)).toBe('PDS-BUTTON');
    expect(await tooltipText()).toContain('A very long label that would otherwise overflow the chip');

    await page.keyboard.press('Tab');
    // The hide is delayed 100ms.
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(await page.evaluate(() => document.activeElement.id)).toBe('after');
    expect(await tooltipText()).toBeNull();
  });

  it('hides the tooltip once the pointer leaves after clicking the wrapping control', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-button variant="unstyled">
        <pds-chip max-width="80px">${LONG_LABEL}</pds-chip>
      </pds-button>
    `);

    await page.click('pds-chip');
    await page.waitForChanges();
    expect(await truncationTooltipText(page)).toContain(LONG_LABEL);

    await page.mouse.move(0, 0);
    await waitOutHideDelay();

    expect(await page.evaluate(() => document.activeElement.tagName)).toBe('PDS-BUTTON');
    expect(await truncationTooltipText(page)).toBeNull();
  });

  // A clipped text beside the chip keeps a tab stop of its own, and its focus bubbles to the control the chip listens on.
  describe('beside a clipped text inside the wrapping control', () => {
    const LONG_TEXT = 'A very long title that would otherwise overflow the text';

    const WRAPPERS = [
      ['link', '<a href="#">', '</a>'],
      ['button', '<button type="button">', '</button>'],
      ['pds-button', '<pds-button variant="unstyled">', '</pds-button>'],
      ['pds-link', '<pds-link href="#">', '</pds-link>'],
      [
        'pds-tab',
        '<pds-tabs component-id="tabs" active-tab-name="one"><pds-tab name="one" slot="tabs">',
        '</pds-tab><pds-tabpanel name="one">Panel</pds-tabpanel></pds-tabs>',
      ],
      ['pds-dropdown-menu-item', '<pds-dropdown-menu-item>', '</pds-dropdown-menu-item>'],
    ];

    const truncationTooltipTexts = (page: E2EPage) =>
      page.$$eval('.pds-truncation-tooltip', (els) => els.map((el) => el.textContent.trim()));

    const setContent = async (open: string, close: string) => {
      const page = await newE2EPage();
      await page.setContent(
        `${open}<pds-text truncate style="width: 60px;">${LONG_TEXT}</pds-text><pds-chip max-width="60px">${LONG_LABEL}</pds-chip>${close}`,
      );
      return page;
    };

    // A menu item takes focus from the arrow keys inside its menu, never from Tab.
    it.each(WRAPPERS.filter(([name]) => name !== 'pds-dropdown-menu-item'))(
      'shows only the tooltip of the stop inside a %s that has focus',
      async (_name, open, close) => {
        const page = await setContent(open, close);

        await page.keyboard.press('Tab');
        await waitOutHideDelay();
        expect(await truncationTooltipTexts(page)).toEqual([LONG_LABEL]);

        await page.keyboard.press('Tab');
        await waitOutHideDelay();
        expect(await truncationTooltipTexts(page)).toEqual([LONG_TEXT]);

        await page.keyboard.down('Shift');
        await page.keyboard.press('Tab');
        await page.keyboard.up('Shift');
        await waitOutHideDelay();
        expect(await truncationTooltipTexts(page)).toEqual([LONG_LABEL]);

        const violations = await runAxe(page);
        expect(formatViolations(violations)).toBe('');
      },
    );

    it.each(WRAPPERS)(
      'shows only the text tooltip when a key press after clicking the text inside a %s makes its focus visible',
      async (_name, open, close) => {
        const page = await setContent(open, close);

        await page.click('pds-text');
        await page.mouse.move(0, 0);
        await waitOutHideDelay();
        expect(await truncationTooltipTexts(page)).toEqual([]);

        // A letter, since arrow keys move focus between tabs.
        await page.keyboard.press('a');
        await page.waitForChanges();

        expect(await truncationTooltipTexts(page)).toEqual([LONG_TEXT]);

        const violations = await runAxe(page);
        expect(formatViolations(violations)).toBe('');
      },
    );

    it('shows only the chip tooltip when the arrow keys reach a menu item holding both', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-dropdown-menu>
          <button slot="trigger" id="trigger">Toggle Menu</button>
          <pds-dropdown-menu-item><pds-text truncate style="width: 60px;">${LONG_TEXT}</pds-text><pds-chip max-width="60px">${LONG_LABEL}</pds-chip></pds-dropdown-menu-item>
        </pds-dropdown-menu>
      `);
      await page.click('#trigger');
      await page.waitForChanges();

      await page.keyboard.press('ArrowDown');
      await waitOutHideDelay();

      expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('PDS-DROPDOWN-MENU-ITEM');
      expect(await truncationTooltipTexts(page)).toEqual([LONG_LABEL]);

      // Any open pds-dropdown-menu fails aria-required-children: its items render role="none" under role="menu".
      const violations = await runAxe(page, { rules: { 'aria-required-children': { enabled: false } } });
      expect(formatViolations(violations)).toBe('');
    });
  });

  describe('with a label passed in through a slot', () => {
    const setUp = async () => {
      const page = await newE2EPage();
      await page.setContent(`<slotted-chip>${LONG_LABEL}</slotted-chip>`);
      await page.evaluate(() => {
        customElements.define(
          'slotted-chip',
          class extends HTMLElement {
            constructor() {
              super();
              this.attachShadow({ mode: 'open' }).innerHTML = '<pds-chip max-width="80px"><slot></slot></pds-chip>';
            }
          },
        );
      });
      await page.waitForFunction(() => document.querySelector('slotted-chip')!.shadowRoot!.querySelector('pds-chip')!.classList.contains('hydrated'));
      await page.waitForChanges();
      return page;
    };

    it('shows the label in the tooltip on hover', async () => {
      const page = await setUp();

      await page.hover('slotted-chip >>> pds-chip');
      await page.waitForChanges();

      expect(await truncationTooltipText(page)).toBe(LONG_LABEL);

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('shows the label in the tooltip on keyboard focus', async () => {
      const page = await setUp();

      // Focused as a key press does, not with Tab: a page another worker opens takes window focus, so a Tab can land nowhere.
      const tabindex = await page.evaluate(() => {
        const chip = document.querySelector('slotted-chip')!.shadowRoot!.querySelector('pds-chip')!;
        const label = chip.shadowRoot!.querySelector<HTMLElement>('.pds-chip__label-text')!;
        label.focus({ focusVisible: true } as FocusOptions);
        return label.getAttribute('tabindex');
      });
      await page.waitForChanges();

      expect(tabindex).toBe('0');
      expect(await truncationTooltipText(page)).toBe(LONG_LABEL);

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });

  it('shows the tooltip when Tab reaches the clipped label', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-chip max-width="80px">${LONG_LABEL}</pds-chip>`);

    await page.keyboard.press('Tab');
    await page.waitForChanges();

    const focusedClass = await page.$eval('pds-chip', (el) => el.shadowRoot.activeElement?.className);
    expect(focusedClass).toContain('pds-chip__label-text');
    expect(await truncationTooltipText(page)).toContain(LONG_LABEL);

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  // Clicking focuses the label too, but only keyboard focus holds the tooltip open.
  it('hides the tooltip once the pointer leaves after a click, though the label keeps focus', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-chip max-width="80px">${LONG_LABEL}</pds-chip>`);

    await page.click('pds-chip');
    await page.waitForChanges();
    expect(await truncationTooltipText(page)).toContain(LONG_LABEL);

    await page.mouse.move(0, 0);
    await waitOutHideDelay();

    const focusedClass = await page.$eval('pds-chip', (el) => el.shadowRoot.activeElement?.className);
    expect(focusedClass).toContain('pds-chip__label-text');
    expect(await truncationTooltipText(page)).toBeNull();
  });

  // A key press turns the label's click focus visible in place, with no new focusin.
  it('shows the tooltip when a key press after a click makes the focus visible', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-chip max-width="80px">${LONG_LABEL}</pds-chip>`);

    await page.click('pds-chip');
    await page.mouse.move(0, 0);
    await waitOutHideDelay();
    expect(await truncationTooltipText(page)).toBeNull();

    await page.keyboard.press('ArrowRight');
    await page.waitForChanges();

    expect(await truncationTooltipText(page)).toContain(LONG_LABEL);
  });

  it('hides the tooltip once the pointer leaves after a hover', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-chip max-width="80px">${LONG_LABEL}</pds-chip>`);

    await page.hover('pds-chip');
    await page.waitForChanges();
    expect(await truncationTooltipText(page)).toContain(LONG_LABEL);

    await page.mouse.move(0, 0);
    await waitOutHideDelay();

    expect(await truncationTooltipText(page)).toBeNull();
  });

  // A tap fires emulated mouse events, so it reveals the label through mouseenter
  // even though the focus it gives the label is not :focus-visible.
  it('shows the tooltip on a tap and hides it on a tap elsewhere', async () => {
    const page = await newE2EPage();
    await page.setViewport({ width: 800, height: 600, hasTouch: true, isMobile: true });
    await page.setContent(`<pds-chip max-width="80px">${LONG_LABEL}</pds-chip>`);

    const box = await (await page.$('pds-chip')).boundingBox();
    await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
    await page.waitForChanges();

    const labelFocusVisible = await page.$eval('pds-chip', (el) =>
      el.shadowRoot.querySelector('.pds-chip__label-text').matches(':focus-visible'),
    );
    expect(labelFocusVisible).toBe(false);
    expect(await truncationTooltipText(page)).toContain(LONG_LABEL);

    await page.touchscreen.tap(400, 500);
    await waitOutHideDelay();

    expect(await truncationTooltipText(page)).toBeNull();
  });

  it('shows a tooltip with the full label on hover when the label is truncated', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<pds-chip max-width="80px">A very long label that would otherwise overflow the chip</pds-chip>',
    );

    await page.hover('pds-chip');
    await page.waitForChanges();

    const tooltipText = await page.evaluate(() => {
      const portal = document.querySelector('.pds-truncation-tooltip');
      return portal ? portal.textContent.trim() : null;
    });

    expect(tooltipText).toContain('A very long label that would otherwise overflow the chip');
  });

  it('re-binds the tooltip to the new label node after the variant changes', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<pds-chip max-width="80px">A very long label that would otherwise overflow the chip</pds-chip>',
    );

    // Switching variant remounts the label span; the tooltip must re-attach to
    // the current node rather than the detached original.
    const chip = await page.find('pds-chip');
    chip.setProperty('variant', 'dropdown');
    await page.waitForChanges();

    await page.hover('pds-chip');
    await page.waitForChanges();

    const tooltipText = await page.evaluate(() => {
      const portal = document.querySelector('.pds-truncation-tooltip');
      return portal ? portal.textContent.trim() : null;
    });

    expect(tooltipText).toContain('A very long label that would otherwise overflow the chip');
  });

  // Moving an element disconnects and reconnects it without a re-render, so the
  // tooltip torn down on disconnect has to come back on reconnect.
  it('keeps the tooltip and tab stop after the chip moves in the DOM', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div id="from"><pds-chip max-width="80px">A very long label that would otherwise overflow the chip</pds-chip></div>
      <div id="to"></div>
    `);

    await page.$eval('#to', (to) => to.append(document.querySelector('pds-chip')));
    await page.waitForChanges();

    const labelTabindex = () =>
      page.$eval('pds-chip', (el) => el.shadowRoot.querySelector('.pds-chip__label-text').getAttribute('tabindex'));

    expect(await labelTabindex()).toBe('0');

    await page.hover('pds-chip');
    await page.waitForChanges();

    const tooltips = await page.$$eval('.pds-truncation-tooltip', (els) => els.map((el) => el.textContent.trim()));
    expect(tooltips).toEqual(['A very long label that would otherwise overflow the chip']);

    // Only the re-bound ResizeObserver can drop the stop here: the label node is unchanged, so the
    // re-render doesn't re-bind.
    const chip = await page.find('pds-chip');
    chip.setProperty('maxWidth', '600px');
    await page.waitForChanges();
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(await labelTabindex()).toBeNull();
  });

  it('updates the tab stop when the chip moves into or out of a focusable control', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-button variant="unstyled">
        <pds-chip max-width="80px">A very long label that would otherwise overflow the chip</pds-chip>
      </pds-button>
      <div id="plain"></div>
    `);

    const labelTabindex = () =>
      page.$eval('pds-chip', (el) => el.shadowRoot.querySelector('.pds-chip__label-text').getAttribute('tabindex'));

    expect(await labelTabindex()).toBeNull();

    await page.$eval('#plain', (plain) => plain.append(document.querySelector('pds-chip')));
    await page.waitForChanges();
    expect(await labelTabindex()).toBe('0');

    await page.$eval('pds-button', (button) => button.append(document.querySelector('pds-chip')));
    await page.waitForChanges();
    expect(await labelTabindex()).toBeNull();
  });

  it('emits "pdsTagCloseClick" event when close button is clicked in tag variant', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="tag" label="Tag Chip" />');

    const closeBtn = await page.find('pds-chip >>> .pds-chip__close');
    const eventSpy = await page.spyOnEvent('pdsTagCloseClick');
    await closeBtn.click();

    expect(eventSpy).toHaveReceivedEvent();
  });

  it('renders close button as link when remove-url is provided', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="tag" remove-url="/filters/remove/1">Filter</pds-chip>');

    const closeLink = await page.find('pds-chip >>> .pds-chip__close');
    expect(closeLink.tagName).toBe('A');
    expect(await closeLink.getAttribute('href')).toBe('/filters/remove/1');
  });

  it('adds data-method attributes when remove-http-method is provided', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="tag" remove-url="/tags/1" remove-http-method="delete">Tag</pds-chip>');

    const closeLink = await page.find('pds-chip >>> .pds-chip__close');
    expect(await closeLink.getAttribute('data-method')).toBe('delete');
    expect(await closeLink.getAttribute('data-turbo-method')).toBe('delete');
    expect(await closeLink.getAttribute('rel')).toBe('nofollow');
  });

  it('adds target attribute when remove-target is provided', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="tag" remove-url="/clear" remove-target="_blank">Clear</pds-chip>');

    const closeLink = await page.find('pds-chip >>> .pds-chip__close');
    expect(await closeLink.getAttribute('target')).toBe('_blank');
  });

  it('emits "pdsTagCloseClick" event when close link is clicked', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="tag" remove-url="/filters/remove/1">Filter</pds-chip>');

    const closeLink = await page.find('pds-chip >>> .pds-chip__close');
    const eventSpy = await page.spyOnEvent('pdsTagCloseClick');
    await closeLink.click();

    expect(eventSpy).toHaveReceivedEvent();
  });
});

describe('pds-chip dot and icon colors', () => {
  const dotBackground = (page, selector: string) =>
    page.$eval(selector, (el) => getComputedStyle(el.shadowRoot.querySelector('[part="dot"]')).backgroundColor);
  const iconColor = (page, selector: string) =>
    page.$eval(selector, (el) => getComputedStyle(el.shadowRoot.querySelector('[part="icon"]')).color);

  it('colors the dot with another sentiment\'s dot token when dot-color is a sentiment name', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip id="custom" dot dot-color="success">Custom</pds-chip>
      <pds-chip id="reference" sentiment="success" dot>Reference</pds-chip>
    `);

    expect(await dotBackground(page, '#custom')).toBe(await dotBackground(page, '#reference'));
  });

  it('colors the dot with a literal color value', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip dot dot-color="rgb(255, 0, 0)">Label</pds-chip>');

    expect(await dotBackground(page, 'pds-chip')).toBe('rgb(255, 0, 0)');
  });

  it('keeps the sentiment dot color when dot-color is unset', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip id="default" sentiment="danger" dot>Default</pds-chip>
      <pds-chip id="explicit" dot dot-color="danger">Explicit</pds-chip>
    `);

    expect(await dotBackground(page, '#default')).toBe(await dotBackground(page, '#explicit'));
  });

  it('colors the icon with a literal color value', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip icon="check" icon-color="rgb(255, 0, 0)">Label</pds-chip>');

    expect(await iconColor(page, 'pds-chip')).toBe('rgb(255, 0, 0)');
  });

  it('keeps the icon on the label text color when icon-color is unset', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip sentiment="info" icon="check">Label</pds-chip>');

    const labelColor = await page.$eval('pds-chip', (el) =>
      getComputedStyle(el.shadowRoot.querySelector('.pds-chip__label')).color,
    );
    expect(await iconColor(page, 'pds-chip')).toBe(labelColor);
  });

  it('lets a ::part() rule override dot-color and icon-color', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <style>
        pds-chip::part(dot) { background: rgb(0, 0, 255); }
        pds-chip::part(icon) { color: rgb(0, 0, 255); }
      </style>
      <pds-chip dot dot-color="rgb(255, 0, 0)" icon="check" icon-color="rgb(255, 0, 0)">Label</pds-chip>
    `);

    expect(await dotBackground(page, 'pds-chip')).toBe('rgb(0, 0, 255)');
    expect(await iconColor(page, 'pds-chip')).toBe('rgb(0, 0, 255)');
  });

  it('has no axe violations with a custom dot and icon color', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip dot dot-color="success" icon="check" icon-color="success">Active</pds-chip>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-chip subtle and solid sentiments', () => {
  const colors = (page, selector: string) =>
    page.$eval(selector, (el) => {
      const host = getComputedStyle(el);
      const label = el.shadowRoot.querySelector('.pds-chip__label, .pds-chip__button');
      return { background: host.backgroundColor, border: host.borderTopColor, text: getComputedStyle(label).color };
    });

  const WHITE = 'rgb(255, 255, 255)';
  const GREY_900 = 'rgb(52, 51, 50)';

  it('renders subtle as a white chip with a grey border in light mode', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip sentiment="subtle">Beta</pds-chip>');

    expect(await colors(page, 'pds-chip')).toEqual({ background: WHITE, border: 'rgb(210, 209, 209)', text: GREY_900 });
  });

  it('renders solid as a dark chip with no visible border in light mode', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip sentiment="solid">New</pds-chip>');

    expect(await colors(page, 'pds-chip')).toEqual({ background: GREY_900, border: 'rgba(0, 0, 0, 0)', text: WHITE });
  });

  it('flips subtle and solid in dark mode', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div data-theme="dark">
        <pds-chip id="subtle" sentiment="subtle">Beta</pds-chip>
        <pds-chip id="solid" sentiment="solid">New</pds-chip>
      </div>
    `);

    expect(await colors(page, '#subtle')).toEqual({ background: GREY_900, border: 'rgb(155, 154, 152)', text: WHITE });
    expect(await colors(page, '#solid')).toEqual({ background: WHITE, border: 'rgba(0, 0, 0, 0)', text: GREY_900 });
  });

  it('keeps the solid border invisible while the dropdown is hovered', async () => {
    const page = await newE2EPage();
    // Reduced motion, so the hover fill is read at its end state rather than mid-transition.
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await page.setContent('<pds-chip sentiment="solid" variant="dropdown">Menu</pds-chip>');

    await ensureHoverStyles(page);
    await (await page.find('pds-chip')).hover();

    // The hover fill sits on the button, whose 1px shadow covers the host's transparent border.
    const { border } = await colors(page, 'pds-chip');
    const button = await page.$eval('pds-chip', (el) => {
      const style = getComputedStyle(el.shadowRoot.querySelector('.pds-chip__button'));
      return { background: style.backgroundColor, shadow: style.boxShadow };
    });
    expect(button.background).toBe('rgb(26, 26, 25)');
    expect(button.shadow).toBe('rgb(26, 26, 25) 0px 0px 0px 1px');
    expect(border).toBe('rgba(0, 0, 0, 0)');
  });

  it('has no axe violations for subtle and solid chips', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip sentiment="subtle" dot>Beta</pds-chip>
      <pds-chip sentiment="solid" dot>New</pds-chip>
    `);
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-chip accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip>Active</pds-chip>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('has no axe violations as a removable tag', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-chip variant="tag">Spring Launch</pds-chip>
      <pds-chip variant="tag" remove-url="/tags/1">Summer Sale</pds-chip>
    `);
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

// A DOM morph makes the host match the server's HTML, which has none of the classes and styles
// pds-chip wrote, including the ones its CSS selects on.
describe('pds-chip after its host classes and styles are stripped', () => {
  it('keeps its styling', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip class="consumer" sentiment="success" variant="dropdown" max-width="120px">Chip</pds-chip>');

    await expectStylingSurvivesStrip(page, 'pds-chip');
  });
});

describe('pds-chip truncation tooltip on Escape', () => {
  const focusedClass = (page: E2EPage) => page.$eval('pds-chip', (el) => el.shadowRoot.activeElement?.className ?? null);

  it('hides on Escape with focus left on the label, and shows again once focus leaves and comes back', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-chip max-width="80px">${LONG_LABEL}</pds-chip><button id="after">After</button>`);
    await page.waitForSelector('pds-chip.hydrated');

    await page.keyboard.press('Tab');
    await page.waitForSelector('.pds-truncation-tooltip--visible');

    await page.keyboard.press('Escape');
    await page.waitForChanges();
    expect(await truncationTooltipText(page)).toBeNull();
    expect(await focusedClass(page)).toContain('pds-chip__label-text');

    await page.keyboard.press('Tab');
    await page.keyboard.down('Shift');
    await page.keyboard.press('Tab');
    await page.keyboard.up('Shift');
    await page.waitForSelector('.pds-truncation-tooltip--visible');
    expect(await focusedClass(page)).toContain('pds-chip__label-text');

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  // A key press turns click focus visible in place, which would otherwise reveal the tooltip again.
  it('stays hidden after Escape when a key press makes the label\'s click focus visible', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-chip max-width="80px">${LONG_LABEL}</pds-chip>`);
    await page.waitForSelector('pds-chip.hydrated');

    await page.click('pds-chip');
    await page.waitForSelector('.pds-truncation-tooltip--visible');

    await page.keyboard.press('Escape');
    await page.keyboard.press('ArrowRight');
    await page.waitForChanges();

    expect(await truncationTooltipText(page)).toBeNull();
    expect(await focusedClass(page)).toContain('pds-chip__label-text');
  });

  it('hides on Escape while the pointer stays on the chip, and shows again once the pointer leaves and comes back', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-chip max-width="80px">${LONG_LABEL}</pds-chip>`);
    await page.waitForSelector('pds-chip.hydrated');

    const box = await (await page.$('pds-chip')).boundingBox();
    await page.mouse.move(box.x + 10, box.y + box.height / 2);
    await page.waitForSelector('.pds-truncation-tooltip--visible');

    await page.keyboard.press('Escape');
    await page.mouse.move(box.x + 20, box.y + box.height / 2);
    await page.waitForChanges();
    expect(await truncationTooltipText(page)).toBeNull();

    await page.mouse.move(0, 0);
    await page.mouse.move(box.x + 10, box.y + box.height / 2);
    await page.waitForSelector('.pds-truncation-tooltip--visible');
  });

  describe('inside an open pds-modal', () => {
    const openModal = async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-modal component-id="tags">
          <button id="first">First</button>
          <pds-chip max-width="80px">${LONG_LABEL}</pds-chip>
        </pds-modal>`);
      const modal = await page.find('pds-modal');
      await modal.callMethod('showModal');
      // The modal moves focus to its first control after a short delay.
      await page.waitForFunction(() => document.activeElement?.id === 'first');
      await page.waitForSelector('pds-chip.hydrated');
      return { page, modal };
    };

    it('closes only the tooltip on the first Escape, and the modal on the next', async () => {
      const { page, modal } = await openModal();
      await page.keyboard.press('Tab');
      await page.waitForSelector('.pds-truncation-tooltip--visible');

      await page.keyboard.press('Escape');
      await page.waitForChanges();
      expect(await truncationTooltipText(page)).toBeNull();
      expect(await modal.getProperty('open')).toBe(true);
      expect(await focusedClass(page)).toContain('pds-chip__label-text');

      await page.keyboard.press('Escape');
      await page.waitForChanges();
      expect(await modal.getProperty('open')).toBe(false);
    });

    it('closes the modal on one Escape while no tooltip shows', async () => {
      const { page, modal } = await openModal();

      await page.keyboard.press('Escape');
      await page.waitForChanges();
      expect(await modal.getProperty('open')).toBe(false);
    });
  });

  // The menu takes Escape in document's capture phase, so this is where the tooltip has to get it first.
  describe('inside an open pds-dropdown-menu', () => {
    const openMenu = async (label: string) => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-dropdown-menu>
          <button slot="trigger" id="trigger">Toggle Menu</button>
          <pds-dropdown-menu-item><pds-chip max-width="80px">${label}</pds-chip></pds-dropdown-menu-item>
        </pds-dropdown-menu>`);
      await page.waitForSelector('pds-dropdown-menu-item.hydrated');
      await page.click('#trigger');
      await page.keyboard.press('ArrowDown');
      await page.waitForChanges();
      return page;
    };
    const menuExpanded = (page: E2EPage) => page.$eval('#trigger', (trigger) => trigger.getAttribute('aria-expanded'));

    it('closes only the tooltip on the first Escape, and the menu on the next', async () => {
      const page = await openMenu(LONG_LABEL);
      await page.waitForSelector('.pds-truncation-tooltip--visible');

      await page.keyboard.press('Escape');
      await page.waitForChanges();
      expect(await truncationTooltipText(page)).toBeNull();
      expect(await menuExpanded(page)).toBe('true');
      expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('PDS-DROPDOWN-MENU-ITEM');

      await page.keyboard.press('Escape');
      await page.waitForChanges();
      expect(await menuExpanded(page)).toBe('false');
    });

    it('closes the menu on one Escape while no tooltip shows', async () => {
      const page = await openMenu('Short');
      expect(await truncationTooltipText(page)).toBeNull();

      await page.keyboard.press('Escape');
      await page.waitForChanges();
      expect(await menuExpanded(page)).toBe('false');
    });
  });
});

describe('pds-chip inside an open pds-modal', () => {
  it('shows its truncation tooltip above the modal', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-modal component-id="tags">
        <button id="first">First</button>
        <pds-chip max-width="80px">${LONG_LABEL}</pds-chip>
      </pds-modal>`);
    await (await page.find('pds-modal')).callMethod('showModal');
    // The modal moves focus to its first control after a short delay.
    await page.waitForFunction(() => document.activeElement?.id === 'first');

    await page.hover('pds-chip');
    await page.waitForSelector('.pds-truncation-tooltip--visible');

    const placement = await page.evaluate(() => {
      const portal = document.querySelector('.pds-truncation-tooltip') as HTMLElement;
      const box = (portal.firstElementChild as HTMLElement).getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      return { parent: portal.parentElement?.localName, hitsTooltip: portal.contains(hit) };
    });
    expect(placement).toEqual({ parent: 'dialog', hitsTooltip: true });
    expect(await truncationTooltipText(page)).toContain(LONG_LABEL);
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('closes its truncation tooltip with the modal when no pointer move would, as after a tap', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-modal component-id="tags">
        <button id="first">First</button>
        <pds-chip max-width="80px">${LONG_LABEL}</pds-chip>
      </pds-modal>`);
    const modal = await page.find('pds-modal');
    await modal.callMethod('showModal');
    await page.waitForFunction(() => document.activeElement?.id === 'first');
    // Opens it the way a tap does, without a hover the browser could end when the modal closes.
    await page.$eval('pds-chip', (chip) => chip.dispatchEvent(new MouseEvent('mouseenter')));
    await page.waitForSelector('.pds-truncation-tooltip--visible');

    await modal.callMethod('hideModal');
    await new Promise((resolve) => setTimeout(resolve, 300));

    expect(await page.evaluate(() => !!document.querySelector('.pds-truncation-tooltip'))).toBe(false);
  });
});

describe('pds-chip interaction states', () => {
  it('eases the dropdown button and the tag close button on the fast token', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="dropdown">Filter</pds-chip><pds-chip variant="tag">Tag</pds-chip>');
    await expectHoverTransition(page, 'pds-chip[variant="dropdown"]', '.pds-chip__button');
    await expectHoverTransition(page, 'pds-chip[variant="tag"]', '.pds-chip__close');
    await expectRespectsReducedMotion(page, 'pds-chip[variant="dropdown"]', '.pds-chip__button');
  });

  it('puts no transition on the host, so its fill doesn\'t fade in on hydration', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="dropdown">Filter</pds-chip>');
    const duration = await page.$eval('pds-chip', (el) => getComputedStyle(el).transitionDuration);
    expect(duration).toBe('0s');
  });

  it('shows an instant press tint on the dropdown button and the close button', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="dropdown">Filter</pds-chip><pds-chip variant="tag">Tag</pds-chip>');
    await expectPressTint(page, 'pds-chip[variant="dropdown"]', '.pds-chip__button', 'before', { opacity: '0.12' });
    await expectPressTint(page, 'pds-chip[variant="tag"]', '.pds-chip__close', 'after', { opacity: '0.12' });
  });

  // The layer draws at 0.12; its color's alpha brings that to 0.08 in light mode and leaves it at
  // 0.12 in dark mode. Solid inverts the theme's colors, so it follows the theme the same way.
  it.each([
    ['neutral', 'light', 0.08],
    ['solid', 'light', 0.08],
    ['danger', 'light', 0.08],
    ['neutral', 'dark', 0.12],
    ['solid', 'dark', 0.12],
    ['danger', 'dark', 0.12],
  ])('presses the %s chip at %s-mode strength', async (sentiment, theme, strength) => {
    const page = await newE2EPage();
    await page.setContent(
      `<div data-theme="${theme}"><pds-chip variant="dropdown" sentiment="${sentiment}">Filter</pds-chip><pds-chip variant="tag" sentiment="${sentiment}">Tag</pds-chip></div>`,
    );
    const alphas = (await page.evaluate(`(() => {
      const alpha = (color) => { const m = color.match(/\\/\\s*([\\d.]+)\\)$/); return m ? Number(m[1]) : 1; };
      const chips = document.querySelectorAll('pds-chip');
      return [
        alpha(getComputedStyle(chips[0].shadowRoot.querySelector('.pds-chip__button'), '::before').backgroundColor),
        alpha(getComputedStyle(chips[1].shadowRoot.querySelector('.pds-chip__close'), '::after').backgroundColor),
      ];
    })()`)) as number[];
    for (const alpha of alphas) expect(alpha * 0.12).toBeCloseTo(strength, 3);
  });

  const HTML = `<pds-chip variant="dropdown" sentiment="neutral">Filter</pds-chip>`;
  const HOVER_TARGET = 'pds-chip';
  const hoverStyleOf = (page: E2EPage) =>
    page.evaluate(`getComputedStyle(document.querySelector('pds-chip').shadowRoot.querySelector('.pds-chip__button')).backgroundColor`) as Promise<string>;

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

// Where the chip's label text ends and where the chip itself ends, along the inline axis: the right
// edges in LTR, the left edges in RTL.
const chipBounds = (page: E2EPage) =>
  page.evaluate(() => {
    const chip = document.querySelector('pds-chip');
    const rtl = getComputedStyle(chip).direction === 'rtl';
    const range = document.createRange();
    range.selectNodeContents(chip);
    const text = range.getBoundingClientRect();
    const box = chip.getBoundingClientRect();
    return { textEnd: rtl ? text.left : text.right, chipEnd: rtl ? box.left : box.right };
  });

// Layout positions snap to 1/64px, so the chip's edge and the button's edge can land up to that far
// from where their CSS puts them. Comparing them as whole pixels instead can flip by a pixel.
const LAYOUT_SLOP = 1 / 64;

describe('pds-chip remove hit area', () => {
  it('draws the medium remove button at 20px and takes hits across 24px', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="tag">Design</pds-chip>');

    const measurement = await measureHitArea(page, 'pds-chip', '.pds-chip__close');
    expect(measurement.box).toEqual([20, 20]);
    expectTarget(measurement, [24, 24]);
  });

  it('draws the small remove button at 16px and grows it only as far as the label and 1px past the chip', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="tag" size="sm">Design</pds-chip>');

    const measurement = await measureHitArea(page, 'pds-chip', '.pds-chip__close');
    const bounds = await chipBounds(page);
    const [left, , width] = measurement.rect;
    expect(measurement.box).toEqual([16, 16]);
    // 4px toward the label and 2px toward the end edge: 22px wide, in whole pixels.
    expect(measurement.target[0]).toBe(Math.ceil(left + width + 2) - Math.floor(left - 4));
    expect(left - 4).toBeGreaterThanOrEqual(bounds.textEnd - LAYOUT_SLOP);
    expect(left + width + 2).toBeLessThanOrEqual(bounds.chipEnd + 1 + LAYOUT_SLOP);
    expect(measurement.target[1]).toBe(24 + (measurement.rect[1] % 1 === 0 ? 0 : 1));
  });

  it('mirrors the small remove button\'s target in RTL', async () => {
    const page = await newE2EPage();
    await page.setContent('<div dir="rtl"><pds-chip variant="tag" size="sm">Design</pds-chip></div>');

    const measurement = await measureHitArea(page, 'pds-chip', '.pds-chip__close');
    const bounds = await chipBounds(page);
    const [left, , width] = measurement.rect;
    // In RTL the label sits to the right of the button and the chip's end edge to its left.
    expect(measurement.target[0]).toBe(Math.ceil(left + width + 4) - Math.floor(left - 2));
    expect(left + width + 4).toBeLessThanOrEqual(bounds.textEnd + LAYOUT_SLOP);
    expect(left - 2).toBeGreaterThanOrEqual(bounds.chipEnd - 1 - LAYOUT_SLOP);
  });

  it('keeps the medium remove button\'s target clear of the label and within 1px of the chip\'s end', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="tag">Design</pds-chip>');

    const measurement = await measureHitArea(page, 'pds-chip', '.pds-chip__close');
    const bounds = await chipBounds(page);
    const [left, , width] = measurement.rect;
    expect(measurement.target[0]).toBe(Math.ceil(left + width + 2) - Math.floor(left - 2));
    expect(left - 2).toBeGreaterThanOrEqual(bounds.textEnd - LAYOUT_SLOP);
    expect(left + width + 2).toBeLessThanOrEqual(bounds.chipEnd + 1 + LAYOUT_SLOP);
  });

  it('emits pdsTagCloseClick on a click 2px outside the drawn button, on the label side', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-chip variant="tag">Design</pds-chip>');
    const eventSpy = await page.spyOnEvent('pdsTagCloseClick');

    const { center } = await measureHitArea(page, 'pds-chip', '.pds-chip__close');
    // 10px from the center is the drawn edge; 11.5px lands inside the 2px extension.
    await page.mouse.click(center[0] - 11.5, center[1]);
    await page.waitForChanges();

    expect(eventSpy).toHaveReceivedEvent();
  });
});
