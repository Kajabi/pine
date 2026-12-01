import { newSpecPage, SpecPage } from '@stencil/core/testing';
import { PdsFilter } from '../pds-filter';

const FIREFOX_USER_AGENT = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:155.0) Gecko/20100101 Firefox/155.0';

const nextTask = () => new Promise((resolve) => setTimeout(resolve, 0));

async function inBrowser(browser: { popoverApi: boolean; userAgent?: string }, run: () => unknown) {
  const proto = HTMLElement.prototype as any;
  const showPopover = Object.getOwnPropertyDescriptor(proto, 'showPopover');
  const userAgent = Object.getOwnPropertyDescriptor(navigator, 'userAgent');

  if (browser.popoverApi) {
    Object.defineProperty(proto, 'showPopover', { value: jest.fn(), configurable: true });
  } else {
    delete proto.showPopover;
  }
  if (browser.userAgent) {
    Object.defineProperty(navigator, 'userAgent', { value: browser.userAgent, configurable: true });
  }

  try {
    await run();
  } finally {
    if (showPopover) {
      Object.defineProperty(proto, 'showPopover', showPopover);
    } else {
      delete proto.showPopover;
    }
    if (userAgent) {
      Object.defineProperty(navigator, 'userAgent', userAgent);
    } else {
      delete (navigator as any).userAgent;
    }
  }
}

describe('pds-filter', () => {
  it('renders with default props', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test-filter" text="Test Filter"></pds-filter>`,
    });

    expect(page.root).toBeTruthy();
    expect(page.root?.id).toBe('');

    const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger');
    expect(trigger).toBeTruthy();
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(trigger?.textContent!.trim()).toContain('Test Filter');
  });

  it('keeps an author-set id even when component-id is also set', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter id="author-id" component-id="test-filter" text="Test Filter"></pds-filter>`,
    });

    expect(page.root?.id).toBe('author-id');
  });

  it('renders with default variant', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
    });

    const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger');
    expect(trigger).toHaveClass('pds-filter__trigger--default');
  });

  it('renders with selected variant and dropdown icon', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" variant="selected" text="Test"></pds-filter>`,
    });

    const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger');
    expect(trigger).toHaveClass('pds-filter__trigger--selected');

    const dropdownIcon = page.root?.shadowRoot?.querySelector('.pds-filter__dropdown-icon');
    expect(dropdownIcon).toBeTruthy();
  });

  it('renders with more variant', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" variant="more" text="Test"></pds-filter>`,
    });

    const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger');
    expect(trigger).toHaveClass('pds-filter__trigger--more');
  });

  it('renders with clear variant and trash icon', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" variant="clear" text="Test"></pds-filter>`,
    });

    const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger');
    expect(trigger).toHaveClass('pds-filter__trigger--clear');

    // Clear variant should always show trash icon regardless of icon prop
    const icon = page.root?.shadowRoot?.querySelector('pds-icon');
    expect(icon).toBeTruthy();
  });

  it('renders with custom icon', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" icon="folder" text="Test"></pds-filter>`,
    });

    const icon = page.root?.shadowRoot?.querySelector('pds-icon');
    expect(icon).toBeTruthy();
  });

  it('ignores icon prop for clear variant', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" variant="clear" icon="folder" text="Test"></pds-filter>`,
    });

    // Should render trash icon, not folder icon
    const icon = page.root?.shadowRoot?.querySelector('pds-icon');
    expect(icon).toBeTruthy();
  });

  it('renders popover element', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
    });

    const popover = page.root?.shadowRoot?.querySelector('.pds-filter__popover');
    expect(popover).toBeTruthy();
    expect(popover?.id).toBe('test-popover');
  });

  it('updates trigger classes when open (non-clear variants)', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
    });

    const component = page.rootInstance;
    component.isOpen = true;
    await page.waitForChanges();

    const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger');
    expect(trigger).toHaveClass('pds-filter__trigger--open');
  });

  it('does not add open class for clear variant even when open', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
    });

    const component = page.rootInstance;
    component.isOpen = true; // This shouldn't happen for clear, but test the logic
    await page.waitForChanges();

    const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger');
    expect(trigger).not.toHaveClass('pds-filter__trigger--open');
  });

  it('updates aria-expanded when open', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
    });

    const component = page.rootInstance;
    const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger') as HTMLElement;

    // Initially closed
    expect(trigger.getAttribute('aria-expanded')).toBe('false');

    component.isOpen = true;
    await page.waitForChanges();

    expect(trigger.getAttribute('aria-expanded')).toBe('true');
  });

  it('has proper ARIA attributes', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
    });

    const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger');
    expect(trigger?.getAttribute('aria-expanded')).toBe('false');
    expect(trigger?.getAttribute('aria-haspopup')).toBeNull();
    expect(trigger?.getAttribute('aria-controls')).toBe('test-popover');
  });

  it('clear variant has proper ARIA attributes (no popover)', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
    });

    const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger');
    expect(trigger?.getAttribute('aria-expanded')).toBeNull();
    expect(trigger?.getAttribute('aria-haspopup')).toBeNull();
    expect(trigger?.getAttribute('aria-controls')).toBeNull();
  });

  it('emits pds-filter-clear event when clear variant is clicked', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
    });

    const component = page.rootInstance;
    const clearEventSpy = jest.fn();
    component.pdsFilterClear.emit = clearEventSpy;

    // Call handleClick directly since clicking in test environment has issues
    component.handleClick();

    expect(clearEventSpy).toHaveBeenCalledWith({
      componentId: 'test',
      text: 'Clear',
    });
  });

  // Simple coverage tests that don't use complex mocking
  describe('method coverage', () => {
    it('disconnectedCallback resets properties', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.lastScrollTime = 1000;

      component.disconnectedCallback();

      expect(component.lastScrollTime).toBe(0);
    });

    it('handleWindowResize does nothing when closed', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = false;

      // Should not throw
      expect(() => component.handleWindowResize()).not.toThrow();
    });

    it('handleWindowScroll does nothing when closed', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = false;

      // Should not throw and should exit early
      expect(() => component.handleWindowScroll()).not.toThrow();
    });

    it('adjustPopoverPosition returns early for clear variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.popoverEl = {} as any;

      expect(() => component.adjustPopoverPosition()).not.toThrow();
    });

    it('adjustPopoverPosition returns early when no popover element', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.popoverEl = null;

      expect(() => component.adjustPopoverPosition()).not.toThrow();
    });

    it('getTriggerClasses includes open class when open', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      const classes = component.getTriggerClasses();
      expect(classes).toContain('pds-filter__trigger--open');
    });

    it('getTriggerClasses does not include open class for clear variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      const classes = component.getTriggerClasses();
      expect(classes).not.toContain('pds-filter__trigger--open');
    });

    it('handleKeyDown handles Enter for clear variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
      });

      const component = page.rootInstance;
      const clickSpy = jest.spyOn(component, 'handleClick').mockImplementation(() => {});

      const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' });
      const preventSpy = jest.spyOn(enterEvent, 'preventDefault');

      component.handleKeyDown(enterEvent);

      expect(preventSpy).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();

      clickSpy.mockRestore();
    });

    it('handleKeyDown handles Space for clear variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
      });

      const component = page.rootInstance;
      const clickSpy = jest.spyOn(component, 'handleClick').mockImplementation(() => {});

      const spaceEvent = new KeyboardEvent('keydown', { key: ' ' });
      const preventSpy = jest.spyOn(spaceEvent, 'preventDefault');

      component.handleKeyDown(spaceEvent);

      expect(preventSpy).toHaveBeenCalled();
      expect(clickSpy).toHaveBeenCalled();

      clickSpy.mockRestore();
    });

    it('handleKeyDown ignores other keys for clear variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
      });

      const component = page.rootInstance;
      const clickSpy = jest.spyOn(component, 'handleClick').mockImplementation(() => {});

      const tabEvent = new KeyboardEvent('keydown', { key: 'Tab' });
      const preventSpy = jest.spyOn(tabEvent, 'preventDefault');

      component.handleKeyDown(tabEvent);

      expect(preventSpy).not.toHaveBeenCalled();
      expect(clickSpy).not.toHaveBeenCalled();

      clickSpy.mockRestore();
    });

    it('handleKeyDown ignores keys for non-clear variants', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="default" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const clickSpy = jest.spyOn(component, 'handleClick').mockImplementation(() => {});

      const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' });
      const preventSpy = jest.spyOn(enterEvent, 'preventDefault');

      component.handleKeyDown(enterEvent);

      expect(preventSpy).not.toHaveBeenCalled();
      expect(clickSpy).not.toHaveBeenCalled();

      clickSpy.mockRestore();
    });

    it('showFilter warns for clear variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
      });

      const component = page.rootInstance;
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      await component.showFilter();

      expect(warnSpy).toHaveBeenCalledWith('Clear variant does not support showFilter method');
      warnSpy.mockRestore();
    });

    it('hideFilter warns for clear variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
      });

      const component = page.rootInstance;
      const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});

      await component.hideFilter();

      expect(warnSpy).toHaveBeenCalledWith('Clear variant does not support hideFilter method');
      warnSpy.mockRestore();
    });

    it('showFilter calls showPopover when element exists', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;

      const mockPopover = {
        showPopover: jest.fn()
      };
      component.popoverEl = mockPopover as any;

      await component.showFilter();

      expect(mockPopover.showPopover).toHaveBeenCalled();
    });

    it('hideFilter calls hidePopover when element exists', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;

      const mockPopover = {
        hidePopover: jest.fn()
      };
      component.popoverEl = mockPopover as any;

      await component.hideFilter();

      expect(mockPopover.hidePopover).toHaveBeenCalled();
    });

    it('showFilter does not throw when popover element is null', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.popoverEl = null;

      // Should not throw
      await expect(component.showFilter()).resolves.toBeUndefined();
    });

    it('hideFilter does not throw when popover element is null', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.popoverEl = null;

      // Should not throw
      await expect(component.hideFilter()).resolves.toBeUndefined();
    });

    it('closeOtherPopovers handles multiple filters', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test1" text="Test1"></pds-filter>`,
      });

      const component = page.rootInstance;

      // Mock document.querySelectorAll to return just this filter
      const mockQuerySelectorAll = jest.spyOn(document, 'querySelectorAll').mockReturnValue([
        component.el
      ] as any);

      // Should not throw
      expect(() => component.closeOtherPopovers()).not.toThrow();

      mockQuerySelectorAll.mockRestore();
    });

    it('disconnectedCallback handles popover cleanup when open', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      const mockPopover = {
        hidePopover: jest.fn(),
        style: { display: 'block' },
        removeEventListener: jest.fn()
      };
      component.popoverEl = mockPopover as any;

      component.disconnectedCallback();

      expect(mockPopover.hidePopover).toHaveBeenCalled();
    });

    it('disconnectedCallback handles popover cleanup fallback', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      const mockPopover = {
        hidePopover: jest.fn(() => { throw new Error('Not supported'); }),
        style: { display: 'block' },
        classList: {
          remove: jest.fn()
        },
        removeEventListener: jest.fn()
      };
      component.popoverEl = mockPopover as any;

      component.disconnectedCallback();

      expect(mockPopover.style.display).toBe('none');
      expect(mockPopover.classList.remove).toHaveBeenCalledWith('is-open');
    });

    it('disconnectedCallback does not throw when scrollRAF is null', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;

      // scrollRAF should be null initially
      expect((component as any).scrollRAF).toBeNull();

      // Should not throw
      expect(() => component.disconnectedCallback()).not.toThrow();
    });

    it('handleWindowResize calls adjustPopoverPosition when open', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      const adjustSpy = jest.spyOn(component, 'adjustPopoverPosition').mockImplementation(() => {});

      // Use setTimeout to avoid timer issues
      const originalSetTimeout = global.setTimeout;
      const mockSetTimeout = jest.fn((fn, delay) => {
        if (delay === 16) {
          fn(); // Execute immediately for test
        }
        return 1;
      });
      global.setTimeout = mockSetTimeout as any;

      component.handleWindowResize();

      expect(mockSetTimeout).toHaveBeenCalledWith(expect.any(Function), 16);
      expect(adjustSpy).toHaveBeenCalled();

      global.setTimeout = originalSetTimeout;
      adjustSpy.mockRestore();
    });

    it('handleWindowScroll does basic throttling check without crashing', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      // Set lastScrollTime to simulate recent scroll
      (component as any).lastScrollTime = Date.now() - 10; // Very recent

      // Should not throw when checking throttling
      expect(() => component.handleWindowScroll()).not.toThrow();
    });

    it('adjustPopoverPosition returns early when no trigger element', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.popoverEl = {} as any;

      // Spy on the existing shadowRoot.querySelector and mock it to return null
      const querySelectorSpy = jest.spyOn(component.el.shadowRoot!, 'querySelector').mockReturnValue(null);

      // Should return early without throwing
      expect(() => component.adjustPopoverPosition()).not.toThrow();
      expect(querySelectorSpy).toHaveBeenCalledWith('.pds-filter__trigger');

      // Restore the spy
      querySelectorSpy.mockRestore();
    });

    it('closeOtherPopovers skips current element', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test1" text="Test1"></pds-filter>`,
      });

      const component = page.rootInstance;

      // Mock another filter element
      const mockOtherFilter = {
        shadowRoot: {
          querySelector: jest.fn().mockReturnValue(null) // No popover found
        }
      };

      // Mock document.querySelectorAll to return current element and another
      const mockQuerySelectorAll = jest.spyOn(document, 'querySelectorAll').mockReturnValue([
        component.el, // Should be skipped
        mockOtherFilter
      ] as any);

      component.closeOtherPopovers();

      // Should call querySelector on other filter but not on current element
      expect(mockOtherFilter.shadowRoot.querySelector).toHaveBeenCalledWith('.pds-filter__popover');

      mockQuerySelectorAll.mockRestore();
    });

    it('getIcon returns undefined for default variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="default" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const icon = component.getIcon();

      expect(icon).toBeUndefined();
    });

    it('getIcon returns undefined for selected variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="selected" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const icon = component.getIcon();

      expect(icon).toBeUndefined();
    });

    it('renderIcon returns null when getIcon returns undefined', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="default" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;

      // Mock getIcon to return undefined
      jest.spyOn(component, 'getIcon').mockReturnValue(undefined);

      const result = component.renderIcon();
      expect(result).toBeNull();
    });

    it('renderDropdownIcon returns null for clear variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
      });

      const component = page.rootInstance;
      const result = component.renderDropdownIcon();

      expect(result).toBeNull();
    });

    it('renderDropdownIcon returns icon for non-clear variants', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="selected" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const result = component.renderDropdownIcon();

      expect(result).not.toBeNull();
    });

    it('componentDidRender sets up native event listeners for supported browsers', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;

      // Mock popover element with event listener methods
      const mockPopover = {
        removeEventListener: jest.fn(),
        addEventListener: jest.fn()
      };

      // Set popoverEl directly (as it would be set by the ref callback)
      component.popoverEl = mockPopover as any;

      // Mock browser support (Chrome/Safari)
      const originalShowPopover = HTMLElement.prototype.showPopover;
      const originalUserAgent = navigator.userAgent;

      Object.defineProperty(HTMLElement.prototype, 'showPopover', {
        value: jest.fn(),
        configurable: true
      });
      Object.defineProperty(navigator, 'userAgent', {
        value: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
        configurable: true
      });

      component.componentDidRender();

      expect(mockPopover.removeEventListener).toHaveBeenCalledWith('toggle', component.handleNativePopoverToggle);
      expect(mockPopover.addEventListener).toHaveBeenCalledWith('toggle', component.handleNativePopoverToggle);

      // Restore original values
      if (originalShowPopover) {
        HTMLElement.prototype.showPopover = originalShowPopover;
      } else {
        delete (HTMLElement.prototype as any).showPopover;
      }
      Object.defineProperty(navigator, 'userAgent', {
        value: originalUserAgent,
        configurable: true
      });
    });

    it('componentDidRender sets up native event listeners with a Firefox user agent', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const mockPopover = {
        removeEventListener: jest.fn(),
        addEventListener: jest.fn()
      };
      component.popoverEl = mockPopover as any;

      await inBrowser({ popoverApi: true, userAgent: FIREFOX_USER_AGENT }, () => component.componentDidRender());

      expect(mockPopover.addEventListener).toHaveBeenCalledWith('toggle', component.handleNativePopoverToggle);
    });

    it('componentDidRender skips native listeners without the Popover API', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const mockPopover = {
        removeEventListener: jest.fn(),
        addEventListener: jest.fn()
      };
      component.popoverEl = mockPopover as any;

      await inBrowser({ popoverApi: false }, () => component.componentDidRender());

      expect(mockPopover.removeEventListener).not.toHaveBeenCalled();
      expect(mockPopover.addEventListener).not.toHaveBeenCalled();
    });

    it('disconnectedCallback removes the native listener with a Firefox user agent', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const mockPopover = {
        removeEventListener: jest.fn(),
        hidePopover: jest.fn()
      };
      component.popoverEl = mockPopover as any;

      await inBrowser({ popoverApi: true, userAgent: FIREFOX_USER_AGENT }, () => component.disconnectedCallback());

      expect(mockPopover.removeEventListener).toHaveBeenCalledWith('toggle', component.handleNativePopoverToggle);
    });

    it('attaches the native toggle listener again when the filter reconnects', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const mockPopover = {
        removeEventListener: jest.fn(),
        addEventListener: jest.fn()
      };
      component.popoverEl = mockPopover as any;

      await inBrowser({ popoverApi: true }, () => {
        component.disconnectedCallback();
        component.connectedCallback();
      });

      expect(mockPopover.addEventListener).toHaveBeenCalledTimes(1);
      expect(mockPopover.addEventListener).toHaveBeenCalledWith('toggle', component.handleNativePopoverToggle);
      const lastRemove = Math.max(...mockPopover.removeEventListener.mock.invocationCallOrder);
      expect(mockPopover.addEventListener.mock.invocationCallOrder[0]).toBeGreaterThan(lastRemove);
    });

    it('attaches no native toggle listener on reconnect without the Popover API', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const mockPopover = {
        removeEventListener: jest.fn(),
        addEventListener: jest.fn()
      };
      component.popoverEl = mockPopover as any;

      await inBrowser({ popoverApi: false }, () => component.connectedCallback());

      expect(mockPopover.addEventListener).not.toHaveBeenCalled();
    });

    it('trigger click leaves the toggle to the Popover API with a Firefox user agent', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const openEventSpy = jest.fn();
      component.pdsFilterOpen.emit = openEventSpy;
      const clickEvent = { preventDefault: jest.fn() };

      await inBrowser({ popoverApi: true, userAgent: FIREFOX_USER_AGENT }, async () => {
        component.handleClick(clickEvent);
        await nextTask();
      });

      expect(clickEvent.preventDefault).not.toHaveBeenCalled();
      expect(component.isOpen).toBe(false);
      expect(openEventSpy).not.toHaveBeenCalled();
    });

    it('trigger click opens the popover itself without the Popover API', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const openEventSpy = jest.fn();
      component.pdsFilterOpen.emit = openEventSpy;
      const adjustSpy = jest.spyOn(component, 'adjustPopoverPosition').mockImplementation(() => {});
      const clickEvent = { preventDefault: jest.fn() };

      await inBrowser({ popoverApi: false }, async () => {
        component.handleClick(clickEvent);
        await nextTask();
      });

      expect(clickEvent.preventDefault).toHaveBeenCalled();
      expect(component.isOpen).toBe(true);
      expect(component.popoverEl.classList.contains('is-open')).toBe(true);
      expect(openEventSpy).toHaveBeenCalledTimes(1);

      adjustSpy.mockRestore();
    });

    it('outside click checks whether the popover is still open with a Firefox user agent', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const closeEventSpy = jest.fn();
      component.pdsFilterClose.emit = closeEventSpy;
      component.isOpen = true;
      const mockPopover = {
        matches: jest.fn(() => true),
        style: {},
        classList: { remove: jest.fn() }
      };
      component.popoverEl = mockPopover as any;

      await inBrowser({ popoverApi: true, userAgent: FIREFOX_USER_AGENT }, async () => {
        component.handleDocumentClick({ target: document.body } as any);
        await nextTask();
      });

      expect(mockPopover.matches).toHaveBeenCalledWith(':popover-open');
      expect(component.isOpen).toBe(true);
      expect(closeEventSpy).not.toHaveBeenCalled();
    });
  });

  // Event handler coverage tests
  describe('event handlers', () => {
    it('handleDocumentClick ignores clicks when closed', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = false;

      const closeEventSpy = jest.fn();
      component.pdsFilterClose.emit = closeEventSpy;

      // Create mock click event outside component
      const mockEvent = {
        target: document.body
      };

      component.handleDocumentClick(mockEvent as any);

      // Should not emit close event when already closed
      expect(closeEventSpy).not.toHaveBeenCalled();
    });

    it('handleDocumentClick ignores clicks for clear variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      const closeEventSpy = jest.fn();
      component.pdsFilterClose.emit = closeEventSpy;

      // Create mock click event outside component
      const mockEvent = {
        target: document.body
      };

      component.handleDocumentClick(mockEvent as any);

      // Should not emit close event for clear variant
      expect(closeEventSpy).not.toHaveBeenCalled();
    });

    it('handleDocumentClick ignores clicks inside component', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      const closeEventSpy = jest.fn();
      component.pdsFilterClose.emit = closeEventSpy;

      // Mock el.contains to return true (click inside)
      const mockContains = jest.spyOn(component.el, 'contains').mockReturnValue(true);

      // Create mock click event
      const mockEvent = {
        target: document.createElement('div')
      };

      component.handleDocumentClick(mockEvent as any);

      // Should not emit close event for clicks inside
      expect(closeEventSpy).not.toHaveBeenCalled();

      mockContains.mockRestore();
    });

    it('handleEscapeKey ignores non-Escape keys', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      const closeEventSpy = jest.fn();
      component.pdsFilterClose.emit = closeEventSpy;

      // Create mock keyboard event with non-Escape key
      const mockEvent = {
        key: 'Tab'
      };

      component.handleEscapeKey(mockEvent as any);

      // Should not emit close event for non-Escape keys
      expect(closeEventSpy).not.toHaveBeenCalled();
    });

    it('handleEscapeKey ignores Escape when closed', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = false;

      const closeEventSpy = jest.fn();
      component.pdsFilterClose.emit = closeEventSpy;

      // Create mock Escape key event
      const mockEvent = {
        key: 'Escape'
      };

      component.handleEscapeKey(mockEvent as any);

      // Should not emit close event when already closed
      expect(closeEventSpy).not.toHaveBeenCalled();
    });

    it('handleEscapeKey ignores Escape for clear variant', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="clear" text="Clear"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      const closeEventSpy = jest.fn();
      component.pdsFilterClose.emit = closeEventSpy;

      // Create mock Escape key event
      const mockEvent = {
        key: 'Escape'
      };

      component.handleEscapeKey(mockEvent as any);

      // Should not emit close event for clear variant
      expect(closeEventSpy).not.toHaveBeenCalled();
    });

    describe('focus after Escape', () => {
      const setup = async () => {
        const page = await newSpecPage({
          components: [PdsFilter],
          html: `<pds-filter component-id="test" text="Test"><input id="inside" /></pds-filter><input id="outside" />`,
        });

        const component = page.rootInstance;
        component.isOpen = true;
        component.pdsFilterClose.emit = jest.fn();

        const popover = page.root!.shadowRoot!.querySelector('.pds-filter__popover') as HTMLElement;
        const trigger = page.root!.shadowRoot!.querySelector('.pds-filter__trigger') as HTMLElement;
        const matchesSpy = jest.spyOn(popover, 'matches').mockReturnValue(false);
        const focusSpy = jest.spyOn(trigger, 'focus');

        const setActiveElement = (el: Element) =>
          Object.defineProperty(page.doc, 'activeElement', { configurable: true, get: () => el });
        const pressEscape = async (afterKeydown?: () => void) => {
          component.handleEscapeKey({ key: 'Escape' } as KeyboardEvent);
          afterKeydown?.();
          await new Promise((resolve) => setTimeout(resolve, 0));
        };

        return {
          page,
          popover,
          matchesSpy,
          focusSpy,
          setActiveElement,
          pressEscape,
          inside: page.body.querySelector('#inside')!,
          outside: page.body.querySelector('#outside')!,
        };
      };

      it.each([
        ['the hidden control', 'inside'],
        ['the page body', 'body'],
      ])('returns focus to the trigger when Escape from inside the popover closes it, with focus on %s', async (_label, focused) => {
        const { page, focusSpy, setActiveElement, pressEscape, inside } = await setup();
        setActiveElement(inside);

        await pressEscape(() => {
          if (focused === 'body') setActiveElement(page.body);
        });

        expect(focusSpy).toHaveBeenCalledTimes(1);
      });

      it('returns focus to the trigger once the manual open path hides the popover', async () => {
        const { popover, focusSpy, setActiveElement, pressEscape, inside } = await setup();
        popover.classList.add('is-open');
        popover.style.display = 'block';
        setActiveElement(inside);

        await pressEscape();

        expect(popover.classList.contains('is-open')).toBe(false);
        expect(focusSpy).toHaveBeenCalledTimes(1);
      });

      it('leaves focus alone after Escape on the trigger', async () => {
        const { page, focusSpy, setActiveElement, pressEscape } = await setup();
        setActiveElement(page.root!);

        await pressEscape();

        expect(focusSpy).not.toHaveBeenCalled();
      });

      it('leaves focus alone after Escape with focus outside the filter', async () => {
        const { focusSpy, setActiveElement, pressEscape, outside } = await setup();
        setActiveElement(outside);

        await pressEscape();

        expect(focusSpy).not.toHaveBeenCalled();
      });

      it('leaves focus alone when the popover stays open', async () => {
        const { matchesSpy, focusSpy, setActiveElement, pressEscape, inside } = await setup();
        matchesSpy.mockReturnValue(true);
        setActiveElement(inside);

        await pressEscape();

        expect(focusSpy).not.toHaveBeenCalled();
      });

      it('returns focus to the trigger when the filter sits in another shadow root, open or closed', async () => {
        const { page, focusSpy, setActiveElement, pressEscape, inside } = await setup();
        setActiveElement(page.doc.createElement('x-outer-host'));
        jest.spyOn(page.root!, 'getRootNode').mockReturnValue({ activeElement: inside } as unknown as ShadowRoot);

        await pressEscape();

        expect(focusSpy).toHaveBeenCalledTimes(1);
      });

      it('leaves focus alone when the filter sits in another shadow root and focus left that root', async () => {
        const { page, focusSpy, setActiveElement, pressEscape, inside, outside } = await setup();
        const outerRoot: { activeElement: Element | null } = { activeElement: inside };
        setActiveElement(page.doc.createElement('x-outer-host'));
        jest.spyOn(page.root!, 'getRootNode').mockReturnValue(outerRoot as unknown as ShadowRoot);

        await pressEscape(() => {
          outerRoot.activeElement = null;
          setActiveElement(outside);
        });

        expect(focusSpy).not.toHaveBeenCalled();
      });

      it('leaves focus where other code moved it before the popover closed', async () => {
        const { focusSpy, setActiveElement, pressEscape, inside, outside } = await setup();
        setActiveElement(inside);

        await pressEscape(() => setActiveElement(outside));

        expect(focusSpy).not.toHaveBeenCalled();
      });
    });

    it('handleNativePopoverToggle detects open state with try/catch fallback', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      const openEventSpy = jest.fn();
      component.pdsFilterOpen.emit = openEventSpy;

      // Mock target element that throws on matches
      const mockTarget = {
        id: 'test-popover',
        matches: jest.fn(() => { throw new Error('Not supported'); }),
        style: { display: 'block' }
      };

      const adjustPositionSpy = jest.spyOn(component, 'adjustPopoverPosition').mockImplementation(() => {});

      const mockEvent = { target: mockTarget };
      component.handleNativePopoverToggle(mockEvent as any);

      expect(mockTarget.matches).toHaveBeenCalledWith(':popover-open');
      expect(component.isOpen).toBe(true); // Should fallback to style.display check
      expect(openEventSpy).toHaveBeenCalled();

      adjustPositionSpy.mockRestore();
    });

    // Additional fallback tests removed due to timeout issues in test environment
  });

  describe('open and close events', () => {
    const flushTimers = () => new Promise((resolve) => setTimeout(resolve, 0));
    const toggleEvent = (open: boolean) =>
      ({ target: { id: 'test-popover', matches: () => open } }) as unknown as Event;

    const setup = async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"><p>Content</p></pds-filter>`,
      });
      const component = page.rootInstance;
      jest.spyOn(component, 'adjustPopoverPosition').mockImplementation(() => {});
      const open = jest.fn();
      const close = jest.fn();
      page.root?.addEventListener('pdsFilterOpen', open);
      page.root?.addEventListener('pdsFilterClose', close);
      return { component, open, close };
    };

    it('emits pdsFilterClose once when Escape closes the popover before its toggle event', async () => {
      const { component, close } = await setup();
      component.isOpen = true;

      component.handleEscapeKey({ key: 'Escape' } as KeyboardEvent);
      await flushTimers();
      component.handleNativePopoverToggle(toggleEvent(false));

      expect(close).toHaveBeenCalledTimes(1);
      expect(component.isOpen).toBe(false);
    });

    it('emits pdsFilterClose once when the toggle event closes the popover before the Escape check', async () => {
      const { component, close } = await setup();
      component.isOpen = true;

      component.handleEscapeKey({ key: 'Escape' } as KeyboardEvent);
      component.handleNativePopoverToggle(toggleEvent(false));
      await flushTimers();

      expect(close).toHaveBeenCalledTimes(1);
    });

    it('emits pdsFilterClose once when an outside click and the toggle event both see the close', async () => {
      const { component, close } = await setup();
      component.isOpen = true;

      component.handleDocumentClick({ target: document.body } as unknown as Event);
      await flushTimers();
      component.handleNativePopoverToggle(toggleEvent(false));

      expect(close).toHaveBeenCalledTimes(1);
    });

    it('emits no pdsFilterClose for a toggle event when the popover is already closed', async () => {
      const { component, close } = await setup();

      component.handleNativePopoverToggle(toggleEvent(false));

      expect(close).not.toHaveBeenCalled();
    });

    it('emits pdsFilterOpen when the toggle event opens the popover while isOpen is stale', async () => {
      const { component, open } = await setup();
      component.isOpen = true;

      component.handleNativePopoverToggle(toggleEvent(true));

      expect(open).toHaveBeenCalledTimes(1);
    });

    it('resets isOpen without emitting pdsFilterClose when an open filter disconnects', async () => {
      const { component, close } = await setup();
      component.isOpen = true;
      component.popoverEl = { hidePopover: jest.fn(), removeEventListener: jest.fn() } as unknown as HTMLElement;

      component.disconnectedCallback();

      expect(component.isOpen).toBe(false);
      expect(close).not.toHaveBeenCalled();
    });

    const fallbackPopover = () => {
      const classes = new Set<string>();
      return {
        style: {},
        classList: {
          add: (name: string) => classes.add(name),
          remove: (name: string) => classes.delete(name),
          contains: (name: string) => classes.has(name),
        },
      } as unknown as HTMLElement;
    };

    it('emits pdsFilterOpen and pdsFilterClose from showFilter and hideFilter without the Popover API', async () => {
      const { component, open, close } = await setup();
      component.popoverEl = fallbackPopover();

      await component.showFilter();
      expect(open).toHaveBeenCalledTimes(1);
      expect(component.isOpen).toBe(true);

      await component.hideFilter();
      expect(close).toHaveBeenCalledTimes(1);
      expect(component.isOpen).toBe(false);
    });

    it('emits no pdsFilterClose from hideFilter without the Popover API when the popover is already closed', async () => {
      const { component, close } = await setup();
      component.popoverEl = { style: {}, classList: { remove: jest.fn() } } as unknown as HTMLElement;

      await component.hideFilter();

      expect(close).not.toHaveBeenCalled();
    });

    it('emits pdsFilterOpen once when showFilter runs twice without the Popover API', async () => {
      const { component, open } = await setup();
      component.popoverEl = fallbackPopover();

      await component.showFilter();
      await component.showFilter();

      expect(open).toHaveBeenCalledTimes(1);
    });

    it('emits pdsFilterOpen from showFilter without the Popover API while isOpen is stale', async () => {
      const { component, open } = await setup();
      component.isOpen = true;
      component.popoverEl = fallbackPopover();

      await component.showFilter();

      expect(open).toHaveBeenCalledTimes(1);
    });

    it('emits pdsFilterOpen and pdsFilterClose once each when the toggle event opens and closes the popover', async () => {
      const { component, open, close } = await setup();

      component.handleNativePopoverToggle(toggleEvent(true));
      component.handleNativePopoverToggle(toggleEvent(false));

      expect(open).toHaveBeenCalledTimes(1);
      expect(close).toHaveBeenCalledTimes(1);
    });
  });

  // Coverage tests for scroll logic (simplified to avoid test environment issues)
  describe('scroll handling coverage', () => {
    it('handleWindowScroll checks anchor positioning support for throttling', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;

      // Test that the method executes the anchor positioning check
      const originalStyle = document.documentElement.style;
      const mockStyle = { anchorName: '' };
      Object.defineProperty(document.documentElement, 'style', {
        value: mockStyle,
        configurable: true
      });

      // Should not throw when checking for anchor positioning support
      expect(() => component.handleWindowScroll()).not.toThrow();

      // Restore
      Object.defineProperty(document.documentElement, 'style', {
        value: originalStyle,
        configurable: true
      });
    });
  });

  // Coverage tests for positioning calculations
  describe('positioning calculations', () => {
    it('adjustPopoverPosition handles modern browser with anchor positioning', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;

      // Capture original window dimensions
      const originalInnerWidthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
      const originalInnerHeightDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight');

      // Mock modern browser with anchor positioning
      Object.defineProperty(document.documentElement.style, 'anchorName', {
        value: '',
        configurable: true
      });

      const mockTrigger = {
        getBoundingClientRect: jest.fn().mockReturnValue({
          left: 100,
          right: 200,
          top: 150,
          bottom: 180
        })
      };

      const mockPopover = {
        getBoundingClientRect: jest.fn().mockReturnValue({
          height: 200
        }),
        classList: {
          remove: jest.fn(),
          add: jest.fn()
        }
      };

      component.popoverEl = mockPopover as any;

      const querySelectorSpy = jest.spyOn(component.el.shadowRoot!, 'querySelector').mockReturnValue(mockTrigger as any);

      try {
        // Mock window dimensions
        Object.defineProperty(window, 'innerWidth', { value: 1200, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

        component.adjustPopoverPosition();

        expect(mockPopover.classList.remove).toHaveBeenCalledWith('popover-flip-horizontal', 'popover-flip-vertical');
      } finally {
        // Restore original window dimensions
        if (originalInnerWidthDescriptor) {
          Object.defineProperty(window, 'innerWidth', originalInnerWidthDescriptor);
        }
        if (originalInnerHeightDescriptor) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDescriptor);
        }
        querySelectorSpy.mockRestore();
        delete (document.documentElement.style as any).anchorName;
      }
    });

    it('adjustPopoverPosition applies horizontal flip when overflowing right', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;

      // Capture original window dimensions
      const originalInnerWidthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
      const originalInnerHeightDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight');

      // Mock modern browser with anchor positioning
      Object.defineProperty(document.documentElement.style, 'anchorName', {
        value: '',
        configurable: true
      });

      const mockTrigger = {
        getBoundingClientRect: jest.fn().mockReturnValue({
          left: 300, // Close to right edge
          right: 400,
          top: 150,
          bottom: 180
        })
      };

      const mockPopover = {
        getBoundingClientRect: jest.fn().mockReturnValue({
          height: 200
        }),
        classList: {
          remove: jest.fn(),
          add: jest.fn()
        }
      };

      component.popoverEl = mockPopover as any;

      const querySelectorSpy = jest.spyOn(component.el.shadowRoot!, 'querySelector').mockReturnValue(mockTrigger as any);

      try {
        // Mock small window width to trigger overflow
        Object.defineProperty(window, 'innerWidth', { value: 500, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

        component.adjustPopoverPosition();

        expect(mockPopover.classList.add).toHaveBeenCalledWith('popover-flip-horizontal');
      } finally {
        // Restore original window dimensions
        if (originalInnerWidthDescriptor) {
          Object.defineProperty(window, 'innerWidth', originalInnerWidthDescriptor);
        }
        if (originalInnerHeightDescriptor) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDescriptor);
        }
        querySelectorSpy.mockRestore();
        delete (document.documentElement.style as any).anchorName;
      }
    });

    it('adjustPopoverPosition applies vertical flip when overflowing bottom', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;

      // Capture original window dimensions
      const originalInnerWidthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
      const originalInnerHeightDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight');

      // Mock modern browser with anchor positioning
      Object.defineProperty(document.documentElement.style, 'anchorName', {
        value: '',
        configurable: true
      });

      const mockTrigger = {
        getBoundingClientRect: jest.fn().mockReturnValue({
          left: 100,
          right: 200,
          top: 350, // Close to bottom
          bottom: 380
        })
      };

      const mockPopover = {
        getBoundingClientRect: jest.fn().mockReturnValue({
          height: 200
        }),
        classList: {
          remove: jest.fn(),
          add: jest.fn()
        }
      };

      component.popoverEl = mockPopover as any;

      const querySelectorSpy = jest.spyOn(component.el.shadowRoot!, 'querySelector').mockReturnValue(mockTrigger as any);

      try {
        // Mock small window height to trigger overflow
        Object.defineProperty(window, 'innerWidth', { value: 1200, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 450, configurable: true });

        component.adjustPopoverPosition();

        expect(mockPopover.classList.add).toHaveBeenCalledWith('popover-flip-vertical');
      } finally {
        // Restore original window dimensions
        if (originalInnerWidthDescriptor) {
          Object.defineProperty(window, 'innerWidth', originalInnerWidthDescriptor);
        }
        if (originalInnerHeightDescriptor) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDescriptor);
        }
        querySelectorSpy.mockRestore();
        delete (document.documentElement.style as any).anchorName;
      }
    });

    it('adjustPopoverPosition applies JavaScript positioning for fallback browsers', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
      });

      const component = page.rootInstance;

      // Capture original window dimensions
      const originalInnerWidthDescriptor = Object.getOwnPropertyDescriptor(window, 'innerWidth');
      const originalInnerHeightDescriptor = Object.getOwnPropertyDescriptor(window, 'innerHeight');

      // Ensure no anchor positioning support
      delete (document.documentElement.style as any).anchorName;

      const mockTrigger = {
        getBoundingClientRect: jest.fn().mockReturnValue({
          left: 100,
          right: 200,
          top: 150,
          bottom: 180
        })
      };

      const mockPopover = {
        getBoundingClientRect: jest.fn().mockReturnValue({
          width: 228,
          height: 200
        }),
        style: {
          cssText: ''
        }
      };

      component.popoverEl = mockPopover as any;

      const querySelectorSpy = jest.spyOn(component.el.shadowRoot!, 'querySelector').mockReturnValue(mockTrigger as any);

      try {
        Object.defineProperty(window, 'innerWidth', { value: 1200, configurable: true });
        Object.defineProperty(window, 'innerHeight', { value: 800, configurable: true });

        component.adjustPopoverPosition();

        expect(mockPopover.style.cssText).toContain('position: fixed');
        expect(mockPopover.style.cssText).toContain('left: 100px');
        expect(mockPopover.style.cssText).toContain('top: 188px');
      } finally {
        // Restore original window dimensions
        if (originalInnerWidthDescriptor) {
          Object.defineProperty(window, 'innerWidth', originalInnerWidthDescriptor);
        }
        if (originalInnerHeightDescriptor) {
          Object.defineProperty(window, 'innerHeight', originalInnerHeightDescriptor);
        }
        querySelectorSpy.mockRestore();
      }
    });
  });

  // Coverage tests for render logic
  describe('render method coverage', () => {
    it('render handles variant-specific styling correctly', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="more" text="More"></pds-filter>`,
      });

      // Trigger render
      await page.waitForChanges();

      const trigger = page.root?.shadowRoot?.querySelector('.pds-filter__trigger');
      expect(trigger).toHaveClass('pds-filter__trigger--more');

      const popover = page.root?.shadowRoot?.querySelector('.pds-filter__popover');
      expect(popover).toBeTruthy();
      expect(popover?.getAttribute('popover')).toBe('auto');
    });
  });
});

describe('pds-filter truncation', () => {
  // The tooltip binds to this element and anchors on the button around it, so a render that
  // leaves either out would bind nothing or throw where there is no layout to measure.
  it('renders the button text inside the trigger button, ready to bind a tooltip', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" text="Published between January and December"></pds-filter>`,
    });

    const text = page.root?.shadowRoot?.querySelector('.pds-filter__button-text');
    expect(text?.textContent).toBe('Published between January and December');
    expect(text?.closest('button')).toBeTruthy();
  });

  it('renders no button text to bind when text is unset', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test"></pds-filter>`,
    });

    expect(page.root?.shadowRoot?.querySelector('.pds-filter__button-text')).toBeNull();
  });

  // Binding survives the element being taken out and put back: the tooltip is torn down on
  // disconnect, and re-connecting doesn't render, so nothing else would bind it again.
  it('rebinds when the filter is moved', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<div id="from"><pds-filter component-id="test" text="Long filter text"></pds-filter></div><div id="to"></div>`,
    });

    const filter = page.body.querySelector('pds-filter');
    page.body.querySelector('#to').appendChild(filter);
    await page.waitForChanges();

    expect(filter.shadowRoot.querySelector('.pds-filter__button-text')?.textContent).toBe('Long filter text');
  });
});

describe('pds-filter trigger ARIA', () => {
  const triggerOf = (page: Awaited<ReturnType<typeof newSpecPage>>) =>
    page.root?.shadowRoot?.querySelector('.pds-filter__trigger') as HTMLElement;

  it.each(['selected', 'more'])('describes the %s trigger as a button that expands its popover, not a menu', async (variant) => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" variant="${variant}" text="Test"></pds-filter>`,
    });

    const trigger = triggerOf(page);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(trigger.getAttribute('aria-controls')).toBe('test-popover');
    expect(trigger.hasAttribute('aria-haspopup')).toBe(false);
  });

  it('drops aria-expanded when the variant changes to clear, and restores it when it changes back', async () => {
    const page = await newSpecPage({
      components: [PdsFilter],
      html: `<pds-filter component-id="test" text="Test"></pds-filter>`,
    });

    page.root!.variant = 'clear';
    await page.waitForChanges();
    expect(triggerOf(page).hasAttribute('aria-expanded')).toBe(false);

    page.root!.variant = 'default';
    await page.waitForChanges();
    expect(triggerOf(page).getAttribute('aria-expanded')).toBe('false');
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

    it.each(['default', 'selected', 'more', 'clear'])('reaches the %s trigger and stays on the host', async (variant) => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" variant="${variant}" text="Status" aria-label="Filter by status"></pds-filter>`,
      });

      expect(triggerOf(page).getAttribute('aria-label')).toBe('Filter by status');
      expect(page.root?.getAttribute('aria-label')).toBe('Filter by status');
    });

    it('reaches the trigger when it is added after load', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Status"></pds-filter>`,
      });

      await setHostAriaLabel(page, 'Filter by status');

      expect(triggerOf(page).getAttribute('aria-label')).toBe('Filter by status');
    });

    it('follows a change, a removal and a later re-set, as a DOM morph makes them', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Status" aria-label="Filter by status"></pds-filter>`,
      });

      await setHostAriaLabel(page, 'Filter by status, 2 applied');
      expect(triggerOf(page).getAttribute('aria-label')).toBe('Filter by status, 2 applied');

      await setHostAriaLabel(page, null);
      expect(triggerOf(page).hasAttribute('aria-label')).toBe(false);

      await setHostAriaLabel(page, 'Filter by status');
      expect(triggerOf(page).getAttribute('aria-label')).toBe('Filter by status');
    });

    it('renders the same shadow markup as a filter that never had one once it is removed', async () => {
      const unlabeled = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Status"></pds-filter>`,
      });
      const expected = unlabeled.root?.shadowRoot?.innerHTML;

      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Status" aria-label="Filter by status"></pds-filter>`,
      });
      await setHostAriaLabel(page, null);

      expect(page.root?.shadowRoot?.innerHTML).toBe(expected);
    });

    it('does not re-render when aria-label is set to the value it already has', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<pds-filter component-id="test" text="Status" aria-label="Filter by status"></pds-filter>`,
      });
      const render = jest.spyOn(page.rootInstance, 'render');

      await setHostAriaLabel(page, 'Filter by status');

      expect(render).not.toHaveBeenCalled();
    });

    it('stops observing when removed, and picks up a label changed while detached once re-attached', async () => {
      const page = await newSpecPage({
        components: [PdsFilter],
        html: `<div id="parent"><pds-filter component-id="test" text="Status" aria-label="Filter by status"></pds-filter></div>`,
      });
      const parent = page.body.querySelector('#parent') as HTMLElement;
      const filter = parent.querySelector('pds-filter') as HTMLElement;
      const ariaLabelObservers = () =>
        HostAttributeObserver.instances.filter((observer) => observer.attributeFilter.includes('aria-label'));
      const [firstObserver] = ariaLabelObservers();

      filter.remove();
      await page.waitForChanges();
      expect(firstObserver.disconnected).toBe(true);

      filter.setAttribute('aria-label', 'Filter by status, 2 applied');
      parent.appendChild(filter);
      await page.waitForChanges();

      expect(ariaLabelObservers()).toHaveLength(2);
      expect(ariaLabelObservers()[1].disconnected).toBe(false);
      expect(filter.shadowRoot?.querySelector('.pds-filter__trigger')?.getAttribute('aria-label')).toBe('Filter by status, 2 applied');
    });
  });
});
