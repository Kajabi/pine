import { E2EElement, E2EPage, newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../utils/test/axe';
import { ensureHoverStyles } from '../../../utils/test/interaction';

describe('pds-combobox', () => {
  it('keeps the input icon one step below the open listbox', async () => {
    const page = await newE2EPage();

    await page.setContent(`
      <pds-combobox component-id="animals" label="Animal">
        <option value="cat">Cat</option>
        <option value="dog">Dog</option>
      </pds-combobox>
    `);
    await page.waitForChanges();

    const input = await page.find('pds-combobox >>> input');
    await input.click();
    await page.waitForChanges();

    const stacking = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.position = 'absolute';
      probe.style.setProperty('z-index', 'var(--pine-z-index-raised)');
      document.body.appendChild(probe);
      const raised = getComputedStyle(probe).zIndex;
      probe.remove();

      const root = document.querySelector('pds-combobox')?.shadowRoot;
      const icon = root?.querySelector('.pds-combobox__input-icon');
      const listbox = root?.querySelector('.pds-combobox__listbox');

      return {
        hasIcon: !!icon,
        hasListbox: !!listbox,
        icon: icon ? getComputedStyle(icon).zIndex : '',
        listbox: listbox ? getComputedStyle(listbox).zIndex : '',
        raised,
      };
    });

    expect(stacking.hasListbox).toBe(true);
    expect(stacking.hasIcon).toBe(true);
    expect(Number(stacking.listbox)).toBe(Number(stacking.raised));
    expect(Number(stacking.icon)).toBe(Number(stacking.raised) - 1);
  });

  // A div trigger can't be named by <label for>; it's named by aria-labelledby instead. The chip
  // case uses plain options, so it covers the default chip content, not an option rendered as a
  // pds-chip (that chip's nested button is tracked separately).
  it.each([
    ['button', '.pds-combobox__button-trigger'],
    ['chip (default content)', '.pds-combobox__chip-trigger'],
  ])('has no axe violations when open with a %s trigger and a visible label', async (trigger, selector) => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-combobox component-id="named" label="Action" trigger="${trigger.split(' ')[0]}" mode="select-only">
        <option value="a">A</option>
        <option value="b">B</option>
      </pds-combobox>
    `);
    await page.waitForChanges();
    await (await page.find(`pds-combobox >>> ${selector}`)).click();
    await page.waitForChanges();

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('names a selected option by its label alone', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-combobox component-id="fruit" label="Fruit" trigger="button" mode="select-only" value="apple">
        <option value="apple">Apple</option>
        <option value="banana">Banana</option>
      </pds-combobox>
    `);
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();

    const tree = await page.accessibility.snapshot();
    const findOptions = (node) => [node.role === 'option' ? [node.name, !!node.selected] : null, ...(node.children ?? []).flatMap(findOptions)].filter(Boolean);

    expect(findOptions(tree)).toEqual([['Apple', true], ['Banana', false]]);
  });

  // trigger-width sets the trigger's whole box, so 100% fills its container, padding and border included.
  // The brand chip is the one chip trigger that keeps padding (1px) in its dropdown variant.
  it.each([
    ['input', 'trigger="input"', '.pds-combobox__input-wrapper'],
    ['button', 'trigger="button"', '.pds-combobox__button-trigger'],
    ['brand chip', 'trigger="chip" chip-sentiment="brand"', '.pds-combobox__chip-trigger'],
  ])('keeps a %s trigger at trigger-width="100%" inside its container', async (_trigger, attributes, selector) => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 300px">
        <pds-combobox component-id="sized" label="Action" ${attributes} trigger-width="100%">
          <option value="a">A</option>
        </pds-combobox>
      </div>
    `);
    await page.waitForChanges();

    const widths = await page.evaluate(triggerSelector => {
      const host = document.querySelector('pds-combobox')!;
      const trigger = host.shadowRoot!.querySelector(triggerSelector)!;
      return { host: host.getBoundingClientRect().width, trigger: trigger.getBoundingClientRect().width };
    }, selector);

    expect(widths.host).toBe(300);
    expect(widths.trigger).toBe(300);
  });

  describe('option chips', () => {
    const LONG = 'Assessment for the quarterly onboarding cohort of new members';
    const URL_LABEL = 'https://example.com/onboarding/quarterly-cohort-assessment-for-new-members';

    const openChips = async (options: string, value: string, attributes = '') => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="status" label="Status" trigger="chip" mode="select-only" value="${value}" ${attributes}>
          ${options}
        </pds-combobox>
      `);
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__chip-trigger')).click();
      await page.waitForChanges();
      await page.waitForFunction(() => {
        const chips = Array.from(document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('.pds-combobox__option-chip'));
        return chips.length > 0 && chips.every(chip => chip.classList.contains('hydrated'));
      });
      return page;
    };

    /**
     * Each chip row: the chip's width and its content width, how far the chip and the check sit
     * from the row's padding edges, and how far the chip's own text overflows its boundary --
     * measuring the text itself, not the chip, since a chip can be narrower than its max-content
     * width (min-width: 0 alone does that) while its unwrapped text still runs past its edge.
     */
    const chipRows = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.evaluate(() =>
        Array.from(document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll<HTMLElement>('.pds-combobox__option--chip')).map(row => {
          const chip = row.querySelector<HTMLElement>('.pds-combobox__option-chip')!;
          const check = row.querySelector('.pds-combobox__option-check');
          const box = row.getBoundingClientRect();
          const { paddingInlineStart, paddingInlineEnd } = getComputedStyle(row);
          const start = box.left + parseFloat(paddingInlineStart);
          const end = box.right - parseFloat(paddingInlineEnd);
          const width = chip.getBoundingClientRect().width;
          chip.style.cssText = 'flex: none; width: max-content';
          const contentWidth = chip.getBoundingClientRect().width;
          chip.style.cssText = '';
          const range = document.createRange();
          range.selectNodeContents(chip);
          const textRight = Math.max(...Array.from(range.getClientRects(), rect => rect.right));
          return {
            width,
            contentWidth,
            chipOffset: chip.getBoundingClientRect().left - start,
            checkOffset: check ? end - check.getBoundingClientRect().right : null,
            textOverflow: textRight - chip.getBoundingClientRect().right,
          };
        }),
      );

    // An option chip sizes to its label, as the trigger chip does, so the selected row's check doesn't
    // make its chip narrower than the rest.
    it('sizes each option chip to its label, with the check at the end of the selected row', async () => {
      const page = await openChips(`
        <option value="high" chip-sentiment="danger" chip-icon="warning">High</option>
        <option value="urgent" chip-sentiment="danger" chip-icon="warning">High</option>
      `, 'high');

      const [selected, other] = await chipRows(page);

      expect(selected.width).toBeCloseTo(selected.contentWidth, 0);
      expect(other.width).toBeCloseTo(other.contentWidth, 0);
      expect(selected.width).toBeCloseTo(other.width, 0);
      expect(selected.chipOffset).toBeCloseTo(0, 0);
      expect(selected.checkOffset).toBeCloseTo(0, 0);
      expect(other.checkOffset).toBeNull();
    });

    it.each([
      ['words', LONG],
      ['one long word', URL_LABEL],
      ['one unbreakable token with no spaces or hyphens', 'Supercalifragilisticexpialidocioussupercalifragilisticexpialidocious'],
    ])('wraps a long option chip of %s, keeping the check in the row', async (_kind, label) => {
      const page = await openChips(`
        <option value="long" chip-sentiment="info">${label}</option>
        <option value="short" chip-sentiment="info">Event</option>
      `, 'long');

      const [long] = await chipRows(page);

      expect(long.width).toBeLessThan(long.contentWidth);
      expect(long.checkOffset).toBeCloseTo(0, 0);
      expect(long.textOverflow).toBeLessThanOrEqual(0);
    });

    describe('truncate', () => {
      const openTruncated = () =>
        openChips(`
          <option value="short" chip-sentiment="info">Event</option>
          <option value="long" chip-sentiment="info">${URL_LABEL}</option>
        `, 'short', 'truncate');

      const chipLabels = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
        page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const listbox = root.querySelector('.pds-combobox__listbox')!;
          return {
            labels: Array.from(root.querySelectorAll<HTMLElement>('.pds-combobox__option-chip')).map(chip => {
              const label = chip.shadowRoot!.querySelector<HTMLElement>('.pds-chip__label-text')!;
              const style = getComputedStyle(label);
              return {
                oneLine: label.getBoundingClientRect().height <= parseFloat(style.lineHeight) + 1,
                clipped: label.scrollWidth > label.clientWidth,
                textOverflow: style.textOverflow,
              };
            }),
            panelOverflow: listbox.scrollWidth - listbox.clientWidth,
          };
        });

      it.each([
        ['words', LONG],
        ['a URL', URL_LABEL],
      ])('keeps a long option chip of %s on one line inside the panel, with an ellipsis', async (_kind, label) => {
        const page = await openChips(`
          <option value="long" chip-sentiment="info">${label}</option>
          <option value="short" chip-sentiment="info">Event</option>
        `, 'long', 'truncate');

        expect(await chipLabels(page)).toEqual({
          labels: [
            { oneLine: true, clipped: true, textOverflow: 'ellipsis' },
            { oneLine: true, clipped: false, textOverflow: 'ellipsis' },
          ],
          panelOverflow: 0,
        });
        expect((await chipRows(page))[0].checkOffset).toBeCloseTo(0, 0);
      });

      it('shows the full label beside the panel when the keyboard reaches the option, adding no tab stop', async () => {
        const page = await openTruncated();

        await page.keyboard.press('ArrowDown');
        await page.waitForSelector('.pds-truncation-tooltip--visible');

        const result = await page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const chip = root.querySelectorAll('.pds-combobox__option-chip')[1];
          const tooltip = document.querySelector('.pds-truncation-tooltip--visible')!;
          return {
            focused: root.activeElement?.getAttribute('data-option-index'),
            text: tooltip.textContent!.trim(),
            tabindex: chip.shadowRoot!.querySelector('.pds-chip__label-text')!.getAttribute('tabindex'),
            besidePanel:
              tooltip.getBoundingClientRect().left >= root.querySelector('.pds-combobox__listbox')!.getBoundingClientRect().right,
          };
        });

        expect(result).toEqual({ focused: '1', text: URL_LABEL, tabindex: null, besidePanel: true });
      });

      it('has no axe violations with a truncated option chip open', async () => {
        const page = await openTruncated();

        expect(formatViolations(await runAxe(page))).toBe('');
      });
    });
  });

  // The button and chip triggers are divs, which take clicks and focus whether or not they're disabled.
  describe.each([
    ['button', 'trigger="button"', '.pds-combobox__button-trigger'],
    ['chip', 'trigger="chip"', '.pds-combobox__chip-trigger'],
  ])('a disabled %s trigger', (_trigger, attributes, selector) => {
    const setUp = async (disabled: boolean) => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="locked" label="Trigger" ${attributes} mode="select-only" ${disabled ? 'disabled' : ''}>
          <option value="a">A</option>
          <option value="b">B</option>
        </pds-combobox>
      `);
      await page.waitForChanges();
      return page;
    };

    const openState = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.evaluate(triggerSelector => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        return {
          expanded: root.querySelector(triggerSelector)!.getAttribute('aria-expanded'),
          listbox: !!root.querySelector('.pds-combobox__listbox'),
        };
      }, selector);

    it('stays closed when clicked', async () => {
      const page = await setUp(true);
      await (await page.find(`pds-combobox >>> ${selector}`)).click();
      await page.waitForChanges();

      expect(await openState(page)).toEqual({ expanded: 'false', listbox: false });
    });

    it('stays closed on the opening keys once focused through setFocus()', async () => {
      const page = await setUp(true);
      await (await page.find('pds-combobox')).callMethod('setFocus');
      await page.waitForChanges();

      const keys: Array<'Enter' | 'Space' | 'ArrowDown' | 'ArrowUp'> = ['Enter', 'Space', 'ArrowDown', 'ArrowUp'];
      for (const key of keys) {
        await page.keyboard.press(key);
        await page.waitForChanges();
        expect(await openState(page)).toEqual({ expanded: 'false', listbox: false });
      }
    });

    it('closes when disabled while open', async () => {
      const page = await setUp(false);
      await (await page.find(`pds-combobox >>> ${selector}`)).click();
      await page.waitForChanges();
      expect(await openState(page)).toEqual({ expanded: 'true', listbox: true });

      await (await page.find('pds-combobox')).setProperty('disabled', true);
      await page.waitForChanges();
      expect(await openState(page)).toEqual({ expanded: 'false', listbox: false });
    });

    // A dropdown mounted in the body keeps its search field in the portal's own shadow root.
    it.each([
      ['in the field', ''],
      ['in the body', 'body'],
    ])('moves focus from the panel search to the trigger when disabled while open (dropdown %s)', async (_mount, dropdownMount) => {
      const page = await setUp(false);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement, mount) => {
          el.setAttribute('panel-search', '');
          if (mount) el.setAttribute('dropdown-mount', mount);
        },
        dropdownMount,
      );
      await page.waitForChanges();
      await (await page.find(`pds-combobox >>> ${selector}`)).click();
      await page.waitForChanges();
      const searchFocused = () =>
        page.evaluate(() => {
          const roots = [document.querySelector('pds-combobox')!.shadowRoot, document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot];
          return roots.some(root => (root?.activeElement as HTMLElement | null)?.classList.contains('pds-combobox__panel-search-input'));
        });
      const active = () =>
        page.evaluate(() => (document.querySelector('pds-combobox')!.shadowRoot!.activeElement as HTMLElement | null)?.className ?? '');
      expect(await searchFocused()).toBe(true);

      await (await page.find('pds-combobox')).setProperty('disabled', true);
      await page.waitForChanges();
      await page.waitForFunction(
        triggerSelector => document.querySelector('pds-combobox')!.shadowRoot!.activeElement?.matches(triggerSelector),
        {},
        selector,
      );
      expect(await active()).toContain(selector.slice(1));
    });
  });

  describe('open() and close() methods', () => {
    const activeElementClass = (page: E2EPage) =>
      page.evaluate(() => (document.querySelector('pds-combobox')!.shadowRoot!.activeElement as HTMLElement | null)?.className ?? '');

    // A real click or opening key is already focused on the trigger; open() has no such click to
    // ride on, so it must focus the trigger itself for a screen-reader user to get any cue the
    // dropdown opened.
    it.each([
      ['input', '.pds-combobox__input'],
      ['button', '.pds-combobox__button-trigger'],
    ])('open() opens the dropdown and focuses the %s trigger', async (trigger, triggerClass) => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="animals" label="Animal" trigger="${trigger}" mode="select-only">
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox')).callMethod('open');
      await page.waitForChanges();

      const expanded = await page.evaluate(
        selector => document.querySelector('pds-combobox')!.shadowRoot!.querySelector(selector)!.getAttribute('aria-expanded'),
        trigger === 'input' ? '.pds-combobox__input' : triggerClass,
      );
      expect(expanded).toBe('true');
      expect(await activeElementClass(page)).toContain(triggerClass.slice(1));
    });

    it('open() does nothing while disabled, same as a click', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="animals" label="Animal" disabled>
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox')).callMethod('open');
      await page.waitForChanges();

      const expanded = await page.evaluate(
        () => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__input')!.getAttribute('aria-expanded'),
      );
      expect(expanded).toBe('false');
    });

    // A host that can't take focus must not leave the dropdown stuck open with nothing focused to
    // eventually focus it out and close it again. checkVisibility() alone passes the last two.
    it.each([
      ['hidden', 'style="display: none;"'],
      ['inert', 'inert'],
      ['visibility: hidden', 'style="visibility: hidden;"'],
    ])("open() does nothing while the host can't take focus: %s", async (_how, attributes) => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="animals" label="Animal" ${attributes}>
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox')).callMethod('open');
      await page.waitForChanges();

      const expanded = await page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__input')!.getAttribute('aria-expanded'));
      expect(expanded).toBe('false');
    });

    it('open() opens the dropdown for a chip trigger', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="animals" label="Animal" trigger="chip" mode="select-only" value="cat">
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox')).callMethod('open');
      await page.waitForChanges();

      const expanded = await page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__chip-trigger')!.getAttribute('aria-expanded'));
      expect(expanded).toBe('true');
      expect(await activeElementClass(page)).toContain('pds-combobox__chip-trigger');
    });

    // A click on a button trigger with panel-search moves focus into the panel's search field;
    // open() opens the same way, so it has to land there too.
    it('open() opens the panel search for a button trigger, the same as a click', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="animals" label="Animal" trigger="button" panel-search mode="select-only">
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox')).callMethod('open');
      await page.waitForFunction(() =>
        (document.querySelector('pds-combobox')!.shadowRoot!.activeElement as HTMLElement | null)?.classList.contains(
          'pds-combobox__panel-search-input',
        ),
      );

      const expanded = await page.evaluate(
        () => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__button-trigger')!.getAttribute('aria-expanded'),
      );
      expect(expanded).toBe('true');
      expect(await activeElementClass(page)).toContain('pds-combobox__panel-search-input');
    });

    // Mirrors "moves focus from the panel search to the trigger when disabled while open" above,
    // but through close() instead of disabling the component.
    it('close() moves focus from the panel search back to the button trigger', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="animals" label="Animal" trigger="button" panel-search mode="select-only">
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      expect(await activeElementClass(page)).toContain('pds-combobox__panel-search-input');

      await (await page.find('pds-combobox')).callMethod('close');
      await page.waitForFunction(() =>
        document.querySelector('pds-combobox')!.shadowRoot!.activeElement?.matches('.pds-combobox__button-trigger'),
      );

      expect(await activeElementClass(page)).toContain('pds-combobox__button-trigger');
    });

    // With a selected option, open() selects the input's text a tick later, the way a click does,
    // and select() focuses the input. A caller that moves focus once open() resolves keeps it:
    // focus leaving closes the dropdown, which drops the select. The custom-elements build
    // resolves open() before that tick; the lazy build used here resolves after it, so the test
    // holds open()'s timers until the caller has moved focus.
    it('open() does not pull focus back once a caller has moved it elsewhere', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="animals" label="Animal" value="cat">
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
        <input id="next-field" />
      `);
      await page.waitForChanges();

      await page.evaluate(async () => {
        const held: (() => void)[] = [];
        const { setTimeout: originalSetTimeout } = window;
        window.setTimeout = ((callback: () => void) => {
          held.push(callback);
          return 0;
        }) as typeof window.setTimeout;
        try {
          await (document.querySelector('pds-combobox') as HTMLPdsComboboxElement).open();
        } finally {
          window.setTimeout = originalSetTimeout;
        }
        (document.querySelector('#next-field') as HTMLInputElement).focus();
        held.forEach(callback => callback());
      });
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(await page.evaluate(() => document.activeElement?.id)).toBe('next-field');
    });

    // Same as above, inside another component's shadow root, where document.activeElement is that
    // component's host rather than the combobox.
    it('close() moves focus from the panel search back to the button trigger inside another shadow root', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <script>
          customElements.define('x-combobox-host', class extends HTMLElement {
            connectedCallback() {
              this.attachShadow({ mode: 'open' }).innerHTML = \`
                <pds-combobox component-id="animals" label="Animal" trigger="button" panel-search mode="select-only">
                  <option value="cat">Cat</option>
                  <option value="dog">Dog</option>
                </pds-combobox>
              \`;
            }
          });
        </script>
        <x-combobox-host></x-combobox-host>
      `);
      await page.waitForChanges();
      const nestedActiveClass = () =>
        page.evaluate(() => {
          const combobox = document.querySelector('x-combobox-host')!.shadowRoot!.querySelector('pds-combobox')!;
          return (combobox.shadowRoot!.activeElement as HTMLElement | null)?.className ?? '';
        });

      await page.evaluate(() => {
        const combobox = document.querySelector('x-combobox-host')!.shadowRoot!.querySelector('pds-combobox')!;
        (combobox.shadowRoot!.querySelector('.pds-combobox__button-trigger') as HTMLElement).click();
      });
      await page.waitForFunction(() => {
        const combobox = document.querySelector('x-combobox-host')!.shadowRoot!.querySelector('pds-combobox')!;
        return combobox.shadowRoot!.activeElement?.matches('.pds-combobox__panel-search-input');
      });

      await page.evaluate(() =>
        (document.querySelector('x-combobox-host')!.shadowRoot!.querySelector('pds-combobox') as HTMLPdsComboboxElement).close(),
      );
      await page.waitForFunction(() => {
        const combobox = document.querySelector('x-combobox-host')!.shadowRoot!.querySelector('pds-combobox')!;
        return combobox.shadowRoot!.activeElement?.matches('.pds-combobox__button-trigger');
      });

      expect(await nestedActiveClass()).toContain('pds-combobox__button-trigger');
    });

    // Same as above, but with `dropdown-mount="body"` so the panel search lives in the body
    // portal instead of the combobox's own shadow root -- the `focusInDropdown` check this exercises
    // reads `this.portalEl?.shadowRoot?.activeElement` instead of `this.listboxEl?.contains(...)`.
    it('close() moves focus from a body-portaled panel search back to the button trigger', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="animals" label="Animal" trigger="button" panel-search dropdown-mount="body" mode="select-only">
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      const portalSearchFocused = () =>
        page.evaluate(
          () => (document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.activeElement as HTMLElement | null)?.className ?? '',
        );
      expect(await portalSearchFocused()).toContain('pds-combobox__panel-search-input');

      await (await page.find('pds-combobox')).callMethod('close');
      await page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.activeElement?.matches('.pds-combobox__button-trigger'));

      expect(await activeElementClass(page)).toContain('pds-combobox__button-trigger');
    });

    // open() leaves focus on the trigger itself (not the panel search or an option), so the
    // `focusInDropdown` check in close() is false and it skips calling restoreFocusToTrigger at
    // all -- there's nothing to observe from outside that call being skipped versus a no-op
    // refocus of the same element, so this only confirms close() doesn't throw or move focus
    // somewhere unexpected in that case.
    it('close() does not throw when focus was never inside the dropdown', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="animals" label="Animal">
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox')).callMethod('open');
      await page.waitForChanges();
      await (await page.find('pds-combobox')).callMethod('close');
      await page.waitForChanges();

      expect(await activeElementClass(page)).toContain('pds-combobox__input');
    });

    // The deferred restore inside restoreFocusToTrigger must not clobber focus a caller moves
    // after close() resolves -- e.g. `await combobox.close(); nextField.focus()`. Regression test
    // for a focus race flagged independently by three reviewers on the PR that introduced close().
    it('close() does not pull focus back once a caller has moved it elsewhere', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="animals" label="Animal" trigger="button" panel-search mode="select-only">
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
        <input id="next-field" />
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      expect(await activeElementClass(page)).toContain('pds-combobox__panel-search-input');

      await page.evaluate(async () => {
        await document.querySelector('pds-combobox')!.close();
        (document.querySelector('#next-field') as HTMLInputElement).focus();
      });
      // Give the deferred restore's setTimeout(0) a chance to fire before asserting it didn't win.
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)));
      await page.waitForChanges();

      const activeId = await page.evaluate(() => document.activeElement?.id);
      expect(activeId).toBe('next-field');
    });
  });

  // Outside drill-in, showing the highlighted row scrolls whatever holds it, as `scrollIntoView`
  // does: here a container the dropdown runs past. Flyout group rows take the highlight without
  // focus, so nothing else scrolls the container to them.
  it('scrolls a container the dropdown runs past to show the highlighted group row', async () => {
    const page = await newE2EPage();
    await page.setViewport({ width: 1200, height: 800 });
    await page.setContent(`
      <div id="scroller" style="height: 200px; overflow: auto;">
        <pds-combobox component-id="many" label="Option" trigger="button" mode="select-only" group-display="flyout" dropdown-width="300px">
          ${Array.from({ length: 20 }, (_, i) => `<optgroup label="Group ${i}"><option value="o${i}">Option ${i}</option></optgroup>`).join('')}
        </pds-combobox>
      </div>
    `);
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();
    await page.mouse.move(0, 0);

    await page.keyboard.press('End');
    await page.waitForChanges();

    // Wait for the scroll to bring the row in. A regression fails on the timeout.
    const shown = await page
      .waitForFunction(
        () => {
          const scroller = document.getElementById('scroller')!.getBoundingClientRect();
          const row = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__group-row:last-of-type')!.getBoundingClientRect();
          return row.bottom <= scroller.bottom + 0.5;
        },
        { timeout: 3000 },
      )
      .then(() => true)
      .catch(() => false);
    expect(shown).toBe(true);
  });

  describe('grouped options', () => {
    const groupedOptions = [
      { id: 'tag-add', text: 'Add a tag', group: 'Tag', groupIcon: 'hashtag' },
      { id: 'email-send', text: 'Send an email', group: 'Email', groupIcon: 'mail' },
      { id: 'tag-remove', text: 'Remove a tag', group: 'Tag' },
    ];

    const openWithOptions = async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-combobox component-id="actions" label="Action"></pds-combobox>`);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown }, options) => {
          el.options = options;
        },
        groupedOptions,
      );
      await page.waitForChanges();
      const input = await page.find('pds-combobox >>> input');
      await input.click();
      await page.waitForChanges();
      return { page, input };
    };

    const listboxRows = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.evaluate(() =>
        Array.from(
          document
            .querySelector('pds-combobox')!
            .shadowRoot!.querySelectorAll('.pds-combobox__group-label, [role="option"]'),
        ).map(row =>
          row.classList.contains('pds-combobox__group-label')
            ? `group:${row.textContent}:${row.querySelector('pds-icon')?.getAttribute('name') ?? ''}`
            : row.textContent,
        ),
      );

    it("renders a slotted optgroup's data-icon beside its label", async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="slotted" label="Action">
          <optgroup label="Tag" data-icon="hashtag">
            <option value="tag-add">Add a tag</option>
          </optgroup>
          <optgroup label="Fruits">
            <option value="apple">Apple</option>
          </optgroup>
        </pds-combobox>
      `);
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> input')).click();
      await page.waitForChanges();

      expect(await listboxRows(page)).toEqual(['group:Tag:hashtag', 'Add a tag', 'group:Fruits:', 'Apple']);
    });

    it('renders each group from the options prop together, where it first appears', async () => {
      const { page } = await openWithOptions();

      expect(await listboxRows(page)).toEqual([
        'group:Tag:hashtag',
        'Add a tag',
        'Remove a tag',
        'group:Email:mail',
        'Send an email',
      ]);
    });

    it('arrows from the last option of one group into the next group', async () => {
      const { page } = await openWithOptions();

      for (let i = 0; i < 3; i += 1) {
        await page.keyboard.press('ArrowDown');
      }
      await page.waitForChanges();

      const highlighted = await page.evaluate(
        () =>
          document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__option--highlighted')
            ?.textContent,
      );
      expect(highlighted).toBe('Send an email');
    });

    it('has no axe violations with grouped options open', async () => {
      const { page } = await openWithOptions();

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });

  // The check marks the selection; the fill and the keyboard's ring mark only the current row.
  describe('the selected option and the current row', () => {
    const setUp = async (attrs = '') => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="fruit" label="Fruit" trigger="button" mode="select-only" value="banana" ${attrs}>
          <optgroup label="Fruits">
            <option value="apple">Apple</option>
            <option value="banana">Banana</option>
            <option value="cherry">Cherry</option>
          </optgroup>
        </pds-combobox>
      `);
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      // The click leaves the pointer over the trigger; park it away from the panel so a stray
      // mouseenter can't move the highlight or end keyboard navigation.
      await page.mouse.move(0, 0);
      await page.waitForChanges();
      return page;
    };

    // Waits for every fill transition (and any open/drill animation) to finish, so a mid-fade row
    // isn't read as filled. getAnimations() flushes style first, so a transition about to start counts.
    const settle = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.getAnimations().length === 0, {
        timeout: 3000,
      });

    // Each visible option's text, fill and outline style, once the fill's transition has run.
    const rows = async (page: Awaited<ReturnType<typeof newE2EPage>>) => {
      await settle(page);
      return page.evaluate(() =>
        Array.from(document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('.pds-combobox__option'))
          .filter(el => el.getClientRects().length > 0)
          .map(el => {
            const { backgroundColor, outlineStyle } = getComputedStyle(el);
            return { text: el.textContent, filled: backgroundColor !== 'rgba(0, 0, 0, 0)', outlineStyle };
          }),
      );
    };

    it.each([['inline', ''], ['flyout', 'group-display="flyout"'], ['drill-in', 'group-display="drill-in"']])(
      'opens on the selection, and leaves it unfilled while another row is hovered (%s)',
      async (_display, attrs) => {
        const page = await setUp(attrs);

        expect((await rows(page)).filter(row => row.filled).map(row => row.text)).toEqual(['Banana']);

        await (await page.find('pds-combobox >>> .pds-combobox__option[data-option-index="2"]')).hover();
        await page.waitForChanges();

        expect((await rows(page)).filter(row => row.filled).map(row => row.text)).toEqual(['Cherry']);
      },
    );

    it('rings an inline option the arrow keys reach, and not one the pointer hovers', async () => {
      const page = await setUp();

      await page.keyboard.press('ArrowDown');
      await page.waitForChanges();
      expect((await rows(page)).find(row => row.text === 'Cherry')?.outlineStyle).toBe('solid');

      await (await page.find('pds-combobox >>> .pds-combobox__option[data-option-index="0"]')).hover();
      await page.waitForChanges();
      expect((await rows(page)).map(row => row.outlineStyle)).toEqual(['none', 'none', 'none']);
    });

    it("keeps a flyout's open group row filled while an option in its flyout is hovered", async () => {
      const page = await setUp('group-display="flyout"');
      expect(await page.find('pds-combobox >>> .pds-combobox__flyout')).not.toBeNull();

      await (await page.find('pds-combobox >>> .pds-combobox__option[data-option-index="2"]')).hover();
      await page.waitForChanges();
      await settle(page);

      const groupRowFill = await page.evaluate(() => {
        const trigger = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__group-row--open > .pds-combobox__group-row-trigger')!;
        return getComputedStyle(trigger).backgroundColor;
      });
      expect(groupRowFill).not.toBe('rgba(0, 0, 0, 0)');
    });

    it.each([['flyout', 'group-display="flyout"'], ['drill-in', 'group-display="drill-in"']])(
      'rings an option the arrow keys reach (%s)',
      async (_display, attrs) => {
        const page = await setUp(attrs);

        await page.keyboard.press('ArrowDown');
        await page.waitForChanges();

        const cherry = (await rows(page)).find(row => row.text === 'Cherry');
        expect(cherry?.outlineStyle).toBe('solid');
        expect(await page.find('pds-combobox >>> .pds-combobox__option--keyboard')).not.toBeNull();
      },
    );
  });

  // A native select opens on its selection; a long list opened at the top would hide it.
  describe('a long list with a selection', () => {
    const options = Array.from({ length: 60 }, (_, index) => `<option value="opt-${index}">Option ${index}</option>`).join('');
    type Page = Awaited<ReturnType<typeof newE2EPage>>;

    const setUp = async (attrs: string, value = 'opt-55', wrap = (combobox: string) => combobox) => {
      const page = await newE2EPage();
      await page.setContent(
        wrap(`
          <pds-combobox component-id="long" label="Long" mode="select-only" value="${value}" max-height="160px" ${attrs}>
            ${options}
          </pds-combobox>
        `),
      );
      await page.waitForChanges();
      return page;
    };

    // The selected option's place in the list that scrolls it (a drilled-in group's options, the
    // options under the panel search field, or the listbox, in the combobox or its body mount), how
    // far that list has scrolled, and the class of what has focus.
    const selectionState = (page: Page) =>
      page.evaluate(() => {
        const host = document.querySelector('pds-combobox')!.shadowRoot!;
        const portal = document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot;
        const root = portal?.querySelector('.pds-combobox__option[aria-selected="true"]') ? portal : host;
        const list = (root.querySelector('.pds-combobox__drill-in-options') ??
          root.querySelector('.pds-combobox__listbox-options') ??
          root.querySelector('.pds-combobox__listbox')) as HTMLElement;
        const selected = root.querySelector('.pds-combobox__option[aria-selected="true"]') as HTMLElement;
        const box = list.getBoundingClientRect();
        const row = selected.getBoundingClientRect();
        const middle = (edges: DOMRect) => (edges.top + edges.bottom) / 2;
        return {
          inView: row.top >= box.top - 1 && row.bottom <= box.bottom + 1,
          centered: Math.abs(middle(row) - middle(box)) <= 2,
          scrollTop: list.scrollTop,
          focus: (host.activeElement as HTMLElement | null)?.className ?? '',
        };
      });

    // The scroll waits for the dropdown to be placed, so wait for the selection to come into view.
    const waitForSelectionInView = (page: Page) =>
      page.waitForFunction(() => {
        const host = document.querySelector('pds-combobox')!.shadowRoot!;
        const portal = document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot;
        const root = portal?.querySelector('.pds-combobox__option[aria-selected="true"]') ? portal : host;
        const list =
          root.querySelector('.pds-combobox__drill-in-options') ??
          root.querySelector('.pds-combobox__listbox-options') ??
          root.querySelector('.pds-combobox__listbox');
        const selected = root.querySelector('.pds-combobox__option[aria-selected="true"]');
        if (!list || !selected) return false;
        const box = list.getBoundingClientRect();
        const row = selected.getBoundingClientRect();
        return row.top >= box.top - 1 && row.bottom <= box.bottom + 1;
      }, { timeout: 3000 });

    it.each([
      ['a button trigger click', 'trigger="button"', '.pds-combobox__button-trigger', 'pds-combobox__button-trigger'],
      ['an input trigger click', '', '.pds-combobox__input', 'pds-combobox__input'],
      ['a click with panel-search', 'trigger="button" panel-search', '.pds-combobox__button-trigger', 'pds-combobox__panel-search-input'],
    ])('opens on the selection after %s, without focusing the option', async (_how, attrs, trigger, focused) => {
      const page = await setUp(attrs);

      await (await page.find(`pds-combobox >>> ${trigger}`)).click();
      await page.waitForChanges();
      await waitForSelectionInView(page);

      const state = await selectionState(page);
      expect(state.scrollTop).toBeGreaterThan(0);
      expect(state.centered).toBe(true);
      expect(state.focus).toContain(focused);
      expect(formatViolations(await runAxe(page))).toBe('');
    });

    it('opens on the selection through open(), keeping focus on the trigger', async () => {
      const page = await setUp('trigger="button"');

      await (await page.find('pds-combobox')).callMethod('open');
      await page.waitForChanges();
      await waitForSelectionInView(page);

      expect((await selectionState(page)).focus).toContain('pds-combobox__button-trigger');
      expect(formatViolations(await runAxe(page))).toBe('');
    });

    // The keys don't focus options under the panel search field, so they center the selection at
    // once as a click does, rather than gliding down to leave it at the list's edge.
    it('centers the selection when the keys open it with panel-search, focus staying in the search field', async () => {
      const page = await setUp('trigger="button" panel-search');

      await page.keyboard.press('Tab');
      await page.keyboard.press('Enter');
      await page.waitForChanges();
      await waitForSelectionInView(page);

      const state = await selectionState(page);
      expect(state.centered).toBe(true);
      expect(state.focus).toContain('pds-combobox__panel-search-input');
      expect(formatViolations(await runAxe(page))).toBe('');
    });

    // Centering a selection near the bottom of the loaded options asks for the next page, which rebuilds the list.
    it('keeps the selection highlighted when opening on it loads the next page', async () => {
      const page = await newE2EPage();
      await page.setContent(
        '<pds-combobox component-id="paged" label="Items" trigger="button" mode="select-only" async-url="/api/paged" debounce="0" max-height="160px"></pds-combobox>',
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

      // Load the first page and choose an option near its end.
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]').length === 20);
      await page.$eval('pds-combobox', el => ((el as HTMLPdsComboboxElement).value = '19'));
      await (await page.find('pds-combobox')).callMethod('close');
      await page.waitForChanges();

      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]').length === 40);
      await page.waitForChanges();

      const highlighted = await page.$eval('pds-combobox', el => {
        const root = el.shadowRoot!;
        const id = root.querySelector('[aria-activedescendant]')?.getAttribute('aria-activedescendant');
        return id === null || id === undefined ? null : Array.from(root.querySelectorAll('[role="option"]')).find(option => option.id === id)?.textContent?.trim();
      });
      expect(highlighted).toBe('Item 19');
      expect(pages).toEqual(['1', '2']);
    });

    it('centers the selection in a drilled-in group', async () => {
      const grouped = `<optgroup label="First">${options.split('</option>').slice(0, 30).join('</option>')}</option></optgroup>` +
        `<optgroup label="Second">${options.split('</option>').slice(30, 60).join('</option>')}</option></optgroup>`;
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="long" label="Long" trigger="button" mode="select-only" group-display="drill-in" value="opt-55" max-height="160px">
          ${grouped}
        </pds-combobox>
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await waitForSelectionInView(page);

      const state = await selectionState(page);
      expect(state.scrollTop).toBeGreaterThan(0);
      expect(state.centered).toBe(true);
    });

    it.each([
      ['a click', async (page: Page) => (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click()],
      ['the keys', async (page: Page) => {
        await page.keyboard.press('Tab');
        await page.keyboard.press('ArrowDown');
      }],
    ])('centers the selection in a body-mounted list opened by %s, focus staying on the trigger', async (_how, open) => {
      const page = await setUp('trigger="button" dropdown-mount="body"');

      await open(page);
      await page.waitForChanges();
      await waitForSelectionInView(page);

      const state = await selectionState(page);
      expect(state.scrollTop).toBeGreaterThan(0);
      expect(state.centered).toBe(true);
      expect(state.focus).toContain('pds-combobox__button-trigger');
    });

    it.each([
      ['the input trigger', 'mode="filter"', '.pds-combobox__input', ['.pds-combobox__listbox']],
      ['panel-search', 'trigger="button" panel-search mode="select-only"', '.pds-combobox__button-trigger', ['.pds-combobox__listbox-options', '.pds-combobox__listbox']],
    ])('lists a search typed after opening on the selection from the top (%s)', async (_how, attrs, trigger, lists) => {
      const page = await newE2EPage();
      await page.setContent(`<pds-combobox component-id="long" label="Long" value="opt-55" max-height="160px" ${attrs}>${options}</pds-combobox>`);
      await page.waitForChanges();

      await (await page.find(`pds-combobox >>> ${trigger}`)).click();
      await page.waitForChanges();
      await waitForSelectionInView(page);
      // Typing replaces the field's text: the chosen option's label, or the empty panel search.
      await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        (root.activeElement as HTMLInputElement | null)?.select?.();
      });
      // Every label with a 5: more matches than the list shows, so they'd keep the scroll position.
      await page.keyboard.type('5');
      await page.waitForChanges();

      const scrollTops = await page.evaluate(
        selectors => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          return selectors.map(selector => (root.querySelector(selector) as HTMLElement | null)?.scrollTop ?? 0);
        },
        lists,
      );
      expect(scrollTops.every(top => top === 0)).toBe(true);
      expect(await page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]').length)).toBe(15);
    });

    // Without max-height the list doesn't scroll, so the page brings the selection into view.
    it('scrolls the page to a selection below the fold in a list without max-height', async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 800, height: 600 });
      await page.setContent(`
        <pds-combobox component-id="long" label="Long" trigger="button" mode="select-only" value="opt-55">${options}</pds-combobox>
        <div style="height: 3000px"></div>
      `);
      await page.waitForChanges();

      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      // Its middle: the dropdown can settle a few pixels after the scroll.
      await page.waitForFunction(() => {
        const selected = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__option[aria-selected="true"]');
        if (!selected) return false;
        const row = selected.getBoundingClientRect();
        const middle = (row.top + row.bottom) / 2;
        return middle >= 0 && middle <= window.innerHeight;
      }, { timeout: 3000 });

      expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    });

    // The fourth row is fully in view but below the middle, where centering would scroll the list.
    it("doesn't scroll to a selection already in view", async () => {
      const page = await setUp('trigger="button"', 'opt-3');

      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await waitForSelectionInView(page);

      expect((await selectionState(page)).scrollTop).toBe(0);
    });

    it('scrolls the list, not the page', async () => {
      const page = await setUp('trigger="button"', 'opt-55', combobox => `<div style="height: 1500px"></div>${combobox}<div style="height: 1500px"></div>`);
      await page.evaluate(() => document.querySelector('pds-combobox')!.scrollIntoView({ block: 'center' }));
      const before = await page.evaluate(() => window.scrollY);

      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await waitForSelectionInView(page);

      expect(await page.evaluate(() => window.scrollY)).toBe(before);
    });

    it('opens at the top without a selection', async () => {
      const page = await setUp('trigger="button"', '');

      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await page.waitForFunction(() => !!document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox'));

      const scrollTop = await page.evaluate(
        () => (document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox') as HTMLElement).scrollTop,
      );
      expect(scrollTop).toBe(0);
    });

    // The behavior each scroll asked for as the keys moved the highlight down past the list's edge.
    // On the input trigger, where focus stays put: the button trigger focuses each option, which
    // scrolls the list at once before the smooth scroll starts.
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
      await (await page.find('pds-combobox >>> .pds-combobox__input')).click();
      await page.waitForChanges();
      for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowDown');
      await page.waitForChanges();
      return page.evaluate(() => (window as unknown as { scrollCalls: string[] }).scrollCalls);
    };

    it('scrolls smoothly to a highlight the keys move out of view', async () => {
      const page = await setUp('', '');

      expect(await scrollBehaviorsWhileArrowing(page)).toContain('smooth');
    });

    it('jumps to a highlight the keys move out of view under prefers-reduced-motion', async () => {
      const page = await setUp('', '');
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);

      const behaviors = await scrollBehaviorsWhileArrowing(page);
      expect(behaviors.length).toBeGreaterThan(0);
      expect(behaviors).not.toContain('smooth');
    });

    // A drilled-in group scrolls its own options list with scrollTo rather than scrollIntoView, so
    // reduced motion has to reach that branch too. The spy goes on after the opening scroll, so these
    // are only the scrolls the arrow keys asked for.
    const groupScrollBehaviorsWhileArrowing = async (reduce: boolean) => {
      const grouped = `<optgroup label="First">${options.split('</option>').slice(0, 30).join('</option>')}</option></optgroup>` +
        `<optgroup label="Second">${options.split('</option>').slice(30, 60).join('</option>')}</option></optgroup>`;
      const page = await newE2EPage();
      if (reduce) await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.setContent(`
        <pds-combobox component-id="long" label="Long" trigger="button" mode="select-only" group-display="drill-in" value="opt-55" max-height="160px">
          ${grouped}
        </pds-combobox>
      `);
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await waitForSelectionInView(page);

      await page.evaluate(`(() => {
        const calls = [];
        window.scrollCalls = calls;
        const scrollTo = Element.prototype.scrollTo;
        Element.prototype.scrollTo = function (...args) {
          const [first] = args;
          if (typeof first === 'object' && first !== null) calls.push(first.behavior ?? 'auto');
          return scrollTo.apply(this, args);
        };
      })()`);
      for (let i = 0; i < 10; i++) await page.keyboard.press('ArrowUp');
      await page.waitForChanges();
      return page.evaluate(`window.scrollCalls`) as Promise<string[]>;
    };

    it("scrolls a drilled-in group's options smoothly to a highlight the keys move out of view", async () => {
      expect(await groupScrollBehaviorsWhileArrowing(false)).toContain('smooth');
    });

    it("jumps a drilled-in group's options to a highlight the keys move out of view under prefers-reduced-motion", async () => {
      const behaviors = await groupScrollBehaviorsWhileArrowing(true);

      expect(behaviors.length).toBeGreaterThan(0);
      expect(behaviors).not.toContain('smooth');
    });
  });

  describe('group-display="flyout"', () => {
    const actions = [
      { id: 'tag-add', text: 'Add a tag', group: 'Tag', groupIcon: 'hashtag' },
      { id: 'tag-remove', text: 'Remove a tag', group: 'Tag' },
      { id: 'email-send', text: 'Send an email', group: 'Email', groupIcon: 'mail' },
    ];

    const setUp = async (
      wrapperStyle = '',
      trigger: 'button' | 'input' = 'button',
      options: unknown[] = actions,
      viewportHeight = 800,
    ) => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: viewportHeight });
      const mode = trigger === 'button' ? 'select-only' : 'filter';
      await page.setContent(`
        <div style="${wrapperStyle}">
          <pds-combobox component-id="actions" label="Action" trigger="${trigger}" mode="${mode}"
            group-display="flyout" dropdown-width="300px"></pds-combobox>
        </div>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown }, options) => {
          el.options = options;
        },
        options,
      );
      await page.waitForChanges();
      const triggerSelector = trigger === 'button' ? '.pds-combobox__button-trigger' : 'input';
      await (await page.find(`pds-combobox >>> ${triggerSelector}`)).click();
      await page.waitForChanges();
      return page;
    };

    const hoverGroup = async (page: Awaited<ReturnType<typeof newE2EPage>>, label: string) => {
      const box = await page.evaluate(text => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const row = Array.from(root.querySelectorAll('.pds-combobox__group-row-trigger')).find(
          el => el.textContent === text,
        )!;
        const rect = row.getBoundingClientRect();
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      }, label);
      await page.mouse.move(box.x, box.y);
      await page.waitForChanges();
      // autoUpdate positions on the next frame.
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    };

    const geometry = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        // DOMRect doesn't serialize out of the page; copy the edges we compare.
        const rect = (selector: string) => {
          const { left, right, top } = root.querySelector(selector)!.getBoundingClientRect();
          return { left, right, top };
        };
        return {
          panel: rect('.pds-combobox__listbox'),
          row: rect('.pds-combobox__group-row--open .pds-combobox__group-row-trigger'),
          flyout: rect('.pds-combobox__flyout'),
          first: rect('.pds-combobox__flyout .pds-combobox__option'),
        };
      });

    it("opens a group's flyout on hover beside the panel, its first option level with the row", async () => {
      const page = await setUp('padding: 40px;');
      await hoverGroup(page, 'Tag');

      const { panel, row, flyout, first } = await geometry(page);
      expect(flyout.left - panel.right).toBeGreaterThanOrEqual(2);
      expect(flyout.left - panel.right).toBeLessThanOrEqual(6);
      expect(Math.abs(first.top - row.top)).toBeLessThanOrEqual(2);
    });

    it('selects an option from the flyout', async () => {
      const page = await setUp('padding: 40px;');
      await hoverGroup(page, 'Tag');

      const target = await page.evaluate(() => {
        const option = document
          .querySelector('pds-combobox')!
          .shadowRoot!.querySelector('.pds-combobox__flyout [data-option-index="1"]')!;
        const rect = option.getBoundingClientRect();
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      });
      // Slide right along the row into the flyout, then click.
      await page.mouse.move(target.x, target.y, { steps: 8 });
      await page.mouse.click(target.x, target.y);
      await page.waitForChanges();

      expect(await (await page.find('pds-combobox')).getProperty('value')).toBe('tag-remove');
    });

    it('keeps a hovered group open when its row is clicked', async () => {
      const page = await setUp('padding: 40px;');
      await hoverGroup(page, 'Tag');

      const row = await page.evaluate(() => {
        const trigger = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__group-row-trigger')!;
        const rect = trigger.getBoundingClientRect();
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
      });
      await page.mouse.click(row.x, row.y);
      await page.waitForChanges();

      const flyoutOpen = await page.evaluate(
        () => !!document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__flyout'),
      );
      expect(flyoutOpen).toBe(true);
    });

    it('keeps a long group on screen and scrolls it', async () => {
      const longGroup = Array.from({ length: 30 }, (_, i) => ({ id: `item-${i}`, text: `Item ${i}`, group: 'Many' }));
      const page = await setUp('padding: 40px;', 'button', longGroup, 400);
      await hoverGroup(page, 'Many');

      const fit = await page.evaluate(() => {
        const flyout = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__flyout') as HTMLElement;
        const { top, bottom } = flyout.getBoundingClientRect();
        return { top, bottom, viewport: window.innerHeight, scrolls: flyout.scrollHeight > flyout.clientHeight };
      });
      expect(fit.top).toBeGreaterThanOrEqual(0);
      expect(fit.bottom).toBeLessThanOrEqual(fit.viewport);
      expect(fit.scrolls).toBe(true);
    });

    // Opening on a selection in a long group centers it in the flyout, as the flat list does, rather
    // than leaving it at the flyout's bottom edge. Each mount puts the flyout in a different root, and
    // `panel-search` lists the options under the search field instead of in the listbox.
    //
    // `scrollable-region-focusable` fires on an overflowing flyout in every mount: its options are
    // reached with the arrow keys while focus stays on the trigger, the `aria-activedescendant`
    // pattern, so the region is operable without sitting in the tab order.
    //
    // The body mount also fires `aria-valid-attr-value`, and that one is a real defect rather than a
    // pattern axe misreads: the panel lives in a portal with its own shadow root, so the trigger's
    // `aria-controls` and `aria-activedescendant` point across a boundary IDREFs can't cross. It
    // predates this change and is tracked on its own, so the rule stays on for the mounts that pass it.
    it.each([
      ['the default mount', '', {}],
      ['panel-search', 'panel-search search-placeholder="Search actions"', {}],
      ['a body-mounted panel', 'dropdown-mount="body"', { 'aria-valid-attr-value': { enabled: false } }],
    ])("opens a long group's flyout with its selection centered, with %s", async (_mount, attrs, mountRules) => {
      const longGroup = Array.from({ length: 30 }, (_, i) => ({ id: `item-${i}`, text: `Item ${i}`, group: 'Many' }));
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 400 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="actions" label="Action" trigger="button" mode="select-only"
            group-display="flyout" dropdown-width="300px" ${attrs}></pds-combobox>
        </div>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown; value?: string }, options) => {
          el.options = options;
          el.value = 'item-15';
        },
        longGroup,
      );
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();

      // The flyout is placed, and its height capped, a frame or more after it opens. A body mount puts
      // it in the portal's root rather than the component's.
      const findFlyout = `(() => {
        const roots = [document.querySelector('pds-combobox').shadowRoot, document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot];
        return roots.map(root => root?.querySelector('.pds-combobox__flyout')).find(Boolean) ?? null;
      })()`;
      await page.waitForFunction(
        `(() => { const f = ${findFlyout}; return !!f && f.style.maxHeight !== '' && f.scrollTop > 0; })()`,
        { timeout: 3000 },
      );

      const state = await page.evaluate(`(() => {
        const flyout = ${findFlyout};
        const selected = flyout.querySelector('[aria-selected="true"]');
        const box = flyout.getBoundingClientRect();
        const row = selected.getBoundingClientRect();
        return {
          scrolls: flyout.scrollHeight > flyout.clientHeight,
          offCenter: Math.abs((row.top + row.bottom) / 2 - (box.top + box.bottom) / 2),
        };
      })()`) as { scrolls: boolean; offCenter: number };
      expect(state.scrolls).toBe(true);
      expect(state.offCenter).toBeLessThanOrEqual(2);
      const rules = { 'scrollable-region-focusable': { enabled: false }, ...mountRules };
      expect(formatViolations(await runAxe(page, { rules }))).toBe('');
    });

    // The selection's group row is below the panel's fold, so its flyout would stay hidden with it.
    it('scrolls a group row out of view into the panel when opening on a selection in its flyout', async () => {
      const groups = Array.from({ length: 20 }, (_, g) =>
        Array.from({ length: 5 }, (_, i) => ({ id: `g${g}-${i}`, text: `Item ${g}.${i}`, group: `Group ${g}` })),
      ).flat();
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="actions" label="Action" trigger="button" mode="select-only"
            group-display="flyout" dropdown-width="300px" max-height="160px"></pds-combobox>
        </div>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown; value?: string }, options) => {
          el.options = options;
          el.value = 'g19-2';
        },
        groups,
      );
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();

      await page.waitForFunction(
        () => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const flyout = root.querySelector('.pds-combobox__flyout') as HTMLElement | null;
          return !!flyout && flyout.style.visibility === 'visible';
        },
        { timeout: 3000 },
      );
      const state = await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const panel = root.querySelector('.pds-combobox__listbox') as HTMLElement;
        const row = root.querySelector('.pds-combobox__flyout')!.closest('[role="treeitem"]')!
          .querySelector('.pds-combobox__group-row-trigger')!.getBoundingClientRect();
        const box = panel.getBoundingClientRect();
        return { scrollTop: panel.scrollTop, rowInView: row.top >= box.top - 1 && row.bottom <= box.bottom + 1 };
      });
      expect(state.scrollTop).toBeGreaterThan(0);
      expect(state.rowInView).toBe(true);
      expect(formatViolations(await runAxe(page))).toBe('');
    });

    it('flips the flyout to the left when there is no room on the right', async () => {
      const page = await setUp('display: flex; justify-content: flex-end; padding: 40px 8px;');
      await hoverGroup(page, 'Tag');
      // The flyout is placed a frame after it opens; under load, a single read can land first.
      await page
        .waitForFunction(
          () => {
            const root = document.querySelector('pds-combobox')!.shadowRoot!;
            const flyout = root.querySelector('.pds-combobox__flyout');
            return !!flyout && flyout.getBoundingClientRect().right <= root.querySelector('.pds-combobox__listbox')!.getBoundingClientRect().left;
          },
          { timeout: 3000 },
        )
        .catch(() => undefined);

      const { panel, flyout } = await geometry(page);
      expect(flyout.right).toBeLessThanOrEqual(panel.left);
    });

    const activeDescendant = (page: Awaited<ReturnType<typeof newE2EPage>>, selector: string) =>
      page.evaluate(sel => document.querySelector('pds-combobox')!.shadowRoot!.querySelector(sel)!.getAttribute('aria-activedescendant'), selector);

    it('has no axe violations as a tree with the button trigger and a group opened from the keyboard', async () => {
      const page = await setUp('padding: 40px;');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowRight');
      await page.waitForChanges();

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('opens a group from the keyboard and selects in its flyout, focus staying on the trigger', async () => {
      const page = await setUp('padding: 40px;');
      const trigger = '.pds-combobox__button-trigger';
      const tagRowId = await page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__group-row')!.id);
      expect(await activeDescendant(page, trigger)).toBe(tagRowId);

      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowRight');
      await page.waitForChanges();
      expect(await activeDescendant(page, trigger)).toBe('actions-option-2');
      expect(await page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.activeElement?.className)).toContain('pds-combobox__button-trigger');

      await page.keyboard.press('Enter');
      await page.waitForChanges();
      expect(await (await page.find('pds-combobox')).getProperty('value')).toBe('email-send');
    });

    it('has no axe violations as a tree with a group opened from the keyboard', async () => {
      const page = await setUp('padding: 40px;', 'input');
      await page.keyboard.press('ArrowRight');
      await page.waitForChanges();
      expect(await activeDescendant(page, 'input')).toBe('actions-option-0');

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('lists disabled options in a flyout without choosing them, and passes axe', async () => {
      const page = await setUp('padding: 40px;', 'input', [
        { id: 'tag-add', text: 'Add a tag', group: 'Tag', groupIcon: 'hashtag' },
        { id: 'tag-score', text: 'Score a contact', group: 'Tag', disabled: true },
        { id: 'email-send', text: 'Send an email', group: 'Email', groupIcon: 'mail' },
      ]);
      await hoverGroup(page, 'Tag');

      const target = await page.evaluate(() => {
        const option = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__flyout [data-option-index="1"]')!;
        const rect = option.getBoundingClientRect();
        return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2, disabled: option.getAttribute('aria-disabled') };
      });
      expect(target.disabled).toBe('true');

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');

      await page.mouse.move(target.x, target.y, { steps: 8 });
      await page.mouse.click(target.x, target.y);
      await page.waitForChanges();
      expect(await (await page.find('pds-combobox')).getProperty('value')).toBeFalsy();
    });

    it('reaches a disabled option from the keyboard without choosing it', async () => {
      const page = await setUp('padding: 40px;', 'input', [
        { id: 'tag-add', text: 'Add a tag', group: 'Tag', groupIcon: 'hashtag' },
        { id: 'tag-score', text: 'Score a contact', group: 'Tag', disabled: true },
      ]);
      await page.keyboard.press('ArrowRight');
      await page.keyboard.press('ArrowDown');
      await page.waitForChanges();
      expect(await activeDescendant(page, 'input')).toBe('actions-option-1');

      await page.keyboard.press('Enter');
      await page.waitForChanges();
      expect(await (await page.find('pds-combobox')).getProperty('value')).toBeFalsy();
      expect(await page.evaluate(() => !!document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__flyout'))).toBe(true);
    });

    // Email, not Tag: the highlight starts on the Tag row, so this checks aria-activedescendant
    // stays on a rendered row while another group's flyout is open.
    it('has no axe violations with a flyout open', async () => {
      const page = await setUp('padding: 40px;', 'input');
      await hoverGroup(page, 'Email');

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });

  describe('drill-in and panel-search', () => {
    const actions = [
      { id: 'tag-add', text: 'Add a tag', group: 'Tag', groupIcon: 'hashtag' },
      { id: 'tag-remove', text: 'Remove a tag', group: 'Tag' },
      { id: 'email-send', text: 'Send an email', group: 'Email', groupIcon: 'mail' },
    ];

    const setUp = async (attrs: string, viewportWidth = 1200) => {
      const page = await newE2EPage();
      await page.setViewport({ width: viewportWidth, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="actions" label="Action" trigger="button" mode="select-only"
            dropdown-width="300px" ${attrs}></pds-combobox>
          <button id="after">After</button>
        </div>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown }, options) => {
          el.options = options;
        },
        actions,
      );
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      return page;
    };

    const activeClass = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.evaluate(() => (document.querySelector('pds-combobox')!.shadowRoot!.activeElement as HTMLElement | null)?.className ?? '');

    it('searches from the panel by keyboard and returns focus to the trigger', async () => {
      const page = await setUp('panel-search search-placeholder="Search actions"');
      expect(await activeClass(page)).toContain('pds-combobox__panel-search-input');

      await page.keyboard.type('tag');
      await page.waitForChanges();
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 20)));

      expect(await (await page.find('pds-combobox')).getProperty('value')).toBe('tag-remove');
      expect(await activeClass(page)).toContain('pds-combobox__button-trigger');
    });

    // A flyout with room beside it searches from the panel too, so its results are listed under group labels.
    it.each([
      ['inline', 'uppercase', ''],
      ['drill-in', 'none', 'group-display="drill-in"'],
      ['flyout', 'none', 'group-display="flyout"'],
    ])("heads %s search results' groups with text-transform: %s", async (_display, textTransform, attrs) => {
      const page = await setUp(`panel-search ${attrs}`);
      await page.keyboard.type('a');
      await page.waitForChanges();

      const transform = await page.evaluate(() => {
        const label = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__group-label');
        return label === null ? null : getComputedStyle(label).textTransform;
      });
      expect(transform).not.toBeNull();
      expect(transform).toBe(textTransform);
    });

    it('drills into a group and back', async () => {
      const page = await setUp('group-display="drill-in"');
      const rows = () =>
        page.evaluate(() =>
          Array.from(
            document
              .querySelector('pds-combobox')!
              .shadowRoot!.querySelectorAll('.pds-combobox__group-row-trigger, .pds-combobox__group-back-trigger, .pds-combobox__option'),
          ).map(el => el.textContent),
        );

      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();
      expect(await rows()).toEqual(['Back: Tag', 'Add a tag', 'Remove a tag']);

      await (await page.find('pds-combobox >>> .pds-combobox__group-back-trigger')).click();
      await page.waitForChanges();
      expect(await rows()).toEqual(['Tag', 'Email']);
    });

    it('drills in from flyout mode when the viewport has no room beside the dropdown', async () => {
      const page = await setUp('group-display="flyout" dropdown-width="340px"', 420);
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();

      const shape = await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        return { flyout: !!root.querySelector('.pds-combobox__flyout'), back: !!root.querySelector('.pds-combobox__group-back') };
      });
      expect(shape).toEqual({ flyout: false, back: true });
    });

    const isOpen = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.evaluate(() => !!document.querySelector('.pds-combobox__listbox, pds-combobox')?.shadowRoot?.querySelector('.pds-combobox__listbox') || !!document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__listbox'));

    // The portal carries the combobox's styles in its own shadow root; no global CSS styles it.
    it('styles a dropdown mounted in the body like one in the field', async () => {
      const page = await setUp('panel-search dropdown-mount="body" group-display="drill-in"');

      const styles = await page.evaluate(() => {
        const root = document.querySelector('.pds-combobox-dropdown-portal')!.shadowRoot!;
        const panel = getComputedStyle(root.querySelector('.pds-combobox__listbox')!);
        const list = getComputedStyle(root.querySelector('.pds-combobox__listbox-options')!);
        return { radius: panel.borderTopLeftRadius, background: panel.backgroundColor, listStyle: list.listStyleType };
      });

      // Values only the copied stylesheet supplies; Floating UI sets the position inline.
      expect(styles.radius).not.toBe('0px');
      expect(styles.background).not.toBe('rgba(0, 0, 0, 0)');
      expect(styles.listStyle).toBe('none');
    });

    it('carries a custom property set around the combobox over to a dropdown in the body', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <div style="--pine-color-background-overlay: rgb(1, 2, 3)">
          <pds-combobox component-id="themed" label="Action" trigger="button" mode="select-only"
            panel-search dropdown-mount="body"></pds-combobox>
        </div>
      `);
      await page.$eval('pds-combobox', (el: HTMLElement & { options?: unknown }) => {
        el.options = [{ id: 'a', text: 'A' }];
      });
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();

      const background = await page.evaluate(() => {
        const root = document.querySelector('.pds-combobox-dropdown-portal')!.shadowRoot!;
        return getComputedStyle(root.querySelector('.pds-combobox__listbox')!).backgroundColor;
      });
      expect(background).toBe('rgb(1, 2, 3)');
    });

    it('closes a portaled panel-search dropdown on a click outside', async () => {
      const page = await setUp('panel-search dropdown-mount="body"');
      expect(await isOpen(page)).toBe(true);

      await page.mouse.click(1100, 700);
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 20)));

      expect(await isOpen(page)).toBe(false);
    });

    // In body mode the search field sits in the portal's shadow root, so focus crosses a boundary
    // both ways: into the portal from the trigger, and back out to it.
    describe.each([
      ['in the field', ''],
      ['in the body', ' dropdown-mount="body"'],
    ])('with the dropdown %s', (_where, mount) => {
      it('closes when the trigger is clicked while the search field has focus', async () => {
        const page = await setUp(`panel-search${mount}`);
        expect(await isOpen(page)).toBe(true);

        await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
        await page.waitForChanges();

        expect(await isOpen(page)).toBe(false);
      });

      it('lands on the trigger when Tab leaves the search field, then tabs on from there', async () => {
        const page = await setUp(`panel-search${mount}`);

        await page.keyboard.press('ArrowDown');
        await page.keyboard.press('Tab');
        await page.waitForChanges();
        await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 20)));

        expect(await isOpen(page)).toBe(false);
        expect(await activeClass(page)).toContain('pds-combobox__button-trigger');

        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => document.activeElement?.id ?? '')).toBe('after');
      });
    });

    it('focuses the search field in the field when the dropdown opens', async () => {
      const page = await setUp('panel-search');
      expect(await activeClass(page)).toContain('pds-combobox__panel-search-input');
    });

    // The keyboard's ring reads the same on every layer: a group row, the row back and an option.
    it('marks the keyboard with the same ring on the groups, the row back and the options', async () => {
      const page = await setUp('group-display="drill-in" panel-search');
      const ring = (selector: string, pseudo?: string) =>
        page.evaluate(
          (sel, pse) => {
            const el = document.querySelector('pds-combobox')!.shadowRoot!.querySelector(sel);
            if (!el) return null;
            const { outlineStyle, outlineWidth, outlineColor, outlineOffset } = getComputedStyle(el, pse);
            return { outlineStyle, outlineWidth, outlineColor, outlineOffset };
          },
          selector,
          pseudo,
        );

      await page.keyboard.press('ArrowDown');
      await page.waitForChanges();
      const groupRow = await ring('.pds-combobox__group-row--keyboard > .pds-combobox__group-row-trigger');
      expect(groupRow?.outlineStyle).toBe('solid');

      await page.keyboard.press('ArrowRight');
      await page.waitForChanges();
      expect(await ring('.pds-combobox__option--keyboard')).toEqual(groupRow);

      await page.keyboard.press('ArrowUp');
      await page.waitForChanges();
      expect(await ring('.pds-combobox__group-back--keyboard > .pds-combobox__group-back-trigger', '::before')).toEqual(groupRow);

      // The pointer shades a row without the ring.
      await page.keyboard.press('ArrowDown');
      await (await page.find('pds-combobox >>> .pds-combobox__drill-in-options .pds-combobox__option')).hover();
      await page.waitForChanges();
      expect(await ring('.pds-combobox__option--keyboard')).toBeNull();
    });

    describe('the slide between the groups and a group', () => {
      type Page = Awaited<ReturnType<typeof newE2EPage>>;

      // Animations held at their first frame, so the test reads where each row starts from. The hold
      // alone can take too late on a slow runner, so the motion tokens are stretched too, unless
      // reduced motion is on: then they're 0ms, which those tests check.
      const holdAnimations = async (page: Page) => {
        await page.addStyleTag({
          content: '@media (prefers-reduced-motion: no-preference) { :root { --pine-motion-duration-base: 600s; --pine-motion-duration-slow: 600s; } }',
        });
        const client = await page.target().createCDPSession();
        await client.send('Animation.enable');
        await client.send('Animation.setPlaybackRate', { playbackRate: 0 });
      };

      // Each matching row's start: which way it's offset, or `still` when it doesn't move. Adds up the
      // offsets of the row and every element above it, so a sliding parent counts too.
      const starts = (page: Page, selector: string) =>
        page.evaluate(sel => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          return Array.from(root.querySelectorAll(sel)).map(el => {
            let x = 0;
            for (let node: Element | null = el; node; node = node.parentElement) {
              const { transform } = getComputedStyle(node);
              if (transform !== 'none') x += new DOMMatrixReadOnly(transform).m41;
            }
            return x > 0 ? 'from-right' : x < 0 ? 'from-left' : 'still';
          });
        }, selector);

      // Waits for the click's own slide to start before reading where rows start from: under load,
      // a read can land before the drill class and its animation are applied, and every row reads
      // `still`. Animations from an earlier click are held too, so only a new one counts.
      const click = async (page: Page, selector: string, { slides = true } = {}) => {
        await page.evaluate(() => {
          (window as unknown as { heldAnimations: Set<Animation> }).heldAnimations = new Set(
            document.querySelector('pds-combobox')!.shadowRoot!.getAnimations(),
          );
        });
        await (await page.find(`pds-combobox >>> ${selector}`)).click();
        await page.waitForChanges();
        if (!slides) return;
        await page.waitForFunction(
          () => {
            const held = (window as unknown as { heldAnimations: Set<Animation> }).heldAnimations;
            return document
              .querySelector('pds-combobox')!
              .shadowRoot!.getAnimations()
              .some(a => !held.has(a) && (a as CSSAnimation).animationName === 'pds-combobox-drill');
          },
          { timeout: 3000 },
        );
      };

      it("slides a group's options and its row back in from the right, and the groups and search field back from the left", async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger');
        expect(await starts(page, '.pds-combobox__drill-in-options > li')).toEqual(['from-right']);
        // The row back's content moves with the options; the row, which holds the header in place and
        // draws its divider, doesn't.
        expect(await starts(page, '.pds-combobox__group-back-trigger > *')).toEqual(['from-right']);
        expect(await starts(page, '.pds-combobox__group-back-trigger')).toEqual(['still']);
        expect(await starts(page, '.pds-combobox__group-back')).toEqual(['still']);

        await click(page, '.pds-combobox__group-back-trigger');
        expect(await starts(page, '.pds-combobox__group-row')).toEqual(['from-left', 'from-left']);
        // The header moves with the content both ways: the search field comes back with the groups,
        // while its row and divider stay put.
        expect(await starts(page, '.pds-combobox__panel-search > *')).toEqual(['from-left', 'from-left']);
        expect(await starts(page, '.pds-combobox__panel-search')).toEqual(['still']);
      });

      // Showing the highlighted option mustn't scroll the list sideways to reach a row the slide
      // still offsets past its edge: that scroll eats the slide, so entering looks faster than leaving.
      it("doesn't scroll the list sideways while a group slides in", async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger');

        expect(await starts(page, '.pds-combobox__drill-in-options > li')).toEqual(['from-right']);
        expect(await page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('[role="tree"]')!.scrollLeft)).toBe(0);
      });

      it('slides the row back in with the options when there is no panel search', async () => {
        const page = await setUp('group-display="drill-in"');
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(1) .pds-combobox__group-row-trigger');

        expect(await starts(page, '.pds-combobox__group-back-trigger > *')).toEqual(['from-right']);
        expect(await starts(page, '.pds-combobox__drill-in-options > li')).toEqual(['from-right', 'from-right']);
      });

      it('mirrors the slide right to left', async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        await page.evaluate(() => document.documentElement.setAttribute('dir', 'rtl'));
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger');
        expect(await starts(page, '.pds-combobox__drill-in-options > li')).toEqual(['from-left']);

        await click(page, '.pds-combobox__group-back-trigger');
        expect(await starts(page, '.pds-combobox__group-row')).toEqual(['from-right', 'from-right']);
        expect(await starts(page, '.pds-combobox__panel-search > *')).toEqual(['from-right', 'from-right']);
      });

      it("doesn't slide with reduced motion", async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        await holdAnimations(page);
        // The same page slides before reduced motion is on, so stillness below is down to it.
        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger');
        expect(await starts(page, '.pds-combobox__drill-in-options > li')).toEqual(['from-right']);
        await click(page, '.pds-combobox__group-back-trigger');

        await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
        const duration = await page.evaluate(() =>
          getComputedStyle(document.querySelector('pds-combobox')!.shadowRoot!.querySelector('[role="tree"]')!).getPropertyValue('--pine-motion-duration-base').trim(),
        );
        expect(duration).toBe('0ms');

        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger', { slides: false });
        expect(await starts(page, '.pds-combobox__drill-in-options > li')).toEqual(['still']);

        await click(page, '.pds-combobox__group-back-trigger', { slides: false });
        expect(await starts(page, '.pds-combobox__group-row')).toEqual(['still', 'still']);
        expect(await starts(page, '.pds-combobox__panel-search > *')).toEqual(['still', 'still']);
      });

      // The dropdown's height and its glide: the heights it eases between (empty once it's cleaned up),
      // whether the options list can scroll meanwhile, and the glide's duration.
      const glide = async (page: Page) => {
        const state = await page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const panel = root.querySelector('.pds-combobox__listbox') as HTMLElement;
          const animation = root.getAnimations().find(a => (a as CSSAnimation).animationName === 'pds-combobox-height-glide');
          return {
            gliding: panel.classList.contains('pds-combobox__listbox--height-glide'),
            from: panel.style.getPropertyValue('--pds-combobox-glide-from'),
            to: panel.style.getPropertyValue('--pds-combobox-glide-to'),
            height: panel.getBoundingClientRect().height,
            listScrolls: getComputedStyle(root.querySelector('.pds-combobox__listbox-options')!).overflowY,
            // Drilled in, the group's options are what scrolls, under the row back.
            optionsScroll: (el => (el ? getComputedStyle(el).overflowY : null))(root.querySelector('.pds-combobox__drill-in-options')),
            duration: animation?.effect?.getTiming().duration ?? null,
          };
        });
        return { ...state, from: parseFloat(state.from), to: parseFloat(state.to), cleared: state.from === '' && state.to === '' };
      };

      // Seeks the held glide back to its first frame before it's read: on a slow runner it can get a
      // few frames in before the hold takes.
      const seekGlideStart = (page: Page) =>
        page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const animation = root.getAnimations().find(a => (a as CSSAnimation).animationName === 'pds-combobox-height-glide');
          if (animation) animation.currentTime = 0;
        });

      // Runs the held glide to its end, as if its time had passed.
      const finishGlide = (page: Page) =>
        page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          root.getAnimations().find(a => (a as CSSAnimation).animationName === 'pds-combobox-height-glide')?.finish();
        });

      it("glides the dropdown's height from the groups to a group, and leaves nothing behind", async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        const groupsHeight = (await glide(page)).height;
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger');
        await seekGlideStart(page);
        const start = await glide(page);
        expect(start.gliding).toBe(true);
        expect(start.from).toBeCloseTo(groupsHeight, 0);
        expect(start.to).not.toBeCloseTo(groupsHeight, 0);
        // Held at its first frame, the dropdown is still the groups' height, and its rows can't scroll.
        expect(start.height).toBeCloseTo(groupsHeight, 0);
        expect(start.listScrolls).toBe('hidden');
        expect(start.optionsScroll).toBe('hidden');

        await finishGlide(page);
        await page.waitForChanges();
        const end = await glide(page);
        expect(end.gliding).toBe(false);
        expect(end.height).toBeCloseTo(start.to, 0);
        expect(end.cleared).toBe(true);
        expect(end.listScrolls).toBe('auto');
        expect(end.optionsScroll).toBe('auto');
      });

      it('glides the padded panel without a panel search, with no jump and no scroll meanwhile', async () => {
        const page = await setUp('group-display="drill-in" max-height="400px"');
        // Without a panel search the panel itself is the list: its height, glide and own scroll.
        const panel = () =>
          page.evaluate(() => {
            const el = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox') as HTMLElement;
            const options = el.querySelector('.pds-combobox__drill-in-options');
            return {
              height: el.getBoundingClientRect().height,
              width: el.getBoundingClientRect().width,
              gliding: el.classList.contains('pds-combobox__listbox--height-glide'),
              scrolls: getComputedStyle(el).overflowY,
              optionsScroll: options ? getComputedStyle(options).overflowY : null,
            };
          });
        const groups = await panel();
        expect(groups.scrolls).toBe('auto');
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(1) .pds-combobox__group-row-trigger');
        await seekGlideStart(page);
        const start = await panel();
        expect(start.gliding).toBe(true);
        // The first frame is the groups' height exactly (the padding isn't added on top), and the
        // width doesn't change while the height glides.
        expect(start.height).toBeCloseTo(groups.height, 0);
        expect(start.width).toBeCloseTo(groups.width, 0);
        expect(start.scrolls).toBe('hidden');
        expect(start.optionsScroll).toBe('hidden');

        // The last frame is the group's settled height: nothing snaps when the glide ends.
        const last = await page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const animation = root.getAnimations().find(a => (a as CSSAnimation).animationName === 'pds-combobox-height-glide')!;
          animation.currentTime = (animation.effect!.getTiming().duration as number) - 1;
          const el = root.querySelector('.pds-combobox__listbox') as HTMLElement;
          return el.getBoundingClientRect().height;
        });
        await finishGlide(page);
        await page.waitForChanges();
        const end = await panel();
        expect(end.gliding).toBe(false);
        expect(end.height).toBeCloseTo(last, 0);
        expect(end.width).toBeCloseTo(groups.width, 0);
        expect(end.scrolls).toBe('auto');
        expect(end.optionsScroll).toBe('auto');
      });

      it('leaves nothing behind when the dropdown closes mid-glide', async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger');
        expect((await glide(page)).gliding).toBe(true);
        // Kept, so the closed panel itself is checked, not only the new one the reopen renders.
        await page.evaluate(() => {
          (window as unknown as { closedPanel: Element }).closedPanel = document
            .querySelector('pds-combobox')!
            .shadowRoot!.querySelector('.pds-combobox__listbox')!;
        });

        const trigger = await page.find('pds-combobox >>> .pds-combobox__button-trigger');
        await trigger.click();
        await page.waitForChanges();
        const closed = await page.evaluate(() => {
          const el = (window as unknown as { closedPanel: HTMLElement }).closedPanel;
          return {
            gliding: el.classList.contains('pds-combobox__listbox--height-glide'),
            from: el.style.getPropertyValue('--pds-combobox-glide-from'),
            to: el.style.getPropertyValue('--pds-combobox-glide-to'),
          };
        });
        expect(closed).toEqual({ gliding: false, from: '', to: '' });
        await trigger.click();
        await page.waitForChanges();

        const reopened = await glide(page);
        expect(reopened.gliding).toBe(false);
        expect(reopened.cleared).toBe(true);
        expect(reopened.listScrolls).toBe('auto');
      });

      it('leaves nothing behind when the glide is cut short mid-way', async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger');
        expect((await glide(page)).gliding).toBe(true);

        // Cancelled without ending, as when the panel is hidden mid-way. Cancelled directly: hiding the
        // panel can take focus from the search field and close the dropdown first.
        await page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          root.getAnimations().find(a => (a as CSSAnimation).animationName === 'pds-combobox-height-glide')!.cancel();
        });
        await page.waitForFunction(
          () => !document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox')?.classList.contains('pds-combobox__listbox--height-glide'),
        );
        const cut = await glide(page);
        expect(cut.gliding).toBe(false);
        expect(cut.cleared).toBe(true);
      });

      it('holds the dropdown at its height from the moment a group opens until it renders', async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        const groupsHeight = (await glide(page)).height;

        // Read in the same task as the click, before the group's rows render. The hold is a pinned
        // height, not an animation, so it lasts however long the render takes.
        const held = await page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          (root.querySelector('.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger') as HTMLElement).click();
          root.getAnimations().forEach(a => a.finish());
          const panel = root.querySelector('.pds-combobox__listbox') as HTMLElement;
          return {
            holding: panel.classList.contains('pds-combobox__listbox--height-hold'),
            height: panel.getBoundingClientRect().height,
            pinned: parseFloat(panel.style.height),
          };
        });
        expect(held.holding).toBe(true);
        expect(held.pinned).toBeCloseTo(groupsHeight, 0);
        expect(held.height).toBeCloseTo(groupsHeight, 0);

        // Once the group renders, the hold hands over to the glide and leaves nothing behind.
        await page.waitForChanges();
        const after = await page.evaluate(() => {
          const panel = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox') as HTMLElement;
          return { holding: panel.classList.contains('pds-combobox__listbox--height-hold'), pinned: panel.style.height };
        });
        expect(after).toEqual({ holding: false, pinned: '' });
      });

      it("doesn't glide after a drill that's cancelled before it renders", async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        await holdAnimations(page);

        // Typing in the same task as the click replaces the list, which ends the drill before it renders.
        await page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const field = root.querySelector('.pds-combobox__panel-search-input') as HTMLInputElement;
          (root.querySelector('.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger') as HTMLElement).click();
          field.value = 's';
          field.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
        });
        await page.waitForChanges();

        const after = await glide(page);
        expect(after.gliding).toBe(false);
        expect(after.cleared).toBe(true);
      });

      it('reopens with a max-height without an error', async () => {
        const page = await setUp('group-display="drill-in" max-height="400px"');
        const errors: string[] = [];
        page.on('pageerror', error => errors.push(String(error)));

        const trigger = await page.find('pds-combobox >>> .pds-combobox__button-trigger');
        await trigger.click();
        await page.waitForChanges();
        await trigger.click();
        await page.waitForChanges();

        expect(errors).toEqual([]);
        const scrolls = await page.evaluate(
          () => (document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox') as HTMLElement).style.overflowY,
        );
        expect(scrolls).toBe('auto');
      });

      it('leaves nothing behind when typing replaces the list mid-glide', async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger');
        expect((await glide(page)).gliding).toBe(true);

        // Typing in a drilled-in group searches the whole list, which replaces the group's rows.
        await page.keyboard.type('s');
        await page.waitForChanges();

        const searched = await glide(page);
        expect(searched.gliding).toBe(false);
        expect(searched.cleared).toBe(true);
      });

      it('turns a glide around from wherever it is', async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        const groupsHeight = (await glide(page)).height;
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger');
        const groupHeight = (await glide(page)).to;
        // Halfway into the group, the dropdown is between the two heights.
        await page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const animation = root.getAnimations().find(a => (a as CSSAnimation).animationName === 'pds-combobox-height-glide')!;
          animation.currentTime = (animation.effect!.getTiming().duration as number) / 2;
        });
        const halfway = (await glide(page)).height;
        expect(halfway).toBeGreaterThan(Math.min(groupsHeight, groupHeight) + 1);
        expect(halfway).toBeLessThan(Math.max(groupsHeight, groupHeight) - 1);

        await click(page, '.pds-combobox__group-back-trigger');
        await seekGlideStart(page);
        const back = await glide(page);
        expect(back.gliding).toBe(true);
        expect(back.from).toBeCloseTo(halfway, 0);
        expect(back.to).toBeCloseTo(groupsHeight, 0);
        expect(back.height).toBeCloseTo(halfway, 0);
      });

      it("doesn't glide with reduced motion", async () => {
        const page = await setUp('group-display="drill-in" panel-search');
        const groupsHeight = (await glide(page)).height;
        await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
        await holdAnimations(page);

        await click(page, '.pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger', { slides: false });
        // Even with animations held, the dropdown is already the group's height: there's no glide to hold.
        const { duration, height } = await glide(page);
        expect(duration ?? 0).toBe(0);
        expect(height).not.toBeCloseTo(groupsHeight, 0);
        await finishGlide(page);
        await page.waitForChanges();
        expect((await glide(page)).height).toBeCloseTo(height, 0);
      });
    });

    it('drills in from the search field by keyboard, and back to it, then closes with Escape', async () => {
      const page = await setUp('group-display="drill-in" panel-search');
      const listAD = () =>
        page.evaluate(() =>
          document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox-options')!.getAttribute('aria-activedescendant'),
        );
      const searchAD = () =>
        page.evaluate(() =>
          document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__panel-search-input')!.getAttribute('aria-activedescendant'),
        );

      await page.keyboard.press('ArrowRight');
      await page.waitForChanges();
      // Inside the group the search field is gone and the list has focus in its place.
      expect(await page.find('pds-combobox >>> .pds-combobox__panel-search-input')).toBeNull();
      expect(await activeClass(page)).toContain('pds-combobox__listbox-options');
      expect(await listAD()).toBe('actions-option-0');

      await page.keyboard.press('ArrowLeft');
      await page.waitForChanges();
      const tagRowId = await page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__group-row')!.id);
      expect(await activeClass(page)).toContain('pds-combobox__panel-search-input');
      expect(await searchAD()).toBe(tagRowId);

      await page.keyboard.press('Escape');
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 20)));
      expect(await (await page.find('pds-combobox')).getProperty('value')).toBe('');
      expect(await page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox'))).toBeNull();
      expect(await activeClass(page)).toContain('pds-combobox__button-trigger');
    });

    it('puts the row back where the search field was when a group is clicked, and the field back on return', async () => {
      const page = await setUp('group-display="drill-in" panel-search');

      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();
      const drilled = await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const panel = root.querySelector('.pds-combobox__listbox--with-search')!;
        const back = root.querySelector('.pds-combobox__group-back-trigger')!.getBoundingClientRect();
        return {
          search: !!root.querySelector('.pds-combobox__panel-search'),
          backAtTop: Math.round(back.top - panel.getBoundingClientRect().top),
          divider: getComputedStyle(root.querySelector('.pds-combobox__group-back-trigger')!).borderBottomStyle,
        };
      });
      expect(drilled).toEqual({ search: false, backAtTop: 0, divider: 'solid' });
      expect(await activeClass(page)).toContain('pds-combobox__listbox-options');

      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Enter');
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 20)));
      expect(await (await page.find('pds-combobox')).getProperty('value')).toBe('tag-remove');
      expect(await activeClass(page)).toContain('pds-combobox__button-trigger');
    });

    it('returns to the search field from the row back and with Backspace', async () => {
      const page = await setUp('group-display="drill-in" panel-search');
      const drillIn = async () => {
        await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
        await page.waitForChanges();
      };

      await drillIn();
      await (await page.find('pds-combobox >>> .pds-combobox__group-back-trigger')).click();
      await page.waitForChanges();
      expect(await activeClass(page)).toContain('pds-combobox__panel-search-input');

      await drillIn();
      await page.keyboard.press('Backspace');
      await page.waitForChanges();
      expect(await activeClass(page)).toContain('pds-combobox__panel-search-input');
      expect(await page.find('pds-combobox >>> .pds-combobox__group-back')).toBeNull();
    });

    it('searches the whole list when typing inside a group, and keeps typing in the search field', async () => {
      const page = await setUp('group-display="drill-in" panel-search');
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();

      await page.keyboard.type('send');
      await page.waitForChanges();

      expect(await activeClass(page)).toContain('pds-combobox__panel-search-input');
      expect(
        await page.evaluate(() => (document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__panel-search-input') as HTMLInputElement).value),
      ).toBe('send');
      const options = await page.evaluate(() =>
        Array.from(document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('.pds-combobox__option')).map(el => el.textContent),
      );
      expect(options).toEqual(['Send an email']);
    });

    it('reopens inside the selected group with focus on the list', async () => {
      const page = await setUp('group-display="drill-in" panel-search value="email-send"');
      expect(await page.find('pds-combobox >>> .pds-combobox__panel-search')).toBeNull();
      expect(await (await page.find('pds-combobox >>> .pds-combobox__group-back-trigger')).textContent).toBe('Back: Email');
      expect(await activeClass(page)).toContain('pds-combobox__listbox-options');
    });

    // The row back is the header above the scrolling options, always in view, so highlighting it
    // mustn't scroll them.
    it("doesn't scroll the options when the keys reach the row back in a group that scrolls", async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <pds-combobox component-id="long" label="Action" trigger="button" mode="select-only"
          group-display="drill-in" panel-search max-height="160px" dropdown-width="300px"></pds-combobox>
      `);
      await page.$eval('pds-combobox', (el: HTMLElement & { options?: unknown }) => {
        el.options = Array.from({ length: 12 }, (_, i) => ({ id: `o${i}`, text: `Option ${i}`, group: 'Many' }));
      });
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();
      await page.mouse.move(0, 0);

      const scrollTop = () =>
        page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__drill-in-options')!.scrollTop);

      // Down to the last option, then let the smooth scroll settle.
      await page.keyboard.press('End');
      await page.waitForChanges();
      let settled = await scrollTop();
      for (let i = 0; i < 30; i++) {
        await new Promise(resolve => setTimeout(resolve, 100));
        const now = await scrollTop();
        if (now === settled && now > 0) break;
        settled = now;
      }
      expect(settled).toBeGreaterThan(0);

      // Home highlights the row back, in view above the options however far they've scrolled.
      await page.keyboard.press('Home');
      await page.waitForChanges();
      await new Promise(resolve => setTimeout(resolve, 100));

      expect(await page.find('pds-combobox >>> .pds-combobox__group-back--highlighted')).not.toBeNull();
      expect(await scrollTop()).toBe(settled);
    });

    // Every layer is a header above the rows that scroll: drilled in, the row back sits above the
    // group's options, as the search field sits above the groups, so the scrollbar starts below it.
    it.each([
      ['with panel search', 'panel-search'],
      ['without panel search', ''],
    ])("scrolls only the group's options, below the row back, %s", async (_name, search) => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <pds-combobox component-id="long" label="Action" trigger="button" mode="select-only"
          group-display="drill-in" ${search} max-height="160px" dropdown-width="300px"></pds-combobox>
      `);
      await page.$eval('pds-combobox', (el: HTMLElement & { options?: unknown }) => {
        el.options = Array.from({ length: 12 }, (_, i) => ({ id: `o${i}`, text: `Option ${i}`, group: 'Many' }));
      });
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 600)));

      const measure = () =>
        page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const header = root.querySelector('.pds-combobox__group-back-trigger')!.getBoundingClientRect();
          const options = root.querySelector('.pds-combobox__drill-in-options') as HTMLElement;
          const scrolling = Array.from(root.querySelectorAll<HTMLElement>('*')).filter(
            el => el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY),
          );
          return {
            scrolling: scrolling.map(el => el.classList[0]),
            gap: Math.round(options.getBoundingClientRect().top - header.bottom),
            headerTop: Math.round(header.top),
          };
        });

      const before = await measure();
      expect(before.scrolling).toEqual(['pds-combobox__drill-in-options']);
      expect(before.gap).toBe(0);

      await page.evaluate(() => {
        (document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__drill-in-options') as HTMLElement).scrollTop = 120;
      });
      const after = await measure();
      expect(after.headerTop).toBe(before.headerTop);
      expect(after.gap).toBe(0);
    });

    // The drill-in slide offsets the rows past the options' edge; they mustn't scroll sideways.
    it.each([
      ['with panel search', 'panel-search'],
      ['without panel search', ''],
    ])("doesn't let a drilled-in group's options scroll sideways while they slide in, %s", async (_name, search) => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <pds-combobox component-id="long" label="Action" trigger="button" mode="select-only"
          group-display="drill-in" ${search} max-height="160px" dropdown-width="300px"></pds-combobox>
      `);
      await page.$eval('pds-combobox', (el: HTMLElement & { options?: unknown }) => {
        el.options = Array.from({ length: 12 }, (_, i) => ({ id: `o${i}`, text: `Option ${i}`, group: 'Many' }));
      });
      // Stretched, so the slide is still running when it's measured, however slow the runner.
      await page.addStyleTag({ content: ':root { --pine-motion-duration-base: 600s; --pine-motion-duration-slow: 600s; }' });
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();

      const options = await page.evaluate(() => {
        const list = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__drill-in-options') as HTMLElement;
        return {
          sliding: (list.firstElementChild as HTMLElement).getAnimations().length > 0,
          sideways: getComputedStyle(list).overflowX,
        };
      });
      expect(options).toEqual({ sliding: true, sideways: 'hidden' });
    });

    // Opening places the dropdown a tick later; it must still get its size if it renders after that.
    it.each([
      ['in the field', ''],
      ['mounted in the body', 'dropdown-mount="body"'],
    ])('opens at its dropdown-width and max-height, %s', async (_name, mount) => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <pds-combobox component-id="sized" label="Action" trigger="button" mode="select-only"
          dropdown-width="300px" max-height="160px" ${mount}></pds-combobox>
      `);
      await page.$eval('pds-combobox', (el: HTMLElement & { options?: unknown }) => {
        el.options = Array.from({ length: 12 }, (_, i) => ({ id: `o${i}`, text: `Option ${i}` }));
      });
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));

      const size = await page.evaluate(() => {
        const host = document.querySelector('.pds-combobox-dropdown-portal') ?? document.querySelector('pds-combobox');
        const rect = host!.shadowRoot!.querySelector('.pds-combobox__listbox')!.getBoundingClientRect();
        return { width: Math.round(rect.width), height: Math.round(rect.height) };
      });
      expect(size).toEqual({ width: 300, height: 160 });
    });

    it.each([
      ['with panel search', 'panel-search'],
      ['without panel search', ''],
    ])('keeps the highlighted option below the row back in a group that scrolls, %s', async (_name, search) => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <pds-combobox component-id="long" label="Action" trigger="button" mode="select-only"
          group-display="drill-in" ${search} max-height="160px" dropdown-width="300px"></pds-combobox>
      `);
      await page.$eval('pds-combobox', (el: HTMLElement & { options?: unknown }) => {
        el.options = Array.from({ length: 12 }, (_, i) => ({ id: `o${i}`, text: `Option ${i}`, group: 'Many' }));
      });
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();
      // Off the panel: as the list scrolls, an option sliding under a resting pointer takes the
      // highlight, which isn't what this test is about.
      await page.mouse.move(0, 0);

      // Down to the last option, then Home (the row back, first in the group's column) and down to
      // the first option, which scrolls up to meet the header.
      await page.keyboard.press('End');
      await page.waitForChanges();
      await page.keyboard.press('Home');
      await page.waitForChanges();
      await page.keyboard.press('ArrowDown');
      await page.waitForChanges();

      // The scroll is smooth, so wait for it to settle rather than for a fixed time: on a slow
      // runner it's still moving after 600ms. A regression still fails, on the timeout.
      const gap = () =>
        page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const header = root.querySelector('.pds-combobox__group-back-trigger')!.getBoundingClientRect();
          const option = root.querySelector('[data-option-index="0"]')!.getBoundingClientRect();
          return Math.round(option.top - header.bottom);
        });
      await page
        .waitForFunction(
          () => {
            const root = document.querySelector('pds-combobox')!.shadowRoot!;
            const header = root.querySelector('.pds-combobox__group-back-trigger')!.getBoundingClientRect();
            const option = root.querySelector('[data-option-index="0"]')!.getBoundingClientRect();
            return option.top - header.bottom >= -0.5;
          },
          { timeout: 3000 },
        )
        .catch(() => undefined);
      expect(await gap()).toBeGreaterThanOrEqual(0);
    });

    it('steps back to the search field with Escape from a drilled-in group, and stays open', async () => {
      const page = await setUp('group-display="drill-in" panel-search');
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();

      await page.keyboard.press('Escape');
      await page.waitForChanges();

      const state = await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        return {
          open: !!root.querySelector('.pds-combobox__listbox'),
          back: !!root.querySelector('.pds-combobox__group-back'),
          ad: root.querySelector('.pds-combobox__panel-search-input')?.getAttribute('aria-activedescendant'),
          tagRow: root.querySelector('.pds-combobox__group-row')?.id,
        };
      });
      expect(state.open).toBe(true);
      expect(state.back).toBe(false);
      expect(state.ad).toBe(state.tagRow);
      expect(await activeClass(page)).toContain('pds-combobox__panel-search-input');
    });

    // The row back's list item wraps the group's options, so it's taller than a list that scrolls;
    // showing the item's bottom edge would scroll the highlighted row back out of view.
    it('shows the highlighted row back, not the end of its group, in a group taller than the list', async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <pds-combobox component-id="long" label="Action" trigger="button" mode="select-only"
          group-display="drill-in" max-height="160px" dropdown-width="300px"></pds-combobox>
      `);
      await page.$eval('pds-combobox', (el: HTMLElement & { options?: unknown }) => {
        el.options = Array.from({ length: 12 }, (_, i) => ({ id: `o${i}`, text: `Option ${i}`, group: 'Many' }));
      });
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();
      await page.mouse.move(0, 0);

      await page.keyboard.press('Home');
      await page.waitForChanges();

      const shown = await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const list = root.querySelector('.pds-combobox__listbox')!.getBoundingClientRect();
        const back = root.querySelector('.pds-combobox__group-back-trigger')!.getBoundingClientRect();
        return back.top >= list.top - 0.5 && back.bottom <= list.bottom + 0.5;
      });
      expect(await page.find('pds-combobox >>> .pds-combobox__group-back--highlighted')).not.toBeNull();
      expect(shown).toBe(true);
    });

    it('stays open when a flyout with panel search drills in for lack of room, on a selection', async () => {
      const page = await setUp('group-display="flyout" panel-search dropdown-width="340px" value="email-send"', 420);
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 100)));

      expect(await page.find('pds-combobox >>> .pds-combobox__group-back')).not.toBeNull();
      expect(await activeClass(page)).toContain('pds-combobox__listbox-options');
    });

    it('keeps the first option clear of the row back when drilling in from a scrolled list', async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <pds-combobox component-id="groups" label="Action" trigger="button" mode="select-only"
          group-display="drill-in" panel-search max-height="200px" dropdown-width="300px"></pds-combobox>
      `);
      await page.$eval('pds-combobox', (el: HTMLElement & { options?: unknown }) => {
        el.options = Array.from({ length: 12 }, (_, g) =>
          Array.from({ length: g === 11 ? 10 : 3 }, (_, i) => ({ id: `g${g}-${i}`, text: `Option ${g}.${i}`, group: `Group ${g}` })),
        ).flat();
      });
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();

      // Scroll the groups to the end and drill into the last, long group; the list keeps its offset.
      await page.evaluate(() => {
        const list = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox-options') as HTMLElement;
        list.scrollTop = list.scrollHeight;
      });
      await page.evaluate(() => {
        const rows = document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('.pds-combobox__group-row-trigger');
        (rows[rows.length - 1] as HTMLElement).click();
      });
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 600)));

      const gap = await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const header = root.querySelector('.pds-combobox__group-back-trigger')!.getBoundingClientRect();
        const option = root.querySelector('.pds-combobox__drill-in-options [role="treeitem"]')!.getBoundingClientRect();
        return Math.round(option.top - header.bottom);
      });
      expect(gap).toBeGreaterThanOrEqual(0);
    });

    it('lands on the trigger when Tab leaves a drilled-in group', async () => {
      const page = await setUp('group-display="drill-in" panel-search');
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();

      await page.keyboard.press('Tab');
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 20)));
      expect(await page.find('pds-combobox >>> .pds-combobox__listbox')).toBeNull();
      expect(await activeClass(page)).toContain('pds-combobox__button-trigger');
    });

    it('keeps a portaled panel-search dropdown open when a group is clicked', async () => {
      const page = await setUp('group-display="drill-in" panel-search dropdown-mount="body"');
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 50)));

      await (await page.$('.pds-combobox-dropdown-portal >>> .pds-combobox__group-row-trigger'))!.click();
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 20)));

      const state = await page.evaluate(() => ({
        back: !!document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__group-back'),
        // The portal's shadow root holds the focus; the document sees its host.
        focusInList: !!document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.activeElement?.closest('.pds-combobox__listbox-options'),
      }));
      expect(state).toEqual({ back: true, focusInList: true });
    });

    it('drills in when a portaled dropdown at the right edge has no room for a flyout', async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 520, height: 800 });
      await page.setContent(`
        <div style="display: flex; justify-content: flex-end; padding: 40px 8px;">
          <pds-combobox component-id="actions" label="Action" trigger="button" mode="select-only"
            group-display="flyout" dropdown-mount="body" dropdown-width="300px"></pds-combobox>
        </div>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown }, options) => {
          el.options = options;
        },
        actions,
      );
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => setTimeout(resolve, 50)));

      const row = await page.$('.pds-combobox-dropdown-portal >>> .pds-combobox__group-row-trigger');
      await row!.click();
      await page.waitForChanges();

      const shape = await page.evaluate(() => ({
        flyout: !!document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__flyout'),
        back: !!document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__group-back'),
      }));
      expect(shape).toEqual({ flyout: false, back: true });
    });

    it('has no axe violations with panel search and a drilled-in group open', async () => {
      const page = await setUp('group-display="drill-in" panel-search');
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });

  describe('the opening motion', () => {
    type Page = Awaited<ReturnType<typeof newE2EPage>>;

    const options = [
      { id: 'tag-add', text: 'Add a tag', group: 'Tag' },
      { id: 'tag-remove', text: 'Remove a tag', group: 'Tag' },
      { id: 'email-send', text: 'Send an email', group: 'Email' },
    ];

    // Animations held at their first frame, so the test reads where the dropdown starts from. The
    // open runs for minutes here, so a slow runner can't finish it before the test looks; `hold`
    // off keeps Pine's own duration (and its reduced-motion 0ms).
    const setUp = async (attrs: string, wrapperStyle = 'padding: 40px;', hold = true) => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="${wrapperStyle}">
          <pds-combobox component-id="actions" label="Action" trigger="button" mode="select-only"
            dropdown-width="300px" ${attrs}></pds-combobox>
        </div>
      `);
      await page.$eval('pds-combobox', (el: HTMLElement & { options?: unknown }, opts) => (el.options = opts), options);
      if (hold) await page.addStyleTag({ content: ':root { --pine-motion-duration-base: 600s; }' });
      await page.waitForChanges();
      const client = await page.target().createCDPSession();
      await client.send('Animation.enable');
      await client.send('Animation.setPlaybackRate', { playbackRate: 0 });
      return page;
    };

    const toggle = async (page: Page) => {
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
    };

    // The dropdown, in the combobox or its body portal: null when it's gone. `opening` while the open
    // animation is held at its start; `placement` once Floating UI has placed it.
    const panel = (page: Page) =>
      page.evaluate(() => {
        const roots = [document.querySelector('pds-combobox')!.shadowRoot, document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot];
        const el = roots.map(root => root?.querySelector('.pds-combobox__listbox')).find(Boolean) as HTMLElement | undefined;
        if (!el) return null;
        // Read the open animation's first frame itself, wherever the runner got to.
        const open = el.getAnimations().find(a => (a as CSSAnimation).animationName === 'pds-combobox-open');
        if (open) {
          open.pause();
          open.currentTime = 0;
        }
        const { opacity, marginTop } = getComputedStyle(el);
        const opening = open !== undefined;
        return { opacity, marginTop, opening, placement: el.dataset.placement ?? null };
      });

    const placed = async (page: Page) => {
      await page.waitForFunction(
        () => {
          const roots = [document.querySelector('pds-combobox')!.shadowRoot, document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot];
          return roots.some(root => (root?.querySelector('.pds-combobox__listbox') as HTMLElement | null)?.dataset.placement);
        },
        { timeout: 3000 },
      );
      return panel(page);
    };

    // The portal's teardown is deferred with a setTimeout, so wait for the dropdown to go.
    const gone = (page: Page) =>
      page.waitForFunction(
        () => {
          const roots = [document.querySelector('pds-combobox')!.shadowRoot, document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot];
          return !roots.some(root => root?.querySelector('.pds-combobox__listbox'));
        },
        { timeout: 3000 },
      );

    it.each([
      ['inline groups', ''],
      ['group-display="flyout"', 'group-display="flyout"'],
      ['group-display="drill-in" with panel search', 'group-display="drill-in" panel-search'],
      ['a body portal', 'dropdown-mount="body"'],
    ])('fades in a few pixels below the field on every open, and closes at once, with %s', async (_name, attrs) => {
      const page = await setUp(attrs);

      for (let open = 0; open < 2; open++) {
        await toggle(page);
        expect(await placed(page)).toEqual({ opacity: '0', marginTop: '-4px', opening: true, placement: 'bottom-start' });

        // Closing doesn't animate: the dropdown is gone as soon as it closes.
        await toggle(page);
        await gone(page);
        expect(await panel(page)).toBeNull();
      }
    });

    it('rises away from the field when it flips above it', async () => {
      const page = await setUp('', 'position: absolute; bottom: 20px; left: 40px;');
      await toggle(page);
      expect(await placed(page)).toEqual({ opacity: '0', marginTop: '4px', opening: true, placement: 'top-start' });
    });

    // The listbox is rendered only while open, so each open gets a new node with no placement from
    // the last one. Flipped, closed, moved to where it fits below, reopened: it must not still rise.
    it.each([
      ['inline', ''],
      ['a body portal', 'dropdown-mount="body"'],
    ])("doesn't keep a previous open's flipped placement, %s", async (_name, attrs) => {
      const page = await setUp(attrs, 'position: absolute; bottom: 20px; left: 40px;');
      await toggle(page);
      expect(await placed(page)).toMatchObject({ marginTop: '4px', placement: 'top-start' });
      await toggle(page);
      await gone(page);

      await page.$eval('pds-combobox', el => {
        const wrapper = el.parentElement!;
        wrapper.style.bottom = '';
        wrapper.style.top = '20px';
      });
      await toggle(page);
      expect(await placed(page)).toEqual({ opacity: '0', marginTop: '-4px', opening: true, placement: 'bottom-start' });
    });

    it("doesn't replay when a drill's height glide ends", async () => {
      const page = await setUp('group-display="drill-in" panel-search');
      await toggle(page);
      await placed(page);
      const finish = (name: string) =>
        page.evaluate(n => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          root.getAnimations().forEach(a => (a as CSSAnimation).animationName === n && a.finish());
        }, name);
      await finish('pds-combobox-open');

      // The second group is shorter than the groups, so the dropdown glides.
      await (await page.find('pds-combobox >>> .pds-combobox__group-row:nth-of-type(2) .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();
      await page.waitForFunction(() =>
        document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox--height-glide'),
      );
      expect((await panel(page))?.opening).toBe(false);

      await finish('pds-combobox-height-glide');
      await page.waitForChanges();
      expect(await panel(page)).toMatchObject({ opacity: '1', marginTop: '0px', opening: false });
    });

    it("doesn't move or fade with reduced motion, since the motion tokens drop to 0ms", async () => {
      const page = await setUp('', undefined, false);
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await toggle(page);
      expect(await placed(page)).toMatchObject({ opacity: '1', marginTop: '0px' });
    });
  });

  // Matches pds-select's field, and the Figma filter panel's search field and drilled-in header.
  describe('field and panel sizes', () => {
    const options = [
      { id: 'broadcast', text: 'Broadcast', group: 'Email', groupIcon: 'mail' },
      { id: 'sequence', text: 'Sequence', group: 'Email' },
    ];

    const setUp = async (attrs = '') => {
      const page = await newE2EPage();
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="sizes" label="Category" hide-label trigger="button" trigger-shape="input"
            mode="select-only" placeholder="Select category" group-display="drill-in" panel-search
            dropdown-width="300px" ${attrs}></pds-combobox>
          <pds-select component-id="select" label="Select" hide-label><option value="a">A</option></pds-select>
        </div>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown }, data) => {
          el.options = data;
        },
        options,
      );
      await page.waitForChanges();
      return page;
    };

    it("keeps the panel as wide as dropdown-width, and the row back a header, without panel search", async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="no-search" label="Category" hide-label trigger="button" mode="select-only"
            placeholder="Select category" group-display="drill-in" dropdown-width="300px"></pds-combobox>
        </div>
      `);
      await page.$eval('pds-combobox', (el: HTMLElement & { options?: unknown }, data) => (el.options = data), options);
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      const panelWidth = () =>
        page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox')!.getBoundingClientRect().width);
      // The width includes the panel's padding, so it's the width asked for.
      expect(await panelWidth()).toBeCloseTo(300, 0);

      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(resolve)));
      const header = await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const back = getComputedStyle(root.querySelector('.pds-combobox__group-back-trigger')!);
        return {
          divider: back.borderBottomWidth,
          panelTop: getComputedStyle(root.querySelector('.pds-combobox__listbox')!).paddingTop,
        };
      });
      // Like the search field's place with panel search: a divider under it, flush with the top.
      expect(header).toEqual({ divider: '1px', panelTop: '0px' });
      expect(await panelWidth()).toBeCloseTo(300, 0);
    });

    it('draws the input-shaped trigger as a pds-select field', async () => {
      const page = await setUp();

      const field = await page.evaluate(() => {
        const trigger = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__button-trigger')!;
        const label = trigger.querySelector('.pds-combobox__button-trigger-label')!;
        const select = document.querySelector('pds-select')!.shadowRoot!.querySelector('select')!;
        const probe = document.createElement('span');
        probe.style.color = 'var(--pine-color-text-muted)';
        document.body.appendChild(probe);
        const placeholder = getComputedStyle(probe).color;
        probe.remove();
        const [t, s] = [getComputedStyle(trigger), getComputedStyle(select)];
        return {
          height: trigger.getBoundingClientRect().height,
          selectHeight: select.getBoundingClientRect().height,
          type: [t.paddingBlockStart, t.paddingInlineStart, t.fontWeight, t.fontSize, t.letterSpacing],
          selectType: [s.paddingBlockStart, s.paddingInlineStart, s.fontWeight, s.fontSize, s.letterSpacing],
          labelColor: getComputedStyle(label).color,
          placeholder,
        };
      });

      expect(field.height).toBe(36);
      expect(field.height).toBe(field.selectHeight);
      expect(field.type).toEqual(field.selectType);
      expect(field.labelColor).toBe(field.placeholder);
    });

    // Other variants keep their fill's text colour; a disabled trigger keeps its disabled colour.
    it.each([
      ['an accent trigger', 'trigger-variant="accent"'],
      ['a disabled trigger', 'disabled'],
    ])('leaves the placeholder colour of %s alone', async (_case, attrs) => {
      const page = await setUp(attrs);

      const colors = await page.evaluate(() => {
        const trigger = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__button-trigger')!;
        const label = trigger.querySelector('.pds-combobox__button-trigger-label--placeholder')!;
        return [getComputedStyle(label).color, getComputedStyle(trigger).color];
      });

      expect(colors[0]).toBe(colors[1]);
    });

    const heights = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const box = (selector: string) => root.querySelector(selector)?.getBoundingClientRect().height ?? null;
        const search = root.querySelector('.pds-combobox__panel-search');
        return {
          search: box('.pds-combobox__panel-search'),
          searchPadding: search ? getComputedStyle(search).paddingBlockStart : null,
          back: box('.pds-combobox__group-back-trigger'),
        };
      });

    it('makes the drilled-in header the same size as the search field it replaces', async () => {
      const page = await setUp();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      const { search, searchPadding } = await heights(page);

      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();
      const { back } = await heights(page);

      // 12px above and below a line of body text, so the header is as compact as the rows below it.
      expect(searchPadding).toBe('12px');
      expect(back).toBe(search);
    });
  });

  describe('a trigger-width change after load', () => {
    const setUp = async (trigger: 'button' | 'input') => {
      const page = await newE2EPage();
      await page.setContent(`
        <div style="width: 400px;">
          <pds-combobox component-id="condition" label="Condition" hide-label trigger="${trigger}" trigger-shape="input"
            mode="select-only" trigger-width="100%" placeholder="Select condition">
            <option value="open">90-day open rate is at least (%)</option>
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();
      return page;
    };

    const triggerWidth = (page: Awaited<ReturnType<typeof newE2EPage>>, trigger: 'button' | 'input') =>
      page.evaluate(
        selector => document.querySelector('pds-combobox')!.shadowRoot!.querySelector(selector)!.getBoundingClientRect().width,
        trigger === 'button' ? '.pds-combobox__button-trigger' : '.pds-combobox__input-wrapper',
      );

    const halve = async (page: Awaited<ReturnType<typeof newE2EPage>>) => {
      await page.$eval('pds-combobox', el => el.setAttribute('trigger-width', '50%'));
      await page.waitForChanges();
    };

    describe.each(['button', 'input'] as const)('trigger="%s"', trigger => {
      it('eases to the new width instead of jumping', async () => {
        const page = await setUp(trigger);
        // Stretched so the ease is still near its start when read, however slow the runner.
        await page.addStyleTag({
          content: '@media (prefers-reduced-motion: no-preference) { :root { --pine-motion-duration-base: 600s; } }',
        });
        expect(await triggerWidth(page, trigger)).toBeCloseTo(400, 0);

        await halve(page);

        expect(await triggerWidth(page, trigger)).toBeGreaterThan(300);
      });

      it('jumps straight to the new width with reduced motion', async () => {
        const page = await setUp(trigger);
        await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);

        await halve(page);

        expect(await triggerWidth(page, trigger)).toBeCloseTo(200, 0);
      });
    });
  });

  describe('option icons', () => {
    // A category list: ungrouped options with icons, with groups listed between them.
    const categories = [
      { id: 'assessment', text: 'Assessment', icon: 'assessment' },
      { id: 'broadcast', text: 'Broadcast', group: 'Email', groupIcon: 'mail' },
      { id: 'sequence', text: 'Sequence', group: 'Email' },
      { id: 'event', text: 'Event', icon: 'calendar-date' },
    ];

    const setUp = async (display = 'drill-in') => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="categories" label="Category" trigger="button" mode="select-only"
            group-display="${display}" panel-search search-placeholder="Search categories" dropdown-width="300px"></pds-combobox>
        </div>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown }, options) => {
          el.options = options;
        },
        categories,
      );
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      return page;
    };

    const highlighted = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.evaluate(() => {
        const row = document
          .querySelector('pds-combobox')!
          .shadowRoot!.querySelector('.pds-combobox__option--highlighted, .pds-combobox__group-row--highlighted');
        return row?.classList.contains('pds-combobox__group-row')
          ? `group:${row.querySelector('.pds-combobox__group-row-label')!.textContent}`
          : row?.textContent ?? null;
      });

    it.each(['flyout', 'drill-in'])('moves through group-display="%s" rows by keyboard in the order they are drawn', async display => {
      const page = await setUp(display);

      // Opening highlights the first row.
      const visited = [await highlighted(page)];
      for (let step = 0; step < 2; step++) {
        await page.keyboard.press('ArrowDown');
        await page.waitForChanges();
        visited.push(await highlighted(page));
      }

      expect(visited).toEqual(['Assessment', 'group:Email', 'Event']);
    });

    it('shows the picked option with its icon in the trigger', async () => {
      const page = await setUp();

      // Assessment, the first row, is highlighted on opening.
      await page.keyboard.press('Enter');
      await page.waitForChanges();

      expect(await (await page.find('pds-combobox')).getProperty('value')).toBe('assessment');
      const icon = await page.find('pds-combobox >>> .pds-combobox__button-trigger-label pds-icon');
      expect(icon.getAttribute('name')).toBe('assessment');
    });

    it('wraps a long picked label beside its icon within the trigger width', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="long" label="Category" trigger="button" mode="select-only" trigger-width="160px" value="long">
          <option value="long" data-icon="assessment">Assessment for the quarterly onboarding cohort</option>
          <option value="word" data-icon="assessment">Supercalifragilisticexpialidocious</option>
        </pds-combobox>
      `);
      await page.waitForChanges();

      const overflow = () =>
        page.evaluate(() => {
          const root = document.querySelector('pds-combobox')!.shadowRoot!;
          const trigger = root.querySelector('.pds-combobox__button-trigger')!.getBoundingClientRect();
          const label = root.querySelector('.pds-combobox__button-trigger-label')!;
          const range = document.createRange();
          range.selectNodeContents(label);
          return Math.max(0, Math.ceil(range.getBoundingClientRect().right - trigger.right));
        });

      expect(await overflow()).toBe(0);

      const combobox = await page.find('pds-combobox');
      combobox.setProperty('value', 'word');
      await page.waitForChanges();

      expect(await overflow()).toBe(0);
    });

    it('has no axe violations with option icons open', async () => {
      const page = await setUp();

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });

  describe('truncate', () => {
    const LONG = 'Assessment for the quarterly onboarding cohort of new members';

    type Page = Awaited<ReturnType<typeof newE2EPage>>;

    const setUp = async (attributes: string, { open = false, value = 'long' } = {}) => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="long" label="Category" mode="select-only" value="${value}"
            trigger-width="200px" dropdown-width="200px" ${attributes}>
            <option value="long">${LONG}</option>
            <option value="icon" data-icon="assessment">${LONG} with an icon</option>
            <option value="short">Event</option>
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();
      if (open) {
        const trigger = attributes.includes('trigger="input"') ? 'input' : '.pds-combobox__button-trigger';
        await (await page.find(`pds-combobox >>> ${trigger}`)).click();
        await page.waitForChanges();
        // Positioning gives the panel its dropdown-width; until then it's as wide as its widest label.
        await page.waitForFunction(() =>
          [document.querySelector('pds-combobox')!.shadowRoot, document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot].some(
            root => root?.querySelector<HTMLElement>('.pds-combobox__listbox')?.style.width === '200px',
          ),
        );
      }
      return page;
    };

    /** The trigger's text: whether it's on one line, clipped, with an ellipsis, and the trigger's width. */
    const triggerText = (page: Page) =>
      page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const triggerEl = root.querySelector<HTMLElement>('.pds-combobox__button-trigger')!;
        const text = root.querySelector<HTMLElement>('.pds-combobox__button-trigger-text');
        const label = root.querySelector<HTMLElement>('.pds-combobox__button-trigger-label')!;
        const style = text ? getComputedStyle(text) : null;
        const lineHeight = parseFloat(getComputedStyle(label).lineHeight);
        return {
          hasTextSpan: !!text,
          whiteSpace: style?.whiteSpace ?? getComputedStyle(label).whiteSpace,
          textOverflow: style?.textOverflow ?? null,
          clipped: text ? text.scrollWidth > text.clientWidth : false,
          oneLine: (text ?? label).getBoundingClientRect().height <= lineHeight + 1,
          fits: triggerEl.getBoundingClientRect().width <= 200,
        };
      });

    it.each([
      ['button', 'trigger="button"'],
      ['input-shape button', 'trigger="button" trigger-shape="input"'],
    ])('wraps a long label in a %s trigger without truncate, as before', async (_trigger, attributes) => {
      const page = await setUp(attributes);
      const text = await triggerText(page);

      expect(text.hasTextSpan).toBe(false);
      expect(text.whiteSpace).toBe('normal');
      expect(text.oneLine).toBe(false);
    });

    it.each([
      ['button', 'trigger="button"', 'long'],
      ['input-shape button', 'trigger="button" trigger-shape="input"', 'long'],
      ['button with an icon', 'trigger="button" trigger-shape="input"', 'icon'],
      ['primary button', 'trigger="button" trigger-variant="primary"', 'long'],
    ])('keeps a long label in a %s trigger on one line with an ellipsis', async (_trigger, attributes, value) => {
      const page = await setUp(`${attributes} truncate`, { value });
      const text = await triggerText(page);

      expect(text).toEqual({
        hasTextSpan: true,
        whiteSpace: 'nowrap',
        textOverflow: 'ellipsis',
        clipped: true,
        oneLine: true,
        fits: true,
      });
    });

    it('keeps the trigger within a narrower container at its default fit-content width', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <div style="width: 160px">
          <pds-combobox component-id="long" label="Category" trigger="button" mode="select-only" value="long" truncate>
            <option value="long">${LONG}</option>
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();

      const width = await page.evaluate(
        () => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__button-trigger')!.getBoundingClientRect().width,
      );
      expect(width).toBeLessThanOrEqual(160);
    });

    // A flex item's default min-width is auto (its content size), not 0, so a block host alone
    // wouldn't shrink below the label here the way it does in a non-flex narrow container above;
    // truncate needs to reflect so :host([truncate]) can set min-width: 0 for this case.
    it('keeps the trigger within a narrower flex container at its default fit-content width', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <div style="display: flex; width: 160px">
          <pds-combobox component-id="long" label="Category" trigger="button" mode="select-only" value="long" truncate>
            <option value="long">${LONG}</option>
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();

      const width = await page.evaluate(
        () => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__button-trigger')!.getBoundingClientRect().width,
      );
      expect(width).toBeLessThanOrEqual(160);
    });

    /** The text of the visible truncation tooltip, or null when none is showing. */
    const visibleTooltip = (page: Page) =>
      page.evaluate(() => {
        const tooltip = document.querySelector('.pds-truncation-tooltip--visible');
        return tooltip ? tooltip.textContent : null;
      });

    const waitForTooltip = (page: Page, text: string | null) =>
      page.waitForFunction(
        expected => (document.querySelector('.pds-truncation-tooltip--visible')?.textContent ?? null) === expected,
        {},
        text,
      );

    it('shows a cut trigger label in full in a tooltip on hover', async () => {
      const page = await setUp('trigger="button" truncate');
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).hover();
      await waitForTooltip(page, LONG);
    });

    it('shows a cut trigger label in full when the keyboard focuses the trigger', async () => {
      const page = await setUp('trigger="button" truncate');
      await page.keyboard.press('Tab');
      await waitForTooltip(page, LONG);
    });

    it('shows the new label once the value changes under the pointer, and none once it fits', async () => {
      const page = await setUp('trigger="button" truncate');
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).hover();
      await waitForTooltip(page, LONG);

      await page.$eval('pds-combobox', (el: HTMLElement & { value: string }) => {
        el.value = 'short';
      });
      await page.waitForChanges();
      await page.mouse.move(0, 0);
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).hover();
      await page.waitForChanges();
      await waitForTooltip(page, null);
    });

    it('shows no tooltip for a trigger label that fits', async () => {
      const page = await setUp('trigger="button" truncate', { value: 'short' });
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).hover();
      await page.waitForChanges();
      expect(await visibleTooltip(page)).toBeNull();
    });

    /** Each option's text: on one line with an ellipsis, and whether it's clipped. */
    const optionTexts = (page: Page, inPortal: boolean) =>
      page.evaluate(portal => {
        const root = portal
          ? document.querySelector('.pds-combobox-dropdown-portal')!.shadowRoot!
          : document.querySelector('pds-combobox')!.shadowRoot!;
        return Array.from(root.querySelectorAll<HTMLElement>('[role="option"]')).map(option => {
          const text = option.querySelector<HTMLElement>('.pds-combobox__option-text');
          const style = getComputedStyle(text ?? option);
          return {
            whiteSpace: style.whiteSpace,
            textOverflow: text ? style.textOverflow : null,
            clipped: text ? text.scrollWidth > text.clientWidth : false,
          };
        });
      }, inPortal);

    it('wraps long option labels without truncate, as before', async () => {
      const page = await setUp('trigger="button"', { open: true });
      const texts = await optionTexts(page, false);

      expect(texts.map(text => text.textOverflow)).toEqual([null, null, null]);
      // The long labels wrap: their options are taller than the short one's.
      const heights = await page.evaluate(() =>
        Array.from(document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]')).map(option => option.getBoundingClientRect().height),
      );
      expect(heights[0]).toBeGreaterThan(heights[2]);
      expect(texts.map(text => text.whiteSpace)).toEqual(['normal', 'normal', 'normal']);
    });

    it.each([
      ['in the field', 'trigger="button"', false],
      ['in the body', 'trigger="button" dropdown-mount="body"', true],
      ['with panel search', 'trigger="button" panel-search', false],
      ['with an input trigger', 'trigger="input"', false],
    ])('keeps long option labels on one line with an ellipsis %s', async (_where, attributes, inPortal) => {
      const page = await setUp(`${attributes} truncate`, { open: true });
      const texts = await optionTexts(page, inPortal);

      expect(texts).toEqual([
        { whiteSpace: 'nowrap', textOverflow: 'ellipsis', clipped: true },
        { whiteSpace: 'nowrap', textOverflow: 'ellipsis', clipped: true },
        { whiteSpace: 'nowrap', textOverflow: 'ellipsis', clipped: false },
      ]);
    });

    it('shows a cut option label in full in a tooltip on hover, and none for a label that fits', async () => {
      const page = await setUp('trigger="button" truncate', { open: true });

      await (await page.find('pds-combobox >>> [data-option-index="1"]')).hover();
      await waitForTooltip(page, `${LONG} with an icon`);

      // Beside the panel and level with the option, so it covers none of the other options.
      const place = await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const listbox = root.querySelector('.pds-combobox__listbox')!.getBoundingClientRect();
        const option = root.querySelector('[data-option-index="1"]')!.getBoundingClientRect();
        const tooltip = document.querySelector('.pds-truncation-tooltip')!.getBoundingClientRect();
        return { besidePanel: tooltip.left >= listbox.right, levelWithOption: tooltip.top < option.bottom && tooltip.bottom > option.top };
      });
      expect(place).toEqual({ besidePanel: true, levelWithOption: true });

      await (await page.find('pds-combobox >>> [data-option-index="2"]')).hover();
      await waitForTooltip(page, null);
    });

    it('shows one tooltip at a time on an option whose label and badge are both cut', async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="badged" label="Category" mode="select-only" trigger="button"
            trigger-width="200px" dropdown-width="200px" truncate>
            <option value="long" data-badge="A badge label long enough to be cut">${LONG}</option>
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();
      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowDown');
      // Both are cut, so the keyboard's one tooltip shows the badge after the label.
      await waitForTooltip(page, `${LONG}, A badge label long enough to be cut`);

      const chip = await page.find('pds-combobox >>> .pds-combobox__option-badge');
      await chip.hover();
      await page.waitForChanges();
      await page.waitForFunction(() => document.querySelectorAll('.pds-truncation-tooltip').length === 1);
    });

    it("shows the cut label again when the pointer moves from the option's cut badge back onto it", async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="badged" label="Category" mode="select-only" trigger="button"
            trigger-width="200px" dropdown-width="200px" truncate>
            <option value="long" data-badge="A badge label long enough to be cut">${LONG}</option>
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();

      // The badge is cut too, so the label's tooltip shows it after the label.
      const both = `${LONG}, A badge label long enough to be cut`;
      const label = await page.find('pds-combobox >>> .pds-combobox__option-text');
      await label.hover();
      await waitForTooltip(page, both);
      await (await page.find('pds-combobox >>> .pds-combobox__option-badge')).hover();
      await waitForTooltip(page, 'A badge label long enough to be cut');

      // Still inside the row, so no new mouseenter reaches the label's tooltip.
      await label.hover();
      await waitForTooltip(page, both);
    });

    it("opens a flyout option's tooltip beside the flyout, so it covers no other option", async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="grouped" label="Category" mode="select-only" trigger="button" group-display="flyout"
            trigger-width="200px" dropdown-width="200px" truncate>
            <optgroup label="Group"><option value="long">${LONG}</option><option value="short">Short</option></optgroup>
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();
      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowDown');
      // The list opens a tick after the key; Right then opens the group's flyout onto its first option.
      await page.waitForFunction(() => !!document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__group-row--highlighted'));
      await page.keyboard.press('ArrowRight');
      await waitForTooltip(page, LONG);

      const place = await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const flyout = root.querySelector('.pds-combobox__flyout')!.getBoundingClientRect();
        const tooltip = document.querySelector('.pds-truncation-tooltip--visible')!.getBoundingClientRect();
        return { besideFlyout: tooltip.left >= flyout.right };
      });
      expect(place).toEqual({ besideFlyout: true });
    });

    it('reveals a cut badge beside a label that fits from the keyboard, in one tooltip beside the list', async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="badged" label="Category" mode="select-only" trigger="button"
            trigger-width="200px" dropdown-width="200px" truncate>
            <option value="short" data-badge="A badge label long enough to be cut">Event</option>
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();
      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowDown');
      await waitForTooltip(page, 'Event, A badge label long enough to be cut');

      // The badge's own tooltip leaves the row's focus to the option's, so only one opens, and beside the list.
      const tooltips = await page.evaluate(() => {
        const list = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox')!.getBoundingClientRect();
        return Array.from(document.querySelectorAll('.pds-truncation-tooltip')).map(tooltip => tooltip.getBoundingClientRect().left >= list.right);
      });
      expect(tooltips).toEqual([true]);
    });

    it("keeps the keyboard's flyout tooltip closed once the flyout hides with its row", async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="grouped" label="Category" mode="select-only" trigger="button" group-display="flyout"
            trigger-width="200px" dropdown-width="200px" max-height="160px" truncate>
            ${Array.from({ length: 20 }, (_, i) => `<optgroup label="Group ${i}"><option value="o${i}">${LONG} ${i}</option></optgroup>`).join('')}
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();
      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction(() => !!document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__group-row--highlighted'));
      await page.keyboard.press('ArrowRight');
      await waitForTooltip(page, `${LONG} 0`);

      // Group 0's row leaves the list, so its flyout hides; the tooltip mustn't come back beside it.
      await page.evaluate(() => {
        document.querySelector('pds-combobox')!.shadowRoot!.querySelector<HTMLElement>('.pds-combobox__listbox')!.scrollTop = 600;
      });
      await page.waitForFunction(() => getComputedStyle(document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__flyout')!).visibility === 'hidden');
      await new Promise(resolve => setTimeout(resolve, 500));
      expect(await visibleTooltip(page)).toBeNull();
    });

    it("shows no tooltip for the keyboard's option once it's scrolled out of the list's view", async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="many" label="Category" mode="select-only" trigger="input"
            dropdown-width="200px" max-height="160px" truncate>
            ${Array.from({ length: 40 }, (_, i) => `<option value="${i}">${LONG} ${i}</option>`).join('')}
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();
      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowDown');
      await waitForTooltip(page, `${LONG} 0`);

      // As dragging the scrollbar does: the highlight stays on the first option, now out of view.
      await page.evaluate(() => {
        document.querySelector('pds-combobox')!.shadowRoot!.querySelector<HTMLElement>('.pds-combobox__listbox')!.scrollTop = 600;
      });
      await new Promise(resolve => setTimeout(resolve, 500));
      expect(await visibleTooltip(page)).toBeNull();
    });

    it("brings the keyboard's tooltip back beside its option when the page scrolls", async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 600 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="long" label="Category" mode="select-only" trigger="input" dropdown-width="200px" truncate>
            <option value="long">${LONG}</option><option value="short">Short</option>
          </pds-combobox>
        </div>
        <div style="height: 2000px"></div>
      `);
      await page.waitForChanges();
      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowDown');
      await waitForTooltip(page, LONG);

      await page.evaluate(() => window.scrollBy(0, 60));
      // Left where it was, the tooltip would sit 60px off the option the page moved.
      await page.waitForFunction(() => {
        const option = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('[data-option-index="0"]');
        const tooltip = document.querySelector('.pds-truncation-tooltip--visible');
        if (!option || !tooltip) return false;
        const box = option.getBoundingClientRect();
        const place = tooltip.getBoundingClientRect();
        return window.scrollY === 60 && place.top < box.bottom && place.bottom > box.top;
      }, { timeout: 3000 });
    });

    it('keeps the tooltip level with an option the keys moved focus onto when the list scrolls', async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="many" label="Category" mode="select-only" trigger="button"
            trigger-width="200px" dropdown-width="200px" max-height="160px" value="30" truncate>
            ${Array.from({ length: 40 }, (_, i) => `<option value="${i}">${LONG} ${i}</option>`).join('')}
          </pds-combobox>
        </div>
      `);
      await page.waitForChanges();
      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowDown');
      // The trigger's own cut label shows the same text, so wait for the option's tooltip beside the list.
      await page.waitForFunction(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const list = root.querySelector('.pds-combobox__listbox');
        const tooltip = document.querySelector('.pds-truncation-tooltip--visible');
        return root.activeElement?.getAttribute('data-option-index') === '30' && !!list && !!tooltip &&
          tooltip.getBoundingClientRect().left >= list.getBoundingClientRect().right;
      }, { timeout: 3000 });

      // Focus on the option mustn't hold the tooltip where the option was before the list scrolled.
      await page.evaluate(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const list = root.querySelector<HTMLElement>('.pds-combobox__listbox')!;
        list.scrollTop -= root.querySelector('[data-option-index="30"]')!.getBoundingClientRect().height * 2;
      });
      await page.waitForFunction(() => {
        const root = document.querySelector('pds-combobox')!.shadowRoot!;
        const option = root.querySelector('[data-option-index="30"]');
        const tooltip = document.querySelector('.pds-truncation-tooltip--visible');
        if (!option || !tooltip || root.activeElement !== option) return false;
        const box = option.getBoundingClientRect();
        const place = tooltip.getBoundingClientRect();
        return place.top < box.bottom && place.bottom > box.top;
      }, { timeout: 3000 });
    });

    it.each([
      ['in the field', 'trigger="button"'],
      ['in the body', 'trigger="button" dropdown-mount="body"'],
      ['with panel search', 'trigger="button" panel-search'],
    ])('shows the cut label of the option the keyboard highlights %s, and moves with the highlight', async (_where, attributes) => {
      const page = await setUp(`${attributes} truncate`, { value: '' });
      await page.keyboard.press('Tab');
      // Opens on the first option, then moves to the second.
      await page.keyboard.press('ArrowDown');
      await waitForTooltip(page, LONG);
      await page.keyboard.press('ArrowDown');
      await waitForTooltip(page, `${LONG} with an icon`);
      // The third fits, so no tooltip.
      await page.keyboard.press('ArrowDown');
      await waitForTooltip(page, null);
      expect(await page.evaluate(() => document.querySelectorAll('.pds-truncation-tooltip').length)).toBe(0);
    });

    it("closes the keyboard's tooltip when the list closes", async () => {
      const page = await setUp('trigger="button" truncate', { value: '' });
      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowDown');
      await waitForTooltip(page, LONG);

      await page.keyboard.press('Escape');
      await waitForTooltip(page, null);
    });

    it('has no axe violations with the keyboard tooltip showing', async () => {
      const page = await setUp('trigger="button" truncate', { value: '' });
      await page.keyboard.press('Tab');
      await page.keyboard.press('ArrowDown');
      await waitForTooltip(page, LONG);

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('names the options and the trigger by their full labels', async () => {
      const page = await setUp('trigger="button" truncate', { open: true });

      const tree = await page.accessibility.snapshot();
      const find = (node, role) => [node.role === role ? node : null, ...(node.children ?? []).flatMap(child => find(child, role))].filter(Boolean);

      expect(find(tree, 'option').map(option => option.name)).toEqual([LONG, `${LONG} with an icon`, 'Event']);
      const [combobox] = find(tree, 'combobox');
      expect(combobox.name).toBe('Category');
      expect(combobox.value).toBe(LONG);
    });

    it('has no axe violations with truncated labels open', async () => {
      const page = await setUp('trigger="button" truncate', { open: true });

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });

  describe('option badges', () => {
    const setUp = async (value = '', badge: Record<string, string> = { label: 'New', sentiment: 'accent', icon: 'star' }) => {
      const page = await newE2EPage();
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="badges" label="Category" trigger="button" mode="select-only"
            dropdown-width="300px" value="${value}"></pds-combobox>
        </div>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown }, options) => {
          el.options = options;
        },
        [
          { id: 'broadcast', text: 'Broadcast' },
          { id: 'new-thing', text: 'Example new thing', badge },
          { id: 'long', text: 'Averyveryverylongcategorynamewithoutanyspaces', badge: { label: 'New' } },
          { id: 'off', text: 'Unavailable', badge: { label: 'New' }, disabled: true },
        ],
      );
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      return page;
    };

    // A row's box, and its text, badge and check edges, by the row's position.
    const layout = (page: Awaited<ReturnType<typeof newE2EPage>>, position: number) =>
      page.evaluate(index => {
        const rows = Array.from(document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]')) as HTMLElement[];
        const row = rows[index];
        const rowBox = row.getBoundingClientRect();
        const chip = row.querySelector('.pds-combobox__option-badge') as HTMLElement;
        const badge = chip.getBoundingClientRect();
        const text = row.querySelector('.pds-combobox__option-label')!.getBoundingClientRect();
        const check = row.querySelector('.pds-combobox__option-check')?.getBoundingClientRect() ?? null;
        return {
          rowHeight: rowBox.height,
          rowWidth: rowBox.width,
          plainRowHeight: rows[0].getBoundingClientRect().height,
          rowEnd: rowBox.right,
          contentEnd: rowBox.right - parseFloat(getComputedStyle(row).paddingInlineEnd),
          textEnd: text.right,
          badgeStart: badge.left,
          badgeEnd: badge.right,
          badgePaddingStart: getComputedStyle(chip).paddingInlineStart,
          badgeOpacity: getComputedStyle(chip).opacity,
          checkStart: check?.left ?? null,
          checkEnd: check?.right ?? null,
        };
      }, position);

    it('puts the badge at the end of the row, without growing it', async () => {
      const box = await layout(await setUp(), 1);

      expect(Math.abs(box.badgeEnd - box.contentEnd)).toBeLessThan(1);
      expect(box.rowHeight).toBe(box.plainRowHeight);
    });

    it('keeps the selected check after the badge, at its usual distance', async () => {
      const box = await layout(await setUp('new-thing'), 1);

      expect(Math.round(box.checkStart! - box.badgeEnd)).toBe(12);
      expect(Math.abs(box.checkEnd! - box.contentEnd)).toBeLessThan(1);
    });

    it('keeps a gap between long text and the badge, inside the row', async () => {
      const box = await layout(await setUp(), 2);

      expect(box.badgeStart - box.textEnd).toBeGreaterThanOrEqual(8);
      expect(box.badgeEnd).toBeLessThanOrEqual(box.rowEnd);
    });

    // The chip's own padding draws its border; a brand chip's is the 1px gradient ring.
    it("leaves the chip's own padding alone", async () => {
      const box = await layout(await setUp('', { label: 'New', sentiment: 'brand' }), 1);

      expect(box.badgePaddingStart).toBe('1px');
    });

    it("mutes a disabled option's badge", async () => {
      const box = await layout(await setUp(), 3);

      expect(box.badgeOpacity).toBe('0.5');
    });

    // The docs promise "Responsive emails, New"; the chip's icon must add nothing to the name.
    it("names an option by its text, then its badge's label", async () => {
      const page = await setUp();

      const tree = await page.accessibility.snapshot();
      const findNames = (node) => [node.role === 'option' ? node.name : null, ...(node.children ?? []).flatMap(findNames)].filter(Boolean);

      expect(findNames(tree)).toContain('Example new thing, New');
    });

    it('truncates a long badge label at half the row, keeping the text readable', async () => {
      const box = await layout(
        await setUp('', { label: 'Recientemente añadido a la colección de plantillas', sentiment: 'accent' }),
        1,
      );

      expect(box.badgeEnd - box.badgeStart).toBeLessThanOrEqual(box.rowWidth / 2 + 0.5);
      expect(box.badgeStart - box.textEnd).toBeGreaterThanOrEqual(8);
    });

    // Flyout and drill-in rows are treeitems; a clipped badge there must not add a tab stop either.
    it('gives a truncated badge in a drill-in group no tab stop of its own', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="tree-badges" label="Category" trigger="button" mode="select-only"
          group-display="drill-in" dropdown-width="300px"></pds-combobox>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown }, options) => {
          el.options = options;
        },
        [{ id: 'long', text: 'Example', group: 'Tag', badge: { label: 'Recientemente añadido a la colección de plantillas' } }],
      );
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
      await page.waitForChanges();

      const badge = await page.evaluate(() => {
        const chip = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__option-badge')!;
        const label = chip.shadowRoot!.querySelector('.pds-chip__label-text') as HTMLElement;
        return {
          row: chip.closest('.pds-combobox__option')!.getAttribute('role'),
          clipped: label.scrollWidth > label.clientWidth,
          tabindex: label.getAttribute('tabindex'),
        };
      });

      expect(badge).toEqual({ row: 'treeitem', clipped: true, tabindex: null });
    });

    it('has no axe violations with a badge open', async () => {
      const page = await setUp();

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });

  describe('group badges', () => {
    const premium = { label: 'Premium', sentiment: 'brand', icon: 'premium' };

    const setUp = async (groupDisplay: string) => {
      const page = await newE2EPage();
      await page.setContent(`
        <div style="padding: 40px;">
          <pds-combobox component-id="group-badges" label="Action" trigger="button" mode="select-only"
            placeholder="Choose an action" group-display="${groupDisplay}" dropdown-width="300px"></pds-combobox>
        </div>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown }, options) => {
          el.options = options;
        },
        [
          { id: 'email', text: 'Send an email', group: 'Email' },
          { id: 'fb-dm', text: 'Send a Facebook message', group: 'Facebook', groupBadge: premium, disabled: true },
          { id: 'ig-dm', text: 'Send an Instagram message', group: 'Instagram', groupBadge: premium, disabled: true },
        ],
      );
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();
      return page;
    };

    // A group row's box, and its label, badge and chevron edges, beside the unbadged first row.
    const rowLayout = (page: Awaited<ReturnType<typeof newE2EPage>>, position: number) =>
      page.evaluate(index => {
        const triggers = Array.from(
          document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('.pds-combobox__group-row > .pds-combobox__group-row-trigger'),
        ) as HTMLElement[];
        const trigger = triggers[index];
        const box = trigger.getBoundingClientRect();
        const chip = trigger.querySelector('.pds-combobox__group-badge') as HTMLElement;
        const badge = chip.getBoundingClientRect();
        const label = trigger.querySelector('.pds-combobox__group-row-label')!.getBoundingClientRect();
        const caret = trigger.querySelector('.pds-combobox__group-row-caret')!.getBoundingClientRect();
        const plainCaret = triggers[0].querySelector('.pds-combobox__group-row-caret')!.getBoundingClientRect();
        return {
          rowHeight: box.height,
          plainRowHeight: triggers[0].getBoundingClientRect().height,
          labelEnd: label.right,
          badgeStart: badge.left,
          badgeEnd: badge.right,
          caretStart: caret.left,
          caretEnd: caret.right,
          plainCaretEnd: plainCaret.right,
          badgeOpacity: getComputedStyle(chip).opacity,
        };
      }, position);

    for (const display of ['drill-in', 'flyout']) {
      it(`puts a ${display} group row's badge at the end, before the chevron, without growing the row`, async () => {
        const box = await rowLayout(await setUp(display), 1);

        expect(box.badgeStart - box.labelEnd).toBeGreaterThanOrEqual(8);
        expect(Math.round(box.caretStart - box.badgeEnd)).toBe(8);
        // The chevron stays where an unbadged row has it.
        expect(Math.abs(box.caretEnd - box.plainCaretEnd)).toBeLessThan(1);
        expect(box.rowHeight).toBe(box.plainRowHeight);
      });

      it(`mutes a disabled ${display} group's badge`, async () => {
        const box = await rowLayout(await setUp(display), 1);

        expect(box.badgeOpacity).toBe('0.5');
      });

      it(`names a ${display} group row by its label, then its badge's label, with no axe violations`, async () => {
        const page = await setUp(display);

        const tree = await page.accessibility.snapshot();
        const findNames = node => [node.role === 'treeitem' ? node.name : null, ...(node.children ?? []).flatMap(findNames)].filter(Boolean);
        expect(findNames(tree)).toEqual(expect.arrayContaining(['Email', 'Facebook, Premium', 'Instagram, Premium']));

        const violations = await runAxe(page);
        expect(formatViolations(violations)).toBe('');
      });
    }

    for (const display of ['drill-in', 'flyout']) {
      // Measures the text itself, not its span: a word that can't wrap overflows the span.
      it(`wraps a long one-word ${display} group label before the badge`, async () => {
        const page = await newE2EPage();
        await page.setContent(`
          <pds-combobox component-id="long-row" label="Action" trigger="button" mode="select-only"
            placeholder="Choose an action" group-display="${display}" dropdown-width="240px"></pds-combobox>
        `);
        await page.$eval(
          'pds-combobox',
          (el: HTMLElement & { options?: unknown }, options) => {
            el.options = options;
          },
          [{ id: 'x', text: 'Send it', group: 'Supercalifragilisticexpialidocious', groupBadge: premium }],
        );
        await page.waitForChanges();
        await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
        await page.waitForChanges();

        const box = await page.evaluate(() => {
          const trigger = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__group-row-trigger')!;
          const label = trigger.querySelector('.pds-combobox__group-row-label')!;
          const range = document.createRange();
          range.selectNodeContents(label);
          const rects = Array.from(range.getClientRects());
          return {
            lines: new Set(rects.map(rect => Math.round(rect.top))).size,
            textEnd: Math.max(...rects.map(rect => rect.right)),
            badgeStart: trigger.querySelector('.pds-combobox__group-badge')!.getBoundingClientRect().left,
          };
        });

        expect(box.lines).toBeGreaterThan(1);
        expect(box.textEnd).toBeLessThanOrEqual(box.badgeStart);
      });
    }

    it("leaves the badge off a drilled-in group's row back", async () => {
      const page = await setUp('drill-in');
      const rows = await page.findAll('pds-combobox >>> .pds-combobox__group-row-trigger');
      await rows[1].click();
      await page.waitForChanges();

      const back = await page.find('pds-combobox >>> .pds-combobox__group-back');
      expect(back).not.toBeNull();
      expect(await page.find('pds-combobox >>> .pds-combobox__group-back .pds-combobox__group-badge')).toBeNull();
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it("puts an inline group's badge at the end of its caption, without growing it", async () => {
      const page = await setUp('inline');

      const box = await page.evaluate(() => {
        const labels = Array.from(document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('.pds-combobox__group-label')) as HTMLElement[];
        const label = labels[1];
        const chip = label.querySelector('.pds-combobox__group-badge') as HTMLElement;
        const text = label.querySelector('.pds-combobox__group-label-text')!.getBoundingClientRect();
        const rect = label.getBoundingClientRect();
        return {
          height: rect.height,
          plainHeight: labels[0].getBoundingClientRect().height,
          contentEnd: rect.right - parseFloat(getComputedStyle(label).paddingInlineEnd),
          textEnd: text.right,
          badgeStart: chip.getBoundingClientRect().left,
          badgeEnd: chip.getBoundingClientRect().right,
          badgeTransform: getComputedStyle(chip).textTransform,
          badgeOpacity: getComputedStyle(chip).opacity,
        };
      });

      expect(Math.abs(box.badgeEnd - box.contentEnd)).toBeLessThan(1);
      expect(box.badgeStart - box.textEnd).toBeGreaterThanOrEqual(8);
      expect(box.height).toBe(box.plainHeight);
      expect(box.badgeTransform).toBe('none');
      expect(box.badgeOpacity).toBe('0.5');
    });

    // The caption is hidden from assistive tech, and the group's name carries the badge; a clipped
    // badge there must not add a tab stop, or an aria-hidden one. Hover still shows its full label.
    it("gives a truncated inline group badge no tab stop, a tooltip on hover, and no axe violations", async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-combobox component-id="inline-long-badge" label="Action" trigger="button" mode="select-only"
          placeholder="Choose an action" dropdown-width="300px"></pds-combobox>
      `);
      await page.$eval(
        'pds-combobox',
        (el: HTMLElement & { options?: unknown }, options) => {
          el.options = options;
        },
        [{ id: 'fb-dm', text: 'Send a Facebook message', group: 'Facebook', groupBadge: { label: 'Disponible con el plan Premium y superiores' } }],
      );
      await page.waitForChanges();
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await page.waitForChanges();

      const badge = await page.evaluate(() => {
        const chip = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__group-badge')!;
        const label = chip.shadowRoot!.querySelector('.pds-chip__label-text') as HTMLElement;
        label.focus();
        return { clipped: label.scrollWidth > label.clientWidth, focused: chip.shadowRoot!.activeElement === label };
      });

      expect(badge).toEqual({ clipped: true, focused: false });

      await (await page.find('pds-combobox >>> .pds-combobox__group-badge')).hover();
      await page.waitForChanges();
      const tooltip = await page.evaluate(() => document.querySelector('.pds-truncation-tooltip--visible')?.textContent ?? null);
      expect(tooltip).toBe('Disponible con el plan Premium y superiores');

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('names an inline group by its label, then its badge, with no axe violations', async () => {
      const page = await setUp('inline');

      const names = await page.evaluate(() =>
        Array.from(document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="group"]')).map(group => group.getAttribute('aria-label')),
      );
      expect(names).toEqual(['Email', 'Facebook, Premium', 'Instagram, Premium']);
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });
});

describe('pds-combobox in a disabled fieldset', () => {
  it('is disabled while the fieldset is, and comes back when it is enabled', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <fieldset disabled>
          <pds-combobox component-id="in-fieldset" name="choice" label="Choice" trigger="button" mode="select-only">
            <option value="a">A</option>
          </pds-combobox>
        </fieldset>
      </form>
    `);
    await page.waitForChanges();
    const state = () =>
      page.evaluate(() => {
        const host = document.querySelector('pds-combobox') as HTMLElement & { disabled: boolean };
        const trigger = host.shadowRoot!.querySelector('.pds-combobox__button-trigger')!;
        return { disabled: host.disabled, expanded: trigger.getAttribute('aria-expanded') };
      });

    expect((await state()).disabled).toBe(true);
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();
    expect(await state()).toEqual({ disabled: true, expanded: 'false' });

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');

    await page.evaluate(() => document.querySelector('fieldset')!.removeAttribute('disabled'));
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();
    expect(await state()).toEqual({ disabled: false, expanded: 'true' });
  });
});

describe('pds-combobox chip trigger visibility', () => {
  const chipCombobox = '<pds-combobox component-id="status" label="Status" trigger="chip"><option value="open">Open</option></pds-combobox>';

  const setContainerVisibility = (page: E2EPage, visibility: string) =>
    page.$eval(
      '#container',
      (container: HTMLElement, value) => {
        container.style.visibility = value;
        const host = container.querySelector('pds-combobox');
        const trigger = host.shadowRoot.querySelector<HTMLElement>('.pds-combobox__chip-trigger');
        trigger.focus();
        return { visibility: getComputedStyle(trigger).visibility, focused: host.shadowRoot.activeElement === trigger };
      },
      visibility,
    );

  it('takes focus as soon as a hidden container around it is shown', async () => {
    const page = await newE2EPage();
    await page.setContent(`<div id="container" style="visibility: hidden">${chipCombobox}</div>`);

    expect(await setContainerVisibility(page, 'visible')).toEqual({ visibility: 'visible', focused: true });
  });

  it('hides along with its container, leaving nothing to focus', async () => {
    const page = await newE2EPage();
    await page.setContent(`<div id="container">${chipCombobox}</div>`);

    expect(await setContainerVisibility(page, 'hidden')).toEqual({ visibility: 'hidden', focused: false });
  });
});

describe('pds-combobox selection on first paint', () => {
  /**
   * Builds a combobox with `value` and slotted options, as a form re-rendered after a pick does,
   * and returns what its field shows at its very first render: read in a mutation observer
   * callback, which runs before any later render (and before `slotchange`).
   */
  const firstPaint = (page: Awaited<ReturnType<typeof newE2EPage>>, attributes: Record<string, string>, options: string) =>
    page.evaluate(
      async (attrs, optionsHtml) => {
        await customElements.whenDefined('pds-combobox');
        const el = document.createElement('pds-combobox');
        Object.entries(attrs).forEach(([name, value]) => el.setAttribute(name, value));
        el.innerHTML = optionsHtml;
        const root = el.shadowRoot!;
        const snapshot = new Promise<{ text: string; placeholder: boolean; inputValue: string | null; chips: number; icon: string | null; layoutRendered: boolean }>((resolve, reject) => {
          const observer = new MutationObserver(() => {
            const trigger = root.querySelector('.pds-combobox__button-trigger, .pds-combobox__chip-trigger, .pds-combobox__input');
            if (!trigger) return;
            observer.disconnect();
            clearTimeout(timeout);
            resolve({
              text: trigger.textContent?.trim() ?? '',
              placeholder: !!root.querySelector('.pds-combobox__button-trigger-label--placeholder'),
              inputValue: trigger instanceof HTMLInputElement ? trigger.value : null,
              chips: trigger.querySelectorAll('pds-chip').length,
              icon: (trigger.querySelector('pds-icon.pds-combobox__button-trigger-icon') as HTMLElement & { name?: string } | null)?.name ?? null,
              layoutRendered: !!trigger.querySelector('.pds-combobox__button-trigger-layout-wrapper'),
            });
          });
          const timeout = setTimeout(() => {
            observer.disconnect();
            reject(new Error('The combobox never rendered a trigger'));
          }, 5000);
          observer.observe(root, { childList: true, subtree: true, characterData: true });
        });
        document.body.appendChild(el);
        return snapshot;
      },
      attributes,
      options,
    );

  const categories = `
    <option value="tags">Tags</option>
    <option value="automation">Automation</option>
  `;

  it('shows the selected option in a button trigger, not the placeholder', async () => {
    const page = await newE2EPage();
    await page.setContent('<main></main>');

    const shown = await firstPaint(page, { 'component-id': 'first-paint-button', label: 'Category', placeholder: 'Select a category', trigger: 'button', mode: 'select-only', value: 'automation' }, categories);

    expect(shown).toMatchObject({ text: 'Automation', placeholder: false });
  });

  it('shows the selected option in a chip trigger', async () => {
    const page = await newE2EPage();
    await page.setContent('<main></main>');

    const shown = await firstPaint(page, { 'component-id': 'first-paint-chip', label: 'Status', trigger: 'chip', mode: 'select-only', value: 'published' }, `
      <option value="draft">Draft</option>
      <option value="published">Published</option>
    `);

    expect(shown.text).toBe('Published');
  });

  it('shows the first option of a chip trigger without a value', async () => {
    const page = await newE2EPage();
    await page.setContent('<main></main>');

    const shown = await firstPaint(page, { 'component-id': 'first-paint-chip-default', label: 'Status', trigger: 'chip', mode: 'select-only' }, `
      <option value="draft">Draft</option>
      <option value="published">Published</option>
    `);

    expect(shown.text).toBe('Draft');
  });

  it('shows the selected option in an input trigger', async () => {
    const page = await newE2EPage();
    await page.setContent('<main></main>');

    const shown = await firstPaint(page, { 'component-id': 'first-paint-input', label: 'Category', placeholder: 'Select a category', value: 'automation' }, categories);

    expect(shown.inputValue).toBe('Automation');
  });

  it("shows a selected layout option's content", async () => {
    const page = await newE2EPage();
    await page.setContent('<main></main>');

    const shown = await firstPaint(
      page,
      { 'component-id': 'first-paint-layout', label: 'Category', placeholder: 'Select a category', trigger: 'button', mode: 'select-only', 'custom-option-layouts': '', value: 'automation' },
      `<option value="tags" label="Tags" data-layout><span>Tags</span></option>
       <option value="automation" label="Automation" data-layout><span>Automation</span></option>`,
    );

    // Text alone can't tell a rendered layout from the plain-label fallback here, since the
    // layout's own text is the same as the label -- the wrapper actually rendering is the proof.
    expect(shown).toMatchObject({ text: 'Automation', placeholder: false, layoutRendered: true });
  });

  it("shows a badged option's icon and label, and leaves its badge to the list", async () => {
    const page = await newE2EPage();
    await page.setContent('<main></main>');

    const shown = await firstPaint(
      page,
      { 'component-id': 'first-paint-badge', label: 'Category', placeholder: 'Select a category', trigger: 'button', mode: 'select-only', value: 'automation' },
      `<option value="tags" data-icon="hashtag">Tags</option>
       <option value="automation" data-icon="automations" data-badge="New" data-badge-sentiment="accent">Automation</option>`,
    );

    expect(shown).toEqual({ text: 'Automation', placeholder: false, inputValue: null, chips: 0, icon: 'automations', layoutRendered: false });
  });
});

describe('pds-combobox selected field and option badges', () => {
  const setUp = async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-combobox component-id="badged-categories" label="Category" trigger="button" trigger-shape="input" mode="select-only"
        group-display="drill-in" panel-search value="automation">
        <option value="tags" data-icon="hashtag" data-search-text="Tags has any tag">Tags</option>
        <option value="automation" data-icon="automations" data-badge="New" data-badge-sentiment="accent"
          data-search-text="Automation started finished">Automation</option>
      </pds-combobox>
    `);
    await page.waitForChanges();
    return page;
  };

  it('keeps the badge on the list row and out of the filled field', async () => {
    const page = await setUp();
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();

    const shown = await page.evaluate(() => {
      const root = document.querySelector('pds-combobox')!.shadowRoot!;
      const trigger = root.querySelector('.pds-combobox__button-trigger')!;
      const row = Array.from(root.querySelectorAll('.pds-combobox__option')).find(option => option.textContent?.startsWith('Automation'))!;
      return {
        field: trigger.textContent?.trim(),
        fieldChips: trigger.querySelectorAll('pds-chip').length,
        rowBadge: row.querySelector('pds-chip.pds-combobox__option-badge')?.textContent,
      };
    });

    expect(shown).toEqual({ field: 'Automation', fieldChips: 0, rowBadge: 'New' });
  });

  it("finds an option by its data-search-text, without a custom layout", async () => {
    const page = await setUp();
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();

    const search = await page.find('pds-combobox >>> .pds-combobox__panel-search input');
    await search.type('finished');
    await page.waitForChanges();

    const rows = await page.evaluate(() =>
      Array.from(document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('.pds-combobox__option')).map(option => option.querySelector('.pds-combobox__option-label')?.textContent?.trim()),
    );
    expect(rows).toEqual(['Automation']);
  });

  it('has no axe violations', async () => {
    const page = await setUp();
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-combobox dropdown width', () => {
  const OPTIONS = '<option value="cat">Cat</option><option value="dog">Dog</option>';
  const GROUPS = '<optgroup label="Pets"><option value="cat">Cat</option></optgroup><optgroup label="Farm"><option value="cow">Cow</option></optgroup>';

  const listboxWidth = async (attrs: string, options = OPTIONS, trigger = 'pds-combobox >>> input') => {
    const page = await newE2EPage();
    await page.setContent(`<pds-combobox component-id="width" label="Animal" ${attrs}>${options}</pds-combobox>`);
    await page.waitForChanges();

    await (await page.find(trigger)).click();
    await page.waitForChanges();

    return page.evaluate(() => {
      const roots = [
        document.querySelector('pds-combobox')!.shadowRoot,
        document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot,
      ];
      const listbox = roots.map((root) => root?.querySelector('.pds-combobox__listbox')).find(Boolean)!;
      return listbox.getBoundingClientRect().width;
    });
  };

  it('renders the listbox at its default width, padding included', async () => {
    expect(Math.round(await listboxWidth(''))).toBe(252);
  });

  it('renders the listbox at dropdown-width, padding included', async () => {
    expect(Math.round(await listboxWidth('dropdown-width="300px"'))).toBe(300);
  });

  // The widths each panel had as content-box, which added its own padding to 236px.
  it('renders a grouped panel, with its smaller padding, at its earlier default width', async () => {
    expect(Math.round(await listboxWidth('group-display="drill-in"', GROUPS))).toBe(244);
  });

  // Drilling into a group zeroes the listbox's own padding (the back header carries its own),
  // so the panel should narrow to the padding-less width, matching panel-search.
  it('narrows to the padding-less width once drilled into a group', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-combobox component-id="width" label="Animal" group-display="drill-in">${GROUPS}</pds-combobox>`);
    await page.waitForChanges();

    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
    await page.waitForChanges();

    const width = await page.evaluate(() => {
      const roots = [
        document.querySelector('pds-combobox')!.shadowRoot,
        document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot,
      ];
      const listbox = roots.map((root) => root?.querySelector('.pds-combobox__listbox')).find(Boolean)!;
      return listbox.getBoundingClientRect().width;
    });

    expect(Math.round(width)).toBe(236);
  });

  // With panel-search, the drilled-in options list sits inside the panel-search wrapper rather
  // than being the outer listbox itself, but it still carries `--grouped`. The fixed padding-less
  // width above must not reach it, or a custom dropdown-width would stop filling the panel once
  // drilled in.
  it('keeps a custom dropdown-width once drilled into a group, with panel-search', async () => {
    const page = await newE2EPage();
    await page.setContent(
      `<pds-combobox component-id="width" label="Animal" trigger="button" mode="select-only" panel-search dropdown-width="300px" group-display="drill-in">${GROUPS}</pds-combobox>`,
    );
    await page.waitForChanges();

    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> .pds-combobox__group-row-trigger')).click();
    await page.waitForChanges();

    // The wrapper itself (queried by the other tests here) always keeps the custom width: it's
    // set inline, which outranks any class rule regardless of this bug. The drilled-in options
    // list inside it is the one a stray width rule can narrow, so that's what this measures.
    const width = await page.evaluate(() => {
      const roots = [
        document.querySelector('pds-combobox')!.shadowRoot,
        document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot,
      ];
      const options = roots.map((root) => root?.querySelector('.pds-combobox__listbox-options')).find(Boolean)!;
      return options.getBoundingClientRect().width;
    });

    expect(Math.round(width)).toBe(300);
  });

  it('renders a panel with a search, which has no padding of its own, at its earlier default width', async () => {
    const width = await listboxWidth(
      'trigger="button" mode="select-only" panel-search',
      OPTIONS,
      'pds-combobox >>> .pds-combobox__button-trigger',
    );
    expect(Math.round(width)).toBe(236);
  });

  it('renders a grouped panel at dropdown-width too', async () => {
    expect(Math.round(await listboxWidth('group-display="drill-in" dropdown-width="300px"', GROUPS))).toBe(300);
  });
});

describe('pds-combobox value fade', () => {
  const setUp = async (value = '') => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-combobox component-id="fade" label="Action" trigger="button" mode="select-only" ${value ? `value="${value}"` : ''}>
        <option value="tags" data-icon="hashtag">Tags</option>
        <option value="automation" data-icon="automations">Automation</option>
      </pds-combobox>
    `);
    await page.waitForChanges();
    return page;
  };

  // Whether the field's value fades in: its class, and an animation running on it.
  const fades = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
    page.evaluate(() => {
      const label = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__button-trigger-label')!;
      return label.classList.contains('pds-combobox__button-trigger-label--value-in') || label.getAnimations().length > 0;
    });

  it('paints a value it loads with at rest', async () => {
    const page = await setUp('tags');
    expect(await fades(page)).toBe(false);
  });

  it('fades in a pick from the placeholder', async () => {
    const page = await setUp();
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> [role="option"]')).click();
    await page.waitForChanges();
    expect(await fades(page)).toBe(true);
  });
});

// A dropdown mounted in the body, with fixed positioning, closes once its trigger scrolls out of
// view rather than float away from it -- matching pds-dropdown-menu. One mounted in the field
// scrolls along with its trigger, so it stays open.
describe('pds-combobox when its trigger scrolls out of view', () => {
  const isOpen = (page: E2EPage) =>
    page.evaluate(
      () =>
        !!document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox') ||
        !!document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__listbox'),
    );

  const isOpenAnywhere = (page: E2EPage) =>
    page.evaluate(() => !!document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__listbox'));

  // The IntersectionObserver fires asynchronously once the scroll settles.
  const settle = (page: E2EPage) =>
    page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50)))));

  // A close is waited for, rather than settled, so a slow run doesn't fail it.
  const closed = (page: E2EPage) =>
    page.waitForFunction(
      () =>
        !document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__listbox') &&
        !document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__listbox'),
    );

  const triggerAttr = (page: E2EPage, name: string) =>
    page.evaluate(
      attr => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__button-trigger')!.getAttribute(attr),
      name,
    );

  // The trigger is given a width, as it otherwise stretches the whole scrolled width and its
  // centre, where a click lands, is out of view. Its inset keeps the panel clear of the window's
  // edge, where the panel stops following it.
  const scroller = (mount: string) => `
    <div id="scroller" style="width: 300px; overflow: auto;">
      <div style="width: 1500px; padding: 8px 8px 8px 100px;">
        <pds-combobox component-id="actions" label="Action" trigger="button" mode="select-only"${mount}>
          <option value="a">A</option>
          <option value="b">B</option>
        </pds-combobox>
      </div>
    </div>
  `;

  const openCombobox = async (content: string) => {
    const page = await newE2EPage();
    await page.setContent(content);
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();
    await settle(page);
    expect(await isOpen(page)).toBe(true);
    return page;
  };

  it('stays open while its trigger is still in view', async () => {
    const page = await openCombobox(scroller(' dropdown-mount="body"'));

    await page.$eval('#scroller', el => {
      el.scrollLeft = 40;
    });
    await settle(page);

    expect(await isOpen(page)).toBe(true);
  });

  it('closes once the trigger scrolls out of its scrolling container, mounted in the body', async () => {
    const page = await openCombobox(scroller(' dropdown-mount="body"'));

    await page.$eval('#scroller', el => {
      el.scrollLeft = 800;
    });
    await closed(page);
    // The body portal is torn down in a timeout that can run before the trigger re-renders.
    await page.waitForChanges();

    expect(await isOpen(page)).toBe(false);
    expect(await triggerAttr(page, 'aria-expanded')).toBe('false');
  });

  // A list mounted in the field scrolls along with its trigger, so it can't float away from it.
  it('stays open when the trigger scrolls out of its scrolling container, mounted in the field', async () => {
    const page = await openCombobox(scroller(''));

    await page.$eval('#scroller', el => {
      el.scrollLeft = 800;
    });
    await settle(page);

    expect(await isOpen(page)).toBe(true);
    expect(await triggerAttr(page, 'aria-expanded')).toBe('true');
  });

  it('closes once the window scrolls the trigger out of view', async () => {
    const page = await openCombobox(`
      <div style="height: 3000px; padding: 8px;">
        <pds-combobox component-id="actions" label="Action" trigger="button" mode="select-only" dropdown-mount="body">
          <option value="a">A</option>
          <option value="b">B</option>
        </pds-combobox>
      </div>
    `);

    await page.evaluate(() => window.scrollTo(0, 2000));
    await closed(page);

    expect(await isOpen(page)).toBe(false);
  });

  // A row action combobox in a table that scrolls sideways, whose scroll container is in the
  // table's shadow root.
  it("closes once the trigger scrolls out of a responsive pds-table's scroll container", async () => {
    const page = await openCombobox(`
      <div style="width: 300px;">
        <pds-table responsive="true">
          <pds-table-head>
            <pds-table-head-cell>Actions</pds-table-head-cell>
            <pds-table-head-cell><div style="width: 1500px;">Wide column</div></pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>
                <pds-combobox component-id="actions" label="Action" trigger="button" mode="select-only" dropdown-mount="body">
                  <option value="a">A</option>
                  <option value="b">B</option>
                </pds-combobox>
              </pds-table-cell>
              <pds-table-cell>Wide cell</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);

    const scrolled = await page.$eval('pds-table', el => {
      const container = el.shadowRoot!.querySelector('.pds-table-responsive-container') as HTMLElement;
      container.scrollLeft = 1000;
      return container.scrollLeft;
    });
    expect(scrolled).toBeGreaterThan(500);
    await closed(page);

    expect(await isOpen(page)).toBe(false);
  });

  it('does not move focus or scroll the container back when it closes from a scroll-out', async () => {
    const page = await openCombobox(scroller(' dropdown-mount="body"'));
    await page.evaluate(() => {
      (document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__button-trigger') as HTMLElement).focus();
    });

    await page.$eval('#scroller', el => {
      el.scrollLeft = 800;
    });
    await closed(page);

    expect(await isOpen(page)).toBe(false);
    expect(await page.$eval('#scroller', el => el.scrollLeft)).toBe(800);
  });

  // Unlike a click or Tab, scrolling doesn't blur anything: a portaled panel-search field, which
  // opening focuses, can still hold focus when the scroll-out close unmounts it. Left alone, that
  // would drop focus to <body>.
  it('returns focus to the trigger when a portaled panel-search field is unmounted by a scroll-out close', async () => {
    const page = await newE2EPage();
    await page.setContent(scroller(' dropdown-mount="body" panel-search'));
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();
    await settle(page);
    expect(await isOpen(page)).toBe(true);
    expect(
      await page.evaluate(() => document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.activeElement?.className ?? ''),
    ).toContain('pds-combobox__panel-search-input');

    await page.$eval('#scroller', el => {
      el.scrollLeft = 800;
    });
    await closed(page);
    // The portal and the trigger's aria-expanded both come from isOpen, but the body-portal
    // teardown is deferred (a setTimeout(0) inside isOpenChanged), so aria-expanded can lag the
    // listbox's removal by a tick in this configuration; wait for it rather than a fixed delay.
    await page.waitForFunction(
      () =>
        document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__button-trigger')!.getAttribute('aria-expanded') ===
        'false',
    );

    expect(await isOpen(page)).toBe(false);
    expect(await triggerAttr(page, 'aria-expanded')).toBe('false');
    expect(
      await page.evaluate(() => document.querySelector('pds-combobox')!.shadowRoot!.activeElement?.className ?? ''),
    ).toContain('pds-combobox__button-trigger');
    // preventScroll: true is the point -- focusing the trigger must not yank the container back
    // and undo the very scroll that closed the dropdown.
    expect(await page.$eval('#scroller', el => el.scrollLeft)).toBe(800);
  });

  // Waits for the trigger to be scrolled back into its scrolling container.
  const triggerInView = (page: E2EPage) =>
    page.waitForFunction(() => {
      const scroller = document.querySelector('#scroller')!.getBoundingClientRect();
      const trigger = document
        .querySelector('pds-combobox')!
        .shadowRoot!.querySelector('.pds-combobox__button-trigger')!
        .getBoundingClientRect();
      return trigger.left >= scroller.left && trigger.right <= scroller.right;
    });

  it('scrolls the trigger into view when opened with the trigger out of view, then closes again once it scrolls back out', async () => {
    const page = await newE2EPage();
    await page.setContent(scroller(' dropdown-mount="body"'));
    await page.waitForChanges();
    await page.$eval('#scroller', el => {
      el.scrollLeft = 800;
    });
    await page.evaluate(() => {
      (document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__button-trigger') as HTMLElement).click();
    });
    await page.waitForChanges();
    await triggerInView(page);
    await settle(page);

    expect(await isOpen(page)).toBe(true);

    await page.$eval('#scroller', el => {
      el.scrollLeft = 800;
    });
    await closed(page);

    expect(await isOpen(page)).toBe(false);
  });

  // Overscroll chained to the page could scroll the trigger out and close the list mid-scroll.
  it('contains scroll chaining on a body-mounted list, so overscrolling it does not scroll the page', async () => {
    const page = await openCombobox(scroller(' dropdown-mount="body"'));

    const overscroll = await page.evaluate(() => {
      const listbox = document.querySelector('.pds-combobox-dropdown-portal')!.shadowRoot!.querySelector('.pds-combobox__listbox')!;
      return getComputedStyle(listbox).overscrollBehaviorBlock;
    });
    expect(overscroll).toBe('contain');
  });

  // document.activeElement stops at the outermost shadow host, so inside another component's shadow
  // root it would read as focus having left, and snap typed text back to the selected label.
  it("keeps a trigger='input' user's typed text when closed from inside another component's shadow root", async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div id="scroller" style="width: 300px; overflow: auto;">
        <div style="width: 1500px; padding: 8px 8px 8px 100px;"><x-wrapper></x-wrapper></div>
      </div>
    `);
    await page.evaluate(() => {
      customElements.define(
        'x-wrapper',
        class extends HTMLElement {
          connectedCallback() {
            this.attachShadow({ mode: 'open' }).innerHTML = `
              <pds-combobox component-id="fruit" label="Fruit" dropdown-mount="body" value="a" style="width: 100px;">
                <option value="a">Apple</option>
                <option value="b">Banana</option>
              </pds-combobox>`;
          }
        },
      );
    });
    await page.waitForChanges();

    const input = () =>
      page.evaluateHandle(
        () => document.querySelector('x-wrapper')!.shadowRoot!.querySelector('pds-combobox')!.shadowRoot!.querySelector('input')!,
      );
    await page.waitForFunction(
      () => document.querySelector('x-wrapper')?.shadowRoot?.querySelector('pds-combobox')?.shadowRoot?.querySelector('input')?.value === 'Apple',
    );
    await (await input()).asElement()!.click({ clickCount: 3 });
    await page.keyboard.type('Ban');
    await page.waitForChanges();
    await settle(page);
    expect(await isOpenAnywhere(page)).toBe(true);

    await page.$eval('#scroller', el => {
      el.scrollLeft = 800;
    });
    await page.waitForFunction(() => !document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__listbox'));
    await page.waitForChanges();

    expect(await (await input()).evaluate((el: HTMLInputElement) => el.value)).toBe('Ban');
  });
});

describe('pds-combobox with async-url and the input trigger', () => {
  const people = [
    { id: 'ada', text: 'Ada Lovelace', email: 'ada@example.com' },
    { id: 'grace', text: 'Grace Hopper', email: 'grace@example.com' },
    { id: 'katherine', text: 'Katherine Johnson', email: 'katherine@example.com' },
  ];

  const setUp = async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-combobox component-id="people" label="Person" async-url="/api/people"></pds-combobox>`);
    await page.waitForChanges();

    // Stencil's own handler continues every request, and two handlers can't both settle one, so it
    // gives way to one that answers the endpoint and passes everything else through.
    const searches: string[] = [];
    page.removeAllListeners('request');
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname !== '/api/people') {
        void request.continue();
        return;
      }
      searches.push(url.search);
      void request.respond({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ results: people, totalCount: people.length }),
      });
    });

    return { page, searches, input: await page.find('pds-combobox >>> input') };
  };

  type Key = Parameters<E2EPage['keyboard']['press']>[0];

  const pressOn = async (page: E2EPage, input: E2EElement, key: Key, modifier?: Key) => {
    await input.focus();
    if (modifier) await page.keyboard.down(modifier);
    await page.keyboard.press(key);
    if (modifier) await page.keyboard.up(modifier);
  };

  const opens: [string, (page: E2EPage, input: E2EElement) => Promise<void>][] = [
    ['a click', (_page, input) => input.click()],
    ['ArrowDown', (page, input) => pressOn(page, input, 'ArrowDown')],
    ['ArrowUp', (page, input) => pressOn(page, input, 'ArrowUp')],
    ['Alt+ArrowDown', (page, input) => pressOn(page, input, 'ArrowDown', 'Alt')],
    ['open()', async page => (await page.find('pds-combobox')).callMethod('open')],
  ];

  const waitForOptions = async (page: E2EPage) => {
    await page.waitForFunction(
      count => document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]').length === count,
      {},
      people.length,
    );
    await page.waitForChanges();
  };

  /** The input's active descendant, and whether an element with that id is rendered. */
  const activeDescendant = (page: E2EPage) =>
    page.evaluate(() => {
      const root = document.querySelector('pds-combobox')!.shadowRoot!;
      const id = root.querySelector('input')!.getAttribute('aria-activedescendant');
      const el = id === null ? null : root.getElementById(id);
      return { id, rendered: el !== null, text: el?.textContent?.trim() ?? null };
    });

  it.each(opens)('fetches the first page once and lists it when %s opens the empty list', async (_how, open) => {
    const { page, searches, input } = await setUp();

    await open(page, input);
    await waitForOptions(page);

    expect(searches).toEqual(['?search=&page=1']);
    expect(await activeDescendant(page)).toEqual({ id: null, rendered: false, text: null });

    await page.keyboard.press('ArrowDown');
    await page.waitForChanges();

    expect(await activeDescendant(page)).toEqual({ id: 'people-option-0', rendered: true, text: 'Ada Lovelace' });
  });

  it('reopens a loaded list from the keyboard without fetching again', async () => {
    const { page, searches, input } = await setUp();
    await input.click();
    await waitForOptions(page);
    await page.keyboard.press('Escape');
    await page.waitForChanges();

    await page.keyboard.press('ArrowDown');
    await waitForOptions(page);

    expect(searches).toEqual(['?search=&page=1']);
    expect(await activeDescendant(page)).toEqual({ id: 'people-option-0', rendered: true, text: 'Ada Lovelace' });
  });

  it('has no axe violations once the list opened from the keyboard has loaded', async () => {
    const { page, input } = await setUp();

    await pressOn(page, input, 'ArrowDown');
    await waitForOptions(page);

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('emits the picked result, with the fields the response gave it, as the item in pdsComboboxChange', async () => {
    const { page, input } = await setUp();
    const changes = await page.spyOnEvent('pdsComboboxChange');

    await input.click();
    await waitForOptions(page);
    await (await page.find('pds-combobox >>> [data-option-index="1"]')).click();
    await page.waitForChanges();

    expect(changes).toHaveReceivedEventDetail({ value: 'grace', item: people[1] });
    expect(formatViolations(await runAxe(page))).toBe('');
  });
});

describe('pds-combobox form reset', () => {
  const EMPTY = { value: '', shown: '', submitted: [''], valid: true };

  const setUp = async (attributes = '') => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <pds-combobox component-id="animal" label="Animal" name="animal" ${attributes}>
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
      </form>
    `);
    await page.waitForChanges();
    const changes = await page.spyOnEvent('pdsComboboxChange');
    return { page, changes };
  };

  const state = (page: E2EPage) =>
    page.$eval('pds-combobox', (el: HTMLPdsComboboxElement) => {
      const form = el.closest('form')!;
      return {
        value: el.value,
        shown: el.shadowRoot!.querySelector('input')!.value,
        submitted: new FormData(form).getAll('animal'),
        valid: form.checkValidity(),
      };
    });

  const pickDog = async (page: E2EPage) => {
    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> [data-option-index="1"]')).click();
    await page.waitForChanges();
  };

  const reset = async (page: E2EPage) => {
    await page.$eval('form', (form: HTMLFormElement) => form.reset());
    await page.waitForChanges();
  };

  it('empties the field after a pick, without emitting pdsComboboxChange', async () => {
    const { page, changes } = await setUp();
    expect(await state(page)).toEqual(EMPTY);

    await pickDog(page);
    expect(await state(page)).toEqual({ value: 'dog', shown: 'Dog', submitted: ['dog'], valid: true });
    expect(changes).toHaveReceivedEventTimes(1);

    await reset(page);
    expect(await state(page)).toEqual(EMPTY);
    expect(changes).toHaveReceivedEventTimes(1);
  });

  it('empties a value it started with, rather than restoring it', async () => {
    const { page, changes } = await setUp('value="cat"');
    expect(await state(page)).toEqual({ value: 'cat', shown: 'Cat', submitted: ['cat'], valid: true });

    await reset(page);
    expect(await state(page)).toEqual(EMPTY);
    expect(changes).toHaveReceivedEventTimes(0);
  });

  it("fires the form's reset event while it still holds the old value", async () => {
    const { page } = await setUp('value="cat"');

    const valueAtReset = await page.$eval('form', (form: HTMLFormElement) => {
      let seen = '';
      form.addEventListener('reset', () => (seen = form.querySelector('pds-combobox')!.value), { once: true });
      form.reset();
      return seen;
    });
    await page.waitForChanges();

    expect(valueAtReset).toBe('cat');
    expect((await state(page)).value).toBe('');
  });

  it('empties text typed without a pick', async () => {
    const { page } = await setUp();
    await (await page.find('pds-combobox >>> input')).type('do');
    await page.waitForChanges();

    await reset(page);
    expect(await state(page)).toEqual(EMPTY);
  });

  it('stays empty when reset after clear()', async () => {
    const { page, changes } = await setUp();
    await pickDog(page);
    await page.$eval('pds-combobox', (el: HTMLPdsComboboxElement) => el.clear());
    await page.waitForChanges();
    expect(changes).toHaveReceivedEventTimes(2);

    await reset(page);
    expect(await state(page)).toEqual(EMPTY);
    expect(changes).toHaveReceivedEventTimes(2);
  });

  it('leaves a field that was never picked from as it was', async () => {
    const { page, changes } = await setUp();

    await reset(page);
    expect(await state(page)).toEqual(EMPTY);
    expect(changes).toHaveReceivedEventTimes(0);
  });

  it('closes an open panel and gives focus back to the trigger', async () => {
    const { page } = await setUp('trigger="button" panel-search placeholder="Pick an animal" value="cat"');
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.activeElement?.tagName === 'INPUT');

    await reset(page);
    await page.waitForFunction(() =>
      document.querySelector('pds-combobox')!.shadowRoot!.activeElement?.classList.contains('pds-combobox__button-trigger'),
    );

    const after = await page.$eval('pds-combobox', (el: HTMLPdsComboboxElement) => {
      const root = el.shadowRoot!;
      return {
        value: el.value,
        submitted: new FormData(el.closest('form')!).getAll('animal'),
        listbox: !!root.querySelector('.pds-combobox__listbox'),
        expanded: root.querySelector('.pds-combobox__button-trigger')!.getAttribute('aria-expanded'),
        placeholder: !!root.querySelector('.pds-combobox__button-trigger-label--placeholder'),
      };
    });
    expect(after).toEqual({ value: '', submitted: [''], listbox: false, expanded: 'false', placeholder: true });
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it('leaves focus where it is when it was outside the open panel', async () => {
    const { page } = await setUp('trigger="button" panel-search value="cat"');
    await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<button type="button" id="outside">Outside</button>'));
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.activeElement?.tagName === 'INPUT');

    await page.evaluate(() => {
      document.getElementById('outside')!.focus();
      document.querySelector('form')!.reset();
    });
    await page.waitForChanges();
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(await page.evaluate(() => document.activeElement?.id)).toBe('outside');
  });

  it('closes a body-mounted panel and gives focus back to the trigger', async () => {
    const { page } = await setUp('trigger="button" panel-search dropdown-mount="body" value="cat"');
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForFunction(
      () => document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.activeElement?.tagName === 'INPUT',
    );

    await reset(page);
    await page.waitForFunction(
      () =>
        document.querySelector('pds-combobox')!.shadowRoot!.activeElement?.classList.contains('pds-combobox__button-trigger') &&
        !document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__listbox'),
    );
    expect((await page.$eval('pds-combobox', (el: HTMLPdsComboboxElement) => el.value))).toBe('');
  });

  it('sends an empty search after a reset that follows a search', async () => {
    const { page } = await setUp();
    const searchEvents = await page.spyOnEvent('pdsComboboxSearch');
    const typed = searchEvents.next();
    await (await page.find('pds-combobox >>> input')).type('do');
    expect((await typed).value.detail).toEqual({ query: 'do' });

    const cleared = searchEvents.next();
    await reset(page);
    expect((await cleared).value.detail).toEqual({ query: '' });
  });

  it('replaces a search still waiting on its debounce with an empty one', async () => {
    const { page } = await setUp();
    const searchEvents = await page.spyOnEvent('pdsComboboxSearch');
    const first = searchEvents.next();
    await (await page.find('pds-combobox >>> input')).type('do');
    await reset(page);

    expect((await first).value.detail).toEqual({ query: '' });
    await new Promise(resolve => setTimeout(resolve, 400));
    expect(searchEvents.length).toBe(1);
  });

  it('sends no search on a reset when nothing was searched', async () => {
    const { page } = await setUp('value="cat"');
    const searchEvents = await page.spyOnEvent('pdsComboboxSearch');

    await reset(page);
    await new Promise(resolve => setTimeout(resolve, 400));
    expect(searchEvents).not.toHaveReceivedEvent();
  });

  const people = [
    { id: 'ada', text: 'Ada Lovelace' },
    { id: 'grace', text: 'Grace Hopper' },
    { id: 'katherine', text: 'Katherine Johnson' },
  ];

  const withPeople = async (attributes: string) => {
    const page = await newE2EPage();
    await page.setContent(
      `<form><pds-combobox component-id="people" label="Person" name="person" async-url="/api/people" ${attributes}></pds-combobox></form>`,
    );
    await page.waitForChanges();

    const searches: string[] = [];
    let failures = 0;
    page.removeAllListeners('request');
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname !== '/api/people') {
        void request.continue();
        return;
      }
      const search = url.searchParams.get('search') ?? '';
      searches.push(search);
      if (failures > 0) {
        failures--;
        void request.respond({ status: 500, contentType: 'application/json', body: '{}' });
        return;
      }
      const results = people.filter(person => person.text.toLowerCase().includes(search.toLowerCase()));
      void request.respond({ status: 200, contentType: 'application/json', body: JSON.stringify({ results, totalCount: results.length }) });
    });
    const failNextSearch = () => {
      failures++;
    };
    return { page, searches, failNextSearch };
  };

  const optionCount = (page: E2EPage, count: number) =>
    page.waitForFunction(
      expected => document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]').length === expected,
      {},
      count,
    );

  it('reopens an async-url field on the unsearched list after a reset', async () => {
    const { page, searches } = await withPeople('debounce="0"');
    const input = await page.find('pds-combobox >>> input');
    await input.click();
    await optionCount(page, 3);
    await input.type('gr');
    await optionCount(page, 1);
    await page.keyboard.press('Escape');
    await page.waitForChanges();

    await reset(page);
    await input.click();
    await optionCount(page, 3);

    expect(searches[searches.length - 1]).toBe('');
    expect((await state(page)).value).toBe('');
  });

  it('loads the unsearched list on the next open when the reload after a reset fails', async () => {
    const { page, searches, failNextSearch } = await withPeople('debounce="0"');
    const input = await page.find('pds-combobox >>> input');
    await input.click();
    await optionCount(page, 3);
    await input.type('gr');
    await optionCount(page, 1);
    await page.keyboard.press('Escape');
    await page.waitForChanges();

    const before = searches.length;
    failNextSearch();
    await reset(page);
    await page.waitForFunction(() => !document.querySelector('pds-combobox')!.loading);
    await page.waitForChanges();
    expect(searches.slice(before)).toEqual(['']);

    await input.click();
    await optionCount(page, 3);
    expect(searches.slice(before)).toEqual(['', '']);
  });

  it('tells search listeners the panel search is empty again after a reset', async () => {
    const { page } = await withPeople('trigger="button" panel-search');
    const searchEvents = await page.spyOnEvent('pdsComboboxSearch');
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.activeElement?.tagName === 'INPUT');
    await optionCount(page, 3);
    const typed = searchEvents.next();
    await page.keyboard.type('gr');
    expect((await typed).value.detail).toEqual({ query: 'gr' });

    const cleared = searchEvents.next();
    await reset(page);

    expect((await cleared).value.detail).toEqual({ query: '' });
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await optionCount(page, 3);
  });

  it('has no axe violations after a reset', async () => {
    const { page } = await setUp('value="cat"');
    await reset(page);

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-combobox required', () => {
  const DEFAULT_MESSAGE = 'Please select an option.';
  const MISSING = { valueMissing: true, message: DEFAULT_MESSAGE, formValid: false };
  const VALID = { valueMissing: false, message: '', formValid: true };
  type WithInternals = HTMLPdsComboboxElement & { testInternals?: ElementInternals };

  // A form-associated element's validity lives on its ElementInternals, which the host doesn't expose.
  const exposeInternals = (page: E2EPage) =>
    page.evaluateOnNewDocument(() => {
      const attach = HTMLElement.prototype.attachInternals;
      HTMLElement.prototype.attachInternals = function (this: WithInternals) {
        const internals = attach.call(this);
        this.testInternals = internals;
        return internals;
      };
    });

  const setUp = async (attributes = 'required', options = '<option value="cat">Cat</option><option value="dog">Dog</option>') => {
    const page = await newE2EPage();
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    // The test build fetches named icons, such as the input trigger's, from a path it doesn't serve.
    page.on('console', message => {
      const missingIcon = message.text().startsWith('Failed to load resource') && (message.location().url ?? '').endsWith('.svg');
      if (message.type() === 'error' && !missingIcon) errors.push(message.text());
    });
    await exposeInternals(page);
    await page.setContent(`
      <form>
        <pds-combobox component-id="animal" label="Animal" name="animal" ${attributes}>${options}</pds-combobox>
        <button type="submit">Save</button>
      </form>
    `);
    await page.waitForFunction(() => document.querySelector('pds-combobox')?.classList.contains('hydrated'));
    await page.waitForChanges();
    return { page, errors };
  };

  const state = (page: E2EPage) =>
    page.$eval('pds-combobox', (el: WithInternals) => ({
      valueMissing: el.testInternals!.validity.valueMissing,
      message: el.testInternals!.validationMessage,
      formValid: el.closest('form')!.checkValidity(),
    }));

  const update = async (page: E2EPage, change: (el: HTMLPdsComboboxElement) => unknown) => {
    await page.$eval('pds-combobox', change);
    await page.waitForChanges();
  };

  const pickDog = async (page: E2EPage) => {
    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> [data-option-index="1"]')).click();
    await page.waitForChanges();
  };

  const reportValidity = (page: E2EPage, triggerSelector: string) =>
    page.$eval(
      'pds-combobox',
      (el: HTMLPdsComboboxElement, selector: string) => {
        const valid = el.closest('form')!.reportValidity();
        const trigger = el.shadowRoot!.querySelector(selector);
        return { valid, focused: trigger !== null && el.shadowRoot!.activeElement === trigger };
      },
      triggerSelector,
    );

  it('is missing with the default message while nothing is selected, with no errors or axe violations', async () => {
    const { page, errors } = await setUp();

    expect(await state(page)).toEqual(MISSING);
    expect(errors).toEqual([]);
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it('blocks submission until an option is picked', async () => {
    const { page } = await setUp();
    await page.evaluate(() => {
      const log: string[] = [];
      (window as unknown as { log: string[] }).log = log;
      const form = document.querySelector('form')!;
      form.addEventListener('submit', event => {
        event.preventDefault();
        log.push(`submit:${new FormData(form).get('animal')}`);
      });
      document.querySelector('pds-combobox')!.addEventListener('invalid', () => log.push('invalid'));
    });
    const log = () => page.evaluate(() => (window as unknown as { log: string[] }).log);

    await page.click('button[type="submit"]');
    await page.waitForChanges();
    expect(await log()).toEqual(['invalid']);

    await pickDog(page);
    await page.click('button[type="submit"]');
    await page.waitForChanges();
    expect(await log()).toEqual(['invalid', 'submit:dog']);
  });

  it('is valid once an option is picked, and missing again after clear()', async () => {
    const { page } = await setUp();

    await pickDog(page);
    expect(await state(page)).toEqual(VALID);

    await update(page, el => el.clear());
    expect(await state(page)).toEqual(MISSING);
  });

  it('counts typed text only once an option is picked', async () => {
    const { page } = await setUp();
    const input = await page.find('pds-combobox >>> input');

    await input.type('do');
    await page.waitForChanges();
    expect(await state(page)).toEqual(MISSING);

    // "do" leaves Dog as the only option listed.
    await (await page.find('pds-combobox >>> [data-option-index="0"]')).click();
    await page.waitForChanges();
    expect(await state(page)).toEqual(VALID);

    await input.type('xyz');
    await page.waitForChanges();
    expect(await state(page)).toEqual(VALID);
  });

  it('is missing when the option picked has an empty value', async () => {
    const { page } = await setUp('required', '<option value="">None</option><option value="dog">Dog</option>');

    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> [data-option-index="0"]')).click();
    await page.waitForChanges();
    expect(await page.$eval('pds-combobox', (el: HTMLPdsComboboxElement) => el.shadowRoot!.querySelector('input')!.value)).toBe('None');
    expect(await state(page)).toEqual(MISSING);
  });

  it('is valid with a value it starts with', async () => {
    const { page } = await setUp('required value="dog"');

    expect(await state(page)).toEqual(VALID);
  });

  it('is valid with a value whose async-url options have not loaded, and missing without one', async () => {
    const withValue = await setUp('required async-url="/api/animals" value="ada"', '');
    expect(await state(withValue.page)).toEqual(VALID);

    const withoutValue = await setUp('required async-url="/api/animals"', '');
    expect(await state(withoutValue.page)).toEqual(MISSING);
  });

  it('reports required-message, and its new text when it changes', async () => {
    const { page } = await setUp('required required-message="Choisissez un animal."');
    expect(await state(page)).toEqual({ ...MISSING, message: 'Choisissez un animal.' });

    await update(page, el => {
      el.requiredMessage = 'Choisissez une option.';
    });
    expect(await state(page)).toEqual({ ...MISSING, message: 'Choisissez une option.' });
  });

  it('falls back to the default, without throwing, for an empty or null required-message', async () => {
    const { page, errors } = await setUp('required required-message=""');
    expect(await state(page)).toEqual(MISSING);

    await update(page, el => {
      el.requiredMessage = 'Choose one.';
    });
    await update(page, el => {
      (el as HTMLElement & { requiredMessage: string | null }).requiredMessage = null;
    });
    expect(await state(page)).toEqual(MISSING);
    expect(errors).toEqual([]);
  });

  it('updates when required is turned off and back on', async () => {
    const { page } = await setUp();

    await update(page, el => {
      el.required = false;
    });
    expect(await state(page)).toEqual(VALID);

    await update(page, el => {
      el.required = true;
    });
    expect(await state(page)).toEqual(MISSING);
  });

  it('is valid while the disabled attribute is set, and missing again once it is removed', async () => {
    const { page } = await setUp('required disabled');
    expect(await state(page)).toEqual(VALID);

    await update(page, el => el.removeAttribute('disabled'));
    expect(await state(page)).toEqual(MISSING);
  });

  it('is valid while the disabled property is true, and missing again once it is false', async () => {
    const { page } = await setUp();

    await update(page, el => {
      el.disabled = true;
    });
    expect(await state(page)).toEqual(VALID);

    await update(page, el => {
      el.disabled = false;
    });
    expect(await state(page)).toEqual(MISSING);
  });

  it('is valid in a disabled fieldset, and missing again once the fieldset is enabled', async () => {
    const { page } = await setUp();
    await page.evaluate(() => {
      const fieldset = document.createElement('fieldset');
      const combobox = document.querySelector('pds-combobox')!;
      combobox.before(fieldset);
      fieldset.append(combobox);
      fieldset.disabled = true;
    });
    await page.waitForChanges();
    expect(await state(page)).toEqual(VALID);

    await page.evaluate(() => {
      document.querySelector('fieldset')!.disabled = false;
    });
    await page.waitForChanges();
    expect(await state(page)).toEqual(MISSING);
  });

  it('is missing after a form reset, even when it started with a value', async () => {
    const { page } = await setUp('required value="dog"');
    expect(await state(page)).toEqual(VALID);

    await page.$eval('form', (form: HTMLFormElement) => form.reset());
    await page.waitForChanges();
    expect(await state(page)).toEqual(MISSING);
  });

  it.each([
    ['input', '', 'input'],
    ['button', 'trigger="button" mode="select-only"', '.pds-combobox__button-trigger'],
    ['button with panel-search', 'trigger="button" mode="select-only" panel-search', '.pds-combobox__button-trigger'],
    ['chip', 'trigger="chip" mode="select-only"', '.pds-combobox__chip-trigger'],
  ])('reportValidity() focuses the %s trigger without opening it', async (_, attributes, selector) => {
    const { page } = await setUp(`required ${attributes}`);
    // A chip trigger selects its first option on load.
    await update(page, el => el.clear());

    const report = await reportValidity(page, selector);
    await page.waitForChanges();

    expect(report).toEqual({ valid: false, focused: true });
    expect(await page.$eval('pds-combobox', (el, triggerSelector: string) =>
      el.shadowRoot!.querySelector(triggerSelector)!.getAttribute('aria-expanded'), selector)).toBe('false');
  });

  it.each([
    ['input', true, '', 'input'],
    ['button', true, 'trigger="button" mode="select-only"', '.pds-combobox__button-trigger'],
    ['chip', true, 'trigger="chip" mode="select-only"', '.pds-combobox__chip-trigger'],
    ['button with panel-search', undefined, 'trigger="button" mode="select-only" panel-search', '.pds-combobox__button-trigger'],
    ['chip with panel-search', undefined, 'trigger="chip" mode="select-only" panel-search', '.pds-combobox__chip-trigger'],
  ])('exposes required on the %s trigger as %p, with no axe violations', async (_, required, attributes, selector) => {
    const { page } = await setUp(`required ${attributes}`);
    const trigger = await page.evaluateHandle(
      (triggerSelector: string) => document.querySelector('pds-combobox')!.shadowRoot!.querySelector(triggerSelector) as HTMLElement,
      selector,
    );

    expect((await page.accessibility.snapshot({ root: trigger, interestingOnly: false }))?.required).toBe(required);
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it('moves its anchor to the new trigger when trigger changes after load', async () => {
    const { page } = await setUp();

    await update(page, el => {
      el.mode = 'select-only';
      el.trigger = 'button';
    });

    expect(await reportValidity(page, '.pds-combobox__button-trigger')).toEqual({ valid: false, focused: true });
  });

  it('is valid and submits an empty value without required', async () => {
    const { page } = await setUp('');

    expect(await state(page)).toEqual(VALID);
    expect(await page.$eval('form', (form: HTMLFormElement) => new FormData(form).get('animal'))).toBe('');
  });
});

describe('pds-combobox Tab out of the open list', () => {
  // The innermost id on the focus path into shadow roots; a trigger's id is its component-id.
  const focusedId = (page: E2EPage) =>
    page.evaluate(() => {
      let el = document.activeElement;
      let id = el?.id;
      while (el?.shadowRoot?.activeElement) {
        el = el.shadowRoot.activeElement;
        id = el.id || id;
      }
      return id || el?.localName;
    });

  const settle = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

  // Pauses between keys as a person does, so the closed list has re-rendered before the next one.
  const pressTabs = async (page: E2EPage, keys: Array<'Tab' | 'Shift+Tab'>) => {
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

  const isListOpen = (page: E2EPage) =>
    page.evaluate(
      () => !!(document.querySelector('.pds-combobox-dropdown-portal') ?? document.querySelector('pds-combobox'))?.shadowRoot?.querySelector('[role="listbox"]'),
    );

  // A short pause once the options show, before the next key.
  const waitForList = async (page: E2EPage) => {
    await page.waitForFunction(
      () => !!(document.querySelector('.pds-combobox-dropdown-portal') ?? document.querySelector('pds-combobox'))?.shadowRoot?.querySelector('[role="option"]'),
    );
    await settle(100);
  };

  const axeViolations = async (page: E2EPage) => formatViolations(await runAxe(page));

  const combobox = (attributes = '', count = 3) => `
    <pds-combobox component-id="animal" label="Animal" ${attributes}>
      ${Array.from({ length: count }, (_, i) => ['Cat', 'Dog', 'Bird'][i] ?? `Animal ${i + 1}`)
        .map(label => `<option value="${label}">${label}</option>`)
        .join('')}
    </pds-combobox>
  `;

  const between = (field: string) => `
    <button type="button" id="before">Before</button>
    ${field}
    <button type="button" id="after">After</button>
  `;

  const load = async (html: string, inModal = false) => {
    const page = await newE2EPage();
    await page.setContent(inModal ? `<pds-modal component-id="modal"><div slot="header">Animals</div><div>${html}</div></pds-modal>` : html);
    await page.waitForFunction(() => document.querySelector('pds-combobox')?.classList.contains('hydrated'));
    if (inModal) {
      await (await page.find('pds-modal')).callMethod('showModal');
      await page.waitForChanges();
    }
    return page;
  };

  const tabIn = async (page: E2EPage) => {
    await page.focus('#before');
    await page.keyboard.press('Tab');
    await page.waitForFunction(() => document.querySelector('pds-combobox')?.shadowRoot?.activeElement?.id === 'animal');
  };

  const setUp = async (attributes = '', count = 3) => {
    const page = await load(between(combobox(attributes, count)));
    await tabIn(page);
    return page;
  };

  const openWithArrowDown = async (page: E2EPage) => {
    await page.keyboard.press('ArrowDown');
    await waitForList(page);
  };

  describe('on the page', () => {
    const openings = {
      'a click': async (page: E2EPage) => {
        await (await page.find('pds-combobox >>> input')).click();
        await waitForList(page);
      },
      ArrowDown: openWithArrowDown,
    };

    for (const [opening, open] of Object.entries(openings)) {
      it(`closes the list opened by ${opening} on Tab and moves on to the next control`, async () => {
        const page = await setUp();
        await open(page);

        expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
        expect(await isListOpen(page)).toBe(false);
        expect(await axeViolations(page)).toBe('');
      });
    }

    it('closes the list on Shift+Tab and moves back to the previous control', async () => {
      const page = await setUp();
      await openWithArrowDown(page);

      expect(await pressTabs(page, ['Shift+Tab'])).toEqual(['before']);
      expect(await isListOpen(page)).toBe(false);
    });

    it('moves on to the next control from a list long enough to scroll, which has no axe violations', async () => {
      const page = await setUp('max-height="160px"', 40);
      await openWithArrowDown(page);
      expect(
        await page.evaluate(() => {
          const list = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('[role="listbox"]')!;
          return list.scrollHeight > list.clientHeight;
        }),
      ).toBe(true);
      expect(await axeViolations(page)).toBe('');

      expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
      expect(await isListOpen(page)).toBe(false);
    });

    it('moves on to the next control from a list mounted on the body', async () => {
      const page = await setUp('dropdown-mount="body" max-height="160px"', 40);
      await openWithArrowDown(page);

      expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
      expect(await isListOpen(page)).toBe(false);
    });

    it('moves on to the next control past a link in a custom layout option', async () => {
      const page = await load(`
        <button type="button" id="before">Before</button>
        <pds-combobox component-id="animal" label="Animal" custom-option-layouts>
          <option value="cat" data-layout><span>Cat</span> <a href="#cats">About cats</a></option>
          <option value="dog">Dog</option>
        </pds-combobox>
        <button type="button" id="after">After</button>
      `);
      await tabIn(page);
      await openWithArrowDown(page);

      expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
      expect(await isListOpen(page)).toBe(false);
    });

    it('moves on to the next control from a drilled-in group long enough to scroll', async () => {
      const options = Array.from({ length: 30 }, (_, i) => `<option value="${i}">Animal ${i}</option>`).join('');
      const page = await setUp('group-display="drill-in" max-height="200px"');
      await page.$eval('pds-combobox', (el, html) => (el.innerHTML = html), `<optgroup label="Mammals">${options}</optgroup><optgroup label="Birds"><option value="owl">Owl</option></optgroup>`);
      await page.waitForChanges();
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction(() => !!document.querySelector('pds-combobox')?.shadowRoot?.querySelector('[role="tree"]'));
      await page.keyboard.press('ArrowRight');
      await page.waitForFunction(() => !!document.querySelector('pds-combobox')?.shadowRoot?.querySelector('.pds-combobox__drill-in-options [role="treeitem"]'));
      await settle(600);
      expect(
        await page.evaluate(() => {
          const list = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__drill-in-options')!;
          return list.scrollHeight > list.clientHeight;
        }),
      ).toBe(true);

      expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
    });

    it('moves on from a typed search with no option highlighted', async () => {
      const page = await setUp();
      await page.keyboard.type('d');
      await waitForList(page);

      expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
      expect(await isListOpen(page)).toBe(false);
    });

    it('tabs through as before while the list is closed', async () => {
      const page = await setUp();

      expect(await pressTabs(page, ['Tab', 'Shift+Tab'])).toEqual(['after', 'animal']);
      expect(await isListOpen(page)).toBe(false);
    });
  });

  describe('in a pds-popover', () => {
    const popover = (last: boolean, attributes = '') => `
      <pds-popover component-id="filters">
        <button type="button" slot="trigger" id="trigger">Filters</button>
        <div>
          <button type="button" id="before">Before</button>
          ${combobox(attributes)}
          ${last ? '' : '<button type="button" id="after">After</button>'}
        </div>
      </pds-popover>
      <button type="button" id="next">Next</button>
    `;

    for (const [where, inModal] of [
      ['on the page', false],
      ['inside a pds-modal', true],
    ] as const) {
      describe(where, () => {
        const setUpInPanel = async (last = false, attributes = '') => {
          const page = await load(popover(last, attributes), inModal);
          await page.focus('#trigger');
          await page.keyboard.press('Enter');
          await page.waitForFunction(() => document.getElementById('filters-portal')?.style.display === 'block');
          await tabIn(page);
          await openWithArrowDown(page);
          return page;
        };

        it('closes the list on Tab and moves on to the next control in the panel', async () => {
          const page = await setUpInPanel();

          expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
          expect(await isListOpen(page)).toBe(false);
          expect(await axeViolations(page)).toBe('');
        });

        it.each([
          ['the input trigger', '', 'animal'],
          ['an option the keyboard focused', 'trigger="button"', 'animal-option-0'],
        ])('leaves the panel on Tab from %s when the combobox is its last control', async (_from, attributes, focused) => {
          const page = await setUpInPanel(true, attributes);
          expect(await focusedId(page)).toBe(focused);

          expect(await pressTabs(page, ['Tab'])).toEqual(['next']);
          expect(await isListOpen(page)).toBe(false);
        });

        it('closes the list on Shift+Tab and moves back to the previous control in the panel', async () => {
          const page = await setUpInPanel();

          expect(await pressTabs(page, ['Shift+Tab'])).toEqual(['before']);
          expect(await isListOpen(page)).toBe(false);
        });
      });
    }
  });

  describe('in a pds-modal', () => {
    const setUpInModal = async (html: string) => {
      const page = await load(html, true);
      await tabIn(page);
      await openWithArrowDown(page);
      return page;
    };

    it('closes the list on Tab and moves on to the next control', async () => {
      const page = await setUpInModal(between(combobox()));

      expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
      expect(await isListOpen(page)).toBe(false);
      expect(await axeViolations(page)).toBe('');
    });

    it('closes the list on Shift+Tab and moves back to the previous control', async () => {
      const page = await setUpInModal(between(combobox()));

      expect(await pressTabs(page, ['Shift+Tab'])).toEqual(['before']);
      expect(await isListOpen(page)).toBe(false);
    });

    it.each([
      ['the input trigger', '', 'animal'],
      ['an option the keyboard focused', 'trigger="button"', 'animal-option-0'],
    ])('wraps to the first control on Tab from %s when the combobox is the last one', async (_from, attributes, focused) => {
      const page = await setUpInModal(`<button type="button" id="before">Before</button>${combobox(attributes)}`);
      expect(await focusedId(page)).toBe(focused);

      expect(await pressTabs(page, ['Tab'])).toEqual(['before']);
      expect(await isListOpen(page)).toBe(false);
    });
  });

  describe('with the button trigger', () => {
    const openFromKeyboard = async (page: E2EPage) => {
      await page.keyboard.press('Enter');
      await waitForList(page);
      await page.keyboard.press('ArrowDown');
      await page.waitForFunction(() => document.querySelector('pds-combobox')?.shadowRoot?.activeElement?.id === 'animal-option-1');
    };

    const openWithClick = async (page: E2EPage) => {
      await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
      await waitForList(page);
    };

    it('moves on from the focused option when the keyboard opened the list, which has no axe violations', async () => {
      const page = await setUp('trigger="button"');
      await openFromKeyboard(page);
      expect(await axeViolations(page)).toBe('');

      expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
      expect(await isListOpen(page)).toBe(false);
    });

    it('moves back to the trigger on Shift+Tab from the focused option', async () => {
      const page = await setUp('trigger="button"');
      await openFromKeyboard(page);

      expect(await pressTabs(page, ['Shift+Tab', 'Shift+Tab'])).toEqual(['animal', 'before']);
      expect(await isListOpen(page)).toBe(false);
    });

    it('moves on from the trigger when focus went back to it from an option', async () => {
      const page = await setUp('trigger="button"');
      await openFromKeyboard(page);
      await (await page.find('pds-combobox >>> .pds-combobox__label')).click();
      await page.waitForFunction(() => document.querySelector('pds-combobox')?.shadowRoot?.activeElement?.id === 'animal');
      expect(await isListOpen(page)).toBe(true);

      expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
      expect(await isListOpen(page)).toBe(false);
    });

    it('closes the list on Tab from the trigger when a click opened it, and moves on', async () => {
      const page = await setUp('trigger="button"');
      await openWithClick(page);

      expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
      expect(await isListOpen(page)).toBe(false);
      expect(await axeViolations(page)).toBe('');
    });

    it('closes the list on Shift+Tab from the trigger when a click opened it, and moves back', async () => {
      const page = await setUp('trigger="button"');
      await openWithClick(page);

      expect(await pressTabs(page, ['Shift+Tab'])).toEqual(['before']);
      expect(await isListOpen(page)).toBe(false);
    });

    it('lands on the trigger on Shift+Tab from panel search, then moves back', async () => {
      const page = await setUp('trigger="button" panel-search');
      await page.keyboard.press('Enter');
      await waitForList(page);

      expect(await pressTabs(page, ['Shift+Tab', 'Shift+Tab'])).toEqual(['animal', 'before']);
      expect(await isListOpen(page)).toBe(false);
    });
  });

  describe('with the chip trigger', () => {
    it('closes the list on Tab from the trigger when a click opened it, and moves on', async () => {
      const page = await setUp('trigger="chip"');
      await (await page.find('pds-combobox >>> .pds-combobox__chip-trigger')).click();
      await waitForList(page);

      expect(await pressTabs(page, ['Tab'])).toEqual(['after']);
      expect(await isListOpen(page)).toBe(false);
    });

    it('lands on the trigger on Tab from panel search, then moves on', async () => {
      const page = await setUp('trigger="chip" panel-search');
      await page.keyboard.press('Enter');
      await waitForList(page);

      expect(await pressTabs(page, ['Tab', 'Tab'])).toEqual(['animal', 'after']);
      expect(await isListOpen(page)).toBe(false);
    });
  });
});

describe('pds-combobox chip trigger fallback colors', () => {
  const SENTIMENTS = ['neutral', 'accent', 'success', 'warning', 'danger', 'info', 'subtle', 'solid'];

  const fallbackTriggers = (attributes = '') => SENTIMENTS.map((sentiment) => `
    <pds-combobox component-id="${sentiment}" label="${sentiment}" trigger="chip" chip-sentiment="${sentiment}" chip-dot ${attributes}>
      <option value="open">Open</option>
    </pds-combobox>
  `).join('');

  const chips = SENTIMENTS.map((sentiment) => `<pds-chip sentiment="${sentiment}" variant="dropdown" dot>Open</pds-chip>`).join('');

  const render = async (theme: string, markup: string) => {
    const page = await newE2EPage();
    await page.setContent(`<div data-theme="${theme}" style="background: var(--pine-color-background-container)">${markup}</div>`);
    await page.waitForChanges();
    return page;
  };

  const triggerColors = (page: E2EPage) =>
    page.$$eval('pds-combobox', (els) =>
      Object.fromEntries(
        els.map((el) => {
          const trigger = getComputedStyle(el.shadowRoot.querySelector('.pds-combobox__chip-trigger'));
          const label = el.shadowRoot.querySelector('.pds-combobox__chip-trigger-label');
          return [
            el.getAttribute('chip-sentiment'),
            {
              background: trigger.backgroundColor,
              border: `${trigger.borderTopWidth} ${trigger.borderTopStyle} ${trigger.borderTopColor}`,
              text: getComputedStyle(label).color,
              dot: getComputedStyle(label.querySelector('.pds-combobox__chip-trigger-dot')).backgroundColor,
            },
          ];
        }),
      ),
    );

  const chipColors = (page: E2EPage) =>
    page.$$eval('pds-chip', (els) =>
      Object.fromEntries(
        els.map((el) => {
          const host = getComputedStyle(el);
          const button = getComputedStyle(el.shadowRoot.querySelector('.pds-chip__button'));
          const dot = getComputedStyle(el.shadowRoot.querySelector('.pds-chip__dot'));
          return [
            el.getAttribute('sentiment'),
            {
              background: host.backgroundColor,
              border: `${host.borderTopWidth} ${host.borderTopStyle} ${host.borderTopColor}`,
              text: button.color,
              dot: dot.backgroundColor,
            },
          ];
        }),
      ),
    );

  it.each(['light', 'dark'])('matches a dropdown pds-chip for every sentiment in %s mode', async (theme) => {
    const page = await render(theme, fallbackTriggers() + chips);

    expect(await triggerColors(page)).toEqual(await chipColors(page));
  });

  const hoveredBackground = async (page: E2EPage, host: string, shadowSelector?: string) => {
    await ensureHoverStyles(page);
    await (await page.find(shadowSelector ? `${host} >>> ${shadowSelector}` : host)).hover();
    return page.$eval(
      host,
      async (el, selector) => {
        const target = selector ? el.shadowRoot.querySelector(selector) : el;
        await Promise.all(target.getAnimations().map((animation) => animation.finished));
        return getComputedStyle(target).backgroundColor;
      },
      shadowSelector,
    );
  };

  it.each(['light', 'dark'])('matches a dropdown pds-chip hover background for every sentiment in %s mode', async (theme) => {
    const page = await render(theme, fallbackTriggers() + chips);
    const restingChips = await chipColors(page);

    for (const sentiment of SENTIMENTS) {
      const trigger = await hoveredBackground(page, `pds-combobox[chip-sentiment="${sentiment}"]`, '.pds-combobox__chip-trigger');
      // A dropdown chip paints its hover fill on its button, which covers the chip inside its border.
      const chip = await hoveredBackground(page, `pds-chip[sentiment="${sentiment}"]`, '.pds-chip__button');

      expect({ sentiment, background: trigger }).toEqual({ sentiment, background: chip });
      expect(chip).not.toBe(restingChips[sentiment].background);
    }
  });

  it.each([
    ['md', '', ''],
    ['lg', 'chip-large', 'size="lg"'],
  ])('matches a dropdown pds-chip box, icon, dot, caret and spacing at %s size', async (_size, triggerSize, chipSize) => {
    const decorations = [
      ['', ''],
      ['chip-dot', 'dot'],
      ['chip-icon="check"', 'icon="check"'],
      ['chip-icon="check" chip-dot', 'icon="check" dot'],
    ];
    const page = await render(
      'light',
      decorations.map(([triggerDecoration, chipDecoration]) => `
        <pds-combobox trigger="chip" chip-sentiment="neutral" ${triggerSize} ${triggerDecoration}><option value="open">Open</option></pds-combobox>
        <pds-chip sentiment="neutral" variant="dropdown" ${chipSize} ${chipDecoration}>Open</pds-chip>
      `).join(''),
    );

    const geometry = await page.evaluate(() => {
      const round = (value: number) => Math.round(value * 10) / 10;
      const measure = (box: Element, text: Node, caret: Element, icon: Element | null, dot: Element | null) => {
        const range = document.createRange();
        range.selectNodeContents(text);
        const [outer, glyphs, chevron] = [box.getBoundingClientRect(), range.getBoundingClientRect(), caret.getBoundingClientRect()];
        const placed = (el: Element | null) => {
          if (!el) return null;
          const rect = el.getBoundingClientRect();
          return `${round(rect.width)}x${round(rect.height)} at ${round(rect.left - outer.left)},${round(rect.top - outer.top)}`;
        };
        return {
          box: `${round(outer.width)}x${round(outer.height)}`,
          icon: placed(icon),
          dot: placed(dot),
          caret: `${round(chevron.width)}x${round(chevron.height)}`,
          textStart: round(glyphs.left - outer.left),
          textTop: round(glyphs.top - outer.top),
          textToCaret: round(chevron.left - glyphs.right),
          caretToEnd: round(outer.right - chevron.right),
        };
      };
      return {
        triggers: Array.from(document.querySelectorAll('pds-combobox'), (el) => {
          const trigger = el.shadowRoot.querySelector('.pds-combobox__chip-trigger');
          const label = trigger.querySelector('.pds-combobox__chip-trigger-label');
          return measure(
            trigger,
            label.lastChild,
            trigger.querySelector(':scope > pds-icon'),
            label.querySelector('.pds-combobox__chip-trigger-icon'),
            label.querySelector('.pds-combobox__chip-trigger-dot'),
          );
        }),
        chips: Array.from(document.querySelectorAll('pds-chip'), (el) =>
          measure(
            el,
            el.firstChild,
            el.shadowRoot.querySelector('.pds-chip__button > pds-icon:last-child'),
            el.shadowRoot.querySelector('.pds-chip__icon'),
            el.shadowRoot.querySelector('.pds-chip__dot'),
          ),
        ),
      };
    });

    expect(geometry.triggers).toEqual(geometry.chips);
  });

  it('keeps the dot round like a dropdown pds-chip when a narrow container wraps the label', async () => {
    const label = 'Choose a long status label';
    const page = await render(
      'light',
      `<div style="width: 60px"><pds-combobox trigger="chip" chip-sentiment="success" chip-icon="check" chip-dot value="long"><option value="long">${label}</option></pds-combobox></div>
       <div style="width: 60px"><pds-chip sentiment="success" variant="dropdown" icon="check" dot>${label}</pds-chip></div>`,
    );

    const dots = await page.evaluate(() => {
      const size = (dot: Element) => {
        const { width, height } = dot.getBoundingClientRect();
        return `${Math.round(width * 10) / 10}x${Math.round(height * 10) / 10}`;
      };
      return {
        trigger: size(document.querySelector('pds-combobox').shadowRoot.querySelector('.pds-combobox__chip-trigger-dot')),
        chip: size(document.querySelector('pds-chip').shadowRoot.querySelector('.pds-chip__dot')),
      };
    });

    expect(dots).toEqual({ trigger: '8x8', chip: '8x8' });
  });

  it('leaves the trigger bare around a real or slotted chip and keeps the color its content inherits', async () => {
    const contents = {
      'option chip': (sentiment: string) => `<option value="open" chip-sentiment="${sentiment}">Open</option>`,
      'slotted text': () => `<span slot="trigger-content">Open</span><option value="open">Open</option>`,
      'slotted chip': (sentiment: string) => `<pds-chip slot="trigger-content" sentiment="${sentiment}">Open</pds-chip><option value="open">Open</option>`,
      'layout text': () => `<option value="open" data-layout><span>Open</span></option>`,
      'layout chip': (sentiment: string) => `<option value="open" data-layout><pds-chip sentiment="${sentiment}">Open</pds-chip></option>`,
    };
    const page = await render(
      'light',
      SENTIMENTS.flatMap((sentiment) =>
        Object.entries(contents).map(([kind, content]) => {
          const attributes = kind.startsWith('slotted') ? 'custom-trigger-content' : kind.startsWith('layout') ? 'custom-option-layouts value="open"' : '';
          return `<pds-combobox data-kind="${kind}" trigger="chip" chip-sentiment="${sentiment}" ${attributes}>${content(sentiment)}</pds-combobox>`;
        }),
      ).join(''),
    );

    const wrappers = await page.$$eval('pds-combobox', (els) =>
      els.map((el) => {
        const trigger = el.shadowRoot.querySelector('.pds-combobox__chip-trigger');
        const style = getComputedStyle(trigger);
        return {
          kind: el.dataset.kind,
          sentiment: el.getAttribute('chip-sentiment'),
          fallback: !!trigger.querySelector(':scope > .pds-combobox__chip-trigger-label'),
          background: style.backgroundColor,
          border: style.borderTopStyle,
        };
      }),
    );
    expect(wrappers).toHaveLength(SENTIMENTS.length * Object.keys(contents).length);
    expect(wrappers).toEqual(wrappers.map(({ kind, sentiment }) => ({ kind, sentiment, fallback: false, background: 'rgba(0, 0, 0, 0)', border: 'none' })));

    const slottedColors = await page.$$eval('pds-combobox[data-kind="slotted text"]', (els) =>
      els.map((el) => {
        const sentiment = el.getAttribute('chip-sentiment');
        const probe = document.createElement('span');
        if (!['subtle', 'solid'].includes(sentiment)) probe.style.color = `var(--pine-color-text-${sentiment})`;
        el.after(probe);
        return { sentiment, actual: getComputedStyle(el.querySelector('[slot="trigger-content"]')).color, expected: getComputedStyle(probe).color };
      }),
    );
    slottedColors.forEach(({ sentiment, actual, expected }) => expect({ sentiment, color: actual }).toEqual({ sentiment, color: expected }));
  });

  it('keeps a disabled fallback trigger at its resting background on hover', async () => {
    const page = await render('light', fallbackTriggers('disabled'));
    const resting = await triggerColors(page);

    for (const sentiment of SENTIMENTS) {
      const hovered = await hoveredBackground(page, `pds-combobox[chip-sentiment="${sentiment}"]`, '.pds-combobox__chip-trigger');

      expect({ sentiment, background: hovered }).toEqual({ sentiment, background: resting[sentiment].background });
    }
  });

  it.each(['light', 'dark'])('has no axe violations for every sentiment in %s mode', async (theme) => {
    const page = await render(theme, fallbackTriggers());

    expect(formatViolations(await runAxe(page))).toBe('');
  });
});

describe('pds-combobox opened from the keyboard before its list renders', () => {
  // Safari renders on the next screen refresh, after the opening tick; holding frames back does the same here.
  const holdFramesBack = (page: E2EPage) =>
    page.evaluate(async () => {
      const raf = window.requestAnimationFrame.bind(window);
      window.requestAnimationFrame = callback => raf(() => setTimeout(() => callback(performance.now()), 40));
      await new Promise(resolve => raf(() => raf(resolve)));
    });

  const openFromKeyboard = async (attributes: string, count: number, spaceAbove = 0) => {
    const page = await newE2EPage();
    await page.setViewport({ width: 800, height: 600 });
    await page.setContent(`
      <div style="height: ${spaceAbove}px"></div>
      <button type="button" id="before">Before</button>
      <pds-combobox component-id="animal" label="Animal" ${attributes}>
        ${Array.from({ length: count }, (_, i) => `<option value="${i}">Animal ${i}</option>`).join('')}
      </pds-combobox>
      <div style="height: 2000px"></div>
    `);
    await page.focus('#before');
    await page.keyboard.press('Tab');
    await page.waitForFunction(() => document.querySelector('pds-combobox')?.shadowRoot?.activeElement?.id === 'animal');
    await holdFramesBack(page);
    await page.keyboard.press('ArrowDown');
    await page.waitForFunction(() => !!document.querySelector('pds-combobox')?.shadowRoot?.querySelector('[role="option"]'));
    return page;
  };

  it('focuses the first option with the button trigger', async () => {
    const page = await openFromKeyboard('trigger="button"', 3);

    await page.waitForFunction(() => document.querySelector('pds-combobox')?.shadowRoot?.activeElement?.id === 'animal-option-0', { timeout: 3000 });
  });

  it('scrolls the selected option into view with the input trigger, keeping focus in the field', async () => {
    const page = await openFromKeyboard('value="30" max-height="160px"', 40);

    await page.waitForFunction(
      () => {
        const root = document.querySelector('pds-combobox')?.shadowRoot;
        const list = root?.querySelector('[role="listbox"]')?.getBoundingClientRect();
        const option = root?.querySelector('[data-option-index="30"]')?.getBoundingClientRect();
        return !!list && !!option && option.top >= list.top - 1 && option.bottom <= list.bottom + 1;
      },
      { timeout: 3000 },
    );
    expect(
      await page.evaluate(() => {
        const field = document.querySelector('pds-combobox')!.shadowRoot!.activeElement!;
        return { focused: field.id, active: field.getAttribute('aria-activedescendant') };
      }),
    ).toEqual({ focused: 'animal', active: 'animal-option-30' });
  });

  it.each([
    ['input', 'value="5"'],
    ['button', 'trigger="button"'],
  ])('leaves the page where it was when the list opens above the %s trigger', async (_trigger, attributes) => {
    const page = await openFromKeyboard(`${attributes} max-height="160px"`, 40, 480);
    await page.waitForFunction(() => !!document.querySelector('pds-combobox')?.shadowRoot?.querySelector('[role="listbox"][data-placement]'));
    await new Promise(resolve => setTimeout(resolve, 500));

    expect(
      await page.evaluate(() => ({
        side: document.querySelector('pds-combobox')!.shadowRoot!.querySelector<HTMLElement>('[role="listbox"]')!.dataset.placement!.split('-')[0],
        scrollY: window.scrollY,
      })),
    ).toEqual({ side: 'top', scrollY: 0 });
  });
});

describe('pds-combobox native change event', () => {
  it('reaches a change listener on its form when the user picks an option', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <pds-combobox component-id="animal" label="Animal" name="animal">
          <option value="cat">Cat</option>
          <option value="dog">Dog</option>
        </pds-combobox>
      </form>
    `);
    await page.waitForChanges();
    await page.$eval('form', (form: HTMLFormElement) => {
      (window as unknown as { changes: string[] }).changes = [];
      form.addEventListener('change', (event) => {
        const target = event.target as HTMLPdsComboboxElement;
        (window as unknown as { changes: string[] }).changes.push(`${target.tagName.toLowerCase()}:${target.value}`);
      });
    });

    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> [data-option-index="1"]')).click();
    await page.waitForChanges();

    expect(await page.evaluate(() => (window as unknown as { changes: string[] }).changes)).toEqual(['pds-combobox:dog']);
  });
});

describe('pds-combobox pdsComboboxChange detail', () => {
  it('emits the id and text of a slotted option as the item', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-combobox component-id="animal" label="Animal">
        <option value="cat">Cat</option>
        <option value="dog">Dog</option>
      </pds-combobox>
    `);
    await page.waitForChanges();
    const changes = await page.spyOnEvent('pdsComboboxChange');

    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> [data-option-index="1"]')).click();
    await page.waitForChanges();

    expect(changes).toHaveReceivedEventDetail({ value: 'dog', item: { id: 'dog', text: 'Dog' } });
  });
});

describe('pds-combobox async search with options listed', () => {
  const people = [
    { id: 'ada', text: 'Ada Lovelace' },
    { id: 'alan', text: 'Alan Turing' },
  ];

  // A search refetches while the last results are still listed. A loading row above them would push them down
  // on every keystroke, so they have to stay put until the answer arrives.
  it('keeps the listed options in place while a search loads', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 320px">
        <pds-combobox component-id="people" label="Person" async-url="/api/people" debounce="0"></pds-combobox>
      </div>
    `);
    await page.waitForChanges();

    // Answers the unsearched first page and holds every search. Stencil's setContent handler continues every
    // request, and two handlers can't both settle one, so it gives way to this one.
    const held: (() => void)[] = [];
    page.removeAllListeners('request');
    page.on('request', request => {
      const url = new URL(request.url());
      if (url.pathname !== '/api/people') {
        void request.continue();
        return;
      }
      const search = (url.searchParams.get('search') ?? '').toLowerCase();
      const body = JSON.stringify({ results: people.filter(person => person.text.toLowerCase().includes(search)) });
      const answer = () => void request.respond({ status: 200, contentType: 'application/json', body }).catch(() => undefined);
      if (search === '') answer();
      else held.push(answer);
    });

    const listed = () =>
      page.$eval('pds-combobox', el => {
        const listbox = el.shadowRoot!.querySelector('[role="listbox"]')!;
        return {
          firstOptionTop: listbox.querySelector('[role="option"]')!.getBoundingClientRect().top,
          options: listbox.querySelectorAll('[role="option"]').length,
          loadingRow: !!listbox.querySelector('.pds-combobox__loading'),
          searchLoader: !!el.shadowRoot!.querySelector('.pds-combobox__search-loader'),
        };
      });

    const input = await page.find('pds-combobox >>> input');
    await input.click();
    await page.waitForFunction(
      () => document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]').length === 2,
    );
    // The panel opens with a short move as it settles, so measure once its animation has finished.
    await page.waitForFunction(() => {
      const listbox = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('[role="listbox"]')!;
      return listbox.getAnimations().every(animation => animation.playState === 'finished');
    });
    const before = await listed();

    await page.keyboard.type('a');
    for (let tries = 0; tries < 50 && held.length === 0; tries++) await new Promise(resolve => setTimeout(resolve, 20));
    await page.waitForChanges();

    expect(held.length).toBe(1);
    expect(await listed()).toEqual({ firstOptionTop: before.firstOptionTop, options: 2, loadingRow: false, searchLoader: true });
    expect(formatViolations(await runAxe(page))).toBe('');

    held.forEach(answer => answer());
  });
});

describe('pds-combobox panel-search loader', () => {
  // Beside panel-search the reload spinner sits at the end of the search row, out of its flow, so the field keeps
  // its width while loading starts and stops, and a query longer than the field doesn't shift sideways.
  it('keeps the search field the same width while the listed options reload', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 320px">
        <pds-combobox component-id="fruit" label="Fruit" trigger="button" panel-search mode="select-only">
          <option value="apple">Apple</option>
          <option value="banana">Banana</option>
        </pds-combobox>
      </div>
    `);
    await page.waitForChanges();

    await (await page.find('pds-combobox')).callMethod('open');
    await page.waitForChanges();
    await page.waitForFunction(() => !!document.querySelector('pds-combobox')!.shadowRoot!.querySelector('.pds-combobox__panel-search-input'));

    const field = () =>
      page.$eval('pds-combobox', el => {
        const row = el.shadowRoot!.querySelector('.pds-combobox__panel-search')!;
        const input = row.querySelector('input')!;
        const loader = row.querySelector('.pds-combobox__search-loader');
        const inputRect = input.getBoundingClientRect();
        const loaderRect = loader?.getBoundingClientRect();
        return {
          inputWidth: inputRect.width,
          loader: !!loader,
          // The spinner sits over the input's reserved end padding, never over its text.
          loaderInsideRow: loaderRect ? loaderRect.right <= row.getBoundingClientRect().right : true,
          textEndBeforeLoader: loaderRect ? inputRect.right - parseFloat(getComputedStyle(input).paddingInlineEnd) <= loaderRect.left + 1 : true,
        };
      });

    const before = await field();
    expect(before.loader).toBe(false);

    await page.$eval('pds-combobox', el => ((el as HTMLPdsComboboxElement).loading = true));
    await page.waitForChanges();
    const loading = await field();

    expect(loading).toEqual({ inputWidth: before.inputWidth, loader: true, loaderInsideRow: true, textEndBeforeLoader: true });
    expect(formatViolations(await runAxe(page))).toBe('');

    await page.$eval('pds-combobox', el => ((el as HTMLPdsComboboxElement).loading = false));
    await page.waitForChanges();
    expect((await field()).inputWidth).toBe(before.inputWidth);
  });
});

describe('combobox keyboard paging', () => {
  // Without max-height the list doesn't scroll, so only the keyboard can ask for the next page.
  it('loads the next page when the keyboard reaches the last loaded option', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<pds-combobox component-id="paged" label="Items" async-url="/api/paged" debounce="0"></pds-combobox>'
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
        expected => document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]').length === expected,
        {},
        count,
      );

    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();
    await optionCount(20);
    const listScrolls = await page.$eval('pds-combobox', el => {
      const list = el.shadowRoot!.querySelector('[role="listbox"]')!;
      return list.scrollHeight > list.clientHeight;
    });
    expect(listScrolls).toBe(false);

    for (let i = 0; i < 20; i++) await page.keyboard.press('ArrowDown');
    await optionCount(40);

    // The highlight stays on the option the keyboard reached, so the next arrow moves into the new page.
    await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    const highlighted = await page.$eval('pds-combobox', el => {
      const root = el.shadowRoot!;
      const id = root.querySelector('[aria-activedescendant]')?.getAttribute('aria-activedescendant');
      return id ? Array.from(root.querySelectorAll('[role="option"]')).find(option => option.id === id)?.textContent?.trim() : null;
    });
    expect(highlighted).toBe('Item 21');

    expect(pages).toEqual(['1', '2']);
    expect(formatViolations(await runAxe(page))).toBe('');
  });
});

describe('combobox highlight under a still pointer', () => {
  const optionCenter = (page: E2EPage, index: number) =>
    page.$eval(
      'pds-combobox',
      (el, i) => {
        const rect = el.shadowRoot!.querySelector(`[data-option-index="${i}"]`)!.getBoundingClientRect();
        return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
      },
      index,
    );

  const setUp = async () => {
    const page = await newE2EPage();
    const options = Array.from({ length: 30 }, (_, i) => `<option value="${i + 1}">Item ${i + 1}</option>`).join('');
    await page.setContent(`<pds-combobox component-id="items" label="Items" max-height="200px">${options}</pds-combobox>`);
    await page.waitForChanges();
    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();
    // The pointer rests on the second option, then the keys move on past the rows in view, scrolling the list under it.
    const { x, y } = await optionCenter(page, 1);
    await page.mouse.move(x, y, { steps: 4 });
    await page.waitForChanges();
    for (let i = 0; i < 15; i++) await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    // The list scrolls smoothly; wait until it stops.
    await page.waitForFunction(() => {
      const list = document.querySelector('pds-combobox')!.shadowRoot!.querySelector('[role="listbox"]')!;
      const w = window as unknown as { lastScrollTop?: number };
      const settled = w.lastScrollTop === list.scrollTop;
      w.lastScrollTop = list.scrollTop;
      return settled;
    }, { polling: 100 });
    return { page, x, y };
  };

  const highlighted = (page: E2EPage) =>
    page.$eval('pds-combobox', el => el.shadowRoot!.querySelector('.pds-combobox__option--highlighted')?.textContent?.trim());

  it('keeps the option the keyboard reached when the list scrolls another under the pointer', async () => {
    const { page } = await setUp();

    const listScrolled = await page.$eval('pds-combobox', el => el.shadowRoot!.querySelector('[role="listbox"]')!.scrollTop > 0);
    expect(listScrolled).toBe(true);
    expect(await highlighted(page)).toBe('Item 17');
  });

  it('gives the highlight to the pointer once it moves', async () => {
    const { page, x, y } = await setUp();

    await page.mouse.move(x, y + 4, { steps: 2 });
    await page.waitForChanges();
    const underPointer = await page.$eval(
      'pds-combobox',
      (el, px, py) => el.shadowRoot!.elementFromPoint(px as number, py as number)?.closest('[data-option-index]')?.textContent?.trim(),
      x,
      y + 4,
    );

    expect(underPointer).not.toBe('Item 17');
    expect(await highlighted(page)).toBe(underPointer);
  });
});

describe('pds-combobox removed or moved while open', () => {
  const moveInOneOperation = (page: E2EPage, combobox: Awaited<ReturnType<E2EPage['$']>>, to: string) =>
    page.evaluate(
      (element: Element, id: string) => (document.getElementById(id) as HTMLElement & { moveBefore(node: Node, child: Node | null): void }).moveBefore(element, null),
      combobox!,
      to,
    );

  const openFruit = async (mount: string, after = '') => {
    const page = await newE2EPage();
    await page.setContent(`
      <div id="from">
        <pds-combobox component-id="fruit" label="Fruit" dropdown-mount="${mount}">
          <option value="apple">Apple</option>
          <option value="pear">Pear</option>
        </pds-combobox>
      </div>
      <div id="to" style="margin-top: 100px"></div>
      ${after}
    `);
    await page.waitForChanges();
    const fruit = (await page.$('pds-combobox'))!;
    const state = () =>
      page.evaluate((combobox: Element) => {
        const trigger = combobox.shadowRoot!.querySelector('input')!;
        const list =
          combobox.shadowRoot!.querySelector('.pds-combobox__listbox') ??
          document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__listbox');
        const shown = !!list && list.getBoundingClientRect().height > 0;
        return {
          expanded: trigger.getAttribute('aria-expanded'),
          // 8px below the field, give or take the sub-pixel offset a move can leave.
          besideField: shown ? Math.abs(list!.getBoundingClientRect().top - trigger.getBoundingClientRect().bottom - 8) <= 1 : null,
          portals: document.querySelectorAll('.pds-combobox-dropdown-portal').length,
        };
      }, fruit);
    const open = { expanded: 'true', besideField: true, portals: mount === 'body' ? 1 : 0 };
    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();
    expect(await state()).toEqual(open);
    return { page, fruit, state, open };
  };

  it.each(['host', 'body'])('comes back closed once removed and added back, and opens again on a click (%s mount)', async mount => {
    const { page, fruit, state, open } = await openFruit(mount);

    // Chromium closes it on the focusout that removing its focused field fires; WebKit and Firefox fire none.
    await page.evaluate((combobox: Element) => {
      const stop = (event: Event) => event.stopImmediatePropagation();
      window.addEventListener('focusout', stop, true);
      combobox.remove();
      window.removeEventListener('focusout', stop, true);
    }, fruit);
    await page.waitForChanges();
    await page.evaluate((combobox: Element) => {
      document.getElementById('to')!.appendChild(combobox);
    }, fruit);
    await page.waitForChanges();
    const readded = await state();
    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();

    expect({ readded, reopened: await state() }).toEqual({ readded: { expanded: 'false', besideField: null, portals: 0 }, reopened: open });
  });

  it.each(['host', 'body'])('stays open, with its list beside the field, when moved in one operation (%s mount)', async mount => {
    const { page, fruit, state, open } = await openFruit(mount);

    await moveInOneOperation(page, fruit, 'to');
    await page.waitForChanges();

    expect(await state()).toEqual(open);
  });

  it('still closes a body-mounted list moved while open once its trigger scrolls out of view', async () => {
    const { page, fruit, state } = await openFruit(
      'body',
      '<div id="scroller" style="height: 200px; overflow: auto"><div style="height: 50px"></div><div id="slot"></div><div style="height: 800px"></div></div>',
    );

    await moveInOneOperation(page, fruit, 'slot');
    await page.waitForChanges();
    const moved = (await state()).expanded;
    await page.evaluate(() => {
      document.getElementById('scroller')!.scrollTop = 600;
    });
    await page.waitForChanges();

    expect({ moved, scrolledOut: (await state()).expanded }).toEqual({ moved: 'true', scrolledOut: 'false' });
  });

  it('keeps focus in a body-mounted panel search, and sends no search, when moved in one operation', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div id="from">
        <pds-combobox component-id="action" label="Action" trigger="button" mode="select-only" panel-search dropdown-mount="body" debounce="0">
          <option value="tag">Add a tag</option>
          <option value="email">Send an email</option>
        </pds-combobox>
      </div>
      <div id="to"></div>
    `);
    await page.waitForChanges();
    const action = (await page.$('pds-combobox'))!;
    const search = await page.spyOnEvent('pdsComboboxSearch');
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();
    await page.keyboard.type('tag');
    await page.waitForChanges();
    const searchesBefore = search.events.length;

    await page.evaluate((combobox: Element) => {
      document.getElementById('to')!.appendChild(combobox);
    }, action);
    await page.waitForChanges();

    expect(
      await page.evaluate((combobox: Element) => ({
        expanded: combobox.shadowRoot!.querySelector('.pds-combobox__button-trigger')!.getAttribute('aria-expanded'),
        focusInSearch: !!document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.activeElement?.matches('.pds-combobox__panel-search-input'),
      }), action),
    ).toEqual({ expanded: 'true', focusInSearch: true });
    expect({ typed: searchesBefore > 0, afterMove: search.events.length - searchesBefore }).toEqual({ typed: true, afterMove: 0 });
  });
});

// The server may match a search on more than an option's label, such as its id, so the combobox lists what it
// returned for the search rather than filtering it by the label again.
describe('combobox async-url results for the current search', () => {
  it('lists a result the server matched on something other than its label', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<pds-combobox component-id="offers" label="Offer" async-url="/api/offers" debounce="0"></pds-combobox>'
    );
    await page.waitForChanges();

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

    await (await page.find('pds-combobox >>> input')).click();
    await page.keyboard.type('tok-7');
    await page.waitForFunction(() => {
      const options = document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]');
      return Array.from(options).some(option => option.textContent?.trim() === 'Course');
    });

    expect(formatViolations(await runAxe(page))).toBe('');
  });
});

describe('pds-combobox async-url value named by a slotted option', () => {
  type TestWindow = Window & {
    offerFetches: string[];
    comboboxChanges: number;
    answerOffers: (results: { id: string; text: string }[]) => void;
  };

  // Holds every /api/offers fetch until answerOffers() runs, recording each one's search and page. Stencil's
  // setContent handler continues every request it intercepts, so the hold wraps fetch in the page instead.
  const holdOfferFetches = (page: E2EPage) =>
    page.evaluateOnNewDocument(() => {
      const win = window as unknown as TestWindow;
      const realFetch = window.fetch.bind(window);
      const held: ((body: string) => void)[] = [];
      win.offerFetches = [];
      win.comboboxChanges = 0;
      document.addEventListener('pdsComboboxChange', () => win.comboboxChanges++);
      win.answerOffers = results => held.splice(0).forEach(answer => answer(JSON.stringify({ results })));
      window.fetch = (input, init) => {
        const url = new URL(String(input), location.href);
        if (url.pathname !== '/api/offers') return realFetch(input, init);
        win.offerFetches.push(`${url.searchParams.get('search')}:${url.searchParams.get('page')}`);
        return new Promise(resolve =>
          held.push(body => resolve(new Response(body, { headers: { 'Content-Type': 'application/json' } }))),
        );
      };
    });

  const OPTIONS = '<option value="1">Bestsellers</option><option value="2">Webinar</option><option value="3" selected>Course</option>';

  const setUp = async (attributes: string, options = OPTIONS) => {
    const page = await newE2EPage();
    await holdOfferFetches(page);
    await page.setContent(`
      <form style="width: 360px">
        <pds-combobox component-id="offers" label="Offer" name="offer" async-url="/api/offers" debounce="0" ${attributes}>${options}</pds-combobox>
      </form>
    `);
    await page.waitForFunction(() => document.querySelector('pds-combobox')?.classList.contains('hydrated'));
    await page.waitForChanges();
    return page;
  };

  const observed = (page: E2EPage) =>
    page.evaluate(() => {
      const win = window as unknown as TestWindow;
      return { fetches: win.offerFetches, changes: win.comboboxChanges };
    });
  const inputValue = (page: E2EPage) => page.$eval('pds-combobox', el => el.shadowRoot!.querySelector('input')!.value);
  const formValue = (page: E2EPage) => page.$eval('form', form => new FormData(form as HTMLFormElement).get('offer'));
  const selectedRows = (page: E2EPage) =>
    page.$eval('pds-combobox', el =>
      Array.from(el.shadowRoot!.querySelectorAll('[role="option"][aria-selected="true"]')).map(row => row.textContent!.trim()),
    );

  it('names the value in the input while the fetch is held, then takes the fetched text, without a change', async () => {
    const page = await setUp('value="2"');

    expect(await inputValue(page)).toBe('Webinar');
    expect(await formValue(page)).toBe('2');
    expect(formatViolations(await runAxe(page))).toBe('');

    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForFunction(() => (window as unknown as TestWindow).offerFetches.length > 0);
    expect(await inputValue(page)).toBe('Webinar');
    await page.evaluate(() =>
      (window as unknown as TestWindow).answerOffers([
        { id: '2', text: 'Webinar (live)' },
        { id: '4', text: 'Coaching' },
      ]),
    );
    await page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]').length === 2);
    expect(await selectedRows(page)).toEqual(['Webinar (live)']);
    expect(formatViolations(await runAxe(page))).toBe('');
    await page.keyboard.press('Escape');
    await page.waitForChanges();

    expect(await inputValue(page)).toBe('Webinar (live)');
    expect(await formValue(page)).toBe('2');
    expect(await observed(page)).toEqual({ fetches: [':1'], changes: 0 });
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it('names the value in a button trigger with panel search from an option inside an optgroup, and keeps it over a page without it', async () => {
    const page = await setUp(
      'value="2" trigger="button" mode="select-only" panel-search placeholder="Pick an offer"',
      '<optgroup label="Live"><option value="2">Webinar</option></optgroup>',
    );
    const buttonLabel = () =>
      page.$eval('pds-combobox', el => el.shadowRoot!.querySelector('.pds-combobox__button-trigger-label')!.textContent);

    expect(await buttonLabel()).toBe('Webinar');
    expect(await observed(page)).toEqual({ fetches: [], changes: 0 });
    expect(formatViolations(await runAxe(page))).toBe('');

    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForFunction(() => (window as unknown as TestWindow).offerFetches.length > 0);
    await page.evaluate(() => (window as unknown as TestWindow).answerOffers([{ id: '3', text: 'Course' }]));
    await page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelectorAll('[role="option"]').length === 1);

    expect(await buttonLabel()).toBe('Webinar');
    expect(await selectedRows(page)).toEqual([]);
    expect(await observed(page)).toEqual({ fetches: [':1'], changes: 0 });
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it.each([
    ['an option', '<option value="5">VIP</option>'],
    ['an optgroup', '<optgroup label="Tiers"><option value="5">VIP</option></optgroup>'],
  ])('names the value from %s added after it loads', async (_what, markup) => {
    const page = await setUp('value="5"');
    expect(await inputValue(page)).toBe('');

    await page.$eval('pds-combobox', (el, html) => el.insertAdjacentHTML('beforeend', html), markup);
    await page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('input')!.value === 'VIP');

    expect(await observed(page)).toEqual({ fetches: [], changes: 0 });
  });

  it('drops the rendered name when a script sets a value no option names, and submits that value', async () => {
    const page = await setUp('value="2"');
    expect(await inputValue(page)).toBe('Webinar');

    await page.$eval('pds-combobox', el => ((el as HTMLPdsComboboxElement).value = '9'));
    await page.waitForChanges();

    expect(await inputValue(page)).toBe('');
    expect(await formValue(page)).toBe('9');
    expect(await page.$eval('pds-combobox', el => (el as HTMLPdsComboboxElement).value)).toBe('9');
    expect(await observed(page)).toEqual({ fetches: [], changes: 0 });
  });

  it('names the value from an option added inside an optgroup it already has', async () => {
    const page = await setUp('value="5"', '<optgroup label="Tiers"><option value="4">Gold</option></optgroup>');
    expect(await inputValue(page)).toBe('');

    await page.$eval('pds-combobox optgroup', group => group.insertAdjacentHTML('beforeend', '<option value="5">VIP</option>'));
    await page.waitForFunction(() => document.querySelector('pds-combobox')!.shadowRoot!.querySelector('input')!.value === 'VIP');

    expect(await formValue(page)).toBe('5');
    expect(await observed(page)).toEqual({ fetches: [], changes: 0 });
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it('names the value from an option a wrapper forwards through its own slot, at load and added later', async () => {
    const page = await newE2EPage();
    await holdOfferFetches(page);
    await page.setContent('<offer-picker><option value="5">VIP</option></offer-picker><offer-picker></offer-picker>');
    await page.evaluate(() => {
      customElements.define(
        'offer-picker',
        class extends HTMLElement {
          constructor() {
            super();
            this.attachShadow({ mode: 'open' }).innerHTML = `
              <pds-combobox component-id="offers" label="Offer" async-url="/api/offers" value="5"><slot></slot></pds-combobox>`;
          }
        },
      );
    });
    const namedAs = (expected: string[]) =>
      page.waitForFunction(
        names =>
          Array.from(document.querySelectorAll('offer-picker'))
            .map(picker => picker.shadowRoot!.querySelector('pds-combobox')?.shadowRoot?.querySelector('input')?.value ?? null)
            .join() === names.join(),
        {},
        expected,
      );

    await namedAs(['VIP', '']);
    await page.$eval('offer-picker:last-of-type', el => el.insertAdjacentHTML('beforeend', '<option value="5">VIP</option>'));
    await namedAs(['VIP', 'VIP']);

    expect(await observed(page)).toEqual({ fetches: [], changes: 0 });
  });
});

describe('pds-combobox Space while the list is open', () => {
  const options = `
    <option value="new-york">New York</option>
    <option value="new-orleans">New Orleans</option>
    <option value="sales-team">Sales team</option>
  `;

  const setUp = async (attrs = '') => {
    const page = await newE2EPage();
    await page.setContent(`<pds-combobox component-id="city" label="City" ${attrs}>${options}</pds-combobox>`);
    await page.waitForChanges();
    return page;
  };

  const state = (page: E2EPage) =>
    page.$eval('pds-combobox', el => {
      const root = el.shadowRoot!;
      return {
        text: root.querySelector('input')?.value ?? null,
        value: (el as HTMLPdsComboboxElement).value,
        expanded: root.querySelector('[role="combobox"]')?.getAttribute('aria-expanded') ?? null,
        listed: Array.from(root.querySelectorAll('[role="option"]')).map(option => option.textContent?.trim()),
      };
    });

  it('types a space in the input trigger and filters on both words', async () => {
    const page = await setUp();
    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();

    await page.keyboard.type('New Y');
    await page.waitForChanges();

    expect(await state(page)).toEqual({ text: 'New Y', value: '', expanded: 'true', listed: ['New York'] });
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it('types a space in the input trigger with an option highlighted, and Enter still picks', async () => {
    const page = await setUp();
    await (await page.find('pds-combobox >>> input')).click();
    await page.waitForChanges();

    await page.keyboard.type('New');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    await page.waitForChanges();

    expect(await state(page)).toEqual({ text: 'New ', value: '', expanded: 'true', listed: ['New York', 'New Orleans'] });

    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForChanges();

    expect(await state(page)).toMatchObject({ text: 'New York', value: 'new-york', expanded: 'false' });
  });

  it('picks the highlighted option with Space on the button trigger', async () => {
    const page = await setUp('trigger="button"');
    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();

    // Opening highlights New York, so the arrow moves to New Orleans.
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Space');
    await page.waitForChanges();

    expect(await state(page)).toMatchObject({ value: 'new-orleans', expanded: 'false' });
  });
});
