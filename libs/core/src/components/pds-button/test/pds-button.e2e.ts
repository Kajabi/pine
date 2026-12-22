import { newE2EPage } from '@stencil/core/testing';
import { caretDown, addCircle, favorite } from '@pine-ds/icons/icons';
import { formatViolations, runAxe } from '../../../utils/test/axe';
import { emulateNoHover, ensureHoverStyles, expectHoverTransition, expectNoPressTint, expectPressTint } from '../../../utils/test/interaction';
import { expectRespectsReducedMotion } from '../../../utils/test/reduced-motion';

describe('pds-button', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-button></pds-button>');
    const element = await page.find('pds-button');
    expect(element).toHaveClass('hydrated');
  });

  it('submits form', async () => {
    const page = await newE2EPage({
      html: `
        <form>
          <pds-button type="submit"></pds-button>
        </form>
      `
    });

    const elementForm = await page.find('form');
    const elementFormEvent = await elementForm.spyOnEvent('submit');
    await page.evaluate(() => document.querySelector('pds-button')!.click());
    await page.waitForChanges();

    // Confirm onClick has been called
    expect(elementFormEvent).toHaveReceivedEvent();
  });


  it('resets form', async () => {
    const page = await newE2EPage({
      html: `
        <form>
          <input></input>
          <pds-button type="reset"></pds-button>
        </form>
      `
    });

    const elementForm = await page.find('form');
    const elementFormEvent = await elementForm.spyOnEvent('reset');
    await page.evaluate(() => (document.querySelector('input') as HTMLInputElement).value = 'test');
    await page.evaluate(() => document.querySelector('pds-button')!.click());
    await page.waitForChanges();

    // Confirm form received reset event
    expect(elementFormEvent).toHaveReceivedEvent();

    // Confirm input value was reset
    const updatedFormInputValue = await page.evaluate(() => (document.querySelector('input') as HTMLInputElement).value);
    expect(updatedFormInputValue).toBe('');
  });

  it('renders when slot is used', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-button>Test Content</pds-button>');
    const component = await page.find('pds-button');
    expect(component).toHaveClass('hydrated');

    const element = await page.find('pds-button');
    expect(element.textContent).toMatch('Test Content');
  });

  it('renders toggle of disabled state', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-button></pds-button>');
    const component = await page.find('pds-button');
    expect(component).toHaveClass('hydrated');

    const element = await page.find('pds-button >>> button');
    let value = await element.getProperty('disabled');
    expect(value).toBe(false);

    component.setProperty('disabled', 'true');
    await page.waitForChanges();
    value = await element.getProperty('disabled');
    expect(value).toBe(true);
  });

  it('does not emit pdsClick when disabled', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-button disabled>Disabled</pds-button>');

    const component = await page.find('pds-button');
    const clickEvent = await component.spyOnEvent('pdsClick');

    await component.click();
    await page.waitForChanges();

    expect(clickEvent).toHaveReceivedEventTimes(0);
  });

  it('does not emit pdsClick when disabled link button', async () => {
    const page = await newE2EPage();
    await page.setContent(
      '<pds-button href="https://example.com" disabled>Disabled link</pds-button>',
    );

    const component = await page.find('pds-button');
    const anchor = await page.find('pds-button >>> a');
    const clickEvent = await component.spyOnEvent('pdsClick');

    expect(await anchor.getAttribute('href')).toBeNull();

    await component.click();
    await page.waitForChanges();

    expect(clickEvent).toHaveReceivedEventTimes(0);
  });

  it('renders caret-down icon when variant is disclosure', async () => {
    const page = await newE2EPage();

    await page.setContent('<pds-button variant="disclosure"></pds-button>');

    const element = await page.find('pds-button >>> button');
    const icon = await element.find('pds-icon');
    const iconName = await icon.getProperty('icon');

    expect(icon).toBeTruthy();
    expect(iconName).toBe(caretDown);
  });

  it('allows loader color customization via CSS parts', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <style>
        .custom-loader::part(loader-svg) {
          color: rgb(255, 0, 0) !important;
        }
      </style>
      <pds-button class="custom-loader" loading="true">Loading Button</pds-button>
    `);

    const button = await page.find('pds-button');
    expect(button).toHaveClass('hydrated');

    // Wait for the component to fully render
    await page.waitForChanges();

    // Get the loader SVG element via the exported part
    const svgColor = await page.evaluate(() => {
      const button = document.querySelector('pds-button');
      const loader = button?.shadowRoot?.querySelector('pds-loader');
      const svg = loader?.shadowRoot?.querySelector('svg[part="loader-svg"]');
      return svg ? window.getComputedStyle(svg).color : null;
    });

    expect(svgColor).toBe('rgb(255, 0, 0)');
  });

  it('exports loader-svg part when loading', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-button loading="true">Loading</pds-button>');

    await page.waitForChanges();

    const hasLoaderPart = await page.evaluate(() => {
      const button = document.querySelector('pds-button');
      const loader = button?.shadowRoot?.querySelector('pds-loader[exportparts]');
      return loader ? loader.getAttribute('exportparts') === 'loader-svg' : false;
    });

    expect(hasLoaderPart).toBe(true);
  });

  it('loader color customization works with different button variants', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <style>
        .custom-accent::part(loader-svg) {
          color: rgb(0, 255, 0) !important;
        }
        .custom-danger::part(loader-svg) {
          color: rgb(255, 165, 0) !important;
        }
      </style>
      <pds-button class="custom-accent" variant="primary" loading="true">Accent Loader</pds-button>
      <pds-button class="custom-danger" variant="secondary" loading="true">Danger Loader</pds-button>
    `);

    await page.waitForChanges();

    const [accentColor, dangerColor] = await page.evaluate(() => {
      const buttons = document.querySelectorAll('pds-button');
      const colors: (string | null)[] = [];

      buttons.forEach(button => {
        const loader = button.shadowRoot?.querySelector('pds-loader');
        const svg = loader?.shadowRoot?.querySelector('svg[part="loader-svg"]');
        if (svg) {
          colors.push(window.getComputedStyle(svg).color);
        } else {
          colors.push(null);
        }
      });

      return colors;
    });

    expect(accentColor).toBe('rgb(0, 255, 0)');
    expect(dangerColor).toBe('rgb(255, 165, 0)');
  });

  it('draws the spinner with a 2px stroke', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-button loading="true">Save</pds-button>');

    const width = await page.$eval('pds-button', (el) => {
      const loader = el.shadowRoot!.querySelector('pds-loader')!;
      return getComputedStyle(loader.shadowRoot!.querySelector('.pds-loader__indicator')!).strokeWidth;
    });

    expect(width).toBe('2px');
  });

  // The spinner replaces the label, so it takes the label's color on every variant and theme.
  it.each(['light', 'dark'])('draws the spinner in the label color on every variant in %s mode', async (theme) => {
    const variants = ['primary', 'secondary', 'tertiary', 'accent', 'destructive', 'disclosure', 'filter', 'unstyled'];
    const page = await newE2EPage();
    await page.setContent(`
      <div data-theme="${theme}">
        ${variants.map((v) => `<pds-button variant="${v}" loading="true">${v}</pds-button>`).join('')}
      </div>
    `);
    await page.waitForChanges();

    const mismatches = await page.evaluate(() =>
      Array.from(document.querySelectorAll('pds-button')).flatMap((button) => {
        const label = getComputedStyle(button.shadowRoot!.querySelector('.pds-button')!).color;
        const svg = button.shadowRoot!.querySelector('pds-loader')!.shadowRoot!.querySelector('svg')!;
        const spinner = getComputedStyle(svg).color;
        return spinner === label ? [] : [`${button.getAttribute('variant')}: ${spinner} vs ${label}`];
      })
    );

    expect(mismatches).toEqual([]);
  });

  describe('Enter key form submission', () => {
    it('submits form when Enter is pressed in input field', async () => {
      const page = await newE2EPage({
        html: `
          <form>
            <input type="text" id="test-input" />
            <pds-button type="submit">Submit</pds-button>
          </form>
        `
      });

      const form = await page.find('form');
      const input = await page.find('#test-input');
      const formSubmitEvent = await form.spyOnEvent('submit');

      // Focus the input and press Enter
      await input.focus();
      await page.keyboard.press('Enter');
      await page.waitForChanges();

      expect(formSubmitEvent).toHaveReceivedEvent();
    });

    it('does not submit form when Enter is pressed in textarea', async () => {
      const page = await newE2EPage({
        html: `
          <form>
            <textarea id="test-textarea"></textarea>
            <pds-button type="submit">Submit</pds-button>
          </form>
        `
      });

      const form = await page.find('form');
      const textarea = await page.find('#test-textarea');
      const formSubmitEvent = await form.spyOnEvent('submit');

      // Focus the textarea and press Enter
      await textarea.focus();
      await page.keyboard.press('Enter');
      await page.waitForChanges();

      // Should not have submitted
      expect(formSubmitEvent).not.toHaveReceivedEvent();
    });

    it('button click still works normally', async () => {
      const page = await newE2EPage({
        html: `
          <form>
            <input type="text" id="test-input" />
            <pds-button type="submit">Submit</pds-button>
          </form>
        `
      });

      const form = await page.find('form');
      const button = await page.find('pds-button');
      const formSubmitEvent = await form.spyOnEvent('submit');

      // Click the button
      await button.click();
      await page.waitForChanges();

      expect(formSubmitEvent).toHaveReceivedEvent();
    });

    it('does not submit form when an earlier handler calls preventDefault on the Enter keydown', async () => {
      const page = await newE2EPage({
        html: `
          <form>
            <input type="text" id="test-input" />
            <pds-button type="submit">Submit</pds-button>
          </form>
        `
      });

      // Earlier handler that cancels the keydown — simulates a consumer
      // (e.g. a chip-input) that wants Enter to do something other than submit.
      await page.evaluate(() => {
        document.querySelector<HTMLInputElement>('#test-input')!
          .addEventListener('keydown', (e) => {
            if (e.key === 'Enter') e.preventDefault();
          });
      });

      const form = await page.find('form');
      const input = await page.find('#test-input');
      const formSubmitEvent = await form.spyOnEvent('submit');

      await input.focus();
      await page.keyboard.press('Enter');
      await page.waitForChanges();

      expect(formSubmitEvent).not.toHaveReceivedEvent();
    });

    it('does not submit form when an ancestor handler calls preventDefault on the Enter keydown', async () => {
      const page = await newE2EPage({
        html: `
          <form id="test-form">
            <input type="text" id="test-input" />
            <pds-button type="submit">Submit</pds-button>
          </form>
        `
      });

      // Ancestor-level handler that cancels the keydown — simulates a consumer
      // attaching the handler to a parent element rather than the input itself.
      await page.evaluate(() => {
        document.querySelector<HTMLFormElement>('#test-form')!
          .addEventListener('keydown', (e) => {
            if (e.key === 'Enter') e.preventDefault();
          });
      });

      const form = await page.find('form');
      const input = await page.find('#test-input');
      const formSubmitEvent = await form.spyOnEvent('submit');

      await input.focus();
      await page.keyboard.press('Enter');
      await page.waitForChanges();

      expect(formSubmitEvent).not.toHaveReceivedEvent();
    });

  });

  describe('size prop E2E', () => {
    it('renders small button correctly', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button size="small">Small</pds-button>');

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> button');

      expect(component).toHaveClass('hydrated');
      expect(element).toBeTruthy();
      expect(component.textContent).toMatch('Small');
    });

    it('renders micro button correctly', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button size="micro">Micro</pds-button>');

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> button');

      expect(component).toHaveClass('hydrated');
      expect(element).toBeTruthy();
      expect(component.textContent).toMatch('Micro');
    });

    it('renders small icon-only button correctly', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-button size="small" icon-only="true"><pds-icon slot="start" aria-hidden="true" icon="${favorite}"></pds-icon>Small Icon</pds-button>`);

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> button');

      expect(component).toHaveClass('hydrated');
      expect(element).toBeTruthy();
    });

    it('renders micro icon-only button correctly', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-button size="micro" icon-only="true"><pds-icon slot="start" aria-hidden="true" icon="${favorite}"></pds-icon>Micro Icon</pds-button>`);

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> button');

      expect(component).toHaveClass('hydrated');
      expect(element).toBeTruthy();

      const box = await page.$eval('pds-button', (host) => {
        const style = getComputedStyle(host.shadowRoot!.querySelector('button')!);
        return [style.padding, style.width, style.height];
      });
      expect(box).toEqual(['0px', '24px', '24px']);
    });

    it('small button can be clicked and emits events', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button size="small">Small</pds-button>');

      const component = await page.find('pds-button');
      const clickEvent = await component.spyOnEvent('pdsClick');

      await component.click();
      await page.waitForChanges();

      expect(clickEvent).toHaveReceivedEvent();
    });

    it('micro button can be clicked and emits events', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button size="micro">Micro</pds-button>');

      const component = await page.find('pds-button');
      const clickEvent = await component.spyOnEvent('pdsClick');

      await component.click();
      await page.waitForChanges();

      expect(clickEvent).toHaveReceivedEvent();
    });

    it('size prop works with different variants', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-button size="small" variant="primary">Small Primary</pds-button>
        <pds-button size="micro" variant="secondary">Micro Secondary</pds-button>
      `);

      const buttons = await page.findAll('pds-button');

      expect(buttons[0]).toHaveClass('hydrated');
      expect(buttons[1]).toHaveClass('hydrated');
    });
  });

  describe('tertiary variant E2E', () => {
    it('renders tertiary button correctly', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="tertiary">Tertiary</pds-button>');

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> button');

      expect(component).toHaveClass('hydrated');
      expect(element).toBeTruthy();
      expect(component.textContent).toMatch('Tertiary');
    });

    it('tertiary variant works with disabled state', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="tertiary" disabled="true">Tertiary</pds-button>');

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> button');

      expect(component).toHaveClass('hydrated');
      const disabled = await element.getProperty('disabled');
      expect(disabled).toBe(true);
    });

    it('tertiary variant works with icon', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-button variant="tertiary"><pds-icon slot="start" aria-hidden="true" icon="${favorite}"></pds-icon>Tertiary</pds-button>`);

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> button');

      expect(component).toHaveClass('hydrated');
      expect(element).toBeTruthy();
    });

    it('tertiary variant works with loading state', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="tertiary" loading="true">Tertiary</pds-button>');

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> button');
      const loader = await element.find('pds-loader');

      expect(component).toHaveClass('hydrated');
      expect(loader).toBeTruthy();
    });

    it('tertiary variant can be clicked and emits events', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="tertiary">Tertiary</pds-button>');

      const component = await page.find('pds-button');
      const clickEvent = await component.spyOnEvent('pdsClick');

      await component.click();
      await page.waitForChanges();

      expect(clickEvent).toHaveReceivedEvent();
    });
  });

  describe('filter variant E2E', () => {
    it('renders add-circle icon when variant is filter', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="filter">Filter option</pds-button>');

      const element = await page.find('pds-button >>> button');
      const icon = await element.find('pds-icon');
      const iconName = await icon.getProperty('icon');

      expect(icon).toBeTruthy();
      expect(iconName).toBe(addCircle);
    });

    it('ignores icon prop and always shows add-circle for filter variant', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="filter" icon="favorite">Filter option</pds-button>');

      const element = await page.find('pds-button >>> button');
      const icon = await element.find('pds-icon');
      const iconName = await icon.getProperty('icon');

      // Should still render add-circle, not favorite
      expect(icon).toBeTruthy();
      expect(iconName).toBe(addCircle);
    });

    it('filter variant works with disabled state', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="filter" disabled="true">Filter option</pds-button>');

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> button');
      const icon = await element.find('pds-icon');

      expect(component).toHaveClass('hydrated');
      const disabled = await element.getProperty('disabled');
      expect(disabled).toBe(true);
      expect(icon).toBeTruthy();
    });

    it('filter variant works with loading state', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="filter" loading="true">Filter option</pds-button>');

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> button');
      const icon = await element.find('pds-icon');
      const loader = await element.find('pds-loader');

      expect(component).toHaveClass('hydrated');
      expect(icon).toBeTruthy();
      expect(loader).toBeTruthy();
    });

    it('filter variant works as link when href provided', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="filter" href="/test">Filter option</pds-button>');

      const component = await page.find('pds-button');
      const element = await page.find('pds-button >>> a');
      const icon = await element.find('pds-icon');

      expect(component).toHaveClass('hydrated');
      expect(element).toBeTruthy();
      expect(icon).toBeTruthy();
      await expect(element.getProperty('href')).resolves.toContain('/test');
    });

    it('filter variant can be clicked and emits events', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="filter">Filter option</pds-button>');

      const component = await page.find('pds-button');
      const clickEvent = await component.spyOnEvent('pdsClick');

      await component.click();
      await page.waitForChanges();

      expect(clickEvent).toHaveReceivedEvent();
    });
  });

  describe('as a trigger', () => {
    const innerFocused = (page: Awaited<ReturnType<typeof newE2EPage>>) =>
      page.evaluate(() => {
        const host = document.querySelector('pds-button');
        return document.activeElement === host && host?.shadowRoot?.activeElement?.tagName === 'BUTTON';
      });

    const innerAttribute = (page: Awaited<ReturnType<typeof newE2EPage>>, name: string) =>
      page.$eval('pds-button', (el, attr) => el.shadowRoot?.querySelector('button')?.getAttribute(attr), name);

    it('focuses the inner button when the host is focused', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button>Open</pds-button>');

      await page.$eval('pds-button', (el: HTMLElement) => el.focus());

      expect(await innerFocused(page)).toBe(true);
    });

    it('does not add trigger attributes to a button that is not a trigger', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button>Save</pds-button>');

      expect(await innerAttribute(page, 'aria-expanded')).toBeNull();
      expect(await innerAttribute(page, 'aria-haspopup')).toBeNull();
    });

    it('returns focus and forwards aria-expanded and aria-controls with pds-popover', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-popover component-id="trigger-popover">
          <pds-button slot="trigger" variant="unstyled">Open</pds-button>
          <button id="inside">Inside</button>
        </pds-popover>
      `);

      await page.click('pds-button');
      await page.waitForChanges();

      expect(await innerAttribute(page, 'aria-expanded')).toBe('true');
      const controls = await page.$eval('pds-button', (el) =>
        Array.from(el.shadowRoot?.querySelector('button')?.ariaControlsElements ?? [], (controlled) => controlled.id),
      );
      expect(controls).toEqual(['trigger-popover-portal']);

      await page.evaluate(() => (document.querySelector('#inside') as HTMLElement).focus());
      await page.keyboard.press('Escape');
      await page.waitForChanges();

      expect(await innerAttribute(page, 'aria-expanded')).toBe('false');
      expect(await innerFocused(page)).toBe(true);
    });

    it('forwards aria-controls to the pds-popover portal from inside another shadow root', async () => {
      const page = await newE2EPage();
      await page.setContent('<div id="outer"></div>');
      await page.$eval('#outer', (el) => {
        el.attachShadow({ mode: 'open' }).innerHTML = `
          <pds-popover component-id="nested-popover">
            <pds-button slot="trigger">Open</pds-button>
            <p>Popover content</p>
          </pds-popover>
        `;
      });
      await page.waitForChanges();

      const controls = await page.$eval('#outer', (el) =>
        Array.from(
          el.shadowRoot?.querySelector('pds-button')?.shadowRoot?.querySelector('button')?.ariaControlsElements ?? [],
          (controlled) => controlled.id,
        ),
      );
      expect(controls).toEqual(['nested-popover-portal']);
    });

    // The accessibility tree node of the inner button (or anchor), as a screen reader reads it.
    const innerAxNode = async (page: Awaited<ReturnType<typeof newE2EPage>>, tag = 'button') => {
      const inner = await page.evaluateHandle(
        (selector) => document.querySelector('pds-button')?.shadowRoot?.querySelector(selector) as HTMLElement,
        tag,
      );
      return page.accessibility.snapshot({ root: inner, interestingOnly: false });
    };

    it('describes the inner button with the text aria-describedby points at, and follows changes', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <p id="why">Choose a trigger first.</p>
        <p id="other">Something else.</p>
        <pds-button aria-describedby="why" disabled>Open in builder</pds-button>
      `);

      expect((await innerAxNode(page))?.description).toBe('Choose a trigger first.');

      await page.$eval('pds-button', (el) => el.setAttribute('aria-describedby', 'other'));
      await page.waitForChanges();
      expect((await innerAxNode(page))?.description).toBe('Something else.');

      await page.$eval('pds-button', (el) => el.removeAttribute('aria-describedby'));
      await page.waitForChanges();
      expect((await innerAxNode(page))?.description ?? '').toBe('');
    });

    it('picks up a description added after the button, or replaced, once it is focused', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-button aria-describedby="hint">Save</pds-button>`);

      await page.evaluate(() => {
        const hint = document.createElement('p');
        hint.id = 'hint';
        hint.textContent = 'Saves a draft.';
        document.body.appendChild(hint);
      });
      await page.$eval('pds-button', (el: HTMLElement) => el.focus());
      await page.waitForChanges();
      expect((await innerAxNode(page))?.description).toBe('Saves a draft.');

      // A framework re-keying the hint, or a DOM morph, replaces the node under the same id.
      await page.evaluate(() => {
        const replacement = document.createElement('p');
        replacement.id = 'hint';
        replacement.textContent = 'Publishes it.';
        document.getElementById('hint')?.replaceWith(replacement);
        (document.activeElement as HTMLElement | null)?.blur();
      });
      await page.$eval('pds-button', (el: HTMLElement) => el.focus());
      await page.waitForChanges();
      expect((await innerAxNode(page))?.description).toBe('Publishes it.');
    });

    it('describes the inner anchor when href is set after aria-describedby', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <p id="where">Opens the billing page.</p>
        <pds-button aria-describedby="where">Billing</pds-button>
      `);

      await page.$eval('pds-button', (el) => el.setAttribute('href', '/billing'));
      await page.waitForChanges();

      expect((await innerAxNode(page, 'a'))?.description).toBe('Opens the billing page.');
    });

    it('names the inner button from aria-labelledby, follows changes, and falls back when it is removed', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <h2 id="billing">Billing</h2>
        <h2 id="profile">Profile</h2>
        <pds-button aria-labelledby="billing" aria-label="Settings" icon-only>
          <pds-icon slot="start" aria-hidden="true" icon="${favorite}"></pds-icon>
        </pds-button>
      `);

      // aria-labelledby wins over aria-label.
      expect((await innerAxNode(page))?.name).toBe('Billing');

      await page.$eval('pds-button', (el) => el.setAttribute('aria-labelledby', 'profile'));
      await page.waitForChanges();
      expect((await innerAxNode(page))?.name).toBe('Profile');

      await page.$eval('pds-button', (el) => el.removeAttribute('aria-labelledby'));
      await page.waitForChanges();
      expect((await innerAxNode(page))?.name).toBe('Settings');
    });

    it('lets aria-labelledby replace the slot text as the name', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <h2 id="billing">Billing settings</h2>
        <pds-button aria-labelledby="billing">Edit</pds-button>
      `);

      expect((await innerAxNode(page))?.name).toBe('Billing settings');
    });

    it('returns focus and forwards aria-expanded and aria-haspopup with pds-dropdown-menu', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-dropdown-menu>
          <pds-button slot="trigger">Actions</pds-button>
          <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      `);

      expect(await innerAttribute(page, 'aria-haspopup')).toBe('menu');
      expect(await innerAttribute(page, 'aria-expanded')).toBe('false');

      await page.click('pds-button');
      await page.waitForChanges();
      expect(await innerAttribute(page, 'aria-expanded')).toBe('true');

      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('Escape');
      await page.waitForChanges();

      expect(await innerAttribute(page, 'aria-expanded')).toBe('false');
      expect(await innerFocused(page)).toBe(true);
    });

    it('forwards trigger attributes to the anchor when href is set', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button href="#details" aria-expanded="false" aria-haspopup="dialog">Details</pds-button>');

      const anchor = await page.$eval('pds-button', (el) => {
        const a = el.shadowRoot?.querySelector('a');
        return [a?.getAttribute('aria-expanded'), a?.getAttribute('aria-haspopup')];
      });

      expect(anchor).toEqual(['false', 'dialog']);
    });

    it('keeps an id set on the host while it is a trigger', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-dropdown-menu>
          <pds-button id="actions-trigger" slot="trigger">Actions</pds-button>
          <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      `);

      await page.click('pds-button');
      await page.waitForChanges();

      expect(await page.$eval('pds-button', (el) => el.getAttribute('id'))).toBe('actions-trigger');
    });
  });

  describe('accessibility', () => {
    it('has no axe violations as an open pds-popover trigger', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-popover component-id="axe-popover">
          <pds-button slot="trigger">Open</pds-button>
          <p>Popover content</p>
        </pds-popover>
      `);
      await page.click('pds-button');
      await page.waitForChanges();
      // `aria-allowed-attr` is disabled here: the body portal sets `aria-modal="false"`
      // on a non-dialog element — remove once popover portal ARIA is corrected.
      const violations = await runAxe(page, {
        rules: { 'aria-allowed-attr': { enabled: false } },
      });
      expect(formatViolations(violations)).toBe('');
    });

    it('has no axe violations as an open pds-dropdown-menu trigger', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-dropdown-menu>
          <pds-button slot="trigger">Actions</pds-button>
          <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      `);
      await page.click('pds-button');
      await page.waitForChanges();
      // `aria-required-children` is disabled here: the menu panel uses `role="menu"` but
      // slotted `pds-dropdown-menu-item` elements render `role="none"` — remove once
      // menu items expose `role="menuitem"`.
      const violations = await runAxe(page, {
        rules: { 'aria-required-children': { enabled: false } },
      });
      expect(formatViolations(violations)).toBe('');
    });

    it('has no axe violations when described by text outside it', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <p id="why">Choose a trigger first.</p>
        <pds-button aria-describedby="why" disabled>Open in builder</pds-button>
      `);
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('has no axe violations as an icon-only button named by aria-labelledby', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <h2 id="billing">Billing</h2>
        <pds-button aria-labelledby="billing" icon-only>
          <pds-icon slot="start" aria-hidden="true" icon="${favorite}"></pds-icon>
        </pds-button>
      `);
      // Two rules are off, for different reasons. `button-name` is an axe limitation: axe-core reads
      // ID-reference attributes, not ARIA element reflection, so it misses the name the browser
      // computes (the aria-labelledby test above checks that name). `aria-prohibited-attr` is a real
      // finding: the host keeps the author's aria-labelledby and has no role, and ARIA 1.2 prohibits
      // naming a role-less element. An aria-label avoids it only because the inner button's literal
      // aria-label counts as text inside the host, so axe marks it incomplete instead. The docs warn
      // about both; this checks nothing else is wrong.
      const violations = await runAxe(page, {
        rules: { 'button-name': { enabled: false }, 'aria-prohibited-attr': { enabled: false } },
      });
      expect(formatViolations(violations)).toBe('');
    });

    it('has no axe violations with default text content', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button>Save changes</pds-button>');
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('has no axe violations when disabled', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button disabled>Save changes</pds-button>');
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('has no axe violations as a submit button inside a form', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <form aria-label="Account settings">
          <pds-button type="submit">Save changes</pds-button>
        </form>
      `);
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('has no axe violations as an icon-only button named only by aria-label', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-button variant="tertiary" icon-only aria-label="More actions">
          <pds-icon slot="start" aria-hidden="true" icon="${favorite}"></pds-icon>
        </pds-button>
      `);
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('passes aria-pressed to the inner button with no axe violations', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="secondary" aria-pressed="true">Bold</pds-button>');

      expect(await page.$eval('pds-button', (el) => el.shadowRoot?.querySelector('button')?.getAttribute('aria-pressed'))).toBe('true');
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('updates aria-pressed on the inner button when it changes after load', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="secondary" aria-pressed="false">Bold</pds-button>');
      const innerPressed = () =>
        page.$eval('pds-button', (el) => el.shadowRoot?.querySelector('button')?.getAttribute('aria-pressed'));

      expect(await innerPressed()).toBe('false');

      await page.$eval('pds-button', (el) => el.setAttribute('aria-pressed', 'true'));
      await page.waitForChanges();

      expect(await innerPressed()).toBe('true');
    });

    it('passes aria-current to the inner link with no axe violations', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button href="/settings" aria-current="page">Settings</pds-button>');

      expect(await page.$eval('pds-button', (el) => el.shadowRoot?.querySelector('a')?.getAttribute('aria-current'))).toBe('page');
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('renames the inner button when the host aria-label changes or is removed', async () => {
      const page = await newE2EPage();
      await page.setContent(`
        <pds-button icon-only aria-label="Collapse chat">
          <pds-icon slot="start" aria-hidden="true" icon="${favorite}"></pds-icon>
        </pds-button>
      `);

      expect(await page.$('aria/Collapse chat[role="button"]')).not.toBeNull();

      await page.$eval('pds-button', (el) => el.setAttribute('aria-label', 'Expand chat'));
      await page.waitForChanges();

      expect(await page.$('aria/Expand chat[role="button"]')).not.toBeNull();
      expect(await page.$('aria/Collapse chat[role="button"]')).toBeNull();

      await page.$eval('pds-button', (el) => el.removeAttribute('aria-label'));
      await page.waitForChanges();

      expect(await page.$('aria/Expand chat[role="button"]')).toBeNull();
    });
  });

  describe('first paint', () => {
    // A framework or DOM morph can insert the button from inside an animation frame. A slot shown
    // only after slotchange would paint hidden for that frame, so the button would be drawn narrower
    // and then widen.
    it('keeps its width from the first paint when inserted inside an animation frame', async () => {
      const page = await newE2EPage();
      // A button with a slotted icon loads both components first, as on a page that's already running.
      await page.setContent(`<pds-button>Warm up<pds-icon slot="end" aria-hidden="true" icon="${caretDown}"></pds-icon></pds-button><div id="host"></div>`);

      const widths = await page.evaluate((icon) => new Promise<number[]>((resolve) => {
        requestAnimationFrame(() => {
          const host = document.getElementById('host') as HTMLElement;
          host.innerHTML = `<pds-button variant="secondary">All<pds-icon slot="end" aria-hidden="true" icon="${icon}"></pds-icon></pds-button>`;
          const button = host.querySelector('pds-button') as HTMLElement;
          const seen: number[] = [];
          // ResizeObserver reports the first size and then each change, so this records every width
          // the button takes, each one before it paints.
          const observer = new ResizeObserver(() => seen.push(button.getBoundingClientRect().width));
          observer.observe(button);
          setTimeout(() => {
            observer.disconnect();
            resolve(seen);
          }, 300);
        });
      }), caretDown);

      expect(widths.length).toBeGreaterThan(0);
      expect(widths[0]).toBeGreaterThan(0);
      // Sub-pixel settling is fine; a hidden slot would change the width by the icon plus its gap.
      const finalWidth = widths[widths.length - 1];
      expect(widths.every((width) => Math.abs(width - finalWidth) < 1)).toBe(true);
    });

    it('hides the end slot wrapper once its content is removed', async () => {
      const page = await newE2EPage();
      await page.setContent(`<pds-button>All<pds-icon slot="end" aria-hidden="true" icon="${caretDown}"></pds-icon></pds-button>`);

      const isEndEmpty = () => page.$eval('pds-button', (el) =>
        el.shadowRoot?.querySelector('slot[name="end"]')?.parentElement?.classList.contains('pds-button__icon--empty'));

      expect(await isEndEmpty()).toBe(false);

      await page.$eval('pds-button pds-icon', (el) => el.remove());
      await page.waitForChanges();

      expect(await isEndEmpty()).toBe(true);
    });
  });

  describe('interaction states', () => {
    const backgroundOf = (page) =>
      page.evaluate(`getComputedStyle(document.querySelector('pds-button').shadowRoot.querySelector('.pds-button')).backgroundColor`);

    it('eases color, background and border on the fast token', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="secondary">Save</pds-button>');
      await expectHoverTransition(page, 'pds-button', '.pds-button');
    });

    it('drops the hover transition under reduced motion', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button>Save</pds-button>');
      await expectRespectsReducedMotion(page, 'pds-button', '.pds-button');
    });

    it.each(['secondary', 'tertiary', 'filter'])(
      'shows an instant text-color press tint on the %s variant',
      async (variant) => {
        const page = await newE2EPage();
        await page.setContent(`<pds-button variant="${variant}">Save</pds-button>`);
        const textColor = await page.evaluate(
          `getComputedStyle(document.querySelector('pds-button').shadowRoot.querySelector('.pds-button')).color`,
        );
        await expectPressTint(page, 'pds-button', '.pds-button', 'before', { color: textColor as string });
      },
    );

    it.each(['primary', 'accent', 'destructive'])(
      'shows an instant dark press tint on the %s variant',
      async (variant) => {
        const page = await newE2EPage();
        await page.setContent(`<pds-button variant="${variant}">Save</pds-button>`);
        await expectPressTint(page, 'pds-button', '.pds-button', 'before', { color: 'rgb(0, 0, 0)', opacity: '0.12' });
      },
    );

    // A black layer darkens any fill, so pressed reads deeper than hover in dark mode too, where
    // primary and accent are light.
    it.each(['primary', 'accent', 'destructive'])('keeps the dark press tint on the %s variant in dark mode', async (variant) => {
      const page = await newE2EPage();
      await page.setContent(`<div data-theme="dark"><pds-button variant="${variant}">Save</pds-button></div>`);
      await expectPressTint(page, 'pds-button', '.pds-button', 'before', { color: 'rgb(0, 0, 0)', opacity: '0.12' });
    });

    it('has no press tint on the unstyled variant', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-button variant="unstyled">Save</pds-button>');
      await expectNoPressTint(page, 'pds-button', '.pds-button');
    });

    it('applies the hover background on a hover-capable pointer', async () => {
      const page = await newE2EPage();
      // Reduced motion first, so no transition is still running when the styles are read.
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      await page.setContent('<pds-button variant="secondary">Save</pds-button>');
      const rest = await backgroundOf(page);
      await ensureHoverStyles(page);
      await page.hover('pds-button');
      expect(await backgroundOf(page)).not.toBe(rest);
    });

    it('skips the hover background on a device that can\'t hover', async () => {
      const page = await newE2EPage();
      // Reduced motion first, so no transition is still running when the styles are read.
      await page.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }]);
      expect(await emulateNoHover(page)).toBe(true);
      await page.setContent('<pds-button variant="secondary">Save</pds-button>');
      const rest = await backgroundOf(page);
      await page.hover('pds-button');
      expect(await backgroundOf(page)).toBe(rest);
    });
  });
});
