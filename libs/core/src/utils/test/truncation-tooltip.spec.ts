import { besideListbox, bindTruncationTooltips, createTruncationTooltip, flattenedText, setupTruncationTooltip } from '../truncation-tooltip';

// Mock ResizeObserver
class MockResizeObserver {
  callback: ResizeObserverCallback;
  static instances: MockResizeObserver[] = [];

  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
    MockResizeObserver.instances.push(this);
  }

  observe = jest.fn();
  unobserve = jest.fn();
  disconnect = jest.fn();

  // Helper to trigger a resize
  trigger() {
    this.callback([] as any, this as any);
  }
}

// Small helper to advance past the hide delay (100ms)
function advanceHideDelay() {
  jest.advanceTimersByTime(150);
}

// The spec DOM can't evaluate :focus-visible, so each focus states whether it came from the keyboard.
function focusIn(target: HTMLElement, { visible = true } = {}) {
  jest.spyOn(target, 'matches').mockImplementation((selector) => visible && selector === ':focus-visible');
  target.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
}

function keyUp(target: HTMLElement, key: string, { visible = true } = {}) {
  jest.spyOn(target, 'matches').mockImplementation((selector) => visible && selector === ':focus-visible');
  target.dispatchEvent(new KeyboardEvent('keyup', { key, bubbles: true }));
}

describe('truncation-tooltip', () => {
  let hostEl: HTMLElement;
  let contentEl: HTMLElement;
  let originalResizeObserver: typeof ResizeObserver;

  beforeAll(() => {
    originalResizeObserver = (globalThis as any).ResizeObserver;
    (globalThis as any).ResizeObserver = MockResizeObserver;
  });

  afterAll(() => {
    (globalThis as any).ResizeObserver = originalResizeObserver;
  });

  beforeEach(() => {
    jest.useFakeTimers();
    MockResizeObserver.instances = [];

    hostEl = document.createElement('div');
    contentEl = document.createElement('div');
    document.body.appendChild(hostEl);
    hostEl.appendChild(contentEl);

    // Default: no overflow
    Object.defineProperty(contentEl, 'scrollWidth', { value: 100, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 200, configurable: true });
  });

  afterEach(() => {
    jest.useRealTimers();
    document.body.innerHTML = '';
    // Remove injected style elements
    document.querySelectorAll('[data-pds-truncation-tooltip]').forEach((el) => { el.remove(); });
  });

  it('returns a cleanup function', () => {
    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Test text',
    });

    expect(typeof cleanup).toBe('function');
    cleanup();
  });

  it('observes the content element with ResizeObserver', () => {
    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Test text',
    });

    expect(MockResizeObserver.instances.length).toBeGreaterThan(0);
    const observer = MockResizeObserver.instances[MockResizeObserver.instances.length - 1];
    expect(observer.observe).toHaveBeenCalledWith(contentEl);

    cleanup();
  });

  it('injects styles into the document head', () => {
    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Test text',
    });

    const styleEl = document.querySelector('[data-pds-truncation-tooltip]');
    expect(styleEl).not.toBeNull();
    expect(styleEl?.textContent).toContain('pds-truncation-tooltip');

    cleanup();
  });

  it('does not create a tooltip portal when text is not overflowing on hover', () => {
    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Test text',
    });

    // scrollWidth (100) < clientWidth (200) => not overflowing
    hostEl.dispatchEvent(new MouseEvent('mouseenter'));

    const portal = document.querySelector('.pds-truncation-tooltip');
    expect(portal).toBeNull();

    cleanup();
  });

  it('creates a tooltip portal when text is overflowing on hover', async () => {
    // Make content overflow
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text content here',
    });

    hostEl.dispatchEvent(new MouseEvent('mouseenter'));

    const portal = document.querySelector('.pds-truncation-tooltip');
    expect(portal).not.toBeNull();
    expect(portal?.getAttribute('role')).toBe('tooltip');
    expect(portal?.textContent).toContain('Full text content here');

    cleanup();
  });

  describe('without getTooltipText', () => {
    beforeEach(() => {
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });
    });

    it('shows the text the clipped element holds', () => {
      contentEl.textContent = 'Full text content here';
      const cleanup = setupTruncationTooltip({ hostEl, contentEl });

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));

      expect(document.querySelector('.pds-truncation-tooltip')?.textContent).toBe('Full text content here');

      cleanup();
    });

    it('leaves out text the host holds beside the clipped element', () => {
      contentEl.textContent = 'Full text content here';
      const sizer = document.createElement('span');
      sizer.setAttribute('aria-hidden', 'true');
      sizer.textContent = 'Widest label';
      hostEl.appendChild(sizer);
      const cleanup = setupTruncationTooltip({ hostEl, contentEl });

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));

      expect(document.querySelector('.pds-truncation-tooltip')?.textContent).toBe('Full text content here');

      cleanup();
    });

    it('shows text passed in through a slot the clipped element holds', () => {
      const wrapper = document.createElement('slotted-text');
      wrapper.attachShadow({ mode: 'open' }).appendChild(hostEl);
      contentEl.appendChild(document.createElement('slot'));
      wrapper.textContent = 'Full text content here';
      document.body.appendChild(wrapper);
      const cleanup = setupTruncationTooltip({ hostEl, contentEl });

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));

      expect(contentEl.textContent).toBe('');
      expect(document.querySelector('.pds-truncation-tooltip')?.textContent).toBe('Full text content here');

      cleanup();
    });
  });

  it('removes tooltip portal on mouseleave after delay', async () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text',
    });

    hostEl.dispatchEvent(new MouseEvent('mouseenter'));
    expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

    hostEl.dispatchEvent(new MouseEvent('mouseleave'));

    // Tooltip stays briefly to allow moving cursor to it
    expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

    // After delay, tooltip is removed
    advanceHideDelay();
    expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

    cleanup();
  });

  it('creates tooltip on keyboard focus when overflowing', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text',
    });

    focusIn(contentEl);

    const portal = document.querySelector('.pds-truncation-tooltip');
    expect(portal).not.toBeNull();

    cleanup();
  });

  it('does not create tooltip on focus that is not :focus-visible, such as from a click', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text',
    });

    focusIn(contentEl, { visible: false });

    expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

    cleanup();
  });

  it('treats focus as visible in an engine without :focus-visible', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text',
    });

    jest.spyOn(contentEl, 'matches').mockImplementation(() => {
      throw new DOMException("':focus-visible' is not a valid selector", 'SyntaxError');
    });
    contentEl.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

    expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

    cleanup();
  });

  it('hides after the pointer leaves when focus came from a click', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text',
    });

    hostEl.dispatchEvent(new MouseEvent('mouseenter'));
    focusIn(contentEl, { visible: false });
    expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

    hostEl.dispatchEvent(new MouseEvent('mouseleave'));
    advanceHideDelay();
    expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

    cleanup();
  });

  // Focus inside a shadow root reaches a host listener with the host as its
  // target; only composedPath() still leads to the element that has focus.
  // Chromium and WebKit turn click focus visible in place on most key presses, with no new focusin.
  describe('a key press after a click', () => {
    beforeEach(() => {
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });
    });

    it('shows the tooltip once the key makes focus visible', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });

      focusIn(contentEl, { visible: false });
      keyUp(contentEl, 'ArrowRight');

      expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

      cleanup();
    });

    it('keeps it hidden while focus stays not visible', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });

      focusIn(contentEl, { visible: false });
      keyUp(contentEl, 'c', { visible: false });

      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

      cleanup();
    });

    it('never reveals it on Escape', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });

      focusIn(contentEl, { visible: false });
      keyUp(contentEl, 'Escape');

      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

      cleanup();
    });

    it('hides it again on focusout', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });

      focusIn(contentEl, { visible: false });
      keyUp(contentEl, 'ArrowRight');
      hostEl.dispatchEvent(new FocusEvent('focusout'));
      advanceHideDelay();

      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

      cleanup();
    });
  });

  describe('Escape', () => {
    const tooltip = () => document.querySelector('.pds-truncation-tooltip');

    function pressEscape(target: EventTarget): KeyboardEvent {
      const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
      target.dispatchEvent(event);
      return event;
    }

    function movePointerInto(target: HTMLElement): void {
      target.dispatchEvent(new MouseEvent('mouseenter'));
      target.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
    }

    beforeEach(() => {
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });
    });

    afterEach(() => {
      window.dispatchEvent(new MouseEvent('mousemove'));
    });

    it('hides a tooltip shown by keyboard focus and claims the key', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      focusIn(contentEl);

      const event = pressEscape(contentEl);

      expect(tooltip()).toBeNull();
      expect(event.defaultPrevented).toBe(true);

      cleanup();
    });

    it('hides a tooltip shown by hover, wherever focus is', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));

      const event = pressEscape(document.body);

      expect(tooltip()).toBeNull();
      expect(event.defaultPrevented).toBe(true);

      cleanup();
    });

    it('leaves the key alone while no tooltip shows', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      hostEl.dispatchEvent(new MouseEvent('mouseleave'));
      advanceHideDelay();

      expect(pressEscape(contentEl).defaultPrevented).toBe(false);

      cleanup();
    });

    it('leaves the key alone after cleanup', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      cleanup();

      expect(pressEscape(document.body).defaultPrevented).toBe(false);
    });

    it('keeps it hidden through other key presses while focus stays', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      focusIn(contentEl);

      pressEscape(contentEl);
      keyUp(contentEl, 'Escape');
      keyUp(contentEl, 'ArrowRight');
      advanceHideDelay();

      expect(tooltip()).toBeNull();

      cleanup();
    });

    it('keeps it hidden after a click focus that a later key press makes visible', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      focusIn(contentEl, { visible: false });

      pressEscape(contentEl);
      keyUp(contentEl, 'ArrowRight');

      expect(tooltip()).toBeNull();

      cleanup();
    });

    it('shows it again once focus leaves and comes back', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      focusIn(contentEl);
      pressEscape(contentEl);

      hostEl.dispatchEvent(new FocusEvent('focusout'));
      advanceHideDelay();
      focusIn(contentEl);

      expect(tooltip()).not.toBeNull();

      cleanup();
    });

    it('shows it again once the pointer leaves and comes back', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      pressEscape(document.body);

      hostEl.dispatchEvent(new MouseEvent('mouseleave'));
      advanceHideDelay();
      movePointerInto(hostEl);

      expect(tooltip()).not.toBeNull();

      cleanup();
    });

    it('keeps the tooltip of text it uncovers under a still pointer hidden until the pointer moves', () => {
      const otherHostEl = document.createElement('div');
      const otherContentEl = document.createElement('div');
      document.body.appendChild(otherHostEl);
      otherHostEl.appendChild(otherContentEl);
      Object.defineProperty(otherContentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(otherContentEl, 'clientWidth', { value: 100, configurable: true });
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      const cleanupOther = setupTruncationTooltip({
        hostEl: otherHostEl,
        contentEl: otherContentEl,
        getTooltipText: () => 'Other text',
      });
      movePointerInto(hostEl);
      hostEl.dispatchEvent(new MouseEvent('mouseleave'));
      tooltip().dispatchEvent(new MouseEvent('mouseenter'));
      pressEscape(document.body);

      otherHostEl.dispatchEvent(new MouseEvent('mouseenter'));
      expect(tooltip()).toBeNull();

      otherHostEl.dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      expect(tooltip()?.textContent).toBe('Other text');

      cleanup();
      cleanupOther();
    });

    it('hides on the next pointer leave after Escape hid it while the pointer was on the tooltip', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      hostEl.dispatchEvent(new MouseEvent('mouseleave'));
      tooltip().dispatchEvent(new MouseEvent('mouseenter'));
      pressEscape(document.body);

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      hostEl.dispatchEvent(new MouseEvent('mouseleave'));
      advanceHideDelay();

      expect(tooltip()).toBeNull();

      cleanup();
    });
  });

  it('tests :focus-visible on the innermost focused element, not the retargeted host', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text',
    });

    const dispatchRetargeted = (innerVisible: boolean) => {
      jest.spyOn(contentEl, 'matches').mockImplementation((selector) => innerVisible && selector === ':focus-visible');
      jest.spyOn(hostEl, 'matches').mockImplementation((selector) => !innerVisible && selector === ':focus-visible');
      const event = new FocusEvent('focusin', { bubbles: true });
      Object.defineProperty(event, 'composedPath', { value: () => [contentEl, hostEl] });
      hostEl.dispatchEvent(event);
    };

    dispatchRetargeted(false);
    expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

    dispatchRetargeted(true);
    expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

    cleanup();
  });

  it('removes tooltip on focusout after delay', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text',
    });

    focusIn(contentEl);
    expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

    hostEl.dispatchEvent(new FocusEvent('focusout'));
    advanceHideDelay();
    expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

    cleanup();
  });

  it('shows the tooltip for focus on any tab stop inside hostEl when focusEl is not set', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });
    const link = document.createElement('a');
    hostEl.appendChild(link);

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text',
    });

    focusIn(link);
    expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

    cleanup();
  });

  it('keeps tooltip visible when hover and focus overlap', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text',
    });

    // Hover in + keyboard focus in
    hostEl.dispatchEvent(new MouseEvent('mouseenter'));
    focusIn(contentEl);

    // Mouse leaves but focus remains
    hostEl.dispatchEvent(new MouseEvent('mouseleave'));
    advanceHideDelay();

    // Tooltip should still be visible because focus is active
    expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

    // Focus leaves too
    hostEl.dispatchEvent(new FocusEvent('focusout'));
    advanceHideDelay();
    expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

    cleanup();
  });

  it('keeps tooltip visible when user hovers from host to portal', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text to copy',
    });

    // Hover the host to show tooltip
    hostEl.dispatchEvent(new MouseEvent('mouseenter'));
    const portal = document.querySelector('.pds-truncation-tooltip') as HTMLElement;
    expect(portal).not.toBeNull();

    // Mouse leaves host (heading toward tooltip)
    hostEl.dispatchEvent(new MouseEvent('mouseleave'));

    // Mouse enters the portal before the hide delay fires
    portal.dispatchEvent(new MouseEvent('mouseenter'));

    // Even after the delay, tooltip should remain because portal is hovered
    advanceHideDelay();
    expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

    // Mouse leaves the portal
    portal.dispatchEvent(new MouseEvent('mouseleave'));
    advanceHideDelay();
    expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

    cleanup();
  });

  it('tooltip text is selectable (user-select: text)', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Selectable text',
    });

    hostEl.dispatchEvent(new MouseEvent('mouseenter'));

    const styleEl = document.querySelector('[data-pds-truncation-tooltip]');
    expect(styleEl?.textContent).toContain('user-select: text');
    expect(styleEl?.textContent).toContain('cursor: text');

    cleanup();
  });

  it('does not create tooltip when text content is empty', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => '',
    });

    hostEl.dispatchEvent(new MouseEvent('mouseenter'));

    const portal = document.querySelector('.pds-truncation-tooltip');
    expect(portal).toBeNull();

    cleanup();
  });

  it('cleans up all listeners and observers on cleanup', () => {
    const removeListenerSpy = jest.spyOn(hostEl, 'removeEventListener');

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Test',
    });

    const observer = MockResizeObserver.instances[MockResizeObserver.instances.length - 1];

    cleanup();

    expect(observer.disconnect).toHaveBeenCalled();
    expect(removeListenerSpy).toHaveBeenCalledWith('mouseenter', expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith('mouseleave', expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith('focusin', expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith('focusout', expect.any(Function));
    expect(removeListenerSpy).toHaveBeenCalledWith('keyup', expect.any(Function));
  });

  it('removes portal on cleanup even if tooltip is visible', () => {
    Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
    Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

    const cleanup = setupTruncationTooltip({
      hostEl,
      contentEl,
      getTooltipText: () => 'Full text',
    });

    hostEl.dispatchEvent(new MouseEvent('mouseenter'));
    expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

    cleanup();
    expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();
  });

  describe('tabindex management', () => {
    it('gives the content element a tab stop when it overflows', () => {
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
      });

      expect(contentEl.getAttribute('tabindex')).toBe('0');

      cleanup();
    });

    it('does not give the content element a tab stop when it fits', () => {
      // beforeEach's default fixture already has no overflow (scrollWidth < clientWidth)
      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Short text',
      });

      expect(contentEl.hasAttribute('tabindex')).toBe(false);

      cleanup();
    });

    it('drops the tab stop once a resize makes the content fit again', () => {
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
      });
      expect(contentEl.getAttribute('tabindex')).toBe('0');

      // Simulate the element growing until the text fits.
      Object.defineProperty(contentEl, 'scrollWidth', { value: 100, configurable: true });
      const observer = MockResizeObserver.instances[MockResizeObserver.instances.length - 1];
      observer.trigger();
      jest.advanceTimersByTime(150); // resize handling is debounced 100ms

      expect(contentEl.hasAttribute('tabindex')).toBe(false);

      cleanup();
    });

    it('leaves a consumer-owned tabindex alone', () => {
      contentEl.setAttribute('tabindex', '-1');
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
      });

      // Ownership is tracked, not inferred from value — a pre-existing
      // tabindex (a roving -1, say) is the consumer's and must not be
      // overwritten or removed on cleanup.
      expect(contentEl.getAttribute('tabindex')).toBe('-1');

      cleanup();
      expect(contentEl.getAttribute('tabindex')).toBe('-1');
    });

    it('never sets a tab stop when manageTabIndex is false, even while overflowing', () => {
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
        manageTabIndex: false,
      });

      expect(contentEl.hasAttribute('tabindex')).toBe(false);

      // Still holds after a resize re-measure.
      const observer = MockResizeObserver.instances[MockResizeObserver.instances.length - 1];
      observer.trigger();
      jest.advanceTimersByTime(150);
      expect(contentEl.hasAttribute('tabindex')).toBe(false);

      cleanup();
    });

    it('still shows the tooltip on focusin when manageTabIndex is false', () => {
      // Covers the case this option exists for: contentEl sits inside its own
      // focusable control, which triggers the tooltip via focusin bubbling to
      // hostEl rather than via a tabindex on contentEl itself.
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });

      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
        manageTabIndex: false,
      });

      focusIn(contentEl);

      expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();
      expect(contentEl.hasAttribute('tabindex')).toBe(false);

      cleanup();
    });
  });

  // Focus on every tab stop inside a wrapping control bubbles to it, but only some of them stand for hostEl.
  describe('focusEl wrapping hostEl beside another tab stop', () => {
    let focusEl: HTMLElement;
    let otherStop: HTMLElement;

    const setup = () =>
      setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
        manageTabIndex: false,
        focusEl,
      });

    beforeEach(() => {
      focusEl = document.createElement('a');
      otherStop = document.createElement('button');
      document.body.appendChild(focusEl);
      focusEl.append(hostEl, otherStop);
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });
    });

    it('shows the tooltip while focusEl itself has focus', () => {
      const cleanup = setup();

      focusIn(focusEl);
      expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

      cleanup();
    });

    it('ignores focus on the other tab stop', () => {
      const cleanup = setup();

      focusIn(otherStop);
      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

      cleanup();
    });

    it('ignores a key press that makes focus on the other tab stop visible', () => {
      const cleanup = setup();

      focusIn(otherStop, { visible: false });
      keyUp(otherStop, 'Enter');
      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

      cleanup();
    });

    it('hides the tooltip when focus moves from focusEl to the other tab stop', () => {
      const cleanup = setup();

      focusIn(focusEl);
      focusEl.dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      focusIn(otherStop);
      advanceHideDelay();
      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

      cleanup();
    });

    it('shows the tooltip for focus inside hostEl', () => {
      const cleanup = setup();

      focusIn(contentEl);
      expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

      cleanup();
    });

    it('shows the tooltip for focus on a control between focusEl and hostEl', () => {
      const control = document.createElement('label');
      focusEl.prepend(control);
      control.appendChild(hostEl);
      const cleanup = setup();

      focusIn(control);
      expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

      cleanup();
    });
  });

  // A wrapping control outside hostEl (a consumer's pds-button around a chip)
  // never bubbles its focus into hostEl, so it needs the focus listeners itself.
  describe('focusEl', () => {
    let focusEl: HTMLElement;

    beforeEach(() => {
      focusEl = document.createElement('button');
      document.body.appendChild(focusEl);
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });
    });

    it('shows the tooltip while focusEl has focus', () => {
      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
        manageTabIndex: false,
        focusEl,
      });

      focusIn(focusEl);
      expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

      focusEl.dispatchEvent(new FocusEvent('focusout'));
      advanceHideDelay();
      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

      cleanup();
    });

    it('moves only the focus listeners, leaving hover on hostEl', () => {
      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
        focusEl,
      });

      focusIn(contentEl);
      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

      cleanup();
    });

    it('stops listening on focusEl after cleanup', () => {
      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
        focusEl,
      });

      cleanup();
      focusIn(focusEl);

      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();
    });

    it('shows the tooltip when a key press makes focusEl focus visible', () => {
      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
        manageTabIndex: false,
        focusEl,
      });

      focusIn(focusEl, { visible: false });
      keyUp(focusEl, 'Enter');

      expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();

      cleanup();
    });

    it('ignores focusEl focus that is not :focus-visible', () => {
      const cleanup = setupTruncationTooltip({
        hostEl,
        contentEl,
        getTooltipText: () => 'Full text',
        manageTabIndex: false,
        focusEl,
      });

      focusIn(focusEl, { visible: false });
      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();

      cleanup();
    });
  });

  describe('createTruncationTooltip', () => {
    const portal = () => document.querySelector('.pds-truncation-tooltip');
    const overflow = () => {
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });
    };
    const create = () => createTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text', manageTabIndex: false });

    it('shows the tooltip on show while the text is clipped, with no hover or focus', () => {
      overflow();
      const tooltip = create();

      tooltip.show();

      expect(portal()?.textContent).toBe('Full text');
      tooltip.destroy();
    });

    it('shows nothing on show while the text fits', () => {
      const tooltip = create();

      tooltip.show();

      expect(portal()).toBeNull();
      tooltip.destroy();
    });

    it('keeps a shown tooltip open after the pointer leaves, until hide', () => {
      overflow();
      const tooltip = create();

      tooltip.show();
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      hostEl.dispatchEvent(new MouseEvent('mouseleave'));
      advanceHideDelay();
      expect(portal()).not.toBeNull();

      tooltip.hide();
      expect(portal()).toBeNull();
      tooltip.destroy();
    });

    it('closes at once on hide, with no delay', () => {
      overflow();
      const tooltip = create();

      tooltip.show();
      tooltip.hide();

      expect(portal()).toBeNull();
      tooltip.destroy();
    });

    it('leaves a tooltip the pointer opened alone on hide', () => {
      overflow();
      const tooltip = create();

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      tooltip.hide();

      expect(portal()).not.toBeNull();
      tooltip.destroy();
    });

    it('keeps a tooltip the pointer is still over after hide', () => {
      overflow();
      const tooltip = create();

      tooltip.show();
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      tooltip.hide();

      expect(portal()).not.toBeNull();
      hostEl.dispatchEvent(new MouseEvent('mouseleave'));
      advanceHideDelay();
      expect(portal()).toBeNull();
      tooltip.destroy();
    });

    it('removes a shown tooltip on destroy, and shows nothing on show after it', () => {
      overflow();
      const tooltip = create();

      tooltip.show();
      tooltip.destroy();
      expect(portal()).toBeNull();

      tooltip.show();
      expect(portal()).toBeNull();
    });

    it('closes another open truncation tooltip when it opens, which opens again on its next hover', () => {
      overflow();
      const otherHost = document.createElement('div');
      const otherContent = document.createElement('div');
      otherHost.appendChild(otherContent);
      document.body.appendChild(otherHost);
      Object.defineProperty(otherContent, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(otherContent, 'clientWidth', { value: 100, configurable: true });
      const other = createTruncationTooltip({ hostEl: otherHost, contentEl: otherContent, getTooltipText: () => 'Other text', manageTabIndex: false });
      const tooltip = create();

      otherHost.dispatchEvent(new MouseEvent('mouseenter'));
      expect(portal()?.textContent).toBe('Other text');

      tooltip.show();
      expect(document.querySelectorAll('.pds-truncation-tooltip').length).toBe(1);
      expect(portal()?.textContent).toBe('Full text');

      tooltip.hide();
      otherHost.dispatchEvent(new MouseEvent('mouseleave'));
      otherHost.dispatchEvent(new MouseEvent('mouseenter'));
      expect(portal()?.textContent).toBe('Other text');

      other.destroy();
      tooltip.destroy();
    });

    it('hides on Escape, and shows again on the next show, as a fresh focus does', () => {
      overflow();
      const tooltip = create();

      tooltip.show();
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      expect(portal()).toBeNull();

      tooltip.hide();
      tooltip.show();
      expect(portal()?.textContent).toBe('Full text');
      tooltip.destroy();
      // Escape holds hover until the pointer moves; release it for the next test.
      window.dispatchEvent(new MouseEvent('mousemove'));
    });

    const otherTooltip = () => {
      const otherHost = document.createElement('div');
      const otherContent = document.createElement('div');
      otherHost.appendChild(otherContent);
      document.body.appendChild(otherHost);
      Object.defineProperty(otherContent, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(otherContent, 'clientWidth', { value: 100, configurable: true });
      return createTruncationTooltip({ hostEl: otherHost, contentEl: otherContent, getTooltipText: () => 'Other text', manageTabIndex: false });
    };

    it('opens again when the pointer moves onto its text after another closed it, with no new mouseenter', () => {
      overflow();
      const tooltip = create();
      const other = otherTooltip();

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      other.show();
      expect(portal()?.textContent).toBe('Other text');
      other.hide();

      contentEl.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      expect(portal()?.textContent).toBe('Full text');

      other.destroy();
      tooltip.destroy();
    });

    it('stays hidden after Escape when the pointer moves onto its text without leaving the host', () => {
      overflow();
      const tooltip = create();

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      expect(portal()?.textContent).toBe('Full text');
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
      // The pointer moves, which releases Escape's hold on hover, and then crosses the text.
      window.dispatchEvent(new MouseEvent('mousemove'));
      contentEl.dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));

      expect(portal()).toBeNull();
      tooltip.destroy();
    });

    it('shows again on a key press while focused, after another tooltip closed it', () => {
      overflow();
      const tooltip = create();
      const other = otherTooltip();

      focusIn(hostEl);
      expect(portal()?.textContent).toBe('Full text');
      other.show();
      other.hide();
      expect(portal()).toBeNull();

      keyUp(hostEl, 'ArrowRight');
      expect(portal()?.textContent).toBe('Full text');

      other.destroy();
      tooltip.destroy();
    });

    it('shows on show when isClipped says so, though contentEl fits', () => {
      const tooltip = createTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text', manageTabIndex: false, isClipped: () => true });

      tooltip.show();

      expect(portal()?.textContent).toBe('Full text');
      tooltip.destroy();
    });

    it('shows nothing on focus with showOnFocus false, and still shows on show', () => {
      overflow();
      const tooltip = createTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text', manageTabIndex: false, showOnFocus: false });

      focusIn(hostEl);
      keyUp(hostEl, 'ArrowDown');
      expect(portal()).toBeNull();

      tooltip.show();
      expect(portal()?.textContent).toBe('Full text');
      tooltip.destroy();
    });

    it('still backs setupTruncationTooltip, whose cleanup removes the tooltip', () => {
      overflow();
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      expect(portal()).not.toBeNull();

      cleanup();
      expect(portal()).toBeNull();
    });
  });

  describe('bindTruncationTooltips', () => {
    const textEl = (text: string) => {
      const el = document.createElement('span');
      el.textContent = text;
      hostEl.appendChild(el);
      return el;
    };

    const bindingFor = () => {
      const getOptions = jest.fn((el: HTMLElement) => ({ hostEl: el, contentEl: el, getTooltipText: () => el.textContent ?? '' }));
      return { getOptions, binding: bindTruncationTooltips(getOptions) };
    };

    const disconnected = () => MockResizeObserver.instances.filter((observer) => observer.disconnect.mock.calls.length > 0);

    it('binds each element given, skipping missing ones', () => {
      const { getOptions, binding } = bindingFor();
      const first = textEl('First');
      const second = textEl('Second');

      binding.sync([first, null, second, undefined]);

      expect(getOptions.mock.calls.map(([el]) => el)).toEqual([first, second]);
      expect(MockResizeObserver.instances).toHaveLength(2);
    });

    // A re-render that keeps the same elements must not tear down a tooltip the pointer is inside.
    it('keeps its tooltips while the same elements render again', () => {
      const { getOptions, binding } = bindingFor();
      const first = textEl('First');
      const second = textEl('Second');

      binding.sync([first, second]);
      binding.sync([first, second]);
      binding.sync(hostEl.querySelectorAll('span'));

      expect(getOptions).toHaveBeenCalledTimes(2);
      expect(disconnected()).toHaveLength(0);
    });

    it('rebinds once a different element renders in its place', () => {
      const { getOptions, binding } = bindingFor();
      const first = textEl('First');
      const replacement = textEl('Replacement');

      binding.sync([first]);
      binding.sync([replacement]);

      expect(getOptions.mock.calls.map(([el]) => el)).toEqual([first, replacement]);
      expect(disconnected()).toEqual([MockResizeObserver.instances[0]]);
    });

    it('rebinds when the set of elements grows or shrinks', () => {
      const { getOptions, binding } = bindingFor();
      const first = textEl('First');
      const second = textEl('Second');

      binding.sync([first]);
      binding.sync([first, second]);
      binding.sync([first]);

      expect(getOptions).toHaveBeenCalledTimes(4);
      expect(disconnected()).toHaveLength(3);
    });

    it('unbinds everything once no element renders, and binds nothing more while none does', () => {
      const { getOptions, binding } = bindingFor();

      binding.sync([textEl('First')]);
      binding.sync([null]);
      binding.sync([]);

      expect(getOptions).toHaveBeenCalledTimes(1);
      expect(disconnected()).toHaveLength(1);
    });

    // Reconnecting calls sync again with the same elements, which must bind them anew after destroy.
    it('destroys every tooltip, and binds the same elements again on the next sync', () => {
      const { getOptions, binding } = bindingFor();
      const first = textEl('First');
      const second = textEl('Second');

      binding.sync([first, second]);
      binding.destroy();

      expect(disconnected()).toHaveLength(2);

      binding.sync([first, second]);

      expect(getOptions).toHaveBeenCalledTimes(4);
    });
  });

  describe('where the portal mounts', () => {
    // The spec DOM can't evaluate :modal, so the dialog states whether it's modal.
    function hostInDialog(modal: boolean): HTMLDialogElement {
      const dialog = document.createElement('dialog');
      jest.spyOn(dialog, 'matches').mockImplementation((selector) => modal && selector === ':modal');
      dialog.appendChild(hostEl);
      document.body.appendChild(dialog);
      Object.defineProperty(contentEl, 'scrollWidth', { value: 300, configurable: true });
      Object.defineProperty(contentEl, 'clientWidth', { value: 100, configurable: true });
      return dialog;
    }

    it('mounts in the modal dialog around the host, which paints above the body', () => {
      const dialog = hostInDialog(true);
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));

      expect(document.querySelector('.pds-truncation-tooltip')?.parentElement).toBe(dialog);

      cleanup();
      expect(dialog.querySelector('.pds-truncation-tooltip')).toBeNull();
    });

    it('removes the portal when the modal dialog around the host closes, which moves no pointer', () => {
      const dialog = hostInDialog(true);
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      document.querySelector('.pds-truncation-tooltip')?.dispatchEvent(new MouseEvent('mouseenter'));

      jest.spyOn(dialog, 'matches').mockReturnValue(false);
      dialog.dispatchEvent(new Event('close'));

      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();
      cleanup();
    });

    it('hides normally the next time, with no hover left over from the closed dialog', () => {
      const dialog = hostInDialog(true);
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      document.querySelector('.pds-truncation-tooltip')?.dispatchEvent(new MouseEvent('mouseenter'));
      const matches = jest.spyOn(dialog, 'matches').mockReturnValue(false);
      dialog.dispatchEvent(new Event('close'));

      matches.mockImplementation((selector) => selector === ':modal');
      hostEl.dispatchEvent(new MouseEvent('mouseenter'));
      expect(document.querySelector('.pds-truncation-tooltip')).not.toBeNull();
      hostEl.dispatchEvent(new MouseEvent('mouseleave'));
      advanceHideDelay();

      expect(document.querySelector('.pds-truncation-tooltip')).toBeNull();
      cleanup();
    });

    it('stays in the body inside a dialog that is open but not modal', () => {
      hostInDialog(false);
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });

      hostEl.dispatchEvent(new MouseEvent('mouseenter'));

      expect(document.querySelector('.pds-truncation-tooltip')?.parentElement).toBe(document.body);

      cleanup();
    });

    it('resets text styles the dialog would otherwise pass down', () => {
      const cleanup = setupTruncationTooltip({ hostEl, contentEl, getTooltipText: () => 'Full text' });

      const styles = document.querySelector('[data-pds-truncation-tooltip]')?.textContent ?? '';
      expect(styles).toContain(':is(dialog, [popover]) > .pds-truncation-tooltip');
      expect(styles).toContain('white-space: normal');
      expect(styles).toContain('text-align: start');

      cleanup();
    });
  });
});

describe('flattenedText', () => {
  // The invariant that keeps every caller that holds no slot reading exactly what it read before.
  it.each([
    ['plain text', 'A payment failed'],
    ['nested elements', 'A <strong>payment</strong> <em>has <b>failed</b></em>'],
    ['surrounding whitespace', '  A payment failed\n'],
    ['nothing', ''],
  ])('matches textContent with %s, holding no slot', (_shape, html) => {
    const el = document.createElement('p');
    el.innerHTML = html;

    expect(flattenedText(el)).toBe(el.textContent);
  });

  it('reads text from nested elements', () => {
    const el = document.createElement('p');
    el.innerHTML = 'A <strong>payment</strong> failed';

    expect(flattenedText(el)).toBe('A payment failed');
  });

  // The shape `pds-alert` renders: a clipped `pds-text` wrapped around a slot of its own, whose
  // content lives in the consumer's light DOM. `textContent` reads that slot as empty.
  it('reads text through a slot from the light DOM it projects', () => {
    const outer = document.createElement('div');
    const shadow = outer.attachShadow({ mode: 'open' });
    const inner = document.createElement('span');
    inner.appendChild(document.createElement('slot'));
    shadow.appendChild(inner);
    outer.textContent = 'A payment far too long to fit';

    expect(inner.textContent).toBe('');
    expect(flattenedText(inner)).toBe('A payment far too long to fit');
  });

  // `textContent` leaves comments out, and Stencil leaves them among slotted content to mark
  // where it was relocated from, so reading them would put markup in the tooltip.
  it('leaves comments among the content out, as textContent does', () => {
    const el = document.createElement('p');
    el.appendChild(document.createTextNode('A payment'));
    el.appendChild(document.createComment('s.1.0'));
    el.appendChild(document.createTextNode(' failed'));

    expect(flattenedText(el)).toBe(el.textContent);
    expect(flattenedText(el)).toBe('A payment failed');
  });

  it('leaves comments among slotted content out too', () => {
    const outer = document.createElement('div');
    const shadow = outer.attachShadow({ mode: 'open' });
    const inner = document.createElement('span');
    inner.appendChild(document.createElement('slot'));
    shadow.appendChild(inner);
    outer.appendChild(document.createTextNode('A payment'));
    outer.appendChild(document.createComment('s.1.0'));
    outer.appendChild(document.createTextNode(' failed'));

    expect(flattenedText(inner)).toBe('A payment failed');
  });

  it('reads a slot outside any shadow root as textContent does, since it renders its own content', () => {
    const el = document.createElement('p');
    el.innerHTML = '<slot>A payment failed</slot>';

    expect(flattenedText(el)).toBe(el.textContent);
    expect(flattenedText(el)).toBe('A payment failed');
  });

  it('reads a slot’s own content when nothing is assigned to it, which is what renders then', () => {
    const outer = document.createElement('div');
    const shadow = outer.attachShadow({ mode: 'open' });
    const inner = document.createElement('span');
    const slot = document.createElement('slot');
    slot.textContent = 'Nothing selected';
    inner.appendChild(slot);
    shadow.appendChild(inner);

    expect(flattenedText(inner)).toBe('Nothing selected');
  });

  // A browser flattens a slot that was passed an empty slot to no nodes, and its own content stays hidden.
  // Mock-doc doesn't flatten a slot passed into a slot, so that result is stubbed.
  it('reads a slot that flattens to nothing as empty, though it holds content of its own', () => {
    const outer = document.createElement('div');
    const shadow = outer.attachShadow({ mode: 'open' });
    const inner = document.createElement('span');
    const slot = document.createElement('slot');
    slot.textContent = 'Nothing selected';
    inner.appendChild(slot);
    shadow.appendChild(inner);
    slot.assignedNodes = () => [];

    expect(flattenedText(inner)).toBe('');
  });
});

describe('besideListbox', () => {
  const build = (html: string) => {
    document.body.innerHTML = html;
    return (selector: string) => document.querySelector<HTMLElement>(selector);
  };
  const rect = (el: HTMLElement, box: { left: number; right: number; top: number; bottom: number }) =>
    jest.spyOn(el, 'getBoundingClientRect').mockReturnValue({ ...box, x: box.left, y: box.top, width: box.right - box.left, height: box.bottom - box.top, toJSON: () => box });

  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('places an option beside its listbox, level with the option', () => {
    const find = build('<ul role="listbox"><li role="option" id="option">A</li></ul>');
    rect(find('[role="listbox"]')!, { left: 10, right: 210, top: 0, bottom: 300 });
    rect(find('#option')!, { left: 10, right: 210, top: 40, bottom: 76 });

    const placement = besideListbox(find('#option'));

    expect(placement.placement).toBe('right');
    expect(placement.reference!.getBoundingClientRect()).toMatchObject({ left: 10, right: 210, top: 40, bottom: 76 });
  });

  it('places a tree row beside the group that holds it, not the whole tree', () => {
    const find = build('<ul role="tree"><li role="treeitem" id="row">Group<ul role="group"><li role="treeitem" id="option">A</li></ul></li></ul>');
    rect(find('[role="tree"]')!, { left: 10, right: 210, top: 0, bottom: 300 });
    rect(find('[role="group"]')!, { left: 214, right: 414, top: 20, bottom: 200 });
    rect(find('#option')!, { left: 214, right: 414, top: 40, bottom: 76 });

    expect(besideListbox(find('#option')).reference!.getBoundingClientRect()).toMatchObject({ left: 214, right: 414, top: 40 });
  });

  it('places a row at the top of a tree beside the tree', () => {
    const find = build('<ul role="tree"><li role="treeitem" id="row">A</li></ul>');
    rect(find('[role="tree"]')!, { left: 10, right: 210, top: 0, bottom: 300 });
    rect(find('#row')!, { left: 10, right: 210, top: 0, bottom: 36 });

    expect(besideListbox(find('#row')).reference!.getBoundingClientRect()).toMatchObject({ left: 10, right: 210, top: 0 });
  });

  it('keeps the default placement for anything else', () => {
    const find = build('<div id="plain">A</div>');

    expect(besideListbox(find('#plain'))).toEqual({});
    expect(besideListbox(null)).toEqual({});
  });
});
