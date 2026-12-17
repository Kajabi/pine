import { newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../utils/test/axe';

describe('pds-drawer', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-drawer component-id="test"><div>Content</div></pds-drawer>`);

    const drawer = await page.find('pds-drawer');
    expect(drawer).toHaveClass('hydrated');
  });

  it('opens the inner dialog when open is set', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-drawer component-id="test"><div>Content</div></pds-drawer>`);

    const drawer = await page.find('pds-drawer');
    drawer.setProperty('open', true);
    await page.waitForChanges();

    const dialog = await page.find('pds-drawer pds-modal dialog');
    expect(await dialog.getProperty('open')).toBe(true);
  });

  it('opens the inner dialog when open is already set on initial render', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-drawer component-id="test" open><div>Content</div></pds-drawer>`);
    await page.waitForChanges();

    const dialog = await page.find('pds-drawer pds-modal dialog');
    expect(await dialog.getProperty('open')).toBe(true);
  });

  // The modal's out-of-top-layer backdrop scrolls when the modal overflows; the drawer's panel
  // is sized to the viewport, so the backdrop has nothing to scroll even with tall content.
  // The modal blurs the page from a ::before layer when it's outside the top layer; a drawer keeps
  // the page unblurred, so that layer must go too, not just the backdrop's own filter.
  it('does not blur the page behind it', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-drawer component-id="test" open><p>Panel</p></pds-drawer>`);
    await page.waitForChanges();

    const blur = await page.$eval('pds-drawer .pds-modal__backdrop', (backdrop: HTMLElement) => ({
      own: getComputedStyle(backdrop).backdropFilter,
      layer: getComputedStyle(backdrop, '::before').backdropFilter,
      layerContent: getComputedStyle(backdrop, '::before').content,
    }));
    expect(blur.own).toBe('none');
    expect(blur.layer === 'none' || blur.layerContent === 'none').toBe(true);
  });

  it('does not scroll its backdrop when its content is taller than the viewport', async () => {
    const page = await newE2EPage();
    await page.setViewport({ width: 1280, height: 300 });
    await page.setContent(
      `<pds-drawer component-id="test" open><div style="height: 900px">Tall content</div></pds-drawer>`,
    );
    await page.waitForChanges();

    const backdropOverflows = await page.$eval(
      'pds-drawer .pds-modal__backdrop',
      (backdrop: HTMLElement) => backdrop.scrollHeight > backdrop.clientHeight,
    );
    expect(backdropOverflows).toBe(false);
  });

  it('opens as non-modal — not in the top layer, aria-modal false', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-drawer component-id="test"><div>Content</div></pds-drawer>`);

    const drawer = await page.find('pds-drawer');
    drawer.setProperty('open', true);
    await page.waitForChanges();

    const state = await page.evaluate(() => {
      const dialog = document.querySelector('pds-drawer pds-modal dialog') as HTMLDialogElement;
      return { isModal: dialog.matches(':modal'), ariaModal: dialog.getAttribute('aria-modal') };
    });
    expect(state.isModal).toBe(false);
    expect(state.ariaModal).toBe('false');
  });

  describe('modal', () => {
    const openModal = async (attrs = '') => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <button id="page-button" style="position:fixed;top:0;left:0;width:50px;height:50px;">Page button</button>
        <pds-drawer component-id="test" modal ${attrs}>
          <pds-modal-content>
            <button id="first">First</button>
            <button id="last">Last</button>
          </pds-modal-content>
        </pds-drawer>
      `);
      const drawer = await page.find('pds-drawer');
      drawer.setProperty('open', true);
      await page.waitForChanges();
      return { page, drawer };
    };

    it('opens in the top layer, with aria-modal true', async () => {
      const { page } = await openModal();
      const state = await page.evaluate(() => {
        const dialog = document.querySelector('pds-drawer pds-modal dialog') as HTMLDialogElement;
        return { isModal: dialog.matches(':modal'), ariaModal: dialog.getAttribute('aria-modal') };
      });
      expect(state).toEqual({ isModal: true, ariaModal: 'true' });
    });

    it('dims the page and blocks it, like a modal', async () => {
      const { page } = await openModal();
      const state = await page.evaluate(() => {
        const backdrop = document.querySelector('pds-drawer pds-modal .pds-modal__backdrop') as HTMLElement;
        const button = document.getElementById('page-button')!;
        button.focus();
        return {
          background: getComputedStyle(backdrop).backgroundColor,
          hitsPageButton: document.elementFromPoint(10, 10) === button,
          pageButtonFocused: document.activeElement === button,
        };
      });
      expect(state.background).not.toBe('rgba(0, 0, 0, 0)');
      expect(state.hitsPageButton).toBe(false);
      expect(state.pageButtonFocused).toBe(false);
    });

    for (const [name, attrs] of [
      ['', ''],
      [', even with initial-focus="none"', 'initial-focus="none"'],
    ]) {
      it(`moves focus into the drawer on open${name}`, async () => {
        const { page } = await openModal(attrs);
        await new Promise(resolve => setTimeout(resolve, 150));
        expect(await page.evaluate(() => document.activeElement?.id)).toBe('first');
      });
    }

    it('shows a popover inside the drawer above it, where it can be clicked', async () => {
      const page = await newE2EPage();
      await page.setViewport({ width: 1200, height: 800 });
      await page.setContent(`
        <pds-drawer component-id="test" modal>
          <pds-modal-content>
            <pds-popover component-id="pop"><button slot="trigger" id="pop-trigger">Open</button><div><button id="pop-inside">Inside</button></div></pds-popover>
          </pds-modal-content>
        </pds-drawer>
      `);
      const drawer = await page.find('pds-drawer');
      drawer.setProperty('open', true);
      await page.waitForChanges();
      await (await page.find('#pop-trigger')).click();
      await page.waitForChanges();
      await page.waitForFunction(() => document.getElementById('pop-portal')?.style.display === 'block');

      const hitsInside = await page.evaluate(() => {
        const rect = document.getElementById('pop-inside')!.getBoundingClientRect();
        return document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.id === 'pop-inside';
      });
      expect(hitsInside).toBe(true);
    });

    it('keeps Tab inside the drawer', async () => {
      const { page } = await openModal();
      await page.evaluate(() => (document.getElementById('last') as HTMLElement).focus());
      await page.keyboard.press('Tab');
      expect(await page.evaluate(() => document.activeElement?.id)).toBe('first');

      await page.keyboard.down('Shift');
      await page.keyboard.press('Tab');
      await page.keyboard.up('Shift');
      expect(await page.evaluate(() => document.activeElement?.id)).toBe('last');
    });

    it('still docks to its side at its size', async () => {
      const { page } = await openModal('side="start" size="sm"');
      const rect = await page.evaluate(() => {
        const panel = (document.querySelector('pds-drawer pds-modal .pds-modal') as HTMLElement).getBoundingClientRect();
        return { left: Math.round(panel.left), width: Math.round(panel.width), height: Math.round(panel.height) };
      });
      expect(rect).toEqual({ left: 0, width: 360, height: 800 });
    });

    it('closes on a click on its backdrop', async () => {
      const { page, drawer } = await openModal();
      const closeSpy = await page.spyOnEvent('pdsDrawerClose');
      await page.mouse.click(10, 10);
      await page.waitForChanges();
      expect(await drawer.getProperty('open')).toBe(false);
      expect(closeSpy).toHaveReceivedEvent();
    });

    it('stays open on a backdrop click when lightDismiss is false', async () => {
      const { page, drawer } = await openModal('light-dismiss="false"');
      await page.mouse.click(10, 10);
      await page.waitForChanges();
      expect(await drawer.getProperty('open')).toBe(true);
    });

    it('closes on Escape', async () => {
      const { page, drawer } = await openModal();
      await page.evaluate(() => (document.getElementById('first') as HTMLElement).focus());
      await page.keyboard.press('Escape');
      await page.waitForChanges();
      expect(await drawer.getProperty('open')).toBe(false);
    });

    it('stays open on Escape when lightDismiss is false', async () => {
      const { page, drawer } = await openModal('light-dismiss="false"');
      await page.evaluate(() => (document.getElementById('first') as HTMLElement).focus());
      await page.keyboard.press('Escape');
      await page.waitForChanges();
      expect(await drawer.getProperty('open')).toBe(true);
    });

    it('has no axe violations when open', async () => {
      const { page } = await openModal();
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });

  describe('side', () => {
    it('docks to the inline-end edge by default', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-drawer component-id="test" open><div>Content</div></pds-drawer>`);
      await page.waitForChanges();

      const justifyContent = await page.evaluate(() => {
        const backdrop = document.querySelector('pds-drawer pds-modal .pds-modal__backdrop') as HTMLElement;
        return getComputedStyle(backdrop).justifyContent;
      });
      expect(justifyContent).toBe('flex-end');
    });

    it('docks to the inline-start edge when side is start', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-drawer component-id="test" side="start" open><div>Content</div></pds-drawer>`);
      await page.waitForChanges();

      const justifyContent = await page.evaluate(() => {
        const backdrop = document.querySelector('pds-drawer pds-modal .pds-modal__backdrop') as HTMLElement;
        return getComputedStyle(backdrop).justifyContent;
      });
      expect(justifyContent).toBe('flex-start');
    });
  });

  describe('size', () => {
    it('uses the sm width', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-drawer component-id="test" size="sm" open><div>Content</div></pds-drawer>`);
      await page.waitForChanges();

      const width = await page.evaluate(() => {
        const panel = document.querySelector('pds-drawer pds-modal .pds-modal') as HTMLElement;
        return getComputedStyle(panel).width;
      });
      expect(width).toBe('360px');
    });

    it('uses the md width by default', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-drawer component-id="test" open><div>Content</div></pds-drawer>`);
      await page.waitForChanges();

      const width = await page.evaluate(() => {
        const panel = document.querySelector('pds-drawer pds-modal .pds-modal') as HTMLElement;
        return getComputedStyle(panel).width;
      });
      expect(width).toBe('500px');
    });
  });

  it('leaves the page interactive — the backdrop does not intercept clicks outside the panel', async () => {
    // Mirrors pds-modal's own "lets a higher z-index overlay paint above the
    // non-modal dialog" check: a non-blocking area is proven by hit-testing,
    // not by a click actually landing (jsdom/Puppeteer click() dispatches a
    // trusted click regardless of what visually overlaps it).
    const page = await newE2EPage();
    await page.setContent(`
      <button id="page-button" style="position:fixed;top:0;left:0;width:50px;height:50px;">Page button</button>
      <pds-drawer component-id="test" open><div>Content</div></pds-drawer>
    `);
    await page.waitForChanges();

    const hitsPageButton = await page.evaluate(() => {
      const button = document.getElementById('page-button');
      return document.elementFromPoint(10, 10) === button;
    });
    expect(hitsPageButton).toBe(true);
  });

  // A body-mounted dropdown opened from the drawer is portaled into the drawer's dialog, its nearest,
  // under the click-through backdrop. Only the backdrop itself lets clicks through to the page. The
  // trigger sits left of the panel's own edge so part of the list opens over the page, not the panel —
  // a click there only proves the fix if a fallen-through click would have landed on the page, not on
  // the (already-clickable) panel underneath.
  it("lets a combobox's portaled dropdown take clicks, including the part that overhangs the page", async () => {
    const page = await newE2EPage();
    await page.setViewport({ width: 1200, height: 800 });
    await page.setContent(`
      <pds-drawer component-id="test" open>
        <div style="position:fixed;top:100px;left:600px;">
          <pds-combobox component-id="fruit" label="Fruit" trigger="button" mode="select-only" dropdown-mount="body">
            <option value="apple">Apple</option>
            <option value="pear">Pear</option>
          </pds-combobox>
        </div>
      </pds-drawer>
    `);
    await page.waitForChanges();

    const panelLeft = () =>
      page.evaluate(
        () => (document.querySelector('pds-drawer pds-modal .pds-modal') as HTMLElement).getBoundingClientRect().left,
      );
    expect(await panelLeft()).toBeGreaterThan(600);

    await (await page.find('pds-combobox >>> .pds-combobox__button-trigger')).click();
    await page.waitForChanges();
    // Floating UI places the list after it opens; hit-test where it ends up.
    await page.waitForFunction(() => {
      const root = document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot;
      const listbox = root?.querySelector<HTMLElement>('.pds-combobox__listbox');
      return Boolean(listbox?.style.top) && Array.from(root!.querySelectorAll('[role="option"]')).some((option) => option.getBoundingClientRect().height > 0);
    });

    const hit = await page.evaluate((panelLeft: number) => {
      const portal = document.querySelector<HTMLElement>('.pds-combobox-dropdown-portal')!;
      const option = Array.from(portal.shadowRoot!.querySelectorAll<HTMLElement>('[role="option"]')).find((candidate) => candidate.textContent?.trim() === 'Pear')!;
      const rect = option.getBoundingClientRect();
      // Inside the option, but left of the panel's own edge -- over the page, not the panel.
      const x = rect.x + 10;
      const y = rect.y + rect.height / 2;
      const inner = portal.shadowRoot!.elementFromPoint(x, y);
      return {
        x,
        y,
        overPage: x < panelLeft,
        inDialog: Boolean(portal.closest('dialog')),
        onPortal: document.elementFromPoint(x, y) === portal,
        onOption: Boolean(inner && option.contains(inner)),
      };
    }, await panelLeft());
    expect(hit.overPage).toBe(true);
    expect(hit.inDialog).toBe(true);
    expect(hit.onPortal).toBe(true);
    expect(hit.onOption).toBe(true);

    await page.mouse.click(hit.x, hit.y);
    await page.waitForChanges();
    expect(await (await page.find('pds-combobox')).getProperty('value')).toBe('pear');
    expect(await (await page.find('pds-drawer')).getProperty('open')).toBe(true);
  });

  // In a form, a popover's panel goes at the end of the dialog, so its buttons don't submit the form.
  it("lets a popover's panel in the drawer's dialog take clicks", async () => {
    const page = await newE2EPage();
    await page.setViewport({ width: 1200, height: 800 });
    await page.setContent(`
      <pds-drawer component-id="test" open>
        <form>
          <pds-popover component-id="pop"><button type="button" slot="trigger" id="pop-trigger">Open</button><div><button type="button" id="pop-inside">Inside</button></div></pds-popover>
        </form>
      </pds-drawer>
    `);
    await page.waitForChanges();
    await (await page.find('#pop-trigger')).click();
    await page.waitForChanges();
    await page.waitForFunction(() => document.getElementById('pop-portal')?.style.display === 'block');

    const hit = await page.evaluate(() => {
      const portal = document.getElementById('pop-portal')!;
      const rect = document.getElementById('pop-inside')!.getBoundingClientRect();
      return {
        inDialog: portal.parentElement?.localName === 'dialog',
        onButton: document.elementFromPoint(rect.x + rect.width / 2, rect.y + rect.height / 2)?.id === 'pop-inside',
      };
    });
    expect(hit.inDialog).toBe(true);
    expect(hit.onButton).toBe(true);
  });

  describe('lightDismiss', () => {
    it('does not steal focus from a page field the user just clicked', async () => {
      // Regression: hideModal() runs on the next frame under Stencil's async
      // task queue, by which point the browser has already focused whatever
      // the user's click landed on. Restoring previousActiveElement there
      // would pull focus back to the (now closed) drawer's opener instead of
      // leaving it on the field the user actually clicked.
      const page = await newE2EPage();
      await page.setContent(`
        <button id="trigger">Open</button>
        <input id="page-input" />
        <pds-drawer component-id="test"><button id="inside">Inside</button></pds-drawer>
      `);

      await page.evaluate(() => (document.getElementById('trigger') as HTMLElement)?.focus());
      const drawer = await page.find('pds-drawer');
      drawer.setProperty('open', true);
      await page.waitForChanges();
      await new Promise((resolve) => setTimeout(resolve, 150));

      const pageInput = await page.find('#page-input');
      await pageInput.click();
      await page.waitForChanges();
      await new Promise((resolve) => setTimeout(resolve, 150));

      expect(await drawer.getProperty('open')).toBe(false);
      const activeId = await page.evaluate(() => document.activeElement?.id);
      expect(activeId).toBe('page-input');
    });

    it('closes on a pointerdown outside the drawer by default', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <button id="page-button">Page button</button>
        <pds-drawer component-id="test" open><div>Content</div></pds-drawer>
      `);
      await page.waitForChanges();

      const drawer = await page.find('pds-drawer');
      expect(await drawer.getProperty('open')).toBe(true);

      const pageButton = await page.find('#page-button');
      await pageButton.click();
      await page.waitForChanges();

      expect(await drawer.getProperty('open')).toBe(false);
    });

    it('does not close on an outside pointerdown when lightDismiss is false', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <button id="page-button">Page button</button>
        <pds-drawer component-id="test" open light-dismiss="false"><div>Content</div></pds-drawer>
      `);
      await page.waitForChanges();

      const drawer = await page.find('pds-drawer');
      const pageButton = await page.find('#page-button');
      await pageButton.click();
      await page.waitForChanges();

      expect(await drawer.getProperty('open')).toBe(true);
    });

    it('does not close on a pointerdown inside the drawer', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-drawer component-id="test" open><button id="inside">Inside</button></pds-drawer>
      `);
      await page.waitForChanges();

      const drawer = await page.find('pds-drawer');
      const inside = await page.find('#inside');
      await inside.click();
      await page.waitForChanges();

      expect(await drawer.getProperty('open')).toBe(true);
    });

    it('does not close on a pointerdown inside a popover opened from within the drawer', async () => {
      // Regression: pds-popover portals its content to document.body, so a
      // plain `this.el.contains()` check sees it as "outside" even though it
      // belongs to an overlay the drawer's own content opened.
      const page = await newE2EPage();
      await page.setContent(`
        <pds-drawer component-id="test" open>
          <pds-popover component-id="inner-popover">
            <button slot="trigger">Open popover</button>
            <p id="popover-text">Popover content</p>
          </pds-popover>
        </pds-drawer>
      `);
      await page.waitForChanges();

      const drawer = await page.find('pds-drawer');
      const trigger = await page.find('pds-drawer button[slot="trigger"]');
      await trigger.click();
      await page.waitForChanges();

      const portaledText = await page.find('#inner-popover-portal #popover-text');
      await portaledText.click();
      await page.waitForChanges();

      expect(await drawer.getProperty('open')).toBe(true);
    });

    // Regression: a confirm dialog opened from inside the drawer but mounted
    // as a sibling at the document root — not nested in the drawer's own
    // content — is neither a descendant of the drawer nor on the portaled
    // overlay list above, so without the fix it reads as "outside" and a
    // click inside it, or on its own backdrop, closes the drawer underneath.
    it('does not close on a pointerdown inside a sibling pds-modal (e.g. a confirm dialog)', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-drawer component-id="test" open><div>Content</div></pds-drawer>
        <pds-modal component-id="confirm"><button id="confirm-button">Confirm</button></pds-modal>
      `);
      await page.waitForChanges();

      const drawer = await page.find('pds-drawer');
      const confirm = await page.find('pds-modal[component-id="confirm"]');
      await confirm.callMethod('showModal');
      await page.waitForChanges();

      const confirmButton = await page.find('#confirm-button');
      await confirmButton.click();
      await page.waitForChanges();

      expect(await drawer.getProperty('open')).toBe(true);
    });

    it('does not close on a pointerdown on a sibling pds-modal\'s own backdrop', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-drawer component-id="test" open><div>Content</div></pds-drawer>
        <pds-modal component-id="confirm"><button id="confirm-button">Confirm</button></pds-modal>
      `);
      await page.waitForChanges();

      const drawer = await page.find('pds-drawer');
      const confirm = await page.find('pds-modal[component-id="confirm"]');
      await confirm.callMethod('showModal');
      await page.waitForChanges();

      await page.evaluate(() => {
        const backdrop = document.querySelector('pds-modal[component-id="confirm"] .pds-modal__backdrop') as HTMLElement;
        backdrop.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      });
      await page.waitForChanges();

      expect(await drawer.getProperty('open')).toBe(true);
    });
  });

  describe('nested pds-modal', () => {
    it('does not close when a nested pds-modal (e.g. a confirm dialog) opens and closes', async () => {
      // Regression: pdsModalOpen/pdsModalClose bubble, so a confirm dialog
      // rendered inside the drawer's own content would otherwise trigger the
      // drawer's own open/close handlers too.
      const page = await newE2EPage();
      await page.setContent(`
        <pds-drawer component-id="test" open>
          <pds-modal component-id="confirm">
            <button id="confirm-trigger">Open confirm</button>
          </pds-modal>
        </pds-drawer>
      `);
      await page.waitForChanges();

      const drawer = await page.find('pds-drawer');
      const closeSpy = await drawer.spyOnEvent('pdsDrawerClose');
      const openSpy = await drawer.spyOnEvent('pdsDrawerOpen');

      const confirm = await page.find('pds-modal[component-id="confirm"]');
      await confirm.callMethod('showModal');
      await page.waitForChanges();
      await new Promise((resolve) => setTimeout(resolve, 150));

      expect(await drawer.getProperty('open')).toBe(true);
      expect(closeSpy).toHaveReceivedEventTimes(0);
      expect(openSpy).toHaveReceivedEventTimes(0);

      await confirm.callMethod('hideModal');
      await page.waitForChanges();

      expect(await drawer.getProperty('open')).toBe(true);
      expect(closeSpy).toHaveReceivedEventTimes(0);
    });
  });

  describe('Escape', () => {
    it('closes the drawer by default', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-drawer component-id="test" open><div>Content</div></pds-drawer>`);
      await page.waitForChanges();

      const drawer = await page.find('pds-drawer');
      await page.keyboard.press('Escape');
      await page.waitForChanges();

      expect(await drawer.getProperty('open')).toBe(false);
    });

    it('does not close the drawer when lightDismiss is false', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-drawer component-id="test" open light-dismiss="false"><div>Content</div></pds-drawer>`);
      await page.waitForChanges();

      const drawer = await page.find('pds-drawer');
      await page.keyboard.press('Escape');
      await page.waitForChanges();

      expect(await drawer.getProperty('open')).toBe(true);
    });
  });

  describe('initialFocus', () => {
    it('moves focus into the drawer by default', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-drawer component-id="test"><button id="first">First</button></pds-drawer>
      `);
      const drawer = await page.find('pds-drawer');
      drawer.setProperty('open', true);
      await page.waitForChanges();
      await new Promise((resolve) => setTimeout(resolve, 150));

      const activeId = await page.evaluate(() => document.activeElement?.id);
      expect(activeId).toBe('first');
    });

    it('does not move focus when set to none', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <button id="trigger">Trigger</button>
        <pds-drawer component-id="test" initial-focus="none"><button id="first">First</button></pds-drawer>
      `);
      await page.evaluate(() => (document.getElementById('trigger') as HTMLElement)?.focus());

      const drawer = await page.find('pds-drawer');
      drawer.setProperty('open', true);
      await page.waitForChanges();
      await new Promise((resolve) => setTimeout(resolve, 150));

      const activeId = await page.evaluate(() => document.activeElement?.id);
      expect(activeId).toBe('trigger');
    });
  });

  describe('events', () => {
    it('emits pdsDrawerOpen and pdsDrawerClose', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-drawer component-id="test"><div>Content</div></pds-drawer>`);

      const drawer = await page.find('pds-drawer');
      const openSpy = await drawer.spyOnEvent('pdsDrawerOpen');
      const closeSpy = await drawer.spyOnEvent('pdsDrawerClose');

      drawer.setProperty('open', true);
      await page.waitForChanges();
      await new Promise((resolve) => setTimeout(resolve, 150));
      expect(openSpy).toHaveReceivedEvent();

      await page.keyboard.press('Escape');
      await page.waitForChanges();
      expect(closeSpy).toHaveReceivedEvent();
    });

    describe('one event per open and close', () => {
      type Page = Awaited<ReturnType<typeof newE2EPage>>;
      type Drawer = Awaited<ReturnType<Page['find']>>;
      const afterOpenDelay = () => new Promise((resolve) => setTimeout(resolve, 150));
      const events = (page: Page) => page.evaluate(() => (window as Window & { drawerEvents?: string[] }).drawerEvents!.splice(0));

      const openDrawer = async (attrs: string) => {
        const page = await newE2EPage();
        await page.setViewport({ width: 1200, height: 800 });
        await page.setContent(`
          <button id="trigger" style="position:fixed;top:0;left:0;">Trigger</button>
          <pds-drawer component-id="counted" ${attrs}><pds-drawer-content><button id="inside">Inside</button></pds-drawer-content></pds-drawer>
        `);
        await page.evaluate(() => {
          const log: string[] = [];
          (window as Window & { drawerEvents?: string[] }).drawerEvents = log;
          for (const name of ['pdsDrawerOpen', 'pdsDrawerClose']) document.addEventListener(name, () => log.push(name));
        });
        const drawer = await page.find('pds-drawer');
        drawer.setProperty('open', true);
        await page.waitForChanges();
        await afterOpenDelay();
        return { page, drawer };
      };

      const closeRequest = (page: Page) =>
        page.evaluate(() => document.querySelector('pds-drawer dialog')!.dispatchEvent(new Event('cancel', { cancelable: true })));

      for (const [mode, attrs, closings] of [
        ['non-modal', '', [
          ['setting open to false', (_page: Page, drawer: Drawer) => drawer.setProperty('open', false)],
          ['Escape', (page: Page) => page.keyboard.press('Escape')],
          ['a pointerdown outside', (page: Page) => page.mouse.click(10, 10)],
        ]],
        ['modal', 'modal', [
          ['setting open to false', (_page: Page, drawer: Drawer) => drawer.setProperty('open', false)],
          ['Escape', (page: Page) => page.keyboard.press('Escape')],
          ['a click on its backdrop', (page: Page) => page.mouse.click(10, 10)],
          ["the browser's close request", closeRequest],
        ]],
      ] as [string, string, [string, (page: Page, drawer: Drawer) => Promise<unknown> | void][]][]) {
        it(`emits pdsDrawerOpen once on setting open (${mode})`, async () => {
          const { page } = await openDrawer(attrs);
          expect(await events(page)).toEqual(['pdsDrawerOpen']);
        });

        for (const [path, close] of closings) {
          it(`emits pdsDrawerClose once on ${path} (${mode})`, async () => {
            const { page, drawer } = await openDrawer(attrs);
            await events(page);
            await close(page, drawer);
            await page.waitForChanges();
            await afterOpenDelay();
            expect(await drawer.getProperty('open')).toBe(false);
            expect(await events(page)).toEqual(['pdsDrawerClose']);
          });
        }
      }
    });
  });

  describe('layout', () => {
    // Regression: .pds-drawer__header/__footer and .pds-drawer-content all
    // combine width:100% with padding — without box-sizing:border-box, the
    // padding adds on top of 100%, overflowing the panel's own edge instead
    // of being measured inside it.
    it('keeps header, content and footer within the panel width — no padding overflow', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-drawer component-id="layout-drawer" open>
          <pds-drawer-header><pds-text tag="h2">Drawer heading</pds-text></pds-drawer-header>
          <pds-drawer-content><p>Drawer body content.</p></pds-drawer-content>
          <pds-drawer-footer><pds-button variant="primary">Save</pds-button></pds-drawer-footer>
        </pds-drawer>
      `);
      await page.waitForChanges();

      const widths = await page.evaluate(() => {
        const panel = document.querySelector('pds-drawer pds-modal .pds-modal') as HTMLElement;
        const header = document.querySelector('pds-drawer .pds-drawer__header') as HTMLElement;
        const content = document.querySelector('pds-drawer .pds-drawer-content') as HTMLElement;
        const footer = document.querySelector('pds-drawer .pds-drawer__footer') as HTMLElement;
        return {
          panel: panel.getBoundingClientRect().width,
          header: header.getBoundingClientRect().width,
          content: content.getBoundingClientRect().width,
          footer: footer.getBoundingClientRect().width,
        };
      });

      expect(widths.header).toBeLessThanOrEqual(widths.panel);
      expect(widths.content).toBeLessThanOrEqual(widths.panel);
      expect(widths.footer).toBeLessThanOrEqual(widths.panel);
    });
  });

  describe('accessibility', () => {
    it('has no axe violations when open with header, content and footer', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-drawer component-id="a11y-drawer" open>
          <pds-drawer-header><pds-text tag="h2">Drawer heading</pds-text></pds-drawer-header>
          <pds-drawer-content><p>Drawer body content.</p></pds-drawer-content>
          <pds-drawer-footer><pds-button variant="primary">Save</pds-button></pds-drawer-footer>
        </pds-drawer>
      `);
      await page.waitForChanges();

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });
});
