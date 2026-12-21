import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { expectStylingSurvivesStrip } from '../../../utils/test/host-strip';
import { formatViolations, runAxe } from '../../../utils/test/axe';
import { expectTarget, measureHitArea } from '../../../utils/test/hit-area';

describe('pds-checkbox', () => {
  it('toggles checked and unchecked', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="default" label="Label text" />');

    const component = await page.find('pds-checkbox');
    expect(component).toHaveClass('hydrated');

    const checkbox = await page.find('pds-checkbox >>> input');
    await checkbox.click();
    expect(await checkbox.getProperty('checked')).toBeTruthy();

    await checkbox.click();
    expect(await checkbox.getProperty('checked')).toBeFalsy();
  });

  it('toggles input disabled state', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="default" label="Label text" />');
    const component = await page.find('pds-checkbox');
    expect(component).toHaveClass('hydrated');

    const checkbox = await page.find('pds-checkbox >>> input');
    component.setProperty('disabled', false);
    await page.waitForChanges();
    expect(await checkbox.getProperty('disabled')).toBe(false);

    component.setProperty('disabled', true);
    await page.waitForChanges();
    expect(await checkbox.getProperty('disabled')).toBe(true);
  });

  it('emits "pdsCheckboxChange" event when checkbox is changed', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="default" label="Label text" />');

    const checkbox = await page.find('pds-checkbox >>> input');
    const eventSpy = await page.spyOnEvent('pdsCheckboxChange');
    await checkbox.press('Space');

    expect(eventSpy).toHaveReceivedEvent();
  });

  it('does not emit "pdsCheckboxChange" event when checkbox is changed and disabled', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="default" label="Label text" disabled />');

    const checkbox = await page.find('pds-checkbox >>> input');
    const eventSpy = await page.spyOnEvent('pdsCheckboxChange');

    await checkbox.press('Space');
    expect(eventSpy).not.toHaveReceivedEvent();
  });

  it('toggles when slotted label content is clicked', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="default"><pds-chip slot="label">Spring Launch</pds-chip></pds-checkbox>');

    const input = await page.find('pds-checkbox >>> input');
    const eventSpy = await page.spyOnEvent('pdsCheckboxChange');
    await (await page.find('pds-chip')).click();
    await page.waitForChanges();

    expect(await input.getProperty('checked')).toBe(true);
    expect(eventSpy).toHaveReceivedEventTimes(1);
  });

  it('takes its accessible name from slotted label content, or the label prop without it', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-checkbox component-id="slotted" label="Fallback"><pds-chip slot="label">Spring Launch</pds-chip></pds-checkbox>
      <pds-checkbox component-id="prop" label="Label text"></pds-checkbox>
    `);

    const tree = await page.accessibility.snapshot();
    const findInputs = (node) => [node.role === 'checkbox' ? node.name : null, ...(node.children ?? []).flatMap(findInputs)].filter(Boolean);

    expect(findInputs(tree)).toEqual(['Spring Launch', 'Label text']);
  });

  it('centers the control on slotted label content', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="default"><pds-chip slot="label" dot>Spring Launch</pds-chip></pds-checkbox>');

    const offset = await page.evaluate(() => {
      const middle = (rect: DOMRect) => rect.top + rect.height / 2;
      const host = document.querySelector('pds-checkbox');
      const input = host.shadowRoot.querySelector('input').getBoundingClientRect();
      const chip = host.querySelector('pds-chip').getBoundingClientRect();
      return Math.abs(middle(input) - middle(chip));
    });

    expect(offset).toBeLessThan(1);
  });

  it('shrinks slotted label content to fit a narrow container', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 200px">
        <pds-checkbox component-id="default"><pds-chip slot="label" max-width="100%">A very long label that would otherwise overflow the checkbox</pds-chip></pds-checkbox>
      </div>
    `);

    const overflow = await page.evaluate(() => {
      const host = document.querySelector('pds-checkbox');
      return host.querySelector('pds-chip').getBoundingClientRect().right - host.getBoundingClientRect().right;
    });

    expect(overflow).toBeLessThanOrEqual(0);
  });
});

describe('pds-checkbox validity', () => {
  it('is invalid while required and unchecked', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="tos" name="tos" label="Agree" required></pds-checkbox>');
    await page.waitForChanges();

    const invalid = await page.$eval('pds-checkbox', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);
  });

  it('goes valid once checked', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="tos" name="tos" label="Agree" required></pds-checkbox>');
    await page.waitForChanges();

    await page.$eval('pds-checkbox', (el: Element) => {
      (el as unknown as { checked: boolean }).checked = true;
    });
    await page.waitForChanges();

    const invalid = await page.$eval('pds-checkbox', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);
  });

  it('stays valid while required, unchecked and disabled', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="tos" name="tos" label="Agree" required disabled></pds-checkbox>');
    await page.waitForChanges();

    const invalid = await page.$eval('pds-checkbox', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);
  });

  it('goes required-invalid once re-enabled, instead of keeping the validity it had while disabled', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="tos" name="tos" label="Agree" required disabled></pds-checkbox>');
    await page.waitForChanges();

    await page.$eval('pds-checkbox', (el: Element) => {
      el.removeAttribute('disabled');
    });
    await page.waitForChanges();

    const invalid = await page.$eval('pds-checkbox', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('stays valid while required and unchecked inside a disabled fieldset, then goes invalid once the fieldset is enabled', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <fieldset disabled>
          <pds-checkbox component-id="tos" name="tos" label="Agree" required></pds-checkbox>
        </fieldset>
      </form>
    `);
    await page.waitForChanges();

    let invalid = await page.$eval('pds-checkbox', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);

    await page.$eval('fieldset', (el: Element) => el.removeAttribute('disabled'));
    await page.waitForChanges();

    invalid = await page.$eval('pds-checkbox', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);
  });

  it('goes required-invalid when required is turned on at runtime while unchecked', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="tos" name="tos" label="Agree"></pds-checkbox>');
    await page.waitForChanges();

    let invalid = await page.$eval('pds-checkbox', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(false);

    await page.$eval('pds-checkbox', (el: Element) => {
      (el as unknown as { required: boolean }).required = true;
    });
    await page.waitForChanges();

    invalid = await page.$eval('pds-checkbox', (el: Element) => el.matches(':invalid'));
    expect(invalid).toBe(true);
  });
});

describe('pds-checkbox checkmark color', () => {
  const markColor = (page, selector: string) =>
    page.$eval(selector, (el) => {
      const input = (el.shadowRoot || el).querySelector('input');
      return getComputedStyle(input, '::after').borderRightColor;
    });

  it('flips the checkmark with the theme on the accent fill', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-checkbox id="light" component-id="light" label="Light" checked></pds-checkbox>
      <div data-theme="dark">
        <pds-checkbox id="dark" component-id="dark" label="Dark" checked></pds-checkbox>
      </div>
    `);

    expect(await markColor(page, '#light')).toBe('rgb(255, 255, 255)');
    expect(await markColor(page, '#dark')).toBe('rgb(0, 0, 0)');
  });

  it('keeps the checkmark white on the invalid fill in dark mode', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div data-theme="dark">
        <pds-checkbox component-id="invalid" label="Invalid" checked invalid></pds-checkbox>
      </div>
    `);

    expect(await markColor(page, 'pds-checkbox')).toBe('rgb(255, 255, 255)');
  });
});

// A mark is the ::after's painted border sides after its transform, not the ::after box itself.
const markInk = (page, selector = 'pds-checkbox') =>
  page.$eval(selector, (el) => {
    const input = el.shadowRoot.querySelector('input');
    const mark = getComputedStyle(input, '::after');
    const px = (value: string) => parseFloat(value) || 0;
    const [top, right, bottom, left] = [
      mark.borderTopWidth,
      mark.borderRightWidth,
      mark.borderBottomWidth,
      mark.borderLeftWidth,
    ].map(px);
    const width = left + px(mark.width) + right;
    const height = top + px(mark.height) + bottom;
    const sides = [
      [0, 0, width, top],
      [width - right, 0, width, height],
      [0, height - bottom, width, height],
      [0, 0, left, height],
    ].filter(([x0, y0, x1, y1]) => x1 > x0 && y1 > y0);
    const matrix = new DOMMatrix(mark.transform === 'none' ? undefined : mark.transform);
    const [originX, originY] = mark.transformOrigin.split(' ').map(px);
    const boxX = px(mark.left) + px(mark.marginLeft) + originX;
    const boxY = px(mark.top) + px(mark.marginTop) + originY;
    const corners = sides
      .flatMap(([x0, y0, x1, y1]) => [[x0, y0], [x1, y0], [x0, y1], [x1, y1]])
      .map(([x, y]) => matrix.transformPoint(new DOMPoint(x - originX, y - originY)))
      .map((point) => ({ x: point.x + boxX, y: point.y + boxY }));
    const xs = corners.map((corner) => corner.x);
    const ys = corners.map((corner) => corner.y);

    return {
      width: Math.max(...xs) - Math.min(...xs),
      height: Math.max(...ys) - Math.min(...ys),
      offsetX: (Math.max(...xs) + Math.min(...xs)) / 2 - input.clientWidth / 2,
      offsetY: (Math.max(...ys) + Math.min(...ys)) / 2 - input.clientHeight / 2,
    };
  });

describe('pds-checkbox checkmark position', () => {
  it('mirrors the checkmark in place in RTL', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-checkbox id="ltr" component-id="ltr" label="LTR" checked></pds-checkbox>
      <div dir="rtl"><pds-checkbox id="rtl" component-id="rtl" label="RTL" checked></pds-checkbox></div>
    `);

    const ltr = await markInk(page, '#ltr');
    const rtl = await markInk(page, '#rtl');

    expect(ltr.offsetX).toBeCloseTo(0);
    expect(rtl.width).toBeCloseTo(ltr.width);
    expect(rtl.height).toBeCloseTo(ltr.height);
    expect(rtl.offsetX).toBeCloseTo(-ltr.offsetX);
    expect(rtl.offsetY).toBeCloseTo(ltr.offsetY);
  });
});

describe('pds-checkbox indeterminate dash', () => {
  it.each([
    ['unchecked', '<pds-checkbox component-id="dash" label="Dash" indeterminate></pds-checkbox>'],
    ['checked', '<pds-checkbox component-id="dash" label="Dash" checked indeterminate></pds-checkbox>'],
    ['checked in RTL', '<div dir="rtl"><pds-checkbox component-id="dash" label="Dash" checked indeterminate></pds-checkbox></div>'],
  ])('draws a level dash in the center of the box when %s', async (_, html) => {
    const page = await newE2EPage();
    await page.setContent(html);

    const ink = await markInk(page);

    expect(ink.width).toBeCloseTo(8);
    expect(ink.height).toBeCloseTo(1);
    expect(ink.offsetX).toBeCloseTo(0);
    expect(ink.offsetY).toBeCloseTo(0);
  });
});

describe('pds-checkbox accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="terms" label="Accept the terms"></pds-checkbox>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('has no axe violations with an error message', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="terms" label="Accept the terms" invalid error-message="Accept the terms to continue"></pds-checkbox>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('has no axe violations with slotted label content', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="tag"><pds-chip slot="label" sentiment="neutral">Spring Launch</pds-chip></pds-checkbox>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

// A DOM morph makes the host match the server's HTML, which has none of the classes and styles
// pds-checkbox wrote, including the ones its CSS selects on.
describe('pds-checkbox after its host classes and styles are stripped', () => {
  it('keeps its styling', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox class="consumer" component-id="check" label="Check" invalid indeterminate></pds-checkbox>');

    await expectStylingSurvivesStrip(page, 'pds-checkbox');
  });
});

describe('pds-checkbox in a disabled fieldset', () => {
  it('is disabled while the fieldset is, and comes back when it is enabled', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <fieldset disabled>
          <pds-checkbox component-id="in-fieldset" name="agree" label="Agree"></pds-checkbox>
        </fieldset>
      </form>
    `);
    await page.waitForChanges();
    const disabled = () =>
      page.evaluate(() => (document.querySelector('pds-checkbox') as HTMLElement & { disabled: boolean }).disabled);

    expect(await disabled()).toBe(true);

    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');

    await page.evaluate(() => document.querySelector('fieldset')!.removeAttribute('disabled'));
    await page.waitForChanges();
    expect(await disabled()).toBe(false);
  });
});

describe('pds-checkbox form value', () => {
  const submitted = (page: Awaited<ReturnType<typeof newE2EPage>>, name = 'agree') =>
    page.$eval('form', (form: HTMLFormElement, field: string) => new FormData(form).getAll(field), name);
  const toggle = async (page: Awaited<ReturnType<typeof newE2EPage>>, selector = 'pds-checkbox') => {
    await (await page.find(`${selector} >>> input`)).click();
    await page.waitForChanges();
  };

  it('submits under a name set as a property, and as an attribute the way the React wrapper sets it', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-checkbox id="prop" component-id="prop" checked></pds-checkbox><pds-checkbox id="attr" component-id="attr" name="viaAttribute" checked></pds-checkbox></form>');

    await page.$eval('#prop', (el: HTMLPdsCheckboxElement) => (el.name = 'agree'));
    await page.waitForChanges();

    expect(await submitted(page)).toEqual(['on']);
    expect(await submitted(page, 'viaAttribute')).toEqual(['on']);
  });

  it('submits nothing while unchecked without unchecked-value, and "on" once checked', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-checkbox component-id="agree" name="agree" label="Agree"></pds-checkbox></form>');

    expect(await submitted(page)).toEqual([]);

    await toggle(page);
    expect(await submitted(page)).toEqual(['on']);
  });

  it('submits unchecked-value while unchecked, and the value once toggled on and back off', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-checkbox component-id="agree" name="agree" label="Agree" value="1" unchecked-value="0"></pds-checkbox></form>');

    expect(await submitted(page)).toEqual(['0']);
    expect(formatViolations(await runAxe(page))).toBe('');

    await toggle(page);
    expect(await submitted(page)).toEqual(['1']);

    await toggle(page);
    expect(await submitted(page)).toEqual(['0']);
  });

  it('submits a blank unchecked-value', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-checkbox component-id="agree" name="agree" label="Agree" unchecked-value=""></pds-checkbox></form>');

    expect(await submitted(page)).toEqual(['']);
  });

  it('follows a change to unchecked-value', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-checkbox component-id="agree" name="agree" label="Agree"></pds-checkbox></form>');

    await page.$eval('pds-checkbox', (el: HTMLPdsCheckboxElement) => (el.uncheckedValue = 'off'));
    await page.waitForChanges();
    expect(await submitted(page)).toEqual(['off']);
  });

  it('leaves the box as it was on a form reset and submits to match, with and without unchecked-value', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <form>
        <pds-checkbox id="plain" component-id="plain" name="plain" label="Plain"></pds-checkbox>
        <pds-checkbox id="off" component-id="off" name="agree" label="Agree" value="1" unchecked-value="0"></pds-checkbox>
      </form>
    `);
    const reset = async () => {
      await page.$eval('form', (form: HTMLFormElement) => form.reset());
      await page.waitForChanges();
    };

    await reset();
    expect(await submitted(page, 'plain')).toEqual([]);
    expect(await submitted(page)).toEqual(['0']);

    await toggle(page, '#plain');
    await toggle(page, '#off');
    await reset();
    expect(await page.$$eval('pds-checkbox', (els: HTMLPdsCheckboxElement[]) => els.map((el) => el.checked))).toEqual([true, true]);
    expect(await submitted(page, 'plain')).toEqual(['on']);
    expect(await submitted(page)).toEqual(['1']);
  });

  it('submits nothing while disabled, even with unchecked-value', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-checkbox component-id="agree" name="agree" label="Agree" unchecked-value="0" disabled></pds-checkbox></form>');

    expect(await submitted(page)).toEqual([]);
  });

  it('submits no unchecked-value while disabled through the property, as React sets it', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-checkbox component-id="agree" name="agree" label="Agree" value="1" unchecked-value="0"></pds-checkbox></form>');

    await page.$eval('pds-checkbox', (el: HTMLPdsCheckboxElement) => (el.disabled = true));
    await page.waitForChanges();
    expect(await submitted(page)).toEqual([]);

    await page.$eval('pds-checkbox', (el: HTMLPdsCheckboxElement) => (el.disabled = false));
    await page.waitForChanges();
    expect(await submitted(page)).toEqual(['0']);
  });

  it('submits by checked state while indeterminate', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-checkbox component-id="agree" name="agree" label="Agree" value="1" unchecked-value="0" indeterminate></pds-checkbox></form>');

    expect(await submitted(page)).toEqual(['0']);

    await toggle(page);
    expect(await submitted(page)).toEqual(['1']);
  });
});

describe('pds-checkbox disabled and indeterminate', () => {
  const look = (page, selector: string) =>
    page.$eval(selector, (el) => {
      const input = el.shadowRoot.querySelector('input');
      const box = getComputedStyle(input);
      const mark = getComputedStyle(input, '::after');
      return {
        fill: box.backgroundColor,
        border: box.borderTopColor,
        mark: [mark.borderTopColor, mark.borderRightColor, mark.borderBottomColor, mark.borderLeftColor],
      };
    });

  it.each([
    ['unchecked', 'light', 'indeterminate disabled'],
    ['checked', 'light', 'checked indeterminate disabled'],
    ['unchecked', 'dark', 'indeterminate disabled'],
  ])('looks like a disabled checked checkbox when %s in the %s theme', async (_, theme, attributes) => {
    const page = await newE2EPage();
    await page.setContent(`
      <div data-theme="${theme}">
        <pds-checkbox id="reference" component-id="reference" label="Reference" checked disabled></pds-checkbox>
        <pds-checkbox id="dash" component-id="dash" label="Dash" ${attributes}></pds-checkbox>
      </div>
    `);

    expect(await look(page, '#dash')).toEqual(await look(page, '#reference'));
  });

  it('ignores hover', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="dash" label="Dash" indeterminate disabled></pds-checkbox>');
    const resting = await look(page, 'pds-checkbox');

    await (await page.find('pds-checkbox >>> input')).hover();

    expect(await look(page, 'pds-checkbox')).toEqual(resting);
  });
});

describe('pds-checkbox pill variant', () => {
  const pillStyle = (page, selector: string) =>
    page.$eval(selector, (el) => {
      const label = el.shadowRoot.querySelector('label');
      const style = getComputedStyle(label);
      const rect = label.getBoundingClientRect();
      return {
        boxShadow: style.boxShadow,
        borderColor: style.borderTopColor,
        borderWidth: style.borderTopWidth,
        outlineStyle: style.outlineStyle,
        width: rect.width,
        height: rect.height,
      };
    });

  const pills = `
    <form>
      <pds-checkbox id="email" component-id="email" name="channels" value="email" label="Email" variant="pill"></pds-checkbox>
      <pds-checkbox id="sms" component-id="sms" name="channels" value="sms" label="SMS" variant="pill"></pds-checkbox>
    </form>
  `;

  it('toggles when the pill is clicked, without resizing it or showing a focus ring', async () => {
    const page = await newE2EPage();
    await page.setContent(pills);
    // Measure after the web font settles, so a late font swap doesn't read as a resize.
    await page.evaluate(() => document.fonts.ready);

    const before = await pillStyle(page, '#email');
    const label = await page.find('#email >>> label');
    await label.click();
    await page.waitForChanges();
    const after = await pillStyle(page, '#email');

    expect(await page.$eval('#email', (el: HTMLPdsCheckboxElement) => el.checked)).toBe(true);
    expect(after.boxShadow).not.toBe('none');
    expect(after.width).toBe(before.width);
    expect(after.height).toBe(before.height);
    expect(after.outlineStyle).toBe('none');
  });

  it('toggles with Space and shows the focus ring from the keyboard', async () => {
    const page = await newE2EPage();
    await page.setContent(`<button>before</button>${pills}`);

    await page.focus('button');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Space');
    await page.waitForChanges();

    expect(await page.$eval('#email', (el: HTMLPdsCheckboxElement) => el.checked)).toBe(true);
    expect((await pillStyle(page, '#email')).outlineStyle).toBe('solid');

    await page.keyboard.press('Space');
    await page.waitForChanges();
    expect(await page.$eval('#email', (el: HTMLPdsCheckboxElement) => el.checked)).toBe(false);
  });

  it('submits checked values with the form', async () => {
    const page = await newE2EPage();
    await page.setContent(pills);

    await (await page.find('#email >>> label')).click();
    await (await page.find('#sms >>> label')).click();
    await page.waitForChanges();

    const values = await page.$eval('form', (form: HTMLFormElement) => new FormData(form).getAll('channels'));
    expect(values).toEqual(['email', 'sms']);
  });

  it('follows the theme in dark mode', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-checkbox id="light" component-id="light" label="Light" variant="pill" checked></pds-checkbox>
      <div data-theme="dark">
        <pds-checkbox id="dark" component-id="dark" label="Dark" variant="pill" checked></pds-checkbox>
      </div>
    `);

    const light = await pillStyle(page, '#light');
    const dark = await pillStyle(page, '#dark');
    expect(dark.borderColor).not.toBe(light.borderColor);
  });

  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-checkbox component-id="a" label="Email" variant="pill" checked></pds-checkbox>
      <pds-checkbox component-id="b" label="SMS" variant="pill" invalid error-message="Pick a channel"></pds-checkbox>
    `);
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('looks disabled and ignores clicks', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-checkbox id="email" component-id="email" label="Email" variant="pill"></pds-checkbox>
      <pds-checkbox id="sms" component-id="sms" label="SMS" variant="pill" disabled></pds-checkbox>
    `);

    const enabled = await pillStyle(page, '#email');
    const disabled = await pillStyle(page, '#sms');
    expect(disabled.borderColor).not.toBe(enabled.borderColor);

    await (await page.find('#sms >>> label')).click();
    await page.waitForChanges();
    expect(await page.$eval('#sms', (el: HTMLPdsCheckboxElement) => el.checked)).toBe(false);
  });

  it('turns the border red when invalid', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-checkbox id="email" component-id="email" label="Email" variant="pill"></pds-checkbox>
      <pds-checkbox id="sms" component-id="sms" label="SMS" variant="pill" invalid error-message="Pick a channel"></pds-checkbox>
    `);

    const valid = await pillStyle(page, '#email');
    const invalid = await pillStyle(page, '#sms');
    expect(invalid.borderColor).not.toBe(valid.borderColor);
  });

  // The CDP forced-colors emulation below only takes effect on content rendered after it's set;
  // setting it after setContent() leaves a pill's shadow DOM showing its normal, unremapped
  // colors, so every forced-colors test below sets it up first.
  async function forcedColorsPage() {
    const page = await newE2EPage();
    const client = await page.createCDPSession();
    // emulateMediaFeatures only allows prefers-color-scheme/prefers-reduced-motion/color-gamut;
    // forced-colors needs the raw CDP call.
    await client.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    return page;
  }

  // Regression: the checked state's forced-colors outline used to win over the focus-visible
  // outline (same specificity, later in the stylesheet), so a checked, keyboard-focused pill
  // was indistinguishable from a checked, unfocused one.
  it('keeps a visible focus ring on a checked pill in forced-colors mode', async () => {
    const page = await forcedColorsPage();
    await page.setContent(`<button>before</button>${pills}`);
    await page.waitForChanges();

    await (await page.find('#email >>> label')).click();
    await page.waitForChanges();
    const checkedOnly = await pillStyle(page, '#email');

    await page.focus('button');
    await page.keyboard.press('Tab');
    await page.waitForChanges();
    const checkedAndFocused = await pillStyle(page, '#email');

    expect(checkedOnly.outlineStyle).toBe('none');
    expect(checkedAndFocused.outlineStyle).toBe('solid');
  });

  it('distinguishes checked, disabled and disabled-checked pills by color and border width in forced-colors mode', async () => {
    const page = await forcedColorsPage();
    await page.setContent(`
      <pds-checkbox id="checked" component-id="checked" label="Checked" variant="pill" checked></pds-checkbox>
      <pds-checkbox id="disabled" component-id="disabled" label="Disabled" variant="pill" disabled></pds-checkbox>
      <pds-checkbox id="disabled-checked" component-id="disabled-checked" label="Disabled checked" variant="pill" disabled checked></pds-checkbox>
    `);
    await page.waitForChanges();

    const checked = await pillStyle(page, '#checked');
    const disabled = await pillStyle(page, '#disabled');
    const disabledChecked = await pillStyle(page, '#disabled-checked');

    // Highlight vs GrayText: checked (enabled) and disabled don't share a color.
    expect(checked.borderColor).not.toBe(disabled.borderColor);
    // Both disabled states share GrayText; only the checked one is distinguishable by width.
    expect(disabledChecked.borderColor).toBe(disabled.borderColor);
    expect(disabledChecked.borderWidth).not.toBe(disabled.borderWidth);
    expect(checked.borderWidth).toBe(disabledChecked.borderWidth);
  });

  it('distinguishes an invalid checked pill from an invalid unchecked one in forced-colors mode', async () => {
    const page = await forcedColorsPage();
    await page.setContent(`
      <pds-checkbox id="checked" component-id="checked" label="Checked" variant="pill" invalid="true" checked></pds-checkbox>
      <pds-checkbox id="unchecked" component-id="unchecked" label="Unchecked" variant="pill" invalid="true"></pds-checkbox>
    `);
    await page.waitForChanges();

    const checked = await pillStyle(page, '#checked');
    const unchecked = await pillStyle(page, '#unchecked');

    expect(checked.borderColor).not.toBe(unchecked.borderColor);
    expect(checked.borderWidth).not.toBe(unchecked.borderWidth);
  });

  // Regression: the thicker forced-colors checked border grew the pill, since its label has no
  // explicit width for box-sizing: border-box to hold steady — the same resize this pill design
  // avoids outside forced-colors with an inset ring instead of a border change.
  it('does not resize a pill when its thicker forced-colors checked border appears', async () => {
    const page = await forcedColorsPage();
    await page.setContent(pills);
    await page.evaluate(() => document.fonts.ready);

    const before = await pillStyle(page, '#email');
    await (await page.find('#email >>> label')).click();
    await page.waitForChanges();
    const after = await pillStyle(page, '#email');

    expect(after.width).toBe(before.width);
    expect(after.height).toBe(before.height);
  });
});

describe('pds-checkbox native change event', () => {
  it('reaches a change listener on its form when the user toggles it', async () => {
    const page = await newE2EPage();
    await page.setContent('<form><pds-checkbox component-id="opt-in" label="Opt in" name="opt_in"></pds-checkbox></form>');
    await page.$eval('form', (form: HTMLFormElement) => {
      (window as unknown as { changes: string[] }).changes = [];
      form.addEventListener('change', (event) => {
        const target = event.target as HTMLPdsCheckboxElement;
        (window as unknown as { changes: string[] }).changes.push(`${target.tagName.toLowerCase()}:${target.checked}`);
      });
    });

    await (await page.find('pds-checkbox >>> input')).click();
    await page.waitForChanges();

    expect(await page.evaluate(() => (window as unknown as { changes: string[] }).changes)).toEqual(['pds-checkbox:true']);
  });
});

describe('pds-checkbox hit area with a hidden label', () => {
  it('draws the box at 16px and takes hits across 24px', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="hidden" label="Select row" hide-label />');

    const measurement = await measureHitArea(page, 'pds-checkbox', 'input');
    expect(measurement.box).toEqual([16, 16]);
    expectTarget(measurement, [24, 24]);
  });

  it('toggles on a click 3px outside the drawn box', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="hidden" label="Select row" hide-label />');

    const { center } = await measureHitArea(page, 'pds-checkbox', 'input');
    await page.mouse.click(center[0] + 11, center[1]);
    await page.waitForChanges();

    expect(await (await page.find('pds-checkbox')).getProperty('checked')).toBe(true);
  });

  it('keeps the label as the target, with no grown box, when the label shows', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="shown" label="Label" />');

    const content = await page.evaluate(() =>
      getComputedStyle(document.querySelector('pds-checkbox').shadowRoot.querySelector('input'), '::before').content,
    );
    expect(content).toBe('none');
  });

  it('leaves the pill variant alone, where the pill is the target, even with hide-label', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="pill" variant="pill" label="Pill" hide-label />');

    const content = await page.evaluate(() =>
      getComputedStyle(document.querySelector('pds-checkbox').shadowRoot.querySelector('input'), '::before').content,
    );
    expect(content).toBe('none');
  });

  it('has no axe violations with a hidden label', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="hidden" label="Select row" hide-label />');

    expect(formatViolations(await runAxe(page))).toBe('');
  });
});

describe('pds-checkbox label weight', () => {
  const labelWeight = (page: E2EPage, selector: string) =>
    page.$eval(selector, (el) => getComputedStyle(el.shadowRoot.querySelector('label')).fontWeight);

  it('sets option labels in the regular weight in every state', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-checkbox id="default" component-id="default" label="Lessons"></pds-checkbox>
      <pds-checkbox id="invalid" component-id="invalid" label="Quizzes" invalid></pds-checkbox>
      <pds-checkbox id="disabled" component-id="disabled" label="Downloads" disabled></pds-checkbox>
    `);

    expect(await labelWeight(page, '#default')).toBe('400');
    expect(await labelWeight(page, '#invalid')).toBe('400');
    expect(await labelWeight(page, '#disabled')).toBe('400');
  });
});

describe('pds-checkbox disabled label', () => {
  // The label color next to a probe painted with the token, so the test doesn't hard-code the palette.
  const labelAndToken = (page: E2EPage, selector: string) =>
    page.$eval(selector, (el) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--pine-color-text-label-disabled)';
      document.body.appendChild(probe);
      const token = getComputedStyle(probe).color;
      probe.remove();
      return { label: getComputedStyle(el.shadowRoot.querySelector('label')).color, token };
    });

  it('greys the label with the disabled label color, as radio and switch do', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="archived" label="Archived" disabled></pds-checkbox>');

    const { label, token } = await labelAndToken(page, 'pds-checkbox');
    expect(label).toBe(token);
  });

  it('lets disabled win over invalid', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="both" label="Both" disabled invalid error-message="Pick one"></pds-checkbox>');

    const { label, token } = await labelAndToken(page, 'pds-checkbox');
    expect(label).toBe(token);
  });

  it('lets disabled win over invalid on the box border and checked fill', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-checkbox id="both" component-id="both" label="Both" disabled invalid checked error-message="Pick one"></pds-checkbox>
      <pds-checkbox id="unchecked" component-id="unchecked" label="Unchecked" disabled invalid error-message="Pick one"></pds-checkbox>
    `);

    const style = await page.evaluate(() => {
      const probe = document.createElement('span');
      document.body.appendChild(probe);
      const token = (value: string, prop: 'color' | 'backgroundColor') => {
        probe.style.color = '';
        probe.style.backgroundColor = '';
        probe.style[prop] = value;
        return getComputedStyle(probe)[prop];
      };
      const tokens = {
        border: token('var(--pine-color-border-disabled)', 'color'),
        fill: token('var(--pine-color-background-container-disabled)', 'backgroundColor'),
      };
      probe.remove();
      const box = (id: string) => getComputedStyle(document.getElementById(id).shadowRoot.querySelector('input'));
      return {
        checked: { border: box('both').borderTopColor, fill: box('both').backgroundColor },
        unchecked: { border: box('unchecked').borderTopColor },
        tokens,
      };
    });

    expect(style.checked.border).toBe(style.tokens.border);
    expect(style.checked.fill).toBe(style.tokens.fill);
    expect(style.unchecked.border).toBe(style.tokens.border);
  });

  it('keeps an enabled label in the label color', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="on" label="On"></pds-checkbox>');

    const { label, token } = await labelAndToken(page, 'pds-checkbox');
    expect(label).not.toBe(token);
  });
});

describe('pds-checkbox helper message', () => {
  it('sits 4px under the label in the small medium type, as on radio, switch and pds-input', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="dl" label="Downloads" helper-message="Shown on the course page"></pds-checkbox>');

    const style = await page.$eval('pds-checkbox', (el) => {
      const message = getComputedStyle(el.shadowRoot.querySelector('.pds-checkbox__message'));
      return { marginTop: message.marginTop, fontSize: message.fontSize, fontWeight: message.fontWeight };
    });
    expect(style).toEqual({ marginTop: '4px', fontSize: '12px', fontWeight: '500' });
  });
});

describe('pds-checkbox disabled helper message', () => {
  const messageAndToken = (page: E2EPage, selector: string) =>
    page.$eval(selector, (el) => {
      const probe = document.createElement('span');
      probe.style.color = 'var(--pine-color-text-label-disabled)';
      document.body.appendChild(probe);
      const token = getComputedStyle(probe).color;
      probe.remove();
      const color = (s: string) => getComputedStyle(el.shadowRoot.querySelector(s)).color;
      return {
        helper: color('.pds-checkbox__message:not(.pds-checkbox__message--error)'),
        error: el.shadowRoot.querySelector('.pds-checkbox__message--error') ? color('.pds-checkbox__message--error') : null,
        token,
      };
    });

  it('greys the helper with the disabled label color', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="archived" label="Archived" helper-message="Hidden from members" disabled></pds-checkbox>');

    const { helper, token } = await messageAndToken(page, 'pds-checkbox');
    expect(helper).toBe(token);
  });

  it('greys the label and helper when a disabled fieldset disables the checkbox', async () => {
    const page = await newE2EPage();
    await page.setContent('<fieldset disabled><pds-checkbox component-id="fs" label="Archived" helper-message="Hidden from members"></pds-checkbox></fieldset>');
    await page.waitForChanges();

    const { helper, token } = await messageAndToken(page, 'pds-checkbox');
    const label = await page.$eval('pds-checkbox', (el) => getComputedStyle(el.shadowRoot.querySelector('label')).color);
    expect(helper).toBe(token);
    expect(label).toBe(token);
  });

  it('keeps the error message color when disabled and invalid', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-checkbox component-id="both" label="Both" helper-message="Help" disabled invalid error-message="Pick one"></pds-checkbox>');

    const { helper, error, token } = await messageAndToken(page, 'pds-checkbox');
    expect(helper).toBe(token);
    expect(error).not.toBe(token);
  });
});
