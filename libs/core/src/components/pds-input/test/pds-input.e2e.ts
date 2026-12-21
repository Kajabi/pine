import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../utils/test/axe';
import { expectRespectsReducedMotion } from '../../../utils/test/reduced-motion';

describe('pds-input', () => {
  it('renders toggle of disabled state', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input></pds-input>');
    const component = await page.find('pds-input');
    expect(component).toHaveClass('hydrated');

    const element = await page.find('pds-input >>> input');
    let value = await element.getProperty('disabled');
    expect(value).toBe(false);

    component.setProperty('disabled', 'true');
    await page.waitForChanges();
    value = await element.getProperty('disabled');
    expect(value).toBe(true);
  });

  it('toggles an error state', async () => {
    const page = await newE2EPage();

    await page.setContent('<pds-input error-message="This is error message"></pds-input>');
    const component = await page.find('pds-input');
    expect(component).toHaveClass('hydrated');

    const element = await page.find('pds-input >>> .pds-input__error-message');
    expect(element.textContent).toEqual(`This is error message`);
  });

  it('renders a value pdsInput', async () => {
    const page = await newE2EPage();

    await page.setContent('<pds-input></pds-input>');
    const input = await page.find('pds-input >>> input');

    let value = await input.getProperty('value');
    expect(value).toBe('');

    await input.focus();
    await page.waitForChanges();

    const inputSpy = await page.spyOnEvent('pdsInput');
    await page.keyboard.type('Hello');
    await page.waitForChanges();
    value = await input.getProperty('value');
    expect(inputSpy).toHaveReceivedEvent();
  });

  it('emits the pdsfocus on the input element', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input></pds-input>');

    const pdsInput = await page.find('pds-input');

    const inputSpy = await page.spyOnEvent('pdsFocus');
    await pdsInput.callMethod('setFocus');
    await page.waitForChanges();

    expect(inputSpy).toHaveReceivedEvent();
  });

  it('emits the pdsBlur on the input element', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input></pds-input>');

    const pdsInput = await page.find('pds-input');

    const inputSpy = await page.spyOnEvent('pdsBlur');
    await pdsInput.callMethod('setFocus');
    await page.waitForChanges();
    await page.keyboard.press('Tab');
    await page.waitForChanges();

    expect(inputSpy).toHaveReceivedEvent();
  });

  it('emits the pdsChange event when the input value changes', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input />');

    const input = await page.find('pds-input >>> input');
    let value = await input.getProperty('value');
    expect(value).toBe('');

    const pdsInput = await page.find('pds-input');
    const inputSpy = await page.spyOnEvent('pdsChange');

    // Focus and set value directly on the input element
    await pdsInput.callMethod('setFocus');
    await page.waitForChanges();

    // Type the value directly into the input instead of using keyboard.type
    await input.type('yoda-yoda');
    await page.waitForChanges();

    value = await input.getProperty('value');
    expect(value).toBe('yoda-yoda');

    await page.keyboard.press('Enter');
    await page.waitForChanges();

    expect(inputSpy).toHaveReceivedEvent();
    expect(inputSpy.events[0].detail.value).toBe('yoda-yoda');
  });

  it('renders action slot content when provided', async () => {
    const page = await newE2EPage();
    await page.setContent(`
        <pds-input label="Email">
          <a slot="action" href="#">Forgot password?</a>
        </pds-input>
      `);

    const actionSlot = await page.find('pds-input >>> .pds-input__action');
    expect(actionSlot).not.toBeNull();

    const slotContent = await page.find('pds-input a[slot="action"]');
    expect(await slotContent.innerText).toBe('Forgot password?');
  });

  it('does not render action wrapper when no action content is provided', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input label="Email"></pds-input>');

    const actionSlot = await page.find('pds-input >>> .pds-input__action');
    expect(actionSlot).toBeNull();
  });

  it('sets has-action attribute when action slot has content', async () => {
    const page = await newE2EPage();
    await page.setContent(`
        <pds-input label="Username">
          <button slot="action">Help</button>
        </pds-input>
      `);

    const component = await page.find('pds-input');
    expect(component).toHaveAttribute('has-action');
    expect(await component.getAttribute('has-action')).toBe('true');
  });

  it('does not shift prefix padding on focus', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-input component-id="test-prefix" label="Search" hide-label>
        <pds-icon name="search" slot="prefix"></pds-icon>
      </pds-input>
    `);

    // Wait for icon to fully render
    await page.waitForChanges();

    const input = await page.find('pds-input >>> input');

    // Get the padding before focus
    const paddingBefore = await page.evaluate(() => {
      const input = document.querySelector('pds-input')?.shadowRoot?.querySelector('input');
      return input ? getComputedStyle(input).paddingInlineStart : '';
    });

    // Focus the input
    await input.focus();
    await page.waitForChanges();

    // Get the padding after focus
    const paddingAfter = await page.evaluate(() => {
      const input = document.querySelector('pds-input')?.shadowRoot?.querySelector('input');
      return input ? getComputedStyle(input).paddingInlineStart : '';
    });

    // Padding should remain the same after focus
    expect(paddingBefore).toBe(paddingAfter);
  });

  it('keeps the prefix one step below the raised overlay level', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-input component-id="test-prefix-stacking" label="Search" hide-label>
        <pds-icon name="search" slot="prefix"></pds-icon>
      </pds-input>
    `);
    await page.waitForChanges();

    const zIndexes = await page.evaluate(() => {
      const probe = document.createElement('div');
      probe.style.position = 'absolute';
      probe.style.setProperty('z-index', 'var(--pine-z-index-raised)');
      document.body.appendChild(probe);
      const raised = getComputedStyle(probe).zIndex;
      probe.remove();

      const prefix = document.querySelector('pds-input')?.shadowRoot?.querySelector('[part="prefix"]');

      return { prefix: prefix ? getComputedStyle(prefix).zIndex : '', raised };
    });

    expect(Number(zIndexes.raised)).toBe(1000);
    expect(Number(zIndexes.prefix)).toBe(Number(zIndexes.raised) - 1);
  });

  it('keeps the prefix above the field while the field is focused', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-input component-id="test-prefix-focus-stacking" label="Search" hide-label>
        <pds-icon name="search" slot="prefix"></pds-icon>
      </pds-input>
    `);
    await page.waitForChanges();

    const input = await page.find('pds-input >>> input');
    await input.focus();
    await page.waitForChanges();

    const zIndexes = await page.evaluate(() => {
      const root = document.querySelector('pds-input')?.shadowRoot;
      const prefix = root?.querySelector('[part="prefix"]');
      const field = root?.querySelector('input');

      return {
        prefix: prefix ? getComputedStyle(prefix).zIndex : '',
        field: field ? getComputedStyle(field).zIndex : '',
      };
    });

    expect(Number(zIndexes.field)).toBe(1);
    expect(Number(zIndexes.prefix)).toBeGreaterThan(Number(zIndexes.field));
  });

  it('applies highlight styling when highlight prop is set', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input highlight value="test"></pds-input>');

    const component = await page.find('pds-input');
    expect(component).toHaveClass('hydrated');
    expect(component).toHaveAttribute('highlight');

    // Verify highlight attribute is reflected
    const hasHighlight = await component.getAttribute('highlight');
    expect(hasHighlight).not.toBeNull();
  });

  it('toggles highlight attribute when property changes', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input></pds-input>');
    const component = await page.find('pds-input');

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

  describe('accessibility', () => {
    it('has no axe violations with a visible label', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-input label="Email address" component-id="email"></pds-input>');
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('has no axe violations with a hidden label', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-input label="Search" hide-label component-id="search"></pds-input>');
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('has no axe violations when disabled', async () => {
      const page = await newE2EPage();
      await page.setContent('<pds-input label="Email address" component-id="email" disabled></pds-input>');
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('has no axe violations with an error message', async () => {
      const page = await newE2EPage();
      await page.setContent(
        '<pds-input label="Email" component-id="email" error-message="Enter a valid email address" invalid></pds-input>',
      );
      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });
});

describe('pds-input validity', () => {
  it('stays valid while required and disabled with no value', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-input component-id="i" name="i" label="Name" required disabled></pds-input></form>');
    await page.waitForChanges();

    const invalid = await page.$eval('pds-input', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);
  });

  it('goes required-invalid once re-enabled, instead of keeping the validity it had while disabled', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-input component-id="i" name="i" label="Name" required disabled></pds-input></form>');
    await page.waitForChanges();

    await page.$eval('pds-input', (el: Element) => {
      el.removeAttribute('disabled');
    });
    await page.waitForChanges();

    const invalid = await page.$eval('pds-input', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('stays valid while required and empty inside a disabled fieldset, then goes invalid once the fieldset is enabled', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <fieldset disabled>
          <pds-input component-id="i" name="i" label="Name" required></pds-input>
        </fieldset>
      </form>
    `);
    await page.waitForChanges();

    let invalid = await page.$eval('pds-input', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);

    await page.$eval('fieldset', (el: Element) => el.removeAttribute('disabled'));
    await page.waitForChanges();

    invalid = await page.$eval('pds-input', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);
  });

  it('goes required-invalid when required is turned on at runtime with no value', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input component-id="i" name="i" label="Name"></pds-input>');
    await page.waitForChanges();

    let invalid = await page.$eval('pds-input', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);

    await page.$eval('pds-input', (el: Element) => {
      (el as unknown as { required: boolean }).required = true;
    });
    await page.waitForChanges();

    invalid = await page.$eval('pds-input', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);
  });

  it('stays valid while required, readonly and empty, then goes invalid once readonly is removed', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-input component-id="i" name="i" label="Name" required readonly></pds-input></form>');
    await page.waitForChanges();

    let invalid = await page.$eval('pds-input', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);

    await page.$eval('pds-input', (el: Element) => el.removeAttribute('readonly'));
    await page.waitForChanges();

    invalid = await page.$eval('pds-input', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);
  });

  it('goes valid when readonly is turned on at runtime for a required, empty field', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-input component-id="i" name="i" label="Name" required></pds-input></form>');
    await page.waitForChanges();

    let invalid = await page.$eval('pds-input', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);

    await page.$eval('pds-input', (el: Element) => {
      (el as unknown as { readonly: boolean }).readonly = true;
    });
    await page.waitForChanges();

    invalid = await page.$eval('pds-input', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);
  });
});

describe('pds-input reduced motion', () => {
  it('zeroes out the field border-color transition under prefers-reduced-motion', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input></pds-input>');
    await expectRespectsReducedMotion(page, 'pds-input', '.pds-input__field');
  });
});

describe('pds-input native change event', () => {
  it('reaches a change listener on its form once the user types and leaves the field, and not on reset', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-input component-id="name" label="Name" name="name"></pds-input><button type="button">Next</button></form>');
    await page.$eval('form', (form: HTMLFormElement) => {
      (window as unknown as { changes: string[] }).changes = [];
      form.addEventListener('change', (event) => {
        const target = event.target as HTMLElement & { value: unknown };
        (window as unknown as { changes: string[] }).changes.push(`${target.tagName.toLowerCase()}:${target.value}`);
      });
    });

    await (await page.find('pds-input >>> input')).type('Ada');
    await page.keyboard.press('Tab');
    await page.waitForChanges();
    await page.$eval('form', (form: HTMLFormElement) => form.reset());
    await page.waitForChanges();

    expect(await page.evaluate(() => (window as unknown as { changes: string[] }).changes)).toEqual(['pds-input:Ada']);
  });
});

describe('pds-input label weight', () => {
  const labelWeight = (page: E2EPage, selector: string) =>
    page.$eval(selector, (el) => getComputedStyle(el.shadowRoot.querySelector('label')).fontWeight);

  // Field labels keep the medium weight; option labels on checkbox, radio and switch are regular.
  it('keeps the field label in the medium weight', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input component-id="name" label="Name"></pds-input>');

    expect(await labelWeight(page, 'pds-input')).toBe('500');
  });
});

describe('pds-input helper message', () => {
  it('sits 4px under the field in the small medium type, as on checkbox, radio and switch', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-input component-id="name" label="Name" helper-message="Shown on your profile"></pds-input>');

    const style = await page.$eval('pds-input', (el) => {
      const message = getComputedStyle(el.shadowRoot.querySelector('.pds-input__helper-message'));
      return { marginTop: message.marginTop, fontSize: message.fontSize, fontWeight: message.fontWeight };
    });
    expect(style).toEqual({ marginTop: '4px', fontSize: '12px', fontWeight: '500' });
  });
});
