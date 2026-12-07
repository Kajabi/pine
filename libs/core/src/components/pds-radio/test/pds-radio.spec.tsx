import { newSpecPage } from '@stencil/core/testing';
import { PdsRadio } from '../pds-radio';
import { danger } from '@pine-ds/icons/icons';
import { expectReconnectSafe } from '../../../utils/test/reconnect-safety';

describe('pds-radio', () => {
  it('renders', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio></pds-radio>`,
    });

    expect(page.root).toEqualHtml(`
      <pds-radio>
        <label>
          <input type="radio">
          <span></span>
        </label>
      </pds-radio>
    `);
  });

  describe('reconnecting over an already-hydrated snapshot', () => {
    // A page-cache restore (Turbo, bfcache) can reconnect this element with its own
    // prior render already in its light DOM. None of the label/message/image markup
    // is slotted, so Stencil hides (but doesn't remove) the stale copy — leaving a
    // duplicate `id` in the DOM even though it's visually hidden.
    it('discards stale hidden label/message copies, keeping only the fresh ones', async () => {
      const page = await newSpecPage({
        components: [PdsRadio],
        html: `
          <pds-radio component-id="default" label="Label text" helper-message="Helper" error-message="Error">
            <label for="default">
              <input type="radio" id="default">
              <span>Label text</span>
            </label>
            <div class="pds-radio__message" id="default__helper-message">Helper</div>
            <div class="pds-radio__message pds-radio__message--error" id="default__error-message">Error</div>
          </pds-radio>
        `,
      });

      expect(page.root?.querySelectorAll('label').length).toBe(1);
      expect(page.root?.querySelectorAll('#default').length).toBe(1);
      expect(page.root?.querySelectorAll('.pds-radio__message').length).toBe(2);
      expect(page.root?.querySelector('label[hidden]')).toBeNull();
    });

    it('rescues real [slot="image"] content stranded inside a stale image-container', async () => {
      const page = await newSpecPage({
        components: [PdsRadio],
        html: `
          <pds-radio component-id="default" label="Label text">
            <div class="pds-radio__image-container" part="image-container">
              <img slot="image" src="x.png" />
            </div>
            <div class="pds-radio__content-wrapper">
              <label for="default">
                <input type="radio" id="default" class="visually-hidden">
                <span>Label text</span>
              </label>
            </div>
          </pds-radio>
        `,
      });

      expect(page.root?.querySelectorAll('.pds-radio__image-container').length).toBe(1);
      expect(page.root?.querySelectorAll('.pds-radio__content-wrapper').length).toBe(1);
      expect(page.root?.querySelector('.pds-radio__image-container img[slot="image"]')).not.toBeNull();
      expect(page.root?.querySelector('.pds-radio__image-container[hidden]')).toBeNull();
    });

    it('leaves pristine (never-hydrated) content alone', async () => {
      const page = await newSpecPage({
        components: [PdsRadio],
        html: `<pds-radio component-id="default" label="Label text"></pds-radio>`,
      });

      expect(page.root?.querySelectorAll('label').length).toBe(1);
      expect(page.root?.querySelectorAll('#default').length).toBe(1);
    });

    it('is reconnect-safe (generic guard)', async () => {
      await expectReconnectSafe(
        [PdsRadio],
        `<pds-radio component-id="default" label="Label text" helper-message="Helper" error-message="Error"></pds-radio>`,
      );
    });
  });

  it('renders with id when componentId prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" />`,
    });

    expect(page.root).toEqualHtml(`
      <pds-radio component-id="default" label="Label text">
        <label for="default">
          <input id="default" type="radio">
          <span>Label text</span>
        </label>
      </pds-radio>
    `);
  });

  it('renders checked input when checked prop is set', async () => {
    const { root } = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" checked />`,
    });

    const input = root?.querySelector('input');
    expect(input?.checked).toBe(true);
  });

  it('does not render label text when hideLabel prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" hide-label />`,
    });

    const label = page.root?.querySelector('label');
    expect(label?.querySelector('span')).toHaveClass('visually-hidden');
  });

  it('renders disabled input when disabled prop is set', async () => {
    const { root } = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" disabled />`,
    });

    const input = root?.querySelector('input');
    expect(input?.disabled).toBe(true);
  });

  it('renders in invalid state when invalid prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" invalid />`,
    });

    expect(page.root).toEqualHtml(`
      <pds-radio class="is-invalid" component-id="default" label="Label text" invalid>
        <label for="default">
          <input aria-invalid="true" id="default" type="radio">
          <span>Label text</span>
        </label>
      </pds-radio>
    `);
  });

  it('renders label text when label prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="This is label text" />`,
    });

    expect(page.root).toEqualHtml(`
      <pds-radio component-id="default" label="This is label text">
        <label for="default">
          <input id="default" type="radio">
          <span>This is label text</span>
        </label>
      </pds-radio>
    `);
  });

  it('renders message when message prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" helper-message="This is short message text." />`,
    });

    expect(page.root).toEqualHtml(`
      <pds-radio component-id="default" label="Label text" helper-message="This is short message text.">
        <label for="default">
          <input aria-describedby="default__helper-message" id="default" type="radio">
          <span>Label text</span>
        </label>
        <div class="pds-radio__message" id="default__helper-message">
          This is short message text.
        </div>
      </pds-radio>
    `);
  });

  it('renders error message when error-message prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" invalid="true" error-message="This is a short error message." />`,
    });

    expect(page.root).toEqualHtml(`
      <pds-radio class="is-invalid" component-id="default" error-message="This is a short error message." invalid="true" label="Label text">
        <label for="default">
          <input aria-describedby="default__error-message" aria-invalid="true" id="default" type="radio">
          <span>Label text</span>
        </label>
        <div aria-live="assertive" class="pds-radio__message pds-radio__message--error" id="default__error-message">
          <pds-icon aria-hidden="true" icon="${danger}" size="small"></pds-icon>
          This is a short error message.
        </div>
      </pds-radio>
    `);
  });

  it('renders required input when required prop is set', async () => {
    const { root } = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" required />`,
    });

    const input = root?.querySelector('input');
    expect(input?.required).toBe(true);
  });

  it('sets input value attribute when value prop is set', async () => {
    const { root } = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" value="This is the input value" />`,
    });

    const input = root?.querySelector('input');
    expect(input?.value).toEqual('This is the input value');
  });

  it('emits "pdsRadioChange" event when radio is changed', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: '<pds-radio component-id="default" label="Label text" />',
    });

    const radio = page.root?.querySelector('input[type="radio"]');
    const eventSpy = jest.fn();

    page.root?.addEventListener('pdsRadioChange', eventSpy);
    radio?.dispatchEvent(new Event('change'));
    await page.waitForChanges();

    expect(eventSpy).toHaveBeenCalled();
  });

  it('does not emit "pdsRadioChange" event when radio is changed and disabled', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: '<pds-radio component-id="default" label="Label text" disabled />',
    });

    const radio = page.root?.querySelector('input[type="radio"]');
    const eventSpy = jest.fn();

    page.root?.addEventListener('pdsRadioChange', eventSpy);
    radio?.dispatchEvent(new Event('change'));
    await page.waitForChanges();

    expect(eventSpy).not.toHaveBeenCalled();
  });

  it('does not emit "pdsRadioChange" event when radio is inside a pds-radio-group', async () => {
    const { PdsRadioGroup } = await import('../../pds-radio-group/pds-radio-group');
    const page = await newSpecPage({
      components: [PdsRadio, PdsRadioGroup],
      html: `
        <pds-radio-group name="test-group">
          <pds-radio component-id="radio1" label="Option 1" value="option1"></pds-radio>
        </pds-radio-group>
      `,
    });

    const radio = page.doc.querySelector('pds-radio[component-id="radio1"]');
    const input = radio?.querySelector('input[type="radio"]');
    const eventSpy = jest.fn();

    radio?.addEventListener('pdsRadioChange', eventSpy);
    input?.dispatchEvent(new Event('change'));
    await page.waitForChanges();

    expect(eventSpy).not.toHaveBeenCalled();
  });

  it('renders with has-border class when hasBorder prop is true', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" has-border />`,
    });

    expect(page.root).toHaveClass('has-border');
  });

  it('does not render with has-border class when hasBorder prop is false', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" />`,
    });

    expect(page.root).not.toHaveClass('has-border');
  });

  it('renders with has-border class when hasBorder prop is explicitly set to true', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" />`,
    });

    // Set hasBorder property programmatically
    const component = page.root as HTMLPdsRadioElement;
    component.hasBorder = true;
    await page.waitForChanges();

    expect(page.root).toHaveClass('has-border');
  });

  it('combines has-border class with other state classes', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" has-border invalid disabled />`,
    });

    expect(page.root).toHaveClass('has-border');
    expect(page.root).toHaveClass('is-invalid');
    expect(page.root).toHaveClass('is-disabled');
  });

  it('renders correctly with hasBorder and helper message', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Label text" has-border helper-message="Helper text" />`,
    });

    expect(page.root).toHaveClass('has-border');

    const message = page.root?.querySelector('.pds-radio__message');
    expect(message?.textContent).toBe('Helper text');
  });

});

describe('pds-radio aria-describedby on the host', () => {
  const inputDescribedBy = async (html: string) => {
    const { root } = await newSpecPage({ components: [PdsRadio], html });
    return root?.querySelector('input')?.getAttribute('aria-describedby');
  };

  it('describes the input with the host IDs, then its own helper message, and leaves them on the host', async () => {
    const { root } = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="pro" label="Pro" helper-message="Billed yearly" aria-describedby="plan-note pricing"></pds-radio>`,
    });

    expect(root?.querySelector('input')?.getAttribute('aria-describedby')).toBe('plan-note pricing pro__helper-message');
    expect(root?.getAttribute('aria-describedby')).toBe('plan-note pricing');
  });

  it('puts its own error message after the host IDs while invalid', async () => {
    expect(await inputDescribedBy(
      `<pds-radio component-id="pro" label="Pro" helper-message="Billed yearly" invalid error-message="Pick a plan" aria-describedby="plan-note"></pds-radio>`,
    )).toBe('plan-note pro__error-message');
  });

  it('describes the input with the host IDs alone without a message', async () => {
    expect(await inputDescribedBy(`<pds-radio component-id="pro" label="Pro" aria-describedby="plan-note"></pds-radio>`)).toBe('plan-note');
  });

  it('lists its own message once when the host already names it', async () => {
    expect(await inputDescribedBy(
      `<pds-radio component-id="pro" label="Pro" helper-message="Billed yearly" aria-describedby="pro__helper-message plan-note"></pds-radio>`,
    )).toBe('pro__helper-message plan-note');
  });

  it('keeps a no-break space inside a host ID, splitting only on ASCII whitespace', async () => {
    expect(await inputDescribedBy(
      `<pds-radio component-id="pro" label="Pro" helper-message="Billed yearly" aria-describedby="plan note"></pds-radio>`,
    )).toBe('plan note pro__helper-message');
  });

  it('ignores a blank host attribute', async () => {
    expect(await inputDescribedBy(`<pds-radio component-id="pro" label="Pro" helper-message="Billed yearly" aria-describedby="  "></pds-radio>`)).toBe('pro__helper-message');
  });
});

describe('pds-radio pill variant', () => {
  it('adds the pill class and visually hides the native radio', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="pill" label="Pill" variant="pill"></pds-radio>`,
    });

    expect(page.root).toHaveClass('pds-radio--pill');
    const input = page.root?.querySelector('input');
    expect(input?.getAttribute('type')).toBe('radio');
    expect(input).toHaveClass('visually-hidden');
  });

  it('keeps the radio visible without the pill variant', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="default" label="Default"></pds-radio>`,
    });

    expect(page.root).not.toHaveClass('pds-radio--pill');
    expect(page.root?.querySelector('input')).not.toHaveClass('visually-hidden');
  });

  it('ignores has-border on a pill', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="pill" label="Pill" variant="pill" has-border></pds-radio>`,
    });

    expect(page.root).toHaveClass('pds-radio--pill');
    expect(page.root).not.toHaveClass('has-border');
  });

  it('keeps the label visible on a pill even with hide-label', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="pill" label="Pill" variant="pill" hide-label></pds-radio>`,
    });

    expect(page.root?.querySelector('label span')).not.toHaveClass('visually-hidden');
  });

  it('does not apply the image card layout to a pill', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="pill" label="Pill" variant="pill"><span slot="image"></span></pds-radio>`,
    });

    expect(page.root).toHaveClass('pds-radio--pill');
    expect(page.root).not.toHaveClass('has-image');
  });

  it('does not render the image container or content wrapper on a pill', async () => {
    const page = await newSpecPage({
      components: [PdsRadio],
      html: `<pds-radio component-id="pill" label="Pill" variant="pill"><span slot="image"></span></pds-radio>`,
    });

    expect(page.root?.querySelector('.pds-radio__image-container')).toBeNull();
    expect(page.root?.querySelector('.pds-radio__content-wrapper')).toBeNull();
  });
});
