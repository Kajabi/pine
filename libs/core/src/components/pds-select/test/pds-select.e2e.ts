import { newE2EPage } from '@stencil/core/testing';
import { expectStylingSurvivesStrip } from '../../../utils/test/host-strip';
import { formatViolations, runAxe } from '../../../utils/test/axe';

describe('pds-select', () => {
  it('should handle option selection', async () => {
    const page = await newE2EPage();

    await page.setContent(`
      <pds-select>
        <option value="0">Option 1</option>
        <option value="1">Option 2</option>
      </pds-select>
    `);

    const select = await page.find('pds-select >>> select');
    // Use page.$eval with shadow DOM selector
    await page.$eval('pds-select >>> select', (select: HTMLSelectElement) => {
      select.value = '1';
      select.dispatchEvent(new Event('change'));
    });

    expect(await select.getProperty('value')).toBe('1');
  });

  it('should emit change event when option is selected', async () => {
    const page = await newE2EPage();

    await page.setContent(`
      <pds-select>
        <option value="0">Option 1</option>
        <option value="1">Option 2</option>
      </pds-select>
    `);

    const select = await page.find('pds-select');
    const changeEvent = await select.spyOnEvent('pdsSelectChange');

    // Use page.$eval with shadow DOM selector
    await page.$eval('pds-select >>> select', (select: HTMLSelectElement) => {
      select.value = '1';
      select.dispatchEvent(new Event('change', { bubbles: true, composed: true }));
    });

    expect(changeEvent).toHaveReceivedEventTimes(1);
    expect(changeEvent).toHaveReceivedEventDetail({
      isTrusted: false,
    });
  });

  it('renders action slot content when provided', async () => {
    const page = await newE2EPage();
    await page.setContent(`
        <pds-select label="Country">
          <span slot="action">Required</span>
          <option value="us">United States</option>
          <option value="ca">Canada</option>
        </pds-select>
      `);

    const actionSlot = await page.find('pds-select >>> .pds-select__action');
    expect(actionSlot).not.toBeNull();

    const slotContent = await page.find('pds-select span[slot="action"]');
    expect(await slotContent.innerText).toBe('Required');
  });

  it('does not render action wrapper when no action content is provided', async () => {
    const page = await newE2EPage();
    await page.setContent(`
        <pds-select label="Country">
          <option value="us">United States</option>
        </pds-select>
      `);

    const actionSlot = await page.find('pds-select >>> .pds-select__action');
    expect(actionSlot).toBeNull();
  });

  it('sets has-action attribute when action slot has content', async () => {
    const page = await newE2EPage();
    await page.setContent(`
        <pds-select label="Language">
          <button slot="action">Auto-detect</button>
          <option value="en">English</option>
          <option value="es">Spanish</option>
        </pds-select>
      `);

    const component = await page.find('pds-select');
    expect(component).toHaveAttribute('has-action');
    expect(await component.getAttribute('has-action')).toBe('true');
  });

  it('hides action slot when hideLabel is true', async () => {
    const page = await newE2EPage();
    await page.setContent(`
        <pds-select label="Country" hide-label="true">
          <span slot="action">Required</span>
          <option value="us">United States</option>
        </pds-select>
      `);

    const actionSlot = await page.find('pds-select >>> .pds-select__action');
    expect(actionSlot).toBeNull();
  });

  it('applies highlight styling when highlight prop is set', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-select highlight label="Name" name="name"><option value="1">Option 1</option></pds-select>');

    const component = await page.find('pds-select');
    expect(component).toHaveClass('hydrated');
    expect(component).toHaveAttribute('highlight');

    // Verify highlight attribute is reflected
    const hasHighlight = await component.getAttribute('highlight');
    expect(hasHighlight).not.toBeNull();
  });

  it('toggles highlight attribute when property changes', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-select label="Name" name="name"><option value="1">Option 1</option></pds-select>');
    const component = await page.find('pds-select');

    // Initially no highlight
    expect(component).not.toHaveAttribute('highlight');

    // Set highlight property
    component.setProperty('highlight', true);
    await page.waitForChanges();

    // Should have highlight attribute
    expect(component).toHaveAttribute('highlight');

    // Unset highlight property
    component.setProperty('highlight', false);
    await page.waitForChanges();

    // Should not have highlight attribute
    expect(component).not.toHaveAttribute('highlight');
  });

  it('keeps the select icon one step below the raised overlay level', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-select component-id="country" label="Country">
        <option value="us">United States</option>
        <option value="ca">Canada</option>
      </pds-select>
    `);
    await page.waitForChanges();

    const zIndexes = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.position = 'absolute';
      probe.style.setProperty('z-index', 'var(--pine-z-index-raised)');
      document.body.appendChild(probe);
      const raised = getComputedStyle(probe).zIndex;
      probe.remove();

      const icon = document.querySelector('pds-select')?.shadowRoot?.querySelector('.pds-select__select-icon');

      return { icon: icon ? getComputedStyle(icon).zIndex : '', raised };
    });

    expect(Number(zIndexes.raised)).toBe(1000);
    expect(Number(zIndexes.icon)).toBe(Number(zIndexes.raised) - 1);
  });
});

describe('pds-select option sync', () => {
  it('shows an existing option whose text changed, keeping the value selected', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-select component-id="fruit" label="Fruit" value="b">
        <option value="a">Alpha</option>
        <option value="b">Beta</option>
      </pds-select>
    `);
    await page.waitForChanges();

    const host = await page.find('pds-select');
    const changeEvent = await host.spyOnEvent('pdsSelectChange');

    await page.$eval('pds-select option[value="a"]', (option: HTMLOptionElement) => {
      option.textContent = 'Apple';
    });
    await page.waitForFunction(() => {
      const select = document.querySelector('pds-select').shadowRoot.querySelector('select');
      return select.options[0]?.textContent === 'Apple';
    });

    const selected = await page.$eval('pds-select', (el: HTMLElement) => {
      const select = el.shadowRoot.querySelector('select');
      return select.value;
    });
    expect(selected).toBe('b');
    expect(changeEvent).toHaveReceivedEventTimes(0);
  });

  it('goes required-invalid when the selected option is renamed away', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-select component-id="fruit" label="Fruit" value="b" required>
        <option value="a">Alpha</option>
        <option value="b">Beta</option>
      </pds-select>
    `);
    await page.waitForChanges();

    await page.$eval('pds-select option[value="b"]', (option: HTMLOptionElement) => {
      option.setAttribute('value', 'b2');
    });
    await page.waitForFunction(() => {
      const select = document.querySelector('pds-select').shadowRoot.querySelector('select');
      return select.selectedIndex === -1;
    });

    // `validity`/`validationMessage` live on ElementInternals, not mirrored onto the host element
    // itself, so `:invalid` (which the UA does apply to a form-associated custom element based on
    // its internals) is the correct way to observe this from outside.
    const invalid = await page.$eval('pds-select', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);
  });
});

describe('pds-select validity', () => {
  it('stays valid, without throwing, while required and disabled with no value', async () => {
    const page = await newE2EPage();
    const errors: string[] = [];
    page.on('pageerror', (err) => errors.push(err.message));

    await page.setContent(`
      <form>
        <pds-select component-id="s" name="s" label="Pick" required disabled>
          <option value="">Pick</option>
          <option value="a">A</option>
        </pds-select>
      </form>
    `);
    await page.waitForChanges();

    expect(errors).toEqual([]);
    const invalid = await page.$eval('pds-select', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);
  });

  it('goes required-invalid once re-enabled, instead of keeping the validity it had while disabled', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <pds-select component-id="s" name="s" label="Pick" required disabled>
          <option value="">Pick</option>
          <option value="a">A</option>
        </pds-select>
      </form>
    `);
    await page.waitForChanges();

    await page.$eval('pds-select', (el: Element) => {
      el.removeAttribute('disabled');
    });
    await page.waitForChanges();

    const invalid = await page.$eval('pds-select', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('stays valid while required and empty inside a disabled fieldset, then goes invalid once the fieldset is enabled', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <fieldset disabled>
          <pds-select component-id="s" name="s" label="Pick" required>
            <option value="">Pick</option>
            <option value="a">A</option>
          </pds-select>
        </fieldset>
      </form>
    `);
    await page.waitForChanges();

    let invalid = await page.$eval('pds-select', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);

    await page.$eval('fieldset', (el: Element) => el.removeAttribute('disabled'));
    await page.waitForChanges();

    invalid = await page.$eval('pds-select', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);
  });

  it('goes required-invalid when required is turned on at runtime with no value', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-select component-id="s" name="s" label="Pick">
        <option value="">Pick</option>
        <option value="a">A</option>
      </pds-select>
    `);
    await page.waitForChanges();

    let invalid = await page.$eval('pds-select', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);

    await page.$eval('pds-select', (el: HTMLSelectElement & Element) => {
      (el as unknown as { required: boolean }).required = true;
    });
    await page.waitForChanges();

    invalid = await page.$eval('pds-select', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);
  });
});

describe('pds-select accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-select component-id="country" label="Country">
        <option value="us">United States</option>
        <option value="ca">Canada</option>
      </pds-select>
    `);
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('has no axe violations with an error message', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-select component-id="country" label="Country" error-message="Please select a country">
        <option value="us">United States</option>
        <option value="ca">Canada</option>
      </pds-select>
    `);
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

// A DOM morph makes the host match the server's HTML, which has none of the classes and styles
// pds-select wrote, including the ones its CSS selects on.
describe('pds-select after its host classes and styles are stripped', () => {
  it('keeps its styling', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-select class="consumer" component-id="select" label="Select" disabled invalid highlight><option value="a">A</option></pds-select>');

    await expectStylingSurvivesStrip(page, 'pds-select', { removeAttributes: ['aria-disabled'] });
  });
});

describe('pds-select native change event', () => {
  it('reaches a change listener on its form when the user picks an option, and not on reset', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <pds-select component-id="size" label="Size" name="size">
          <option value="s">Small</option>
          <option value="m">Medium</option>
        </pds-select>
      </form>
    `);
    await page.waitForChanges();
    await page.$eval('form', (form: HTMLFormElement) => {
      (window as unknown as { changes: string[] }).changes = [];
      form.addEventListener('change', (event) => {
        const target = event.target as HTMLElement & { value: unknown };
        (window as unknown as { changes: string[] }).changes.push(`${target.tagName.toLowerCase()}:${target.value}`);
      });
    });

    const select = await page.$('pds-select >>> select');
    await select!.select('m');
    await page.waitForChanges();
    await page.$eval('form', (form: HTMLFormElement) => form.reset());
    await page.waitForChanges();

    expect(await page.evaluate(() => (window as unknown as { changes: string[] }).changes)).toEqual(['pds-select:m']);
  });
});
