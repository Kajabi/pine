import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../utils/test/axe';
import { ensureHoverStyles } from '../../../utils/test/interaction';

describe('pds-dropdown-menu', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-dropdown-menu></pds-dropdown-menu>');

    const element = await page.find('pds-dropdown-menu');
    expect(element).toHaveClass('hydrated');
  });

  it('opens and closes the dropdown when trigger is clicked', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger">Toggle Menu</button>
        <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
        <pds-dropdown-menu-item>Item 2</pds-dropdown-menu-item>
      </pds-dropdown-menu>
    `);

    // Get the trigger button
    const triggerButton = await page.find('button[slot="trigger"]');

    // Initial state: dropdown should be closed
    const isInitiallyHidden = await page.evaluate(() => {
      const dropdown = document.querySelector('pds-dropdown-menu');
      const panel = dropdown.shadowRoot.querySelector('pds-box');
      return panel.classList.contains('is-hidden');
    });
    expect(isInitiallyHidden).toBe(true);

    // Click to open
    await triggerButton.click();

    // After click: dropdown should be open
    const isOpenAfterClick = await page.evaluate(() => {
      const dropdown = document.querySelector('pds-dropdown-menu');
      const panel = dropdown.shadowRoot.querySelector('pds-box');
      return !panel.classList.contains('is-hidden');
    });
    expect(isOpenAfterClick).toBe(true);

    // Check ARIA attributes after opening
    const ariaExpandedAfterOpen = await triggerButton.getAttribute('aria-expanded');
    expect(ariaExpandedAfterOpen).toBe('true');

    // Click again to close
    await triggerButton.click();

    // After second click: dropdown should be closed
    const isClosedAfterSecondClick = await page.evaluate(() => {
      const dropdown = document.querySelector('pds-dropdown-menu');
      const panel = dropdown.shadowRoot.querySelector('pds-box');
      return panel.classList.contains('is-hidden');
    });
    expect(isClosedAfterSecondClick).toBe(true);

    // Check ARIA attributes after closing
    const ariaExpandedAfterClose = await triggerButton.getAttribute('aria-expanded');
    expect(ariaExpandedAfterClose).toBe('false');
  });

  // Anything can rewrite the trigger's attributes; a Turbo morph matches it to server HTML that has
  // none of Pine's ARIA.
  it("puts the trigger's ARIA back when it's removed or changed", async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger" id="trigger">Toggle Menu</button>
        <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
      </pds-dropdown-menu>
    `);
    const aria = () =>
      page.$eval('#trigger', (el) => [el.getAttribute('aria-haspopup'), el.getAttribute('aria-expanded')]);
    const rewrite = async (change: (el: Element) => void) => {
      await page.$eval('#trigger', change);
      await page.waitForChanges();
    };

    await rewrite((el) => {
      el.removeAttribute('aria-haspopup');
      el.removeAttribute('aria-expanded');
    });
    expect(await aria()).toEqual(['menu', 'false']);

    // aria-expanded follows the menu's real state, not the value written.
    await rewrite((el) => el.setAttribute('aria-expanded', 'true'));
    expect(await aria()).toEqual(['menu', 'false']);

    await page.click('#trigger');
    await page.waitForChanges();
    await rewrite((el) => el.removeAttribute('aria-expanded'));
    expect(await aria()).toEqual(['menu', 'true']);

    await page.click('#trigger');
    await page.waitForChanges();
    expect(await aria()).toEqual(['menu', 'false']);
  });

  it('watches a swapped-in trigger, and keeps watching after the menu is moved', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div id="first-parent">
        <pds-dropdown-menu>
          <button slot="trigger" id="old-trigger">Old</button>
          <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      </div>
      <div id="second-parent"></div>
    `);
    const strip = async (selector: string) => {
      await page.$eval(selector, (el) => {
        el.removeAttribute('aria-haspopup');
        el.removeAttribute('aria-expanded');
      });
      await page.waitForChanges();
    };
    const aria = (selector: string) =>
      page.$eval(selector, (el) => [el.getAttribute('aria-haspopup'), el.getAttribute('aria-expanded')]);

    await page.$eval('pds-dropdown-menu', (menu) => {
      const trigger = document.createElement('button');
      trigger.slot = 'trigger';
      trigger.id = 'new-trigger';
      trigger.textContent = 'New';
      menu.querySelector('#old-trigger').replaceWith(trigger);
    });
    await page.waitForChanges();
    await strip('#new-trigger');
    expect(await aria('#new-trigger')).toEqual(['menu', 'false']);

    // Changed while detached, so only the reconnect can put it back.
    await page.$eval('pds-dropdown-menu', (menu) => {
      menu.remove();
      menu.querySelector('#new-trigger').removeAttribute('aria-haspopup');
      document.querySelector('#second-parent').appendChild(menu);
    });
    await page.waitForChanges();
    expect(await aria('#new-trigger')).toEqual(['menu', 'false']);

    await strip('#new-trigger');
    expect(await aria('#new-trigger')).toEqual(['menu', 'false']);
  });

  // The restored host attributes only reach a screen reader once pds-button forwards them.
  it("puts a pds-button trigger's ARIA back on its inner button", async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-dropdown-menu>
        <pds-button slot="trigger">Toggle Menu</pds-button>
        <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
      </pds-dropdown-menu>
    `);

    await page.$eval('pds-button', (el) => {
      el.removeAttribute('aria-haspopup');
      el.removeAttribute('aria-expanded');
    });
    await page.waitForChanges();

    const inner = await page.find('pds-button >>> button');
    expect(inner).toEqualAttribute('aria-haspopup', 'menu');
    expect(inner).toEqualAttribute('aria-expanded', 'false');
  });

  it('closes the dropdown when Escape key is pressed', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger">Toggle Menu</button>
        <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
        <pds-dropdown-menu-item>Item 2</pds-dropdown-menu-item>
      </pds-dropdown-menu>
    `);

    // Open the dropdown
    const triggerButton = await page.find('button[slot="trigger"]');
    await triggerButton.click();

    // Verify it's open
    const isOpen = await page.evaluate(() => {
      const dropdown = document.querySelector('pds-dropdown-menu');
      const panel = dropdown.shadowRoot.querySelector('pds-box');
      return !panel.classList.contains('is-hidden');
    });
    expect(isOpen).toBe(true);

    // Press Escape key
    await page.keyboard.press('Escape');

    // Verify it's closed
    const isClosed = await page.evaluate(() => {
      const dropdown = document.querySelector('pds-dropdown-menu');
      const panel = dropdown.shadowRoot.querySelector('pds-box');
      return panel.classList.contains('is-hidden');
    });
    expect(isClosed).toBe(true);
  });

  // This test is removed because keyboard focus testing in E2E tests is flaky
  // We'll rely on the component tests for keyboard navigation testing
  it('supports item selection and emits click event', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger">Toggle Menu</button>
        <pds-dropdown-menu-item id="item1">Item 1</pds-dropdown-menu-item>
        <pds-dropdown-menu-item id="item2">Item 2</pds-dropdown-menu-item>
        <pds-dropdown-menu-item id="item3">Item 3</pds-dropdown-menu-item>
      </pds-dropdown-menu>
    `);

    // Open the dropdown
    const triggerButton = await page.find('button[slot="trigger"]');
    await triggerButton.click();

    // Wait for the dropdown to be fully open
    await page.waitForChanges();

    // Verify the dropdown is open
    const ariaExpandedAfterOpen = await triggerButton.getAttribute('aria-expanded');
    expect(ariaExpandedAfterOpen).toBe('true');

    // Find an item and click it
    const firstItem = await page.find('#item1');
    const clickSpy = await page.spyOnEvent('pdsClick');

    await firstItem.click();
    await page.waitForChanges();

    // Verify the item emitted a click event
    expect(clickSpy).toHaveReceivedEvent();

    // The dropdown remains open after clicking an item (this is the actual behavior)
    const ariaExpandedAfterClick = await triggerButton.getAttribute('aria-expanded');
    expect(ariaExpandedAfterClick).toBe('true');

    // Close the dropdown by pressing Escape
    await page.keyboard.press('Escape');
    await page.waitForChanges();

    // Verify the dropdown is now closed
    const ariaExpandedAfterEscape = await triggerButton.getAttribute('aria-expanded');
    expect(ariaExpandedAfterEscape).toBe('false');
  });

  describe('focus return', () => {
    const openMenu = async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-dropdown-menu>
          <button slot="trigger" id="trigger">Toggle Menu</button>
          <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
        </pds-dropdown-menu>
        <input id="outside" aria-label="Outside" style="display: block; margin-top: 300px;" />
      `);
      await page.click('#trigger');
      await page.waitForChanges();
      return page;
    };

    const activeElementId = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.evaluate(() => document.activeElement?.id);

    it('returns focus to the trigger when Escape closes the menu from an item', async () => {
      const page = await openMenu();
      await page.keyboard.press('ArrowDown');
      await page.waitForChanges();
      expect(await activeElementId(page)).not.toBe('trigger');

      await page.keyboard.press('Escape');
      await page.waitForChanges();

      expect(await activeElementId(page)).toBe('trigger');
    });

    it('leaves focus on an outside element clicked to close the menu', async () => {
      const page = await openMenu();

      await page.click('#outside');
      await page.waitForChanges();

      expect(await page.$eval('#trigger', (el) => el.getAttribute('aria-expanded'))).toBe('false');
      expect(await activeElementId(page)).toBe('outside');
    });

    it('does not focus the trigger when a script toggles the menu with nothing focused', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-dropdown-menu>
          <button slot="trigger" id="trigger">Toggle Menu</button>
          <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      `);

      await page.$eval('#trigger', (el: HTMLElement) => el.click());
      await page.waitForChanges();
      await page.$eval('#trigger', (el: HTMLElement) => el.click());
      await page.waitForChanges();

      expect(await page.$eval('#trigger', (el) => el.getAttribute('aria-expanded'))).toBe('false');
      expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);
    });
  });
});

describe('pds-dropdown-menu Tab through the items', () => {
  type Page = Awaited<ReturnType<typeof newE2EPage>>;

  const ITEMS = `
    <pds-dropdown-menu-item disabled>Rename</pds-dropdown-menu-item>
    <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
    <pds-dropdown-menu-item href="#share">Share</pds-dropdown-menu-item>
    <pds-dropdown-menu-item disabled>Duplicate</pds-dropdown-menu-item>
    <pds-dropdown-menu-item informational>Used on 2 forms</pds-dropdown-menu-item>
    <a href="#archive">Archive</a>
    <pds-dropdown-menu-item disabled>Delete</pds-dropdown-menu-item>
  `;

  const focused = (page: Page) =>
    page.evaluate(() => document.activeElement?.id || document.activeElement?.textContent?.trim());

  const expanded = (page: Page) => page.$eval('#trigger', (el) => el.getAttribute('aria-expanded'));

  const open = async (page: Page) => {
    await page.click('#trigger');
    await page.waitForChanges();
  };

  const press = async (page: Page, keys: Array<'Tab' | 'Shift+Tab'>) => {
    const visited: string[] = [];
    for (const key of keys) {
      if (key === 'Shift+Tab') await page.keyboard.down('Shift');
      await page.keyboard.press('Tab');
      if (key === 'Shift+Tab') await page.keyboard.up('Shift');
      await page.waitForChanges();
      visited.push(await focused(page));
    }
    return visited;
  };

  const setUp = async ({
    trigger = '<button type="button" slot="trigger" id="trigger">Actions</button>',
    items = ITEMS,
  } = {}) => {
    const page = await newE2EPage();
    await page.setContent(`
      <button type="button" id="before">Before</button>
      <pds-dropdown-menu>
        ${trigger}
        ${items}
      </pds-dropdown-menu>
      <button type="button" id="after">After</button>
    `);
    return page;
  };

  it('moves through the enabled items, then closes and moves past the trigger after the last', async () => {
    const page = await setUp();
    await open(page);

    expect(await press(page, ['Tab', 'Tab', 'Tab', 'Tab'])).toEqual(['Edit', 'Share', 'Used on 2 forms', 'Archive']);
    expect(await expanded(page)).toBe('true');

    expect(await press(page, ['Tab'])).toEqual(['after']);
    expect(await expanded(page)).toBe('false');
  });

  it('moves back through the enabled items on Shift+Tab, then closes and returns to the trigger before the first', async () => {
    const page = await setUp();
    await open(page);
    await page.keyboard.press('End');
    await page.waitForChanges();
    expect(await focused(page)).toBe('Archive');

    expect(await press(page, ['Shift+Tab', 'Shift+Tab', 'Shift+Tab'])).toEqual(['Used on 2 forms', 'Share', 'Edit']);
    expect(await expanded(page)).toBe('true');

    expect(await press(page, ['Shift+Tab'])).toEqual(['trigger']);
    expect(await expanded(page)).toBe('false');
  });

  it('carries on from where the arrow keys left focus', async () => {
    const page = await setUp();
    await open(page);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    expect(await focused(page)).toBe('Share');

    expect(await press(page, ['Tab'])).toEqual(['Used on 2 forms']);

    await page.keyboard.press('ArrowUp');
    await page.waitForChanges();
    expect(await focused(page)).toBe('Share');
  });

  it('closes the menu on Shift+Tab from the trigger, moving focus before it', async () => {
    const page = await setUp();
    await open(page);

    expect(await press(page, ['Shift+Tab'])).toEqual(['before']);
    expect(await expanded(page)).toBe('false');
  });

  it('closes the menu on Tab from the trigger when every item is disabled', async () => {
    const page = await setUp({
      items: `
        <pds-dropdown-menu-item disabled>Edit</pds-dropdown-menu-item>
        <pds-dropdown-menu-item disabled>Share</pds-dropdown-menu-item>
      `,
    });
    await open(page);

    expect(await press(page, ['Tab'])).toEqual(['after']);
    expect(await expanded(page)).toBe('false');
  });

  it('closes the menu on Shift+Tab when opening it left focus outside the menu, as a click does in Safari', async () => {
    const page = await setUp();
    await page.$eval('#trigger', (el: HTMLElement) => el.click());
    await page.waitForChanges();
    expect(await expanded(page)).toBe('true');
    expect(await page.evaluate(() => document.activeElement === document.body)).toBe(true);

    await press(page, ['Shift+Tab']);

    expect(await expanded(page)).toBe('false');
  });

  it('moves past enabled items that refuse focus, closing the menu after the last', async () => {
    const page = await setUp({
      items: `
        <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
        <pds-dropdown-menu-item style="display: none">Hidden</pds-dropdown-menu-item>
        <pds-dropdown-menu-item>Share</pds-dropdown-menu-item>
        <a>No link</a>
      `,
    });
    await open(page);

    expect(await press(page, ['Tab', 'Tab', 'Tab'])).toEqual(['Edit', 'Share', 'after']);
    expect(await expanded(page)).toBe('false');
  });

  it.each([
    ['Shift+Tab from the first item', 'Home', 'Shift+Tab', 'trigger'],
    ['Escape from an item', 'Home', 'Escape', 'trigger'],
    ['Tab from the last item', 'End', 'Tab', 'after'],
  ] as const)('keeps focus on the page with a pds-chip trigger on %s', async (_, jump, key, expected) => {
    const page = await setUp({
      trigger: '<pds-chip slot="trigger" id="trigger" component-id="trigger" variant="dropdown">Actions</pds-chip>',
    });
    await open(page);
    await page.keyboard.press(jump);
    await page.waitForChanges();

    if (key === 'Shift+Tab') await press(page, ['Shift+Tab']);
    else await page.keyboard.press(key);
    await page.waitForChanges();

    expect(await expanded(page)).toBe('false');
    expect(await focused(page)).toBe(expected);
  });

  it('moves past a pds-button trigger on Tab from the last item', async () => {
    const page = await setUp({ trigger: '<pds-button slot="trigger" id="trigger">Actions</pds-button>' });
    await open(page);
    await page.keyboard.press('End');
    await page.waitForChanges();

    expect(await press(page, ['Tab'])).toEqual(['after']);
    expect(await expanded(page)).toBe('false');
  });

  it('keeps Tab inside a pds-modal when the trigger is its last control', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-modal component-id="modal">
        <div slot="header">Header</div>
        <button type="button" id="modal-first">First in modal</button>
        <pds-dropdown-menu>
          <button type="button" slot="trigger" id="trigger">Actions</button>
          <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
          <pds-dropdown-menu-item>Share</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      </pds-modal>
    `);
    await (await page.find('pds-modal')).callMethod('showModal');
    await page.waitForChanges();
    await open(page);

    expect(await press(page, ['Tab', 'Tab', 'Tab'])).toEqual(['Edit', 'Share', 'modal-first']);
    expect(await expanded(page)).toBe('false');
  });

  it("leaves a pds-popover's panel after the last item when the menu is its last control", async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-popover component-id="pop">
        <button type="button" slot="trigger" id="pop-trigger">Filters</button>
        <div>
          <button type="button" id="pop-first">Reset</button>
          <pds-dropdown-menu>
            <button type="button" slot="trigger" id="trigger">Actions</button>
            <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
            <pds-dropdown-menu-item>Share</pds-dropdown-menu-item>
          </pds-dropdown-menu>
        </div>
      </pds-popover>
      <button type="button" id="after">After</button>
    `);
    await page.click('#pop-trigger');
    await page.waitForFunction(() => document.getElementById('pop-portal')?.style.display === 'block');
    await open(page);

    expect(await press(page, ['Tab', 'Tab', 'Tab'])).toEqual(['Edit', 'Share', 'after']);
    expect(await expanded(page)).toBe('false');
  });
});

describe('pds-dropdown-menu accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger">Toggle Menu</button>
        <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
        <pds-dropdown-menu-item>Item 2</pds-dropdown-menu-item>
      </pds-dropdown-menu>
    `);
    const triggerButton = await page.find('button[slot="trigger"]');
    await triggerButton.click();
    await page.waitForChanges();
    await page.waitForFunction(
      () => {
        const dropdown = document.querySelector('pds-dropdown-menu');
        const panel = dropdown?.shadowRoot?.querySelector('pds-box');
        return panel !== null && !panel.classList.contains('is-hidden');
      },
      { timeout: 2000 },
    );
    // `aria-required-children` is disabled here: the menu uses `role="menu"` but
    // slotted `pds-dropdown-menu-item` elements render `role="none"` — remove once
    // menu items expose `role="menuitem"`.
    const violations = await runAxe(page, {
      rules: { 'aria-required-children': { enabled: false } },
    });
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-dropdown-menu header slot', () => {
  type AXNode = { role: string; name?: string; children?: AXNode[] };

  const findRole = (node: AXNode, role: string): AXNode | undefined =>
    node.role === role ? node : node.children?.map((child) => findRole(child, role)).find(Boolean);

  const textIn = (node: AXNode): string[] => [
    ...(node.role === 'StaticText' && node.name ? [node.name] : []),
    ...(node.children ?? []).flatMap(textIn),
  ];

  const openMenuWithHeader = async () => {
    const page = await newE2EPage();
    const warnings: string[] = [];
    page.on('console', (message) => warnings.push(message.text()));
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger" id="trigger">Account</button>
        <div slot="header">
          <span>Jane Doe</span>
          <span>jane@example.com</span>
        </div>
        <pds-dropdown-menu-item>Account settings</pds-dropdown-menu-item>
        <pds-dropdown-menu-item>Log out</pds-dropdown-menu-item>
      </pds-dropdown-menu>
    `);
    await page.click('#trigger');
    await page.waitForChanges();
    return { page, warnings };
  };

  it('exposes header content outside the menu, without warning', async () => {
    const { page, warnings } = await openMenuWithHeader();

    const tree = (await page.accessibility.snapshot({ interestingOnly: false })) as AXNode;
    const menu = findRole(tree, 'menu');

    expect(textIn(tree)).toContain('jane@example.com');
    expect(textIn(menu)).toEqual(['Account settings', 'Log out']);
    expect(warnings.filter((text) => text.includes('Unexpected element'))).toEqual([]);
  });

  it('moves focus from the trigger past the header to the first item', async () => {
    const { page } = await openMenuWithHeader();

    await page.keyboard.press('Tab');
    await page.waitForChanges();

    expect(await page.evaluate(() => document.activeElement?.textContent?.trim())).toBe('Account settings');
  });

  it('start-aligns header content inside a centered container', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="text-align: center">
        <pds-dropdown-menu>
          <button slot="trigger">Account</button>
          <div slot="header" id="header">Jane Doe</div>
          <pds-dropdown-menu-item>Account settings</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      </div>
    `);

    expect(await page.$eval('#header', (el) => getComputedStyle(el).textAlign)).toBe('start');
  });

  it('keeps raw item styles off header and trigger elements', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger" id="trigger" style="padding: 0">Account</button>
        <a slot="header" id="header" href="#profile">Jane Doe</a>
        <a href="#settings" id="item">Account settings</a>
      </pds-dropdown-menu>
    `);
    const box = (selector: string) =>
      page.$eval(selector, (el) => {
        const { display, padding, margin } = getComputedStyle(el);
        return { display, padding, margin };
      });

    expect((await box('#header')).display).toBe('inline');
    expect(await box('#item')).toEqual({ display: 'flex', padding: '8px', margin: '3px' });
    expect(await box('#trigger')).toEqual({ display: 'inline-block', padding: '0px', margin: '0px' });
  });

  it('keeps the destructive item color off the trigger, but still dims a disabled trigger and ignores clicks on it', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger" class="destructive" id="destructive-trigger">Actions</button>
        <a href="#delete" class="destructive" id="destructive-item">Delete</a>
      </pds-dropdown-menu>
      <pds-dropdown-menu>
        <pds-box slot="trigger" role="button" aria-disabled="true" id="disabled-trigger">Unavailable</pds-box>
        <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
      </pds-dropdown-menu>
    `);
    const style = (selector: string, property: 'color' | 'opacity') =>
      page.$eval(selector, (el, property) => getComputedStyle(el)[property], property);

    const danger = await page.evaluate(() => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--pine-color-danger)';
      document.body.appendChild(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    });

    expect(await style('#destructive-item', 'color')).toBe(danger);
    expect(await style('#destructive-trigger', 'color')).not.toBe(danger);
    expect(await style('#disabled-trigger', 'opacity')).toBe('0.5');

    await page.click('#disabled-trigger');
    await page.waitForChanges();
    expect(await page.$eval('#disabled-trigger', (el) => el.getAttribute('aria-expanded'))).toBe('false');
  });

  it('has no axe violations', async () => {
    const { page } = await openMenuWithHeader();

    // Same exclusion as above: `aria-required-children` fails on the items, not the header.
    const violations = await runAxe(page, {
      rules: { 'aria-required-children': { enabled: false } },
    });
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-dropdown-menu informational items', () => {
  type AXNode = { role: string; name?: string; disabled?: boolean; children?: AXNode[] };

  const findAll = (node: AXNode, role: string): AXNode[] => [
    ...(node.role === role ? [node] : []),
    ...(node.children ?? []).flatMap((child) => findAll(child, role)),
  ];

  const openMenu = async (items: string) => {
    const page = await newE2EPage();
    const warnings: string[] = [];
    page.on('console', (message) => warnings.push(message.text()));
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger" id="trigger">Used on</button>
        ${items}
      </pds-dropdown-menu>
      <div style="height: 3000px"></div>
    `);
    await page.click('#trigger');
    await page.waitForChanges();
    return { page, warnings };
  };

  const usedOnItems = `
    <pds-dropdown-menu-item href="#offers">3 offers</pds-dropdown-menu-item>
    <pds-dropdown-menu-item informational>2 forms</pds-dropdown-menu-item>
    <pds-dropdown-menu-item disabled>1 coupon</pds-dropdown-menu-item>
    <pds-dropdown-menu-item informational href="#products">4 products</pds-dropdown-menu-item>
  `;

  const focusedItem = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
    page.evaluate(() => {
      const host = document.activeElement;
      let inner = host;
      while (inner?.shadowRoot?.activeElement) inner = inner.shadowRoot.activeElement;
      return { text: host?.textContent?.trim(), role: inner?.getAttribute('role') ?? inner?.tagName.toLowerCase() };
    });

  it('reaches informational items with the arrow keys and skips disabled ones, without warning', async () => {
    const { page, warnings } = await openMenu(usedOnItems);

    const visited = [];
    for (let i = 0; i < 4; i += 1) {
      await page.keyboard.press('ArrowDown');
      await page.waitForChanges();
      visited.push(await focusedItem(page));
    }

    expect(visited).toEqual([
      { text: '3 offers', role: 'a' },
      { text: '2 forms', role: 'menuitem' },
      { text: '4 products', role: 'menuitem' },
      { text: '3 offers', role: 'a' },
    ]);
    expect(warnings.filter((text) => text.includes('Unexpected element'))).toEqual([]);
  });

  it('does nothing on Enter or Space', async () => {
    const { page } = await openMenu(usedOnItems);
    const clickSpy = await page.spyOnEvent('pdsClick');
    const url = page.url();
    for (let i = 0; i < 3; i += 1) await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    expect(await focusedItem(page)).toEqual({ text: '4 products', role: 'menuitem' });

    await page.keyboard.press('Enter');
    await page.keyboard.press('Space');
    await page.waitForChanges();

    expect(clickSpy).not.toHaveReceivedEvent();
    expect(page.url()).toBe(url);
    expect(await page.evaluate(() => window.scrollY)).toBe(0);
    expect(await page.$eval('#trigger', (el) => el.getAttribute('aria-expanded'))).toBe('true');
    expect(await focusedItem(page)).toEqual({ text: '4 products', role: 'menuitem' });
  });

  it('closes on Escape and returns focus to the trigger', async () => {
    const { page } = await openMenu(usedOnItems);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    expect(await focusedItem(page)).toEqual({ text: '2 forms', role: 'menuitem' });

    await page.keyboard.press('Escape');
    await page.waitForChanges();

    expect(await page.$eval('#trigger', (el) => el.getAttribute('aria-expanded'))).toBe('false');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('trigger');
  });

  describe('in a menu of only informational items', () => {
    const onlyInformational = `
      <pds-dropdown-menu-item informational>3 offers</pds-dropdown-menu-item>
      <pds-dropdown-menu-item informational>2 forms</pds-dropdown-menu-item>
      <pds-dropdown-menu-item informational disabled>1 coupon</pds-dropdown-menu-item>
    `;

    it.each(['Tab', 'ArrowDown'] as const)('moves focus from the trigger into the menu with %s', async (key) => {
      const { page } = await openMenu(onlyInformational);

      await page.keyboard.press(key);
      await page.waitForChanges();

      expect(await focusedItem(page)).toEqual({ text: '3 offers', role: 'menuitem' });
    });

    it('has no axe violations', async () => {
      const { page } = await openMenu(onlyInformational);

      expect(formatViolations(await runAxe(page))).toBe('');
    });
  });

  it('renders undimmed, with no hover background', async () => {
    const { page } = await openMenu(`
      <pds-dropdown-menu-item id="action">Remove tag</pds-dropdown-menu-item>
      <pds-dropdown-menu-item id="info" informational>2 forms</pds-dropdown-menu-item>
    `);
    // The hover background eases in; reduced motion reads it at its end state.
    await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
    await ensureHoverStyles(page);
    const hoveredBackground = async (selector: string) => {
      await page.hover(selector);
      return page.$eval(selector, (el) =>
        getComputedStyle(el.shadowRoot!.querySelector('.pds-dropdown-menu-item__content')!).backgroundColor,
      );
    };

    expect(await page.$eval('#info', (el) => getComputedStyle(el).opacity)).toBe('1');
    expect(await page.$eval('#info', (el) => getComputedStyle(el).cursor)).toBe('default');
    expect(await hoveredBackground('#action')).not.toBe('rgba(0, 0, 0, 0)');
    expect(await hoveredBackground('#info')).toBe('rgba(0, 0, 0, 0)');
  });

  it('exposes informational items to assistive tech as disabled menu items', async () => {
    const { page } = await openMenu(usedOnItems);

    const tree = (await page.accessibility.snapshot({ interestingOnly: false })) as AXNode;
    const [menu] = findAll(tree, 'menu');
    const menuItems = findAll(menu, 'menuitem').map(({ name, disabled }) => ({ name, disabled }));

    expect(menuItems).toEqual([
      { name: '2 forms', disabled: true },
      { name: '4 products', disabled: true },
    ]);
  });

  it('has no axe violations in a mixed menu', async () => {
    const { page } = await openMenu(usedOnItems);

    // `aria-required-children` is disabled here for the linked and button items, which still render
    // `role="none"` hosts around a link or button. The informational-only menu above runs it.
    const violations = await runAxe(page, {
      rules: { 'aria-required-children': { enabled: false } },
    });
    expect(formatViolations(violations)).toBe('');
  });
});

// A script that keeps changing what the menu puts back would keep both running forever in
// microtasks; the menu gives up after a few rounds instead of hanging the page.
describe('pds-dropdown-menu with a script fighting its trigger ARIA', () => {
  it('gives up, and keeps the page responsive', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger" id="trigger">Toggle Menu</button>
        <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
      </pds-dropdown-menu>
    `);
    await page.evaluate(() => {
      const w = window as unknown as { pineWarnings: string[] };
      w.pineWarnings = [];
      const warn = console.warn;
      console.warn = (...args: unknown[]) => {
        w.pineWarnings.push(String(args[0] === '%s' ? args[1] : args[0]));
        warn(...args);
      };
    });

    await page.$eval('#trigger', (el) => {
      new MutationObserver(() => {
        if (el.getAttribute('aria-expanded') !== 'true') el.setAttribute('aria-expanded', 'true');
      }).observe(el, { attributes: true, attributeFilter: ['aria-expanded'] });
      el.setAttribute('aria-expanded', 'true');
    });
    await page.waitForChanges();

    expect(await page.evaluate(() => 'responsive')).toBe('responsive');
    expect((await page.evaluate(() => (window as unknown as { pineWarnings: string[] }).pineWarnings)).filter((text) => text.startsWith('pds-dropdown-menu: stopped restoring'))).toHaveLength(1);
    // The other script wins.
    expect(await page.$eval('#trigger', (el) => el.getAttribute('aria-expanded'))).toBe('true');
  });
});

describe('pds-dropdown-menu in ordinary use', () => {
  it("doesn't warn about restoring its trigger ARIA", async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-dropdown-menu>
        <button slot="trigger" id="trigger">Toggle Menu</button>
        <pds-dropdown-menu-item>Item 1</pds-dropdown-menu-item>
      </pds-dropdown-menu>
    `);
    const warnings: string[] = [];
    page.on('console', (message) => warnings.push(message.text()));

    for (let i = 0; i < 4; i += 1) {
      await page.click('#trigger');
      await page.waitForChanges();
    }
    await page.$eval('#trigger', (el) => el.removeAttribute('aria-expanded'));
    await page.waitForChanges();

    expect(await page.$eval('#trigger', (el) => el.getAttribute('aria-expanded'))).toBe('false');
    expect(warnings.filter((text) => text.includes('stopped restoring'))).toEqual([]);
  });
});

// A menu in a scrolling container, such as a row menu in a table that scrolls sideways, closes once
// its trigger scrolls out of view rather than float away from it.
describe('pds-dropdown-menu when its trigger scrolls out of view', () => {
  // The trigger is given a width, as it otherwise stretches the whole scrolled width and its centre,
  // where a click lands, is out of view. Its inset keeps the panel clear of the window's edge, where
  // the panel stops following it.
  const scroller = `
    <div id="scroller" style="width: 300px; overflow: auto;">
      <div style="width: 1500px; padding: 8px 8px 8px 100px;">
        <pds-dropdown-menu>
          <button slot="trigger" id="trigger" style="width: 100px;">Actions</button>
          <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
          <pds-dropdown-menu-item>Delete</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      </div>
    </div>
  `;

  const isOpen = (page: E2EPage) =>
    page.evaluate(() => !document.querySelector('pds-dropdown-menu').shadowRoot.querySelector('pds-box').classList.contains('is-hidden'));

  // autoUpdate hears the scroll on the next frame and works out the position after that.
  const settle = (page: E2EPage) =>
    page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50)))));

  // A close is waited for, rather than settled, so a slow run doesn't fail it.
  const closed = (page: E2EPage) =>
    page.waitForFunction(() => document.querySelector('pds-dropdown-menu').shadowRoot.querySelector('pds-box').classList.contains('is-hidden'));

  const openMenu = async (content: string) => {
    const page = await newE2EPage();
    await page.setContent(content);
    await page.click('#trigger');
    await page.waitForChanges();
    await settle(page);
    expect(await isOpen(page)).toBe(true);
    return page;
  };

  const panelLeft = (page: E2EPage) =>
    page.evaluate(() => document.querySelector('pds-dropdown-menu').shadowRoot.querySelector('pds-box').getBoundingClientRect().left);

  it('stays open once opened, beside its trigger', async () => {
    const page = await openMenu(scroller);
    await settle(page);

    expect(await isOpen(page)).toBe(true);
    const triggerLeft = await page.$eval('#trigger', (el) => el.getBoundingClientRect().left);
    expect(Math.round(await panelLeft(page))).toBe(Math.round(triggerLeft));
  });

  it('stays open, following the trigger, while the trigger is still in view', async () => {
    const page = await openMenu(scroller);
    const before = await panelLeft(page);

    await page.$eval('#scroller', (el) => { el.scrollLeft = 40; });
    await settle(page);

    expect(await isOpen(page)).toBe(true);
    // The panel moved with the trigger, so the scroll was heard and its position worked out.
    expect(Math.round(before - (await panelLeft(page)))).toBe(40);
  });

  it('closes once the trigger scrolls out of its scrolling container', async () => {
    const page = await openMenu(scroller);

    await page.$eval('#scroller', (el) => { el.scrollLeft = 800; });
    await closed(page);

    expect(await isOpen(page)).toBe(false);
    expect(await page.$eval('#trigger', (el) => el.getAttribute('aria-expanded'))).toBe('false');
  });

  // A row menu in a table that scrolls sideways, whose scroll container is in the table's shadow root.
  it("closes once the trigger scrolls out of a responsive pds-table's scroll container", async () => {
    const page = await openMenu(`
      <div style="width: 300px;">
        <pds-table responsive="true">
          <pds-table-head>
            <pds-table-head-cell>Actions</pds-table-head-cell>
            <pds-table-head-cell><div style="width: 1500px;">Wide column</div></pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>
                <pds-dropdown-menu>
                  <button slot="trigger" id="trigger" style="width: 100px;">Actions</button>
                  <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
                </pds-dropdown-menu>
              </pds-table-cell>
              <pds-table-cell>Wide cell</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);

    const scrolled = await page.$eval('pds-table', (el) => {
      const container = el.shadowRoot.querySelector('.pds-table-responsive-container');
      container.scrollLeft = 1000;
      return container.scrollLeft;
    });
    expect(scrolled).toBeGreaterThan(500);
    await closed(page);

    expect(await isOpen(page)).toBe(false);
  });

  it('closes once the window scrolls the trigger out of view', async () => {
    const page = await openMenu(`
      <div style="height: 3000px; padding: 8px;">
        <pds-dropdown-menu>
          <button slot="trigger" id="trigger">Actions</button>
          <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      </div>
    `);
    expect(await isOpen(page)).toBe(true);

    await page.evaluate(() => window.scrollTo(0, 2000));
    await closed(page);

    expect(await isOpen(page)).toBe(false);
  });

  it('returns focus from an item to the trigger without scrolling it back into view', async () => {
    const page = await openMenu(scroller);
    await page.keyboard.press('ArrowDown');
    await page.waitForChanges();

    await page.$eval('#scroller', (el) => { el.scrollLeft = 800; });
    await closed(page);

    expect(await isOpen(page)).toBe(false);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('trigger');
    expect(await page.$eval('#scroller', (el) => el.scrollLeft)).toBe(800);
  });

  // Waits for the trigger to be scrolled back into its scrolling container.
  const triggerInView = (page: E2EPage) =>
    page.waitForFunction(() => {
      const scroller = document.querySelector('#scroller').getBoundingClientRect();
      const trigger = document.querySelector('#trigger').getBoundingClientRect();
      return trigger.left >= scroller.left && trigger.right <= scroller.right;
    });

  it('scrolls the trigger into view when a script opens it with the trigger out of view, then closes when it leaves', async () => {
    const page = await newE2EPage();
    await page.setContent(scroller);
    await page.$eval('#scroller', (el) => { el.scrollLeft = 800; });
    await page.$eval('#trigger', (el: HTMLElement) => el.click());
    await page.waitForChanges();
    await triggerInView(page);
    await settle(page);

    expect(await isOpen(page)).toBe(true);
    const triggerLeft = await page.$eval('#trigger', (el) => el.getBoundingClientRect().left);
    expect(Math.round(await panelLeft(page))).toBe(Math.round(triggerLeft));

    await page.$eval('#scroller', (el) => { el.scrollLeft = 800; });
    await closed(page);

    expect(await isOpen(page)).toBe(false);
  });

  it('scrolls the trigger back into view when reopened from the keyboard after it scrolled away', async () => {
    const page = await openMenu(scroller);
    await page.keyboard.press('ArrowDown');
    await page.waitForChanges();
    await page.$eval('#scroller', (el) => { el.scrollLeft = 800; });
    await closed(page);
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('trigger');

    await page.keyboard.press('Enter');
    await page.waitForChanges();
    await triggerInView(page);
    await settle(page);

    expect(await isOpen(page)).toBe(true);
    expect(await page.$eval('#trigger', (el) => el.getAttribute('aria-expanded'))).toBe('true');
    const triggerLeft = await page.$eval('#trigger', (el) => el.getBoundingClientRect().left);
    expect(Math.round(await panelLeft(page))).toBe(Math.round(triggerLeft));
  });

  // Pinch-zoom shrinks the visual viewport but not the layout viewport the menu measures against.
  it('stays open while a pinch-zoomed page is panned away from its trigger', async () => {
    const page = await openMenu(`
      <div style="padding: 8px;">
        <pds-dropdown-menu>
          <button slot="trigger" id="trigger">Actions</button>
          <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      </div>
    `);
    const cdp = await page.createCDPSession();
    await cdp.send('Emulation.setPageScaleFactor', { pageScaleFactor: 4 });
    // A gesture over the panel is a real scroll the panel (now `overscroll-behavior: contain`)
    // legitimately consumes, rather than the visual-viewport pan this test means to simulate, so
    // (195, 145) is chosen clear of it — CDP validates gesture coordinates against the already
    // zoomed viewport (800 / 4, 600 / 4), not the unzoomed one.
    await cdp.send('Input.synthesizeScrollGesture', { x: 195, y: 145, xDistance: -2000, yDistance: -2000, speed: 4000 });
    await settle(page);

    // The visual viewport has panned clear of the trigger, which is still in the layout viewport.
    const { triggerRight, triggerBottom, offsetLeft, offsetTop } = await page.evaluate(() => {
      const rect = document.querySelector('#trigger').getBoundingClientRect();
      return { triggerRight: rect.right, triggerBottom: rect.bottom, offsetLeft: window.visualViewport.offsetLeft, offsetTop: window.visualViewport.offsetTop };
    });
    expect(offsetLeft > triggerRight || offsetTop > triggerBottom).toBe(true);
    await settle(page);

    expect(await isOpen(page)).toBe(true);
  });

  it('returns focus to the control inside a pds-chip trigger without scrolling it back into view', async () => {
    const page = await openMenu(scroller.replace(
      '<button slot="trigger" id="trigger" style="width: 100px;">Actions</button>',
      '<pds-chip slot="trigger" id="trigger" variant="dropdown">Actions</pds-chip>',
    ));
    await page.keyboard.press('ArrowDown');
    await page.waitForChanges();

    await page.$eval('#scroller', (el) => { el.scrollLeft = 800; });
    await closed(page);

    expect(await isOpen(page)).toBe(false);
    expect(await page.$eval('#trigger', (el) => el.shadowRoot.activeElement?.tagName)).toBe('BUTTON');
    expect(await page.$eval('#scroller', (el) => el.scrollLeft)).toBe(800);
  });

  it('opens again after closing, and closes again when scrolled out', async () => {
    const page = await openMenu(scroller);
    await page.$eval('#scroller', (el) => { el.scrollLeft = 800; });
    await closed(page);
    await page.$eval('#scroller', (el) => { el.scrollLeft = 0; });
    await page.click('#trigger');
    await page.waitForChanges();
    await settle(page);
    expect(await isOpen(page)).toBe(true);

    await page.$eval('#scroller', (el) => { el.scrollLeft = 800; });
    await closed(page);

    expect(await isOpen(page)).toBe(false);
  });
});

// A fixed panel taller than the room beside its trigger is capped to that room and scrolls inside
// itself, so its last items can still be reached without scrolling the page.
describe('pds-dropdown-menu taller than the room beside its trigger', () => {
  const longMenu = (style = '') => `
    <style>${style}</style>
    <div style="padding: 8px;">
      <pds-dropdown-menu>
        <button slot="trigger" id="trigger">Actions</button>
        ${Array.from({ length: 30 }, (_, i) => `<pds-dropdown-menu-item>Item ${i + 1}</pds-dropdown-menu-item>`).join('')}
      </pds-dropdown-menu>
    </div>
  `;

  const panelRect = (page: E2EPage) =>
    page.evaluate(() => {
      const rect = document.querySelector('pds-dropdown-menu').shadowRoot.querySelector('pds-box').getBoundingClientRect();
      return { top: rect.top, bottom: rect.bottom, height: rect.height };
    });

  const openLongMenu = async (style = '') => {
    const page = await newE2EPage();
    await page.setViewport({ width: 800, height: 400 });
    await page.setContent(longMenu(style));
    await page.click('#trigger');
    await page.waitForChanges();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50)))));
    return page;
  };

  it('caps the panel to the window and scrolls inside it', async () => {
    const page = await openLongMenu();

    expect((await panelRect(page)).bottom).toBeLessThanOrEqual(400);
    const scrolls = await page.evaluate(() => {
      const panel = document.querySelector('pds-dropdown-menu').shadowRoot.querySelector('pds-box');
      return panel.scrollHeight > panel.clientHeight;
    });
    expect(scrolls).toBe(true);
  });

  it('scrolls the panel to the item that keyboard navigation focuses', async () => {
    const page = await openLongMenu();
    await page.keyboard.press('End');
    await page.waitForChanges();

    const { panel, item } = await page.evaluate(() => {
      const items = document.querySelectorAll('pds-dropdown-menu-item');
      const panelEl = document.querySelector('pds-dropdown-menu').shadowRoot.querySelector('pds-box');
      return { panel: panelEl.getBoundingClientRect().toJSON(), item: items[items.length - 1].getBoundingClientRect().toJSON() };
    });
    expect(item.top).toBeGreaterThanOrEqual(panel.top);
    expect(item.bottom).toBeLessThanOrEqual(panel.bottom);
  });

  it('keeps a smaller max-height set through the menu-panel part', async () => {
    const page = await openLongMenu('pds-dropdown-menu::part(menu-panel) { max-height: 120px; }');

    expect(Math.round((await panelRect(page)).height)).toBe(120);
  });

  it('caps a larger max-height set through the menu-panel part to the window', async () => {
    const page = await openLongMenu('pds-dropdown-menu::part(menu-panel) { max-height: 500px; }');

    expect((await panelRect(page)).bottom).toBeLessThanOrEqual(400);
  });

  it('contains scroll chaining, so overscrolling the panel does not scroll the page', async () => {
    const page = await openLongMenu();

    const overscrollBehavior = await page.evaluate(() => {
      const panel = document.querySelector('pds-dropdown-menu').shadowRoot.querySelector('pds-box');
      return getComputedStyle(panel).overscrollBehaviorBlock;
    });
    expect(overscrollBehavior).toBe('contain');
  });

  it('keeps the panel scrolled where the user left it across a reposition', async () => {
    // A small scroll of an ancestor that leaves the trigger in view still triggers `autoUpdate`'s
    // reposition, which re-measures and reapplies `max-height` — this must not reset `scrollTop`.
    // The trigger is given a width, as it otherwise stretches the scrolled width and its centre,
    // where a click lands, is out of view.
    const page = await newE2EPage();
    await page.setViewport({ width: 800, height: 400 });
    await page.setContent(`
      <div id="scroller" style="width: 300px; overflow: auto;">
        <div style="width: 1500px; padding: 8px 8px 8px 100px;">
          <pds-dropdown-menu>
            <button slot="trigger" id="trigger" style="width: 100px;">Actions</button>
            ${Array.from({ length: 30 }, (_, i) => `<pds-dropdown-menu-item>Item ${i + 1}</pds-dropdown-menu-item>`).join('')}
          </pds-dropdown-menu>
        </div>
      </div>
    `);
    await page.click('#trigger');
    await page.waitForChanges();
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50)))));

    await page.evaluate(() => {
      (document.querySelector('pds-dropdown-menu').shadowRoot.querySelector('pds-box') as HTMLElement).scrollTop = 200;
    });

    await page.$eval('#scroller', (el) => { el.scrollLeft = 10; });
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(resolve, 50)))));

    const scrollTop = await page.evaluate(
      () => document.querySelector('pds-dropdown-menu').shadowRoot.querySelector('pds-box').scrollTop,
    );
    expect(scrollTop).toBe(200);
  });
});

describe('pds-dropdown-menu inside a shadow root', () => {
  type Page = Awaited<ReturnType<typeof newE2EPage>>;

  const setUp = async () => {
    const page = await newE2EPage();
    await page.setContent('<button type="button" id="page-outside">Page outside</button><div id="host-here"></div>');
    await page.evaluate(() => {
      customElements.define(
        'menu-shadow-host',
        class extends HTMLElement {
          constructor() {
            super();
            this.attachShadow({ mode: 'open' }).innerHTML = `
              <input id="before" aria-label="Before" />
              <pds-dropdown-menu>
                <pds-button slot="trigger" id="trigger">Actions</pds-button>
                <pds-dropdown-menu-item id="edit">Edit</pds-dropdown-menu-item>
                <pds-dropdown-menu-item id="share">Share</pds-dropdown-menu-item>
                <pds-dropdown-menu-item id="delete">Delete</pds-dropdown-menu-item>
              </pds-dropdown-menu>
              <input id="after" aria-label="After" style="display: block; margin-top: 300px;" />
            `;
          }
        },
      );
      document.getElementById('host-here')!.appendChild(document.createElement('menu-shadow-host'));
    });
    await page.waitForChanges();
    return page;
  };

  const click = async (page: Page, id: string) => {
    await (await page.find(`menu-shadow-host >>> #${id}`)).click();
    await page.waitForChanges();
  };

  const press = async (page: Page, keys: string[]) => {
    const visited: string[] = [];
    for (const key of keys) {
      const [modifier, main] = key.includes('+') ? key.split('+') : [null, key];
      if (modifier) await page.keyboard.down(modifier as 'Shift');
      await page.keyboard.press(main as 'Tab');
      if (modifier) await page.keyboard.up(modifier as 'Shift');
      await page.waitForChanges();
      visited.push(await focused(page));
    }
    return visited;
  };

  const focused = (page: Page) =>
    page.evaluate(() => {
      const root = document.querySelector('menu-shadow-host')!.shadowRoot!;
      return (root.activeElement ?? document.activeElement)?.id;
    });

  const expanded = (page: Page) =>
    page.evaluate(() =>
      document.querySelector('menu-shadow-host')!.shadowRoot!.getElementById('trigger')!.getAttribute('aria-expanded'),
    );

  const openFromKeyboard = async (page: Page) => {
    await page.evaluate(() => (document.querySelector('menu-shadow-host')!.shadowRoot!.getElementById('before') as HTMLElement).focus());
    expect(await press(page, ['Tab', 'Enter'])).toEqual(['trigger', 'trigger']);
    expect(await expanded(page)).toBe('true');
  };

  it('stays open after the trigger is clicked, and closes on a second click', async () => {
    const page = await setUp();

    await click(page, 'trigger');
    expect(await expanded(page)).toBe('true');

    await click(page, 'trigger');
    expect(await expanded(page)).toBe('false');
  });

  it.each([
    ['in the same shadow root', 'after'],
    ['on the page', 'page-outside'],
  ])('closes on a click %s, leaving focus where it lands', async (_, outside) => {
    const page = await setUp();
    await click(page, 'trigger');
    expect(await expanded(page)).toBe('true');

    if (outside === 'page-outside') {
      await page.click('#page-outside');
      await page.waitForChanges();
    } else {
      await click(page, outside);
    }

    expect(await expanded(page)).toBe('false');
    expect(await focused(page)).toBe(outside);
  });

  it('emits pdsClick from a clicked item and stays open', async () => {
    const page = await setUp();
    await click(page, 'trigger');
    const clickSpy = await page.spyOnEvent('pdsClick');

    await click(page, 'share');

    expect(clickSpy).toHaveReceivedEventTimes(1);
    expect(clickSpy.lastEvent.detail).toMatchObject({ itemIndex: 1, content: 'Share' });
    expect(await expanded(page)).toBe('true');
  });

  it.each(['Enter', 'Space'])('opens from the trigger on %s', async (key) => {
    const page = await setUp();
    await page.evaluate(() => (document.querySelector('menu-shadow-host')!.shadowRoot!.getElementById('before') as HTMLElement).focus());

    expect(await press(page, ['Tab', key])).toEqual(['trigger', 'trigger']);
    expect(await expanded(page)).toBe('true');
  });

  it('moves between the items with the arrow keys, Home and End', async () => {
    const page = await setUp();
    await openFromKeyboard(page);

    expect(await press(page, ['ArrowDown', 'ArrowDown', 'ArrowUp', 'End', 'ArrowDown', 'Home', 'ArrowUp'])).toEqual([
      'edit',
      'share',
      'edit',
      'delete',
      'edit',
      'edit',
      'delete',
    ]);
    expect(await expanded(page)).toBe('true');
  });

  it('moves through the items on Tab, then closes and moves past the trigger after the last', async () => {
    const page = await setUp();
    await openFromKeyboard(page);

    expect(await press(page, ['Tab', 'Tab', 'Tab'])).toEqual(['edit', 'share', 'delete']);
    expect(await expanded(page)).toBe('true');

    expect(await press(page, ['Tab'])).toEqual(['after']);
    expect(await expanded(page)).toBe('false');
  });

  it('moves back through the items on Shift+Tab, then closes and returns to the trigger before the first', async () => {
    const page = await setUp();
    await openFromKeyboard(page);
    await press(page, ['End']);

    expect(await press(page, ['Shift+Tab', 'Shift+Tab'])).toEqual(['share', 'edit']);
    expect(await expanded(page)).toBe('true');

    expect(await press(page, ['Shift+Tab'])).toEqual(['trigger']);
    expect(await expanded(page)).toBe('false');
  });

  it('closes on Shift+Tab from the trigger, moving focus before it', async () => {
    const page = await setUp();
    await openFromKeyboard(page);

    expect(await press(page, ['Shift+Tab'])).toEqual(['before']);
    expect(await expanded(page)).toBe('false');
  });

  it('closes on Escape from an item and returns focus to the trigger', async () => {
    const page = await setUp();
    await openFromKeyboard(page);
    await press(page, ['ArrowDown']);

    expect(await press(page, ['Escape'])).toEqual(['trigger']);
    expect(await expanded(page)).toBe('false');
  });

  it('has no axe violations while open', async () => {
    const page = await setUp();
    await click(page, 'trigger');
    expect(await expanded(page)).toBe('true');

    // Same exception as the light-DOM check above: slotted items render `role="none"` hosts.
    const violations = await runAxe(page, {
      rules: { 'aria-required-children': { enabled: false } },
    });
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-dropdown-menu with slots passed through from a wrapper', () => {
  const setUp = async (lightDom: string, menuContent = '<slot name="trigger" slot="trigger"></slot><slot name="header" slot="header"></slot><slot></slot>') => {
    const page = await newE2EPage();
    const warnings: string[] = [];
    page.on('console', (message) => warnings.push(message.text()));
    await page.setContent('<button type="button" id="before">Before</button><div id="host-here"></div><button type="button" id="after">After</button>');
    await page.evaluate(
      (lightDom, menuContent) => {
        customElements.define(
          'menu-slot-wrapper',
          class extends HTMLElement {
            constructor() {
              super();
              this.attachShadow({ mode: 'open' }).innerHTML = `<pds-dropdown-menu>${menuContent}</pds-dropdown-menu>`;
            }
          },
        );
        const wrapper = document.createElement('menu-slot-wrapper');
        wrapper.innerHTML = lightDom;
        document.getElementById('host-here')!.appendChild(wrapper);
      },
      lightDom,
      menuContent,
    );
    await page.waitForChanges();
    return { page, warnings };
  };

  const itemsAndTrigger = `
    <pds-button slot="trigger" id="trigger">Actions</pds-button>
    <pds-dropdown-menu-item id="edit">Edit</pds-dropdown-menu-item>
    <pds-dropdown-menu-item id="share">Share</pds-dropdown-menu-item>
    <pds-dropdown-menu-item id="delete">Delete</pds-dropdown-menu-item>
  `;

  const press = async (page: E2EPage, keys: string[]) => {
    const visited: string[] = [];
    for (const key of keys) {
      const [modifier, main] = key.includes('+') ? key.split('+') : [null, key];
      if (modifier) await page.keyboard.down(modifier as 'Shift');
      await page.keyboard.press(main as 'Tab');
      if (modifier) await page.keyboard.up(modifier as 'Shift');
      await page.waitForChanges();
      visited.push(await focused(page));
    }
    return visited;
  };

  const focused = (page: E2EPage) =>
    page.evaluate(() => {
      const active = document.activeElement;
      return (active?.tagName === 'MENU-SLOT-WRAPPER' ? active.shadowRoot!.activeElement : active)?.id;
    });

  const expanded = (page: E2EPage) => page.$eval('#trigger', (el) => el.getAttribute('aria-expanded'));

  const headerHidden = (page: E2EPage) =>
    page.evaluate(() =>
      document
        .querySelector('menu-slot-wrapper')!
        .shadowRoot!.querySelector('pds-dropdown-menu')!
        .shadowRoot!.querySelector('.pds-dropdown-menu__header')!
        .classList.contains('is-hidden'),
    );

  const openFromKeyboard = async (page: E2EPage) => {
    await page.focus('#before');
    expect(await press(page, ['Tab', 'Enter'])).toEqual(['trigger', 'trigger']);
    expect(await expanded(page)).toBe('true');
  };

  it('opens from the passed-through trigger and sets its ARIA', async () => {
    const { page } = await setUp(itemsAndTrigger);

    expect(await page.$eval('#trigger', (el) => el.getAttribute('aria-haspopup'))).toBe('menu');

    await page.click('#trigger');
    await page.waitForChanges();
    expect(await expanded(page)).toBe('true');

    await page.click('#trigger');
    await page.waitForChanges();
    expect(await expanded(page)).toBe('false');
  });

  it('moves between the passed-through items with the arrow keys, without warning', async () => {
    const { page, warnings } = await setUp(itemsAndTrigger);
    await openFromKeyboard(page);

    expect(await press(page, ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowUp'])).toEqual([
      'edit',
      'share',
      'delete',
      'edit',
      'delete',
    ]);
    expect(warnings.filter((text) => text.includes('Unexpected element'))).toEqual([]);
  });

  it('emits pdsClick from a clicked passed-through item and stays open', async () => {
    const { page } = await setUp(itemsAndTrigger);
    await page.click('#trigger');
    await page.waitForChanges();
    const clickSpy = await page.spyOnEvent('pdsClick');

    await page.click('#share');
    await page.waitForChanges();

    expect(clickSpy).toHaveReceivedEventTimes(1);
    expect(clickSpy.lastEvent.detail).toMatchObject({ itemIndex: 1, content: 'Share' });
    expect(await expanded(page)).toBe('true');
  });

  it('styles a passed-through raw item as an item, and leaves a passed-through raw trigger its own styles', async () => {
    const { page } = await setUp(`
      <button slot="trigger" id="trigger" style="padding: 0">Actions</button>
      <a href="#edit" id="raw-item">Edit</a>
    `);
    const box = (selector: string) =>
      page.$eval(selector, (el) => {
        const { display, padding, margin } = getComputedStyle(el);
        return { display, padding, margin };
      });

    expect(await box('#raw-item')).toEqual({ display: 'flex', padding: '8px', margin: '3px' });
    expect(await box('#trigger')).toEqual({ display: 'inline-block', padding: '0px', margin: '0px' });
  });

  it("doesn't show a header for a passed-through header slot with nothing in it", async () => {
    const { page } = await setUp(itemsAndTrigger);

    expect(await headerHidden(page)).toBe(true);
  });

  it('shows content passed through the header slot', async () => {
    const { page } = await setUp(`<div slot="header">Jane Doe</div>${itemsAndTrigger}`);

    expect(await headerHidden(page)).toBe(false);
  });

  it("reaches the wrapper's own items and passed-through items added later, in order", async () => {
    const { page } = await setUp(
      itemsAndTrigger,
      '<slot name="trigger" slot="trigger"></slot><slot></slot><pds-dropdown-menu-item id="own">Own</pds-dropdown-menu-item>',
    );
    await page.evaluate(() => {
      const item = document.createElement('pds-dropdown-menu-item');
      item.id = 'added';
      item.textContent = 'Added';
      document.querySelector('menu-slot-wrapper')!.appendChild(item);
    });
    await page.waitForChanges();
    await openFromKeyboard(page);

    expect(await press(page, ['ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown', 'ArrowDown'])).toEqual([
      'edit',
      'share',
      'delete',
      'added',
      'own',
    ]);
  });

  it("emits each item's place in the menu as pdsClick's itemIndex, counting the wrapper's own items after passed-through ones", async () => {
    const { page } = await setUp(
      itemsAndTrigger,
      '<slot name="trigger" slot="trigger"></slot><slot></slot><pds-dropdown-menu-item id="own">Own</pds-dropdown-menu-item>',
    );
    await page.click('#trigger');
    await page.waitForChanges();
    const clickSpy = await page.spyOnEvent('pdsClick');

    for (const selector of ['#edit', '#delete', 'menu-slot-wrapper >>> #own']) {
      await (await page.find(selector)).click();
      await page.waitForChanges();
    }

    expect(clickSpy.events.map((event) => event.detail.itemIndex)).toEqual([0, 2, 3]);
  });

  it('moves through the passed-through items on Tab, then closes and moves past the trigger after the last', async () => {
    const { page } = await setUp(itemsAndTrigger);
    await openFromKeyboard(page);

    expect(await press(page, ['Tab', 'Tab', 'Tab'])).toEqual(['edit', 'share', 'delete']);
    expect(await expanded(page)).toBe('true');

    expect(await press(page, ['Tab'])).toEqual(['after']);
    expect(await expanded(page)).toBe('false');
  });

  it('moves back through the passed-through items on Shift+Tab, then closes and returns to the trigger before the first', async () => {
    const { page } = await setUp(itemsAndTrigger);
    await openFromKeyboard(page);
    await press(page, ['End']);

    expect(await press(page, ['Shift+Tab', 'Shift+Tab'])).toEqual(['share', 'edit']);
    expect(await expanded(page)).toBe('true');

    expect(await press(page, ['Shift+Tab'])).toEqual(['trigger']);
    expect(await expanded(page)).toBe('false');
  });

  it('closes on Escape from a passed-through item and returns focus to the trigger', async () => {
    const { page } = await setUp(itemsAndTrigger);
    await openFromKeyboard(page);
    await press(page, ['ArrowDown']);

    expect(await press(page, ['Escape'])).toEqual(['trigger']);
    expect(await expanded(page)).toBe('false');
  });

  it('has no axe violations while open', async () => {
    const { page } = await setUp(itemsAndTrigger);
    await page.click('#trigger');
    await page.waitForChanges();
    expect(await expanded(page)).toBe('true');

    // Same exception as the light-DOM check above: slotted items render `role="none"` hosts.
    const violations = await runAxe(page, {
      rules: { 'aria-required-children': { enabled: false } },
    });
    expect(formatViolations(violations)).toBe('');
  });
});
