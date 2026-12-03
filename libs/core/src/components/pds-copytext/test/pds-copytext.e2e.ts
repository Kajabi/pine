import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { expectStylingSurvivesStrip } from '../../../utils/test/host-strip';
import { formatViolations, runAxe } from '../../../utils/test/axe';

const LONG_VALUE = 'This is a very long value that will definitely overflow the container';

const CLIPPED_COPYTEXT = `
  <div style="max-width: 100px;">
    <pds-copytext value="${LONG_VALUE}" truncate="true"></pds-copytext>
  </div>
`;

const truncationTooltipText = (page: E2EPage) =>
  page.evaluate(() => document.querySelector('.pds-truncation-tooltip')?.textContent.trim() ?? null);

// The hide is delayed 100ms.
const waitOutHideDelay = () => new Promise((resolve) => setTimeout(resolve, 300));

const mockClipboardPermission = async () => {
  // Mock clipboard-read permission
  const originalQuery = navigator.permissions.query;
  Object.defineProperty(navigator, 'permissions', {
    value: {
      query: (descriptor) => {
        if (descriptor.name === 'clipboard-read') {
          return Promise.resolve({ state: 'granted' });
        }
        return originalQuery.call(navigator.permissions, descriptor);
      },
    },
    configurable: true,
  });

  // Mock Clipboard API
  Object.defineProperty(navigator, 'clipboard', {
    value: {
      readText: () => Promise.resolve('Copy me'), // Set the clipboard text directly
    },
    configurable: true,
  });
};

describe('pds-copytext', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-copytext></pds-copytext>');

    const element = await page.find('pds-copytext');
    expect(element).toHaveClass('hydrated');
  });

  it('renders with its default border when the attribute is removed', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-copytext value="Copy me"></pds-copytext>');
    await page.waitForChanges();
    const element = await page.find('pds-copytext');

    // Removing the attribute is what a DOM morph does when the author relied
    // on the default, so the server's HTML never carried it.
    element.removeAttribute('border');
    await page.waitForChanges();

    expect(element).toHaveClass('pds-copytext--bordered');
    expect(element).toHaveAttribute('border');
  });

  it('turns the border off after the default border attribute is removed', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-copytext value="Copy me"></pds-copytext>');
    await page.waitForChanges();
    const element = await page.find('pds-copytext');

    element.removeAttribute('border');
    await page.waitForChanges();

    element.setProperty('border', false);
    await page.waitForChanges();

    expect(await element.getProperty('border')).toBe(false);
    expect(element).not.toHaveClass('pds-copytext--bordered');
    expect(element).not.toHaveAttribute('border');
  });

  it('gives its button a medium weight rather than the parent weight', async () => {
    const page = await newE2EPage();
    await page.setContent('<div style="font-weight: 600;"><pds-copytext value="Copy me"></pds-copytext></div>');
    await page.waitForSelector('pds-copytext.hydrated');

    const weight = await page.$eval('pds-copytext', (el) =>
      getComputedStyle(el.shadowRoot.querySelector('pds-button')).fontWeight,
    );

    expect(weight).toBe('500');
  });

  it('emits pdsCopyTextClick event when clicked', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-copytext value="Copy me"></pds-copytext>');

    const button = await page.find('pds-copytext >>> pds-button');
    const spy = await page.spyOnEvent('pdsCopyTextClick');

    await button.click();
    await page.waitForChanges();

    expect(spy).toHaveReceivedEvent();
  });

  it('copies value to clipboard when clicked', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-copytext value="Copy me"></pds-copytext>');

    const button = await page.find('pds-copytext >>> pds-button');
    await button.click();

    await page.evaluate(mockClipboardPermission);

    const clipboardText = await page.evaluate(() => navigator.clipboard.readText());
    expect(clipboardText).toBe('Copy me');
  });
});

describe('pds-copytext accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-copytext value="Copy me"></pds-copytext>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  // valueSpanEl sits inside `<pds-button>`, which is already focusable. Giving
  // the clipped span its own tabindex too would nest a second tab stop inside
  // the button — invalid HTML and an axe nested-interactive violation.
  it('never gives the truncated value its own tab stop, even while clipped', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="max-width: 100px;">
        <pds-copytext value="This is a very long value that will definitely overflow the container" truncate="true"></pds-copytext>
      </div>
    `);

    const valueTabindex = await page.$eval('pds-copytext', (el) =>
      el.shadowRoot.querySelector('span').getAttribute('tabindex'),
    );

    expect(valueTabindex).toBeNull();

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  // Without a tab stop of its own, the clipped value still needs to be
  // reachable by keyboard: hostEl's focusin listener catches focus bubbling
  // up from the wrapping pds-button's own native button.
  it('shows the tooltip when Tab reaches the wrapping button', async () => {
    const page = await newE2EPage();
    await page.setContent(CLIPPED_COPYTEXT);

    await page.keyboard.press('Tab');
    await page.waitForChanges();

    expect(await page.evaluate(() => document.activeElement.tagName)).toBe('PDS-COPYTEXT');
    expect(await truncationTooltipText(page)).toContain(LONG_VALUE);
  });

  // Clicking focuses the button too, but only keyboard focus holds the tooltip open.
  it('hides the tooltip once the pointer leaves after a click, though the button keeps focus', async () => {
    const page = await newE2EPage();
    await page.setContent(CLIPPED_COPYTEXT);

    await page.click('pds-copytext');
    await page.waitForChanges();
    expect(await truncationTooltipText(page)).toContain(LONG_VALUE);

    await page.mouse.move(0, 0);
    await waitOutHideDelay();

    expect(await page.evaluate(() => document.activeElement.tagName)).toBe('PDS-COPYTEXT');
    expect(await truncationTooltipText(page)).toBeNull();
  });

  it('hides the tooltip once the pointer leaves after a hover', async () => {
    const page = await newE2EPage();
    await page.setContent(CLIPPED_COPYTEXT);

    await page.hover('pds-copytext');
    await page.waitForChanges();
    expect(await truncationTooltipText(page)).toContain(LONG_VALUE);

    await page.mouse.move(0, 0);
    await waitOutHideDelay();

    expect(await truncationTooltipText(page)).toBeNull();
  });

  // Moving an element disconnects and reconnects it without a re-render, so the
  // tooltip torn down on disconnect has to come back on reconnect.
  it('keeps the tooltip after it moves in the DOM', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div id="from" style="max-width: 100px;">
        <pds-copytext value="This is a very long value that will definitely overflow the container" truncate="true"></pds-copytext>
      </div>
      <div id="to" style="max-width: 100px;"></div>
    `);

    await page.$eval('#to', (to) => to.append(document.querySelector('pds-copytext')));
    await page.waitForChanges();

    await page.hover('pds-copytext');
    await page.waitForChanges();

    const tooltips = await page.$$eval('.pds-truncation-tooltip', (els) => els.map((el) => el.textContent.trim()));
    expect(tooltips).toEqual(['This is a very long value that will definitely overflow the container']);
  });
});

describe('pds-copytext aria-label', () => {
  const LABEL = 'Copy order number ABC-123';

  const copyButtonAxNode = async (page: E2EPage) => {
    const button = await page.evaluateHandle(
      () =>
        document
          .querySelector('pds-copytext')
          ?.shadowRoot?.querySelector('pds-button')
          ?.shadowRoot?.querySelector('button') as HTMLElement,
    );
    return page.accessibility.snapshot({ root: button, interestingOnly: false });
  };

  const setHostAriaLabel = async (page: E2EPage, value: string | null) => {
    await page.$eval(
      'pds-copytext',
      (el, next) => (next === null ? el.removeAttribute('aria-label') : el.setAttribute('aria-label', next as string)),
      value,
    );
    await page.waitForChanges();
  };

  const namedNodes = async (page: E2EPage, name: string) => {
    const tree = await page.accessibility.snapshot({ interestingOnly: false });
    const found: string[] = [];
    const walk = (node) => {
      if (node.name === name) found.push(node.role);
      node.children?.forEach(walk);
    };
    walk(tree);
    return found;
  };

  it('names the copy button by the value when there is no aria-label', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-copytext value="ABC-123"></pds-copytext>');

    const node = await copyButtonAxNode(page);
    expect(node?.role).toBe('button');
    expect(node?.name).toBe('ABC-123');
  });

  it('names the copy button from the host aria-label, follows changes, and falls back to the value when it is removed', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-copytext value="ABC-123" aria-label="${LABEL}"></pds-copytext>`);

    expect((await copyButtonAxNode(page))?.name).toBe(LABEL);

    await setHostAriaLabel(page, 'Copy tracking number ABC-123');
    expect((await copyButtonAxNode(page))?.name).toBe('Copy tracking number ABC-123');

    await setHostAriaLabel(page, null);
    expect((await copyButtonAxNode(page))?.name).toBe('ABC-123');

    // A DOM morph puts the server's attribute back after a client-side removal.
    await setHostAriaLabel(page, LABEL);
    expect((await copyButtonAxNode(page))?.name).toBe(LABEL);
  });

  it('gives the label to one button and leaves both hosts generic', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-copytext value="ABC-123" aria-label="${LABEL}"></pds-copytext>`);

    // Chrome keeps a named generic node for each host, as for pds-button alone or any <div aria-label>.
    // Neither host gets a role, so nothing else announces the label as a control.
    expect(await namedNodes(page, LABEL)).toEqual(['generic', 'generic', 'button']);
  });

  it('keeps following aria-label after it moves in the DOM', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div id="from"><pds-copytext value="ABC-123" aria-label="${LABEL}"></pds-copytext></div>
      <div id="to"></div>
    `);

    await page.$eval('#to', (to) => to.append(document.querySelector('pds-copytext')));
    await page.waitForChanges();
    await setHostAriaLabel(page, 'Copy tracking number ABC-123');

    expect((await copyButtonAxNode(page))?.name).toBe('Copy tracking number ABC-123');
  });

  it('has no axe violations with an aria-label', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-copytext value="ABC-123" aria-label="${LABEL}"></pds-copytext>`);

    expect(formatViolations(await runAxe(page))).toBe('');
  });
});

// A DOM morph makes the host match the server's HTML, which has none of the classes and styles
// pds-copytext wrote, including the ones its CSS selects on.
describe('pds-copytext after its host classes and styles are stripped', () => {
  it('keeps its styling', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-copytext class="consumer" value="copy me" border full-width></pds-copytext>');

    await expectStylingSurvivesStrip(page, 'pds-copytext');
  });
});
