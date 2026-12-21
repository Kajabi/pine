import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../utils/test/axe';

// The toast slides in when it first renders, so a click or hover aimed at it can land beside it.
const waitForSlideIn = (page: E2EPage) =>
  page.waitForFunction(
    () =>
      !document
        .querySelector('pds-toast')!
        .shadowRoot!.getAnimations()
        .some((animation) => (animation as CSSAnimation).animationName === 'pds-toast-animate-in'),
    { timeout: 3000 },
  );

describe('pds-toast', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-toast></pds-toast>');

    const element = await page.find('pds-toast');
    expect(element).toHaveClass('hydrated');
  });

  it('should render with message content', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast">
        <span>This is a test message</span>
      </pds-toast>
    `);

    const element = await page.find('pds-toast');
    expect(element).toHaveClass('hydrated');

    // Use page.evaluate to access shadow DOM directly
    const hasMessageContent = await page.evaluate(() => {
      const toast = document.querySelector('pds-toast');
      const shadowRoot = toast?.shadowRoot;
      const messageElement = shadowRoot?.querySelector('.pds-toast__message');
      return !!messageElement;
    });

    expect(hasMessageContent).toBe(true);

    const textContent = await page.evaluate(() => {
      const toast = document.querySelector('pds-toast');
      return toast?.textContent?.trim();
    });
    expect(textContent).toContain('This is a test message');
  });

  it('should render dismiss button by default', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast">
        Test message
      </pds-toast>
    `);

    const dismissButton = await page.find('pds-toast >>> .pds-toast__button');
    expect(dismissButton).toBeTruthy();

    const ariaLabel = await dismissButton.getAttribute('aria-label');
    expect(ariaLabel).toBe('Dismiss message');
  });

  it('should not render dismiss button when dismissible is false', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" dismissible="false">
        Test message
      </pds-toast>
    `);

    const dismissButton = await page.find('pds-toast >>> .pds-toast__button');
    expect(dismissButton).toBeNull();
  });

  it('should dismiss when dismiss button is clicked', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" duration="0">
        Test message
      </pds-toast>
    `);

    // Wait for component to be ready
    await page.waitForChanges();

    const element = await page.find('pds-toast');
    const dismissButton = await page.find('pds-toast >>> .pds-toast__button');

    // Verify toast is initially visible
    expect(await element.isVisible()).toBe(true);
    await waitForSlideIn(page);

    // Wait for the dismiss itself, not a fixed delay: the animation runs before the event.
    await Promise.all([element.waitForEvent('pdsToastDismissed'), dismissButton.click()]);

    expect(await element.isVisible()).toBe(false);
  });

  it('should emit dismiss event when dismissed', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" duration="0">
        Test message
      </pds-toast>
    `);

    const element = await page.find('pds-toast');
    const dismissButton = await page.find('pds-toast >>> .pds-toast__button');

    // Listen for the dismiss event
    const dismissEvent = await element.spyOnEvent('pdsToastDismissed');

    // The spy records the event however soon it fires; a waitForEvent set up beside the click
    // can miss one that fires first.
    await waitForSlideIn(page);
    await dismissButton.click();
    await page.waitForChanges();
    for (let i = 0; i < 60 && dismissEvent.length === 0; i++) await new Promise(resolve => setTimeout(resolve, 50));

    expect(dismissEvent).toHaveReceivedEventTimes(1);
    expect(dismissEvent).toHaveReceivedEventDetail({ componentId: 'test-toast' });
  });

  it('should auto-dismiss after specified duration', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" duration="500">
        Test message
      </pds-toast>
    `);

    const element = await page.find('pds-toast');

    // Listen for the dismiss event
    const dismissEvent = await element.spyOnEvent('pdsToastDismissed');

    // Verify toast is initially visible
    expect(await element.isVisible()).toBe(true);

    // Wait for the auto-dismiss: the 500ms duration, then the animation. The spy has listened
    // since before the timer could fire, and next() returns an event it already received. next()
    // has no timeout of its own, so race it: a broken auto-dismiss fails here, not at Jest's limit.
    await Promise.race([
      dismissEvent.next(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('pdsToastDismissed never fired')), 3000)),
    ]);
    await page.waitForChanges();

    expect(dismissEvent).toHaveReceivedEventTimes(1);
    expect(await element.isVisible()).toBe(false);
  });

  it('should not auto-dismiss when duration is 0', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" duration="0">
        Test message
      </pds-toast>
    `);

    const element = await page.find('pds-toast');

    // Listen for the dismiss event
    const dismissEvent = await element.spyOnEvent('pdsToastDismissed');

    // Verify toast is initially visible
    expect(await element.isVisible()).toBe(true);

    // Wait longer than a typical auto-dismiss duration
    await new Promise((resolve) => setTimeout(resolve, 1000));

    // Verify toast was NOT auto-dismissed
    expect(dismissEvent).toHaveReceivedEventTimes(0);
    expect(await element.isVisible()).toBe(true);
  });

  it('should render with icon when provided', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" icon="info">
        Test message with icon
      </pds-toast>
    `);

    const iconElement = await page.find('pds-toast >>> .pds-toast__icon');
    expect(iconElement).toBeTruthy();

    const iconName = await iconElement.getAttribute('name');
    expect(iconName).toBe('info');
  });

  it('should render loading type with spinner', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" type="loading">
        Loading message
      </pds-toast>
    `);

    const toastElement = await page.find('pds-toast >>> .pds-toast');
    const loaderElement = await page.find('pds-toast >>> .pds-toast__loader');
    const spinnerElement = await page.find('pds-toast >>> .pds-toast__loader-spinner');

    expect(toastElement).toHaveClass('pds-toast--loading');
    expect(loaderElement).toBeTruthy();
    expect(spinnerElement).toBeTruthy();
  });

  it('should render danger type with correct styling', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" type="danger">
        Error message
      </pds-toast>
    `);

    const toastElement = await page.find('pds-toast >>> .pds-toast');
    expect(toastElement).toHaveClass('pds-toast--danger');
  });

  it('should have proper ARIA attributes for accessibility', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast">
        Accessible message
      </pds-toast>
    `);

    const toastElement = await page.find('pds-toast >>> .pds-toast');

    const role = await toastElement.getAttribute('role');
    const ariaLive = await toastElement.getAttribute('aria-live');

    expect(role).toBe('alert');
    expect(ariaLive).toBe('polite');
  });

  it('should handle links within message content', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" duration="0">
        Message with <a href="#test">link</a>
      </pds-toast>
    `);

    const linkElement = await page.find('pds-toast a');
    expect(linkElement).toBeTruthy();

    const href = await linkElement.getAttribute('href');
    expect(href).toBe('#test');

    // Test that link is clickable
    await linkElement.click();
    // In a real scenario, you'd test navigation or event handling
  });

  it('should update when duration property changes', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" duration="0">
        Test message
      </pds-toast>
    `);

    const element = await page.find('pds-toast');

    // Change duration property
    element.setProperty('duration', 500);
    await page.waitForChanges();

    const duration = await element.getProperty('duration');
    expect(duration).toBe(500);
  });

  it('should maintain visibility state correctly', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast" duration="0">
        Test message
      </pds-toast>
    `);

    const element = await page.find('pds-toast');

    // Check initial visibility through DOM
    expect(await element.isVisible()).toBe(true);

    // Check that component has no hidden attribute initially
    const hiddenAttribute = await element.getAttribute('hidden');
    expect(hiddenAttribute).toBeNull();

    // Trigger dismiss, and wait for it to finish rather than for a fixed delay
    const dismissButton = await page.find('pds-toast >>> .pds-toast__button');
    await waitForSlideIn(page);
    await Promise.all([element.waitForEvent('pdsToastDismissed'), dismissButton.click()]);

    // Check final state - should not be visible
    expect(await element.isVisible()).toBe(false);
  });
});

describe('pds-toast auto-dismiss pause', () => {
  const setup = async ({ touch = false } = {}) => {
    const page = await newE2EPage();
    // Set touch before the content: changing hasTouch reloads the page.
    if (touch) await page.setViewport({ width: 800, height: 600, hasTouch: true });
    await page.setContent('<pds-toast component-id="test-toast" duration="1500">Saved. <a href="#undo">Undo</a></pds-toast>');
    const element = await page.find('pds-toast');
    const dismissEvent = await element.spyOnEvent('pdsToastDismissed');
    await waitForSlideIn(page);
    return { page, element, dismissEvent };
  };

  const waitForDismiss = (dismissEvent: Awaited<ReturnType<typeof setup>>['dismissEvent']) =>
    Promise.race([
      dismissEvent.next(),
      new Promise((_, reject) => setTimeout(() => reject(new Error('pdsToastDismissed never fired')), 4000)),
    ]);

  it('stays while the pointer rests on it, and dismisses after the pointer leaves', async () => {
    const { page, element, dismissEvent } = await setup();

    // Hover the drawn toast: the host's center is in the empty space beside it.
    const box = (await (await page.$('pds-toast'))!.boundingBox())!;
    await page.mouse.move(box.x + 30, box.y + 20);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    expect(dismissEvent).toHaveReceivedEventTimes(0);
    expect(await element.isVisible()).toBe(true);

    // The toast sits at the top of the 800x600 viewport; move to empty space below it.
    await page.mouse.move(400, 500);
    await waitForDismiss(dismissEvent);
    await page.waitForChanges();
    expect(await element.isVisible()).toBe(false);
  });

  it('dismisses while the pointer rests in the empty space beside it', async () => {
    const { page, element, dismissEvent } = await setup();
    const toast = await page.evaluate(() => {
      const rect = document.querySelector('pds-toast')!.shadowRoot!.querySelector('.pds-toast')!.getBoundingClientRect();
      return { right: rect.right, y: rect.top + rect.height / 2 };
    });
    const host = (await (await page.$('pds-toast'))!.boundingBox())!;
    const x = toast.right + 40;
    // The point is on the host, which spans the viewport, but outside the drawn toast.
    expect(x).toBeLessThan(host.x + host.width);

    await page.mouse.move(x, toast.y);
    await waitForDismiss(dismissEvent);
    await page.waitForChanges();
    expect(await element.isVisible()).toBe(false);
  });

  it('dismisses after a press is released, even when page code stops the release from bubbling', async () => {
    const { page, element, dismissEvent } = await setup();
    // On the root element, the release stops before it reaches document, wherever it lands.
    await page.evaluate(() => document.documentElement.addEventListener('pointerup', (event) => event.stopPropagation()));
    const box = (await (await page.$('pds-toast'))!.boundingBox())!;

    await page.mouse.move(box.x + 30, box.y + 20);
    await page.mouse.down();
    await page.mouse.move(400, 500);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    expect(dismissEvent).toHaveReceivedEventTimes(0);

    await page.mouse.up();
    await waitForDismiss(dismissEvent);
    await page.waitForChanges();
    expect(await element.isVisible()).toBe(false);
  });

  it('stays while a finger is held on it, and dismisses after it lifts', async () => {
    const { page, element, dismissEvent } = await setup({ touch: true });
    const box = (await (await page.$('pds-toast'))!.boundingBox())!;

    const touch = await page.touchscreen.touchStart(box.x + 30, box.y + box.height / 2);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    expect(dismissEvent).toHaveReceivedEventTimes(0);
    expect(await element.isVisible()).toBe(true);

    await touch.end();
    await waitForDismiss(dismissEvent);
    await page.waitForChanges();
    expect(await element.isVisible()).toBe(false);
  });

  it('dismisses after a tap, which leaves no hover pause behind', async () => {
    const { page, element, dismissEvent } = await setup({ touch: true });
    const box = (await (await page.$('pds-toast'))!.boundingBox())!;

    await page.touchscreen.tap(box.x + 30, box.y + box.height / 2);
    await waitForDismiss(dismissEvent);
    await page.waitForChanges();
    expect(await element.isVisible()).toBe(false);
  });

  // moveBefore keeps focus inside the toast, as a DOM morph does; append blurs it.
  const moveToast = (page: E2EPage, method: 'append' | 'moveBefore' = 'append') =>
    page.evaluate((method) => {
      const container = document.createElement('div') as HTMLDivElement & { moveBefore(node: Node, child: Node | null): void };
      document.body.append(container);
      const toast = document.querySelector('pds-toast')!;
      if (method === 'moveBefore') container.moveBefore(toast, null);
      else container.append(toast);
    }, method);

  it('stays while the pointer rests on it after it is moved, and dismisses after the pointer leaves', async () => {
    const { page, element, dismissEvent } = await setup();
    await moveToast(page);
    // Moving the toast restarts its slide-in.
    await waitForSlideIn(page);

    const box = (await (await page.$('pds-toast'))!.boundingBox())!;
    await page.mouse.move(box.x + 30, box.y + 20);
    await new Promise((resolve) => setTimeout(resolve, 2500));
    expect(dismissEvent).toHaveReceivedEventTimes(0);
    expect(await element.isVisible()).toBe(true);

    await page.mouse.move(400, 500);
    await waitForDismiss(dismissEvent);
    await page.waitForChanges();
    expect(await element.isVisible()).toBe(false);
  });

  it('dismisses when the pointer leaves right after a move, which fires no pointerleave', async () => {
    const { page, element, dismissEvent } = await setup();
    const box = (await (await page.$('pds-toast'))!.boundingBox())!;
    await page.mouse.move(box.x + 30, box.y + 20);

    await moveToast(page);
    await page.mouse.move(400, 500);
    await waitForDismiss(dismissEvent);
    await page.waitForChanges();
    expect(await element.isVisible()).toBe(false);
  });

  it('stays while focus is inside it, and dismisses after focus leaves', async () => {
    const { page, element, dismissEvent } = await setup();

    // Tab to the link in the message, then on to the dismiss button: focus stays inside the toast.
    await page.keyboard.press('Tab');
    await page.keyboard.press('Tab');
    await new Promise((resolve) => setTimeout(resolve, 2500));
    expect(dismissEvent).toHaveReceivedEventTimes(0);
    expect(await element.isVisible()).toBe(true);

    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await waitForDismiss(dismissEvent);
    await page.waitForChanges();
    expect(await element.isVisible()).toBe(false);
  });

  it('stays while focus is inside it through a moveBefore() move, and dismisses after focus leaves', async () => {
    const { page, element, dismissEvent } = await setup();
    await page.keyboard.press('Tab');

    await moveToast(page, 'moveBefore');
    await new Promise((resolve) => setTimeout(resolve, 2500));
    expect(dismissEvent).toHaveReceivedEventTimes(0);
    expect(await element.isVisible()).toBe(true);
    expect(await page.evaluate(() => document.activeElement?.textContent)).toBe('Undo');

    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await waitForDismiss(dismissEvent);
    await page.waitForChanges();
    expect(await element.isVisible()).toBe(false);
  });
});

describe('pds-toast dismiss button', () => {
  // The link ends right where the gap before the dismiss button starts.
  const MESSAGE = 'Your changes were saved to the shared workspace. <a href="#undo">Undo</a>';

  const measure = async (width: number) => {
    const page = await newE2EPage();
    await page.setViewport({ width, height: 600 });
    // No body margin: on a narrow screen the toast is 100vw wide, and the margin would push its end off-screen.
    await page.setContent(`<style>body { margin: 0; }</style><pds-toast component-id="test-toast" duration="0">${MESSAGE}</pds-toast>`);
    await waitForSlideIn(page);
    const geometry = await page.evaluate(() => {
      const root = document.querySelector('pds-toast')!.shadowRoot!;
      const toast = root.querySelector('.pds-toast')!.getBoundingClientRect();
      const button = root.querySelector('.pds-toast__button')!;
      const icon = button.getBoundingClientRect();
      const link = document.querySelector('pds-toast a')!;
      const range = document.createRange();
      range.selectNodeContents(link);
      // On a narrow screen the message clips with an ellipsis, so the link's text can run past what's drawn.
      const message = root.querySelector('.pds-toast__message')!.getBoundingClientRect();
      const linkEnd = Math.min(range.getBoundingClientRect().right, message.right);
      // Walk out from the icon's center to find where the button's hit area starts and ends.
      // Over the icon itself, the hit lands on the pds-icon inside the button.
      const hits = (x: number, y: number) => {
        const el = root.elementFromPoint(x, y);
        return !!el && (el === button || button.contains(el));
      };
      const x = icon.left + icon.width / 2;
      const y = icon.top + icon.height / 2;
      let start = x;
      while (hits(start - 1, y)) start -= 1;
      let end = x;
      while (hits(end + 1, y)) end += 1;
      let top = y;
      while (hits(x, top - 1)) top -= 1;
      let bottom = y;
      while (hits(x, bottom + 1)) bottom += 1;
      // The last pixel hit sits one short of each far edge.
      end += 1;
      bottom += 1;
      return {
        icon: [icon.width, icon.height],
        target: [end - start, bottom - top],
        insideToast: start >= toast.left && end <= toast.right && top >= toast.top && bottom <= toast.bottom,
        clearOfLink: start >= linkEnd,
      };
    });
    return { page, geometry };
  };

  it('has a 44px-wide hit area the toast\'s full height on a wide screen, inside the toast and clear of the message', async () => {
    const { geometry } = await measure(1280);
    expect(geometry).toEqual({ icon: [16, 16], target: [44, 52], insideToast: true, clearOfLink: true });
  });

  it('keeps the hit area inside the toast and clear of the message on a narrow screen', async () => {
    const { geometry } = await measure(375);
    expect(geometry).toEqual({ icon: [16, 16], target: [32, 36], insideToast: true, clearOfLink: true });
  });

  it('activates the link, not the dismiss button, on a click on the link\'s last character', async () => {
    const { page } = await measure(1280);
    const element = await page.find('pds-toast');
    const dismissEvent = await element.spyOnEvent('pdsToastDismissed');
    const point = await page.evaluate(() => {
      const link = document.querySelector('pds-toast a')!;
      link.addEventListener('click', (event) => {
        event.preventDefault();
        (window as unknown as { linkClicked: boolean }).linkClicked = true;
      });
      const range = document.createRange();
      range.setStart(link.firstChild!, link.textContent!.length - 1);
      range.setEnd(link.firstChild!, link.textContent!.length);
      const last = range.getBoundingClientRect();
      return { x: last.right - 1, y: last.top + last.height / 2 };
    });

    await page.mouse.click(point.x, point.y);
    await new Promise((resolve) => setTimeout(resolve, 500));

    expect(await page.evaluate(() => (window as unknown as { linkClicked?: boolean }).linkClicked)).toBe(true);
    expect(dismissEvent).toHaveReceivedEventTimes(0);
  });
});

describe('pds-toast accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-toast component-id="test-toast">
        <span>This is a status message</span>
      </pds-toast>
    `);
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-toast severity', () => {
  const text = (node) => [node.name, ...(node.children ?? []).flatMap(text)].filter(Boolean).join(' ');

  it('announces Error before a danger message, and not the icon name', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-toast type="danger" icon="warning-filled" duration="0">Upload failed</pds-toast>');

    const spoken = text(await page.accessibility.snapshot());
    expect(spoken).toMatch(/Error.*Upload failed/);
    expect(spoken).not.toMatch(/warning filled/);
  });
});

describe('pds-toast danger colors', () => {
  for (const theme of ['light', 'dark']) {
    it(`draws the message, link, icon and dismiss icon white on red in ${theme} mode`, async () => {
      const page = await newE2EPage();
      await page.setContent(
        '<pds-toast type="danger" icon="warning-filled" duration="0">Payment failed. <a href="#retry">Retry</a></pds-toast>',
      );
      await page.evaluate((t) => document.documentElement.setAttribute('data-theme', t), theme);
      await page.waitForChanges();

      const colors = await page.evaluate(() => {
        const root = document.querySelector('pds-toast')!.shadowRoot!;
        // The color, and the opacity it's drawn at: white at the 0.7 resting opacity falls to 2.98:1 on red.
        const color = (el: Element) => `${getComputedStyle(el).color} ${getComputedStyle(el).opacity}`;
        return {
          background: getComputedStyle(root.querySelector('.pds-toast')!).backgroundColor,
          message: color(root.querySelector('.pds-toast__message')!),
          link: color(document.querySelector('pds-toast a')!),
          icon: color(root.querySelector('.pds-toast__icon')!),
          dismiss: color(root.querySelector('.pds-toast__button')!),
        };
      });

      const white = 'rgb(255, 255, 255) 1';
      expect(colors).toEqual({ background: 'rgb(220, 38, 38)', message: white, link: white, icon: white, dismiss: white });
    });
  }
});

describe('pds-toast width', () => {
  const LONG = 'Long content that wraps across the toast so it reaches its widest width, and keeps going past the edge of the screen to be sure.';
  const toastWidth = async (width: number, message: string) => {
    const page = await newE2EPage();
    await page.setViewport({ width, height: 800 });
    await page.setContent(`<pds-toast component-id="toast" duration="0">${message}</pds-toast>`);
    await page.waitForChanges();
    return page.evaluate(
      () => document.querySelector('pds-toast')!.shadowRoot!.querySelector('.pds-toast')!.getBoundingClientRect().width,
    );
  };

  it('is at most 90vw plus its padding on a wide screen', async () => {
    expect(Math.round(await toastWidth(1280, LONG.repeat(3)))).toBe(1280 * 0.9 + 32);
  });

  it('is at least 350px wide on a wide screen', async () => {
    expect(Math.round(await toastWidth(1280, 'Saved'))).toBe(350);
  });

  it('is 52px tall on a wide screen and 36px tall on a narrow screen', async () => {
    const toastHeight = async (width: number) => {
      const page = await newE2EPage();
      await page.setViewport({ width, height: 800 });
      await page.setContent('<pds-toast component-id="toast" duration="0" icon="check-circle-filled">Saved</pds-toast>');
      await page.waitForChanges();
      return page.evaluate(
        () => document.querySelector('pds-toast')!.shadowRoot!.querySelector('.pds-toast')!.getBoundingClientRect().height,
      );
    };
    expect(Math.round(await toastHeight(1280))).toBe(52);
    expect(Math.round(await toastHeight(375))).toBe(36);
  });

  it('spans the screen on a narrow screen', async () => {
    expect(Math.round(await toastWidth(375, LONG))).toBe(375);
  });
});
