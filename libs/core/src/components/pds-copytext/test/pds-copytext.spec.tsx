import { newSpecPage, SpecPage } from '@stencil/core/testing';
import { PdsCopytext } from '../pds-copytext';
import { copy as copyIcon } from '@pine-ds/icons/icons';

// Mock ResizeObserver for truncation tooltip tests
(globalThis as any).ResizeObserver = (globalThis as any).ResizeObserver || class {
  observe = jest.fn();
  unobserve = jest.fn();
  disconnect = jest.fn();
};

describe('pds-copytext', () => {
  it('renders', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext></pds-copytext>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-copytext border class="pds-copytext pds-copytext--bordered">
        <mock:shadow-root>
          <pds-button type="button" variant="unstyled">
            <span></span>
            <pds-icon aria-hidden="true" icon="${copyIcon}" size="16px"></pds-icon>
          </pds-button>
        </mock:shadow-root>
      </pds-copytext>
    `);
  });

  it('does not write component-id onto the host id', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext component-id="test"></pds-copytext>`,
    });

    expect(page.root?.id).toBe('');
  });

  it('keeps an author-set id even when component-id is also set', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext id="author-id" component-id="test"></pds-copytext>`,
    });

    expect(page.root?.id).toBe('author-id');
  });

  it('renders without border when border prop is false', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext border="false"></pds-copytext>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-copytext class="pds-copytext" border="false">
        <mock:shadow-root>
          <pds-button type="button" variant="unstyled">
            <span></span>
            <pds-icon aria-hidden="true" icon="${copyIcon}" size="16px"></pds-icon>
          </pds-button>
        </mock:shadow-root>
      </pds-copytext>
    `);
  });

  it('renders full width when full-width prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext full-width="true"></pds-copytext>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-copytext border class="pds-copytext pds-copytext--bordered pds-copytext--full-width" full-width="true">
        <mock:shadow-root>
          <pds-button type="button" variant="unstyled">
            <span></span>
            <pds-icon aria-hidden="true" icon="${copyIcon}" size="16px"></pds-icon>
          </pds-button>
        </mock:shadow-root>
      </pds-copytext>
    `);
  });

  it('renders truncated when trucate prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext truncate="true"></pds-copytext>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-copytext border class="pds-copytext pds-copytext--bordered pds-copytext--truncated" truncate="true">
        <mock:shadow-root>
          <pds-button type="button" variant="unstyled">
            <span></span>
            <pds-icon aria-hidden="true" icon="${copyIcon}" size="16px"></pds-icon>
          </pds-button>
        </mock:shadow-root>
      </pds-copytext>
    `);
  });

  it('renders value text when value prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext value="custom value text"></pds-copytext>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-copytext border class="pds-copytext pds-copytext--bordered" value="custom value text">
        <mock:shadow-root>
          <pds-button type="button" variant="unstyled">
            <span>custom value text</span>
            <pds-icon aria-hidden="true" icon="${copyIcon}" size="16px"></pds-icon>
          </pds-button>
        </mock:shadow-root>
      </pds-copytext>
    `);
  });

  it('copies value text to clipboard when button is clicked', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext value="custom value text"></pds-copytext>`,
    });

    // Set the mock clipboard object on the navigator
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: jest.fn(),
      },
      configurable: true,
    });

    // Spy on the writeText method of the clipboard mock
    const writeTextSpy = jest.spyOn(navigator.clipboard, 'writeText');
    writeTextSpy.mockResolvedValue(undefined); // Mock a resolved promise

    // Attach a spy to the component's event emitter
    const emitSpy = jest.spyOn(page.rootInstance.pdsCopyTextClick, 'emit');

    const button = page.root?.shadowRoot?.querySelector('pds-button') as HTMLButtonElement;
    button.click();

    // Ensure Clipboard API process finishes
    await Promise.resolve();

    expect(emitSpy).toHaveBeenCalledWith('Copied to clipboard');
    expect(writeTextSpy).toHaveBeenCalledWith('custom value text');
  });

  it('emits error event when clipboard writeText fails', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext value="custom value text"></pds-copytext>`,
    });

    // Set the mock clipboard object on the navigator
    Object.defineProperty(navigator, 'clipboard', {
      value: {
        writeText: jest.fn(),
      },
      configurable: true,
    });

    // Spy on the writeText method of the clipboard mock
    const writeTextSpy = jest.spyOn(navigator.clipboard, 'writeText');
    writeTextSpy.mockRejectedValue(new Error('Clipboard write error')); // Mock a rejected promise

    // Attach a spy to the component's event emitter
    const emitSpy = jest.spyOn(page.rootInstance.pdsCopyTextClick, 'emit');

    const button = page.root?.shadowRoot?.querySelector('pds-button') as HTMLButtonElement;
    button.click();

    // Ensure Clipboard API process finishes
    await Promise.resolve();

    expect(emitSpy).toHaveBeenCalledWith('Error writing text to clipboard: Error: Clipboard write error');
    expect(writeTextSpy).toHaveBeenCalledWith('custom value text');
  });

  it('initializes truncation tooltip when truncate is set', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext value="very long text content" truncate="true"></pds-copytext>`,
    });

    // Verify the component loaded without errors
    expect(page.root).toBeTruthy();
    expect(page.rootInstance.truncate).toBe(true);
  });

  it('cleans up truncation tooltip on disconnect', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext value="text" truncate="true"></pds-copytext>`,
    });

    // Should not throw when disconnected
    page.root!.remove();
    await page.waitForChanges();
  });

  it('shows tooltip when text overflows', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext value="This is a very long text that will definitely overflow the container" truncate="true"></pds-copytext>`,
    });

    // Get the value span element from shadow root
    const valueSpan = page.root!.shadowRoot!.querySelector('span') as HTMLElement;
    expect(valueSpan).toBeTruthy();

    // Mock overflow by setting scrollWidth > clientWidth
    Object.defineProperty(valueSpan, 'scrollWidth', { value: 500, configurable: true });
    Object.defineProperty(valueSpan, 'clientWidth', { value: 100, configurable: true });

    // Simulate mouseenter on the host element
    page.root!.dispatchEvent(new MouseEvent('mouseenter'));
    await page.waitForChanges();

    // Check that a tooltip portal was created
    const tooltip = document.querySelector('.pds-truncation-tooltip');
    expect(tooltip).toBeTruthy();
    expect(tooltip?.getAttribute('role')).toBe('tooltip');
    expect(tooltip?.textContent).toContain('This is a very long text');

    // Cleanup
    page.root!.dispatchEvent(new MouseEvent('mouseleave'));
  });

  it('does not show tooltip when text fits', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext value="Short" truncate="true"></pds-copytext>`,
    });

    // Get the value span element from shadow root
    const valueSpan = page.root!.shadowRoot!.querySelector('span') as HTMLElement;
    expect(valueSpan).toBeTruthy();

    // Mock no overflow: scrollWidth <= clientWidth
    Object.defineProperty(valueSpan, 'scrollWidth', { value: 50, configurable: true });
    Object.defineProperty(valueSpan, 'clientWidth', { value: 100, configurable: true });

    // Simulate mouseenter
    page.root!.dispatchEvent(new MouseEvent('mouseenter'));
    await page.waitForChanges();

    // Check that no tooltip was created
    const tooltip = document.querySelector('.pds-truncation-tooltip');
    expect(tooltip).toBeNull();
  });

  it('updates tooltip when value changes', async () => {
    const page = await newSpecPage({
      components: [PdsCopytext],
      html: `<pds-copytext value="Original text" truncate="true"></pds-copytext>`,
    });

    // Get the value span element from shadow root
    const valueSpan = page.root!.shadowRoot!.querySelector('span') as HTMLElement;
    expect(valueSpan).toBeTruthy();

    // Mock overflow
    Object.defineProperty(valueSpan, 'scrollWidth', { value: 500, configurable: true });
    Object.defineProperty(valueSpan, 'clientWidth', { value: 100, configurable: true });

    // Show tooltip with original value
    page.root!.dispatchEvent(new MouseEvent('mouseenter'));
    await page.waitForChanges();

    let tooltip = document.querySelector('.pds-truncation-tooltip');
    expect(tooltip?.textContent).toContain('Original text');

    // Hide tooltip
    page.root!.dispatchEvent(new MouseEvent('mouseleave'));
    await page.waitForChanges();

    // Change the value
    page.rootInstance.value = 'Updated text';
    await page.waitForChanges();

    // Show tooltip again
    page.root!.dispatchEvent(new MouseEvent('mouseenter'));
    await page.waitForChanges();

    tooltip = document.querySelector('.pds-truncation-tooltip');
    expect(tooltip?.textContent).toContain('Updated text');
  });

  describe('aria-label on the host', () => {
    // mock-doc has no MutationObserver, so this one reports host attribute changes the way a browser would.
    class HostAttributeObserver {
      static instances: HostAttributeObserver[] = [];
      attributeFilter: string[] = [];
      disconnected = false;
      constructor(private callback: MutationCallback) {
        HostAttributeObserver.instances.push(this);
      }
      observe(_target: Node, options: MutationObserverInit) {
        this.attributeFilter = options.attributeFilter ?? [];
      }
      disconnect() {
        this.disconnected = true;
      }
      notify(attributeName: string) {
        if (this.attributeFilter.includes(attributeName)) this.callback([], this as unknown as MutationObserver);
      }
    }

    const original = globalThis.MutationObserver;

    beforeEach(() => {
      HostAttributeObserver.instances = [];
      globalThis.MutationObserver = HostAttributeObserver as unknown as typeof MutationObserver;
    });

    afterEach(() => {
      globalThis.MutationObserver = original;
    });

    const setHostAriaLabel = async (page: SpecPage, value: string | null) => {
      if (value === null) {
        page.root?.removeAttribute('aria-label');
      } else {
        page.root?.setAttribute('aria-label', value);
      }
      HostAttributeObserver.instances.forEach((observer) => observer.notify('aria-label'));
      await page.waitForChanges();
    };

    const copyButton = (page: SpecPage) => page.root?.shadowRoot?.querySelector('pds-button');

    it('reaches the copy button and stays on the host', async () => {
      const page = await newSpecPage({
        components: [PdsCopytext],
        html: `<pds-copytext value="ABC-123" aria-label="Copy order number ABC-123"></pds-copytext>`,
      });

      expect(copyButton(page)?.getAttribute('aria-label')).toBe('Copy order number ABC-123');
      expect(page.root?.getAttribute('aria-label')).toBe('Copy order number ABC-123');
    });

    it('reaches the copy button when it is added after load', async () => {
      const page = await newSpecPage({
        components: [PdsCopytext],
        html: `<pds-copytext value="ABC-123"></pds-copytext>`,
      });

      await setHostAriaLabel(page, 'Copy order number ABC-123');

      expect(copyButton(page)?.getAttribute('aria-label')).toBe('Copy order number ABC-123');
    });

    it('follows a change, a removal and a later re-set, as a DOM morph makes them', async () => {
      const page = await newSpecPage({
        components: [PdsCopytext],
        html: `<pds-copytext value="ABC-123" aria-label="Copy order number ABC-123"></pds-copytext>`,
      });

      await setHostAriaLabel(page, 'Copy tracking number ABC-123');
      expect(copyButton(page)?.getAttribute('aria-label')).toBe('Copy tracking number ABC-123');

      await setHostAriaLabel(page, null);
      expect(copyButton(page)?.hasAttribute('aria-label')).toBe(false);

      await setHostAriaLabel(page, 'Copy order number ABC-123');
      expect(copyButton(page)?.getAttribute('aria-label')).toBe('Copy order number ABC-123');
    });

    it('renders the same shadow markup as a copytext that never had one once it is removed', async () => {
      const unlabeled = await newSpecPage({
        components: [PdsCopytext],
        html: `<pds-copytext value="ABC-123"></pds-copytext>`,
      });
      const expected = unlabeled.root?.shadowRoot?.innerHTML;

      const page = await newSpecPage({
        components: [PdsCopytext],
        html: `<pds-copytext value="ABC-123" aria-label="Copy order number ABC-123"></pds-copytext>`,
      });
      await setHostAriaLabel(page, null);

      expect(page.root?.shadowRoot?.innerHTML).toBe(expected);
    });

    it('does not re-render when aria-label is set to the value it already has', async () => {
      const page = await newSpecPage({
        components: [PdsCopytext],
        html: `<pds-copytext value="ABC-123" aria-label="Copy order number ABC-123"></pds-copytext>`,
      });
      const render = jest.spyOn(page.rootInstance, 'render');

      await setHostAriaLabel(page, 'Copy order number ABC-123');

      expect(render).not.toHaveBeenCalled();
    });

    it('stops observing when removed, and picks up a label changed while detached once re-attached', async () => {
      const page = await newSpecPage({
        components: [PdsCopytext],
        html: `<div id="parent"><pds-copytext value="ABC-123" aria-label="Copy order number ABC-123"></pds-copytext></div>`,
      });
      const parent = page.body.querySelector('#parent') as HTMLElement;
      const copytext = parent.querySelector('pds-copytext') as HTMLElement;
      const ariaLabelObservers = () =>
        HostAttributeObserver.instances.filter((observer) => observer.attributeFilter.includes('aria-label'));
      const [firstObserver] = ariaLabelObservers();

      copytext.remove();
      await page.waitForChanges();
      expect(firstObserver.disconnected).toBe(true);

      copytext.setAttribute('aria-label', 'Copy tracking number ABC-123');
      parent.appendChild(copytext);
      await page.waitForChanges();

      expect(ariaLabelObservers()).toHaveLength(2);
      expect(ariaLabelObservers()[1].disconnected).toBe(false);
      expect(copytext.shadowRoot?.querySelector('pds-button')?.getAttribute('aria-label')).toBe('Copy tracking number ABC-123');
    });
  });
});
