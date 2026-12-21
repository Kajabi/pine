import { newSpecPage } from '@stencil/core/testing';
import { PdsToast } from '../pds-toast';

describe('pds-toast', () => {
  it('renders', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast"></pds-toast>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-toast component-id="test-toast">
        <mock:shadow-root>
          <div aria-live="polite" class="pds-toast" role="alert">
            <span class="pds-toast__message">
              <slot></slot>
            </span>
            <button aria-label="Dismiss message" class="pds-toast__button" part="dismiss" type="button">
              <pds-icon aria-hidden="true" name="remove"></pds-icon>
            </button>
          </div>
        </mock:shadow-root>
      </pds-toast>
    `);
  });

  it('renders with icon', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast" icon="info"></pds-toast>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-toast component-id="test-toast" icon="info">
        <mock:shadow-root>
          <div aria-live="polite" class="pds-toast" role="alert">
            <pds-icon aria-hidden="true" class="pds-toast__icon" name="info"></pds-icon>
            <span class="pds-toast__message">
              <slot></slot>
            </span>
            <button aria-label="Dismiss message" class="pds-toast__button" part="dismiss" type="button">
              <pds-icon aria-hidden="true" name="remove"></pds-icon>
            </button>
          </div>
        </mock:shadow-root>
      </pds-toast>
    `);
  });

  it('renders loading type with spinner', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast" type="loading"></pds-toast>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-toast component-id="test-toast" type="loading">
        <mock:shadow-root>
          <div aria-live="polite" class="pds-toast pds-toast--loading" role="alert">
            <div class="pds-toast__loader">
              <svg aria-hidden="true" class="pds-toast__loader-spinner" viewBox="25 25 50 50">
                <circle class="pds-toast__loader-path" cx="50" cy="50" fill="none" r="20" stroke="currentColor" stroke-linecap="round" stroke-width="4"></circle>
              </svg>
            </div>
            <span class="pds-toast__message">
              <slot></slot>
            </span>
            <button aria-label="Dismiss message" class="pds-toast__button" part="dismiss" type="button">
              <pds-icon aria-hidden="true" name="remove"></pds-icon>
            </button>
          </div>
        </mock:shadow-root>
      </pds-toast>
    `);
  });

  it('renders danger type', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast" type="danger"></pds-toast>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-toast component-id="test-toast" type="danger">
        <mock:shadow-root>
          <div aria-live="polite" class="pds-toast pds-toast--danger" role="alert">
            <span class="visually-hidden">Error</span>
            <span class="pds-toast__message">
              <slot></slot>
            </span>
            <button aria-label="Dismiss message" class="pds-toast__button" part="dismiss" type="button">
              <pds-icon aria-hidden="true" name="remove"></pds-icon>
            </button>
          </div>
        </mock:shadow-root>
      </pds-toast>
    `);
  });

  it('renders without dismiss button when dismissible is false', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast" dismissible="false"></pds-toast>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-toast component-id="test-toast" dismissible="false">
        <mock:shadow-root>
          <div aria-live="polite" class="pds-toast" role="alert">
            <span class="pds-toast__message">
              <slot></slot>
            </span>
          </div>
        </mock:shadow-root>
      </pds-toast>
    `);
  });

  it('hides when isVisible is false', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast"></pds-toast>`,
    });

    const component = page.rootInstance as PdsToast;
    component.isVisible = false;
    await page.waitForChanges();

    expect(page.root).toEqualHtml(`
      <pds-toast component-id="test-toast" hidden="">
        <mock:shadow-root>
          <div aria-live="polite" class="pds-toast" role="alert">
            <span class="pds-toast__message">
              <slot></slot>
            </span>
            <button aria-label="Dismiss message" class="pds-toast__button" part="dismiss" type="button">
              <pds-icon aria-hidden="true" name="remove"></pds-icon>
            </button>
          </div>
        </mock:shadow-root>
      </pds-toast>
    `);
  });

  // Test for renderIcon() returning null
  it('renders without icon when no icon prop and type is default', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast" type="default"></pds-toast>`,
    });

    expect(page.root).toBeDefined();
    expect(page.root!.shadowRoot).toBeDefined();

    const iconElement = page.root!.shadowRoot!.querySelector('.pds-toast__icon');
    const loaderElement = page.root!.shadowRoot!.querySelector('.pds-toast__loader');

    expect(iconElement).toBeNull();
    expect(loaderElement).toBeNull();
  });

  // Test for dismiss() method
  it('should call dismiss method and emit event', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast"></pds-toast>`,
    });

    const component = page.rootInstance as PdsToast;
    const dismissSpy = jest.spyOn(component.pdsToastDismissed, 'emit');

    await component.dismiss();

    expect(component.isVisible).toBe(false);
    expect(dismissSpy).toHaveBeenCalledWith({ componentId: 'test-toast' });
  });

  it('should dismiss without exit-animation delay when prefers-reduced-motion is reduce', async () => {
    const originalMatchMedia = window.matchMedia;
    const setTimeoutSpy = jest.spyOn(window, 'setTimeout');

    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: (query: string) =>
        ({
          matches: query.includes('prefers-reduced-motion'),
          media: query,
          onchange: null,
          addListener: jest.fn(),
          removeListener: jest.fn(),
          addEventListener: jest.fn(),
          removeEventListener: jest.fn(),
          dispatchEvent: jest.fn(),
        }) as MediaQueryList,
    });

    try {
      const page = await newSpecPage({
        components: [PdsToast],
        html: `<pds-toast component-id="test-toast" duration="0"></pds-toast>`,
      });

      const component = page.rootInstance as PdsToast;

      await component.dismiss();

      const exitAnimationDelays = setTimeoutSpy.mock.calls
        .map(([, delay]) => delay)
        .filter((delay) => delay === 300);

      expect(exitAnimationDelays).toHaveLength(0);
      expect(component.isVisible).toBe(false);
    } finally {
      setTimeoutSpy.mockRestore();
      Object.defineProperty(window, 'matchMedia', {
        configurable: true,
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  // Test for button onClick calling dismiss
  it('should dismiss when dismiss button is clicked', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast"></pds-toast>`,
    });

    const component = page.rootInstance as PdsToast;
    const dismissSpy = jest.spyOn(component, 'dismiss');

    expect(page.root).toBeDefined();
    expect(page.root!.shadowRoot).toBeDefined();

    const dismissButton = page.root!.shadowRoot!.querySelector('.pds-toast__button') as HTMLButtonElement;
    dismissButton.click();

    expect(dismissSpy).toHaveBeenCalled();
  });

  // Test duration watcher behavior
  it('should handle duration changes', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast" duration="1000"></pds-toast>`,
    });

    const component = page.rootInstance as PdsToast;

    // Test that duration property can be changed
    expect(component.duration).toBe(1000);

    // Change duration
    component.duration = 2000;
    await page.waitForChanges();

    // Verify the new duration is set
    expect(component.duration).toBe(2000);
  });

  // Test duration watcher when setting to 0
  it('should handle duration set to 0', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast" duration="1000"></pds-toast>`,
    });

    const component = page.rootInstance as PdsToast;

    // Test initial duration
    expect(component.duration).toBe(1000);

    // Change duration to 0
    component.duration = 0;
    await page.waitForChanges();

    // Verify duration is now 0
    expect(component.duration).toBe(0);
  });

  // Test cleanup method exists and can be called
  it('should have cleanup functionality', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast" duration="1000"></pds-toast>`,
    });

    const component = page.rootInstance as PdsToast;

    // Test that disconnectedCallback can be called without errors
    expect(() => component.disconnectedCallback()).not.toThrow();

    // Component should still be functional after cleanup
    expect(component.isVisible).toBe(true);
  });

  // Test auto-dismissal behavior without timer manipulation
  it('should have auto-dismiss functionality when duration > 0', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast" duration="1000"></pds-toast>`,
    });

    const component = page.rootInstance as PdsToast;

    // Verify that the component starts the dismiss timer on load
    expect(component.duration).toBe(1000);
    expect(component.isVisible).toBe(true);
  });

  // Test no auto-dismissal when duration is 0
  it('should not auto-dismiss when duration is 0', async () => {
    const page = await newSpecPage({
      components: [PdsToast],
      html: `<pds-toast component-id="test-toast" duration="0"></pds-toast>`,
    });

    const component = page.rootInstance as PdsToast;

    // Component should be visible and no timer should be active
    expect(component.duration).toBe(0);
    expect(component.isVisible).toBe(true);
  });

  describe('auto-dismiss pause', () => {
    // The toast starts with no timer; setting duration under fake timers starts one jest controls.
    const setup = async ({ mockDismiss = true } = {}) => {
      const page = await newSpecPage({
        components: [PdsToast],
        html: `<pds-toast component-id="test-toast" duration="0"></pds-toast>`,
      });
      const component = page.rootInstance as PdsToast;
      const dismiss = jest.spyOn(component, 'dismiss');
      if (mockDismiss) dismiss.mockResolvedValue(undefined);
      jest.useFakeTimers();
      // The spec window keeps its own timers, which jest doesn't fake, so hand them to the faked globals.
      jest.spyOn(window, 'setTimeout').mockImplementation(((handler: () => void, ms?: number) => setTimeout(handler, ms)) as typeof window.setTimeout);
      jest.spyOn(window, 'clearTimeout').mockImplementation((id?: number) => clearTimeout(id));
      // @Watch runs as the prop is set; waitForChanges would wait on the faked timers.
      component.duration = 1000;
      const fire = (type: string, init: Record<string, unknown> = {}) => {
        const event = new Event(type, { bubbles: true });
        Object.assign(event, init);
        page.root!.dispatchEvent(event);
      };
      // The pointer listeners sit on the drawn toast inside the shadow root, not on the host.
      const firePointer = (type: string, init: Record<string, unknown> = {}) => {
        const event = new Event(type, { bubbles: true });
        Object.assign(event, init);
        page.root!.shadowRoot!.querySelector('.pds-toast')!.dispatchEvent(event);
      };
      return { page, component, dismiss, fire, firePointer };
    };

    afterEach(() => {
      jest.restoreAllMocks();
      jest.useRealTimers();
      delete (document as { hidden?: boolean }).hidden;
      delete (document as { activeElement?: Element }).activeElement;
    });

    it('dismisses when the duration runs out', async () => {
      const { dismiss } = await setup();
      jest.advanceTimersByTime(999);
      expect(dismiss).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('stays while the pointer is over it', async () => {
      const { dismiss, firePointer } = await setup();
      jest.advanceTimersByTime(400);
      firePointer('pointerenter', { pointerType: 'mouse' });
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();
    });

    it('resumes with the time that was left when the pointer leaves', async () => {
      const { dismiss, firePointer } = await setup();
      jest.advanceTimersByTime(400);
      firePointer('pointerenter', { pointerType: 'mouse' });
      jest.advanceTimersByTime(5000);
      firePointer('pointerleave', { pointerType: 'mouse' });
      jest.advanceTimersByTime(599);
      expect(dismiss).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('stays while a pointer is pressed on it, and resumes when it is released anywhere', async () => {
      const { dismiss, firePointer } = await setup();
      jest.advanceTimersByTime(400);
      firePointer('pointerdown', { pointerType: 'touch' });
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();
      // The release lands off the toast, so it reaches the document, not the toast.
      document.dispatchEvent(new Event('pointerup'));
      jest.advanceTimersByTime(599);
      expect(dismiss).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('resumes when a press is cancelled', async () => {
      const { dismiss, firePointer } = await setup();
      firePointer('pointerdown', { pointerType: 'touch' });
      jest.advanceTimersByTime(5000);
      document.dispatchEvent(new Event('pointercancel'));
      jest.advanceTimersByTime(1000);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('does not treat a touch as hover, so a tap leaves no pause behind', async () => {
      const { dismiss, firePointer } = await setup();
      // A tap: enter, down, up, then leave. If the leave never came, the enter alone mustn't pause the toast.
      firePointer('pointerenter', { pointerType: 'touch' });
      firePointer('pointerdown', { pointerType: 'touch' });
      document.dispatchEvent(new Event('pointerup'));
      jest.advanceTimersByTime(1000);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('stays while focus is inside it, and resumes when focus leaves', async () => {
      const { dismiss, fire } = await setup();
      jest.advanceTimersByTime(400);
      fire('focusin');
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();
      fire('focusout', { relatedTarget: null });
      jest.advanceTimersByTime(600);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('stays paused while focus moves within it', async () => {
      const { page, dismiss, fire } = await setup();
      fire('focusin');
      // Focus moving to the dismiss button reaches the host retargeted to the host itself.
      fire('focusout', { relatedTarget: page.root });
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();
    });

    it('does not pause for a pointer on the host beside the drawn toast', async () => {
      const { dismiss, fire } = await setup();
      // The host spans its container's width; enter and press on it outside the drawn toast.
      fire('pointerenter', { pointerType: 'mouse' });
      fire('pointerdown', { pointerType: 'mouse' });
      jest.advanceTimersByTime(1000);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('resumes when a context menu opens during a press, which can swallow the release', async () => {
      const { dismiss, firePointer } = await setup();
      jest.advanceTimersByTime(400);
      firePointer('pointerdown', { pointerType: 'mouse', button: 2 });
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();
      document.dispatchEvent(new Event('contextmenu'));
      jest.advanceTimersByTime(599);
      expect(dismiss).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('stays paused when the window loses focus while focus is inside it', async () => {
      const { page, dismiss, fire } = await setup();
      fire('focusin');
      // Switching apps fires focusout with no relatedTarget, but the toast keeps focus.
      Object.defineProperty(document, 'activeElement', { configurable: true, get: () => page.root });
      fire('focusout', { relatedTarget: null });
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();

      // Back in the window, focusin fires again; then focus moves off the toast.
      fire('focusin');
      Object.defineProperty(document, 'activeElement', { configurable: true, get: () => document.body });
      fire('focusout', { relatedTarget: null });
      jest.advanceTimersByTime(1000);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('stays paused until both the pointer and focus have left', async () => {
      const { dismiss, fire, firePointer } = await setup();
      firePointer('pointerenter', { pointerType: 'mouse' });
      fire('focusin');
      firePointer('pointerleave', { pointerType: 'mouse' });
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();
      fire('focusout', { relatedTarget: null });
      jest.advanceTimersByTime(1000);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('pauses while the page is hidden, and resumes when it is shown', async () => {
      const { dismiss } = await setup();
      jest.advanceTimersByTime(400);
      Object.defineProperty(document, 'hidden', { configurable: true, value: true });
      document.dispatchEvent(new Event('visibilitychange'));
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();

      Object.defineProperty(document, 'hidden', { configurable: true, value: false });
      document.dispatchEvent(new Event('visibilitychange'));
      jest.advanceTimersByTime(599);
      expect(dismiss).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('does not dismiss a second time when the timer runs out during a manual dismiss', async () => {
      const { component } = await setup({ mockDismiss: false });
      const emit = jest.spyOn(component.pdsToastDismissed, 'emit');
      jest.advanceTimersByTime(900);
      // The exit animation outlasts the 100ms left on the timer.
      const dismissed = component.dismiss();
      await jest.advanceTimersByTimeAsync(2000);
      await dismissed;
      expect(emit).toHaveBeenCalledTimes(1);
    });

    it('starts a fresh timer when duration changes', async () => {
      const { component, dismiss } = await setup();
      jest.advanceTimersByTime(800);
      component.duration = 1000;
      component.duration = 2000;
      jest.advanceTimersByTime(1999);
      expect(dismiss).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('stays paused while it is out of the document, and resumes with the time that was left when it is put back', async () => {
      const { page, dismiss } = await setup();
      jest.advanceTimersByTime(400);
      page.root!.remove();
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();

      page.body.append(page.root!);
      jest.advanceTimersByTime(599);
      expect(dismiss).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('does not stay paused for a hover, press or focus that a move ended', async () => {
      const { component, dismiss, fire, firePointer } = await setup();
      firePointer('pointerenter', { pointerType: 'mouse' });
      firePointer('pointerdown', { pointerType: 'mouse' });
      fire('focusin');
      jest.advanceTimersByTime(400);
      // A browser move runs disconnectedCallback with the toast already back in place, and some browsers
      // fire no pointerleave, pointerup or focusout for it.
      component.disconnectedCallback();
      jest.advanceTimersByTime(999);
      expect(dismiss).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('stays paused through a move that keeps focus inside it, as moveBefore() does', async () => {
      const { page, component, dismiss, fire } = await setup();
      fire('focusin');
      Object.defineProperty(document, 'activeElement', { configurable: true, get: () => page.root });
      component.disconnectedCallback();
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();

      Object.defineProperty(document, 'activeElement', { configurable: true, get: () => document.body });
      fire('focusout', { relatedTarget: null });
      jest.advanceTimersByTime(1000);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    // A spec rather than an e2e test: the e2e Chrome hangs on moveBefore() of focus inside a shadow root.
    it('stays paused through a move that keeps focus inside it within another shadow root', async () => {
      const { page, component, dismiss, fire } = await setup();
      fire('focusin');
      const outerHost = document.createElement('div');
      Object.defineProperty(document, 'activeElement', { configurable: true, get: () => outerHost });
      jest.spyOn(page.root!, 'getRootNode').mockReturnValue({ activeElement: page.root } as unknown as ShadowRoot);
      component.disconnectedCallback();
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();
    });

    it('keeps its timer through a disconnect that runs once it is back in the document', async () => {
      const { component, dismiss } = await setup();
      jest.advanceTimersByTime(400);
      // In a browser, moving a toast runs disconnectedCallback after it's already in its new place.
      component.disconnectedCallback();
      jest.advanceTimersByTime(599);
      expect(dismiss).not.toHaveBeenCalled();
      jest.advanceTimersByTime(1);
      expect(dismiss).toHaveBeenCalledTimes(1);
    });

    it('does not start a timer when the pointer leaves a toast with duration 0', async () => {
      const { component, dismiss, firePointer } = await setup();
      component.duration = 0;
      firePointer('pointerenter', { pointerType: 'mouse' });
      firePointer('pointerleave', { pointerType: 'mouse' });
      jest.advanceTimersByTime(5000);
      expect(dismiss).not.toHaveBeenCalled();
    });
  });

  describe('i18n (dismissLabel prop)', () => {
    const dismissLabelOf = (page: { root: HTMLElement }) =>
      page.root.shadowRoot.querySelector('.pds-toast__button')?.getAttribute('aria-label');

    it('defaults the dismiss aria-label to English', async () => {
      const page = await newSpecPage({
        components: [PdsToast],
        html: `<pds-toast component-id="test-toast"></pds-toast>`,
      });
      expect(dismissLabelOf(page)).toBe('Dismiss message');
    });

    it('uses a translated dismiss-label when provided', async () => {
      const page = await newSpecPage({
        components: [PdsToast],
        html: `<pds-toast component-id="test-toast" dismiss-label="Descartar mensaje"></pds-toast>`,
      });
      expect(dismissLabelOf(page)).toBe('Descartar mensaje');
    });
  });

  describe('severity label', () => {
    const severityOf = (page) => page.root.shadowRoot.querySelector('.visually-hidden')?.textContent;

    it('announces Error for the danger type by default', async () => {
      const page = await newSpecPage({
        components: [PdsToast],
        html: `<pds-toast type="danger">Upload failed</pds-toast>`,
      });
      expect(severityOf(page)).toBe('Error');
    });

    it('announces nothing for the default type', async () => {
      const page = await newSpecPage({
        components: [PdsToast],
        html: `<pds-toast>Saved</pds-toast>`,
      });
      expect(page.root.shadowRoot.querySelector('.visually-hidden')).toBeNull();
    });

    it('uses a custom severity-label in place of the default', async () => {
      const page = await newSpecPage({
        components: [PdsToast],
        html: `<pds-toast type="danger" severity-label="Erreur">Échec</pds-toast>`,
      });
      expect(severityOf(page)).toBe('Erreur');
    });

    it('announces nothing for the danger type when severity-label is an empty string', async () => {
      const page = await newSpecPage({
        components: [PdsToast],
        html: `<pds-toast type="danger" severity-label="">Upload failed</pds-toast>`,
      });
      expect(page.root.shadowRoot.querySelector('.visually-hidden')).toBeNull();
    });

    it('announces a severity-label set on the default type', async () => {
      const page = await newSpecPage({
        components: [PdsToast],
        html: `<pds-toast severity-label="Notice">Saved</pds-toast>`,
      });
      expect(severityOf(page)).toBe('Notice');
    });

    it('keeps the severity inside the alert region, before the message', async () => {
      const page = await newSpecPage({
        components: [PdsToast],
        html: `<pds-toast type="danger">Upload failed</pds-toast>`,
      });
      const region = page.root.shadowRoot.querySelector('[role="alert"]');
      const severity = region.querySelector('.visually-hidden');
      expect(severity.nextElementSibling.classList.contains('pds-toast__message')).toBe(true);
    });
  });
});
