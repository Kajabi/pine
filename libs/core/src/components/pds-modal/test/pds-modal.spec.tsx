import { newSpecPage } from '@stencil/core/testing';
import { MockPdsModal } from './mock-pds-modal';
import { PdsModal } from '../pds-modal';
import { expectReconnectSafe } from '../../../utils/test/reconnect-safety';

// Test the modal component using our mock implementation
describe('pds-modal', () => {
  // Basic rendering tests
  it('renders with default props', async () => {
    const page = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal></mock-pds-modal>`,
    });

    expect(page.root).not.toBeNull();
    expect(page.root?.tagName.toLowerCase()).toBe('mock-pds-modal');
  });

  it('renders with custom props', async () => {
    const page = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal component-id="test-modal" size="lg" scrollable="true"></mock-pds-modal>`,
    });

    expect(page.root).not.toBeNull();
    expect(page.root?.getAttribute('component-id')).toBe('test-modal');
    expect(page.root?.getAttribute('size')).toBe('lg');
    expect(page.root?.getAttribute('scrollable')).toBe('true');
  });

  // Structure tests
  it('should have the correct size attribute', async () => {
    // Test small size
    const smallPage = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal size="sm"></pds-modal>`,
    });
    expect(smallPage.root?.getAttribute('size')).toBe('sm');

    // Test large size
    const largePage = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal size="lg"></pds-modal>`,
    });
    expect(largePage.root?.getAttribute('size')).toBe('lg');

    // Test fullscreen size
    const fullscreenPage = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal size="fullscreen"></pds-modal>`,
    });
    expect(fullscreenPage.root?.getAttribute('size')).toBe('fullscreen');
  });

  // Modal is always scrollable by default, no need to test scrollable attribute

  it('should have the correct backdropDismiss attribute', async () => {
    // Default value should be true
    const defaultPage = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal></mock-pds-modal>`,
    });
    expect(defaultPage.root?.getAttribute('backdrop-dismiss')).toBeNull(); // Default value is not set as attribute

    // Explicit false value
    const page = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal backdrop-dismiss="false"></pds-modal>`,
    });

    expect(page.root?.getAttribute('backdrop-dismiss')).toBe('false');
  });

  it('should have the correct open attribute', async () => {
    // Default value should be false
    const defaultPage = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal></mock-pds-modal>`,
    });
    expect(defaultPage.root?.getAttribute('open')).toBeNull(); // Default value is not set as attribute

    // Explicit true value
    const page = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal open="true"></mock-pds-modal>`,
    });

    expect(page.root?.getAttribute('open')).toBe('true');
  });

  it('should emit events when showing and hiding the modal', async () => {
    const page = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal></mock-pds-modal>`,
    });

    // Set up event spies
    const openSpy = jest.fn();
    const closeSpy = jest.fn();
    page.root?.addEventListener('pdsModalOpen', openSpy);
    page.root?.addEventListener('pdsModalClose', closeSpy);

    // Show the modal
    await page.rootInstance.showModal();
    expect(openSpy).toHaveBeenCalled();
    expect(page.rootInstance.open).toBe(true);

    // Hide the modal
    await page.rootInstance.hideModal();
    expect(closeSpy).toHaveBeenCalled();
    expect(page.rootInstance.open).toBe(false);
  });

  it('should handle backdrop click when backdropDismiss is true', async () => {
    const page = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal></mock-pds-modal>`,
    });

    // Open the modal
    page.rootInstance.open = true;
    await page.waitForChanges();

    // Get the backdrop element
    const backdrop = page.root?.querySelector('.pds-modal__backdrop');
    expect(backdrop).not.toBeNull();

    // Directly call the handler method with a mocked event
    const mockEvent = { target: backdrop } as MouseEvent;
    page.rootInstance.handleBackdropClick(mockEvent);

    // Modal should be closed
    expect(page.rootInstance.open).toBe(false);
  });

  it('should not close on backdrop click when backdropDismiss is false', async () => {
    const page = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal backdrop-dismiss="false"></mock-pds-modal>`,
    });

    // Open the modal
    page.rootInstance.open = true;
    await page.waitForChanges();

    // Get the backdrop element
    const backdrop = page.root?.querySelector('.pds-modal__backdrop');
    expect(backdrop).not.toBeNull();

    // Directly call the handler method with a mocked event
    const mockEvent = { target: backdrop } as MouseEvent;
    page.rootInstance.handleBackdropClick(mockEvent);

    // Modal should still be open
    expect(page.rootInstance.open).toBe(true);
  });

  it('should close on Escape key press when backdropDismiss is true (default)', async () => {
    const page = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal></mock-pds-modal>`,
    });

    // Open the modal
    page.rootInstance.open = true;
    await page.waitForChanges();

    // Directly call the handler method with a mocked event
    const mockEvent = { key: 'Escape', preventDefault: jest.fn() } as unknown as KeyboardEvent;
    page.rootInstance.handleKeyDown(mockEvent);

    // Should prevent default browser behavior
    expect(mockEvent.preventDefault).toHaveBeenCalled();
    // Modal should be closed
    expect(page.rootInstance.open).toBe(false);
  });

  it('should not close on Escape key press when backdropDismiss is false', async () => {
    const page = await newSpecPage({
      components: [MockPdsModal],
      html: `<mock-pds-modal backdrop-dismiss="false"></mock-pds-modal>`,
    });

    // Open the modal
    page.rootInstance.open = true;
    await page.waitForChanges();

    // Directly call the handler method with a mocked event
    const mockEvent = { key: 'Escape', preventDefault: jest.fn() } as unknown as KeyboardEvent;
    page.rootInstance.handleKeyDown(mockEvent);

    // Should still prevent default browser behavior even when not closing
    expect(mockEvent.preventDefault).toHaveBeenCalled();
    // Modal should still be open
    expect(page.rootInstance.open).toBe(true);
  });

  // disableTopLayer — exercises the real component (the mock does not touch the
  // <dialog> API). modalRef is stubbed so show()/showModal() are observable
  // without a real dialog element.
  describe('disableTopLayer', () => {
    // showModal() schedules a post-open setTimeout that focuses inside modalRef.
    // Stub the dialog + focus helpers so that deferred callback is inert and
    // cannot throw into a later test if it fires after this one completes.
    const stubDialog = (instance: PdsModal) => {
      const show = jest.fn();
      const showModal = jest.fn();
      /* eslint-disable @typescript-eslint/no-explicit-any */
      (instance as any).modalRef = { show, showModal, close: jest.fn(), children: [] };
      (instance as any).updateFocusableElements = jest.fn();
      (instance as any).setInitialFocus = jest.fn();
      /* eslint-enable @typescript-eslint/no-explicit-any */
      return { show, showModal };
    };

    it('opens with showModal() (top layer) by default', async () => {
      const page = await newSpecPage({
        components: [PdsModal],
        html: `<pds-modal></pds-modal>`,
      });
      const { show, showModal } = stubDialog(page.rootInstance);

      await page.rootInstance.showModal();

      expect(showModal).toHaveBeenCalled();
      expect(show).not.toHaveBeenCalled();
    });

    it('opens with show() (non-modal) when disableTopLayer is true', async () => {
      const page = await newSpecPage({
        components: [PdsModal],
        html: `<pds-modal disable-top-layer="true"></pds-modal>`,
      });
      const { show, showModal } = stubDialog(page.rootInstance);

      await page.rootInstance.showModal();

      expect(show).toHaveBeenCalled();
      expect(showModal).not.toHaveBeenCalled();
      expect(page.rootInstance.open).toBe(true);
    });

    it('reflects the mode on aria-modal', async () => {
      const topLayer = await newSpecPage({
        components: [PdsModal],
        html: `<pds-modal></pds-modal>`,
      });
      expect(topLayer.root?.querySelector('dialog')?.getAttribute('aria-modal')).toBe('true');

      const nonModal = await newSpecPage({
        components: [PdsModal],
        html: `<pds-modal disable-top-layer="true"></pds-modal>`,
      });
      expect(nonModal.root?.querySelector('dialog')?.getAttribute('aria-modal')).toBe('false');
    });

    // The Escape-ownership behavior (leave Escape to an overlay that holds focus,
    // close otherwise) depends on document.activeElement and dialog.close(), which
    // the spec mock-doc environment does not implement — it is covered in the e2e
    // suite where a real browser exercises focus and key events.
  });

  describe('disableInitialFocus', () => {
    const stubDialog = (instance: PdsModal) => {
      /* eslint-disable @typescript-eslint/no-explicit-any */
      (instance as any).modalRef = {
        show: jest.fn(),
        showModal: jest.fn(),
        close: jest.fn(),
        children: [],
        contains: () => false,
      };
      /* eslint-enable @typescript-eslint/no-explicit-any */
    };

    it('moves initial focus by default', async () => {
      const page = await newSpecPage({
        components: [PdsModal],
        html: `<pds-modal></pds-modal>`,
      });
      stubDialog(page.rootInstance);
      /* eslint-disable @typescript-eslint/no-explicit-any */
      const setInitialFocus = jest.spyOn(page.rootInstance as any, 'setInitialFocus');
      /* eslint-enable @typescript-eslint/no-explicit-any */

      await page.rootInstance.showModal();
      await new Promise((resolve) => setTimeout(resolve, 150));

      expect(setInitialFocus).toHaveBeenCalled();
    });

    it('skips moving initial focus when set', async () => {
      const page = await newSpecPage({
        components: [PdsModal],
        html: `<pds-modal disable-initial-focus="true"></pds-modal>`,
      });
      stubDialog(page.rootInstance);
      /* eslint-disable @typescript-eslint/no-explicit-any */
      const setInitialFocus = jest.spyOn(page.rootInstance as any, 'setInitialFocus');
      /* eslint-enable @typescript-eslint/no-explicit-any */

      await page.rootInstance.showModal();
      await new Promise((resolve) => setTimeout(resolve, 150));

      expect(setInitialFocus).not.toHaveBeenCalled();
    });
  });

  describe('opening and closing through the methods', () => {
    const openPage = async () => {
      const page = await newSpecPage({
        components: [PdsModal],
        html: `<pds-modal></pds-modal>`,
      });
      /* eslint-disable @typescript-eslint/no-explicit-any */
      (page.rootInstance as any).modalRef = {
        show: jest.fn(),
        showModal: jest.fn(),
        close: jest.fn(),
        children: [],
        contains: () => true,
      };
      /* eslint-enable @typescript-eslint/no-explicit-any */
      return page;
    };
    const afterOpenDelay = () => new Promise((resolve) => setTimeout(resolve, 150));

    it('sets initial focus and emits pdsModalOpen once on showModal()', async () => {
      const page = await openPage();
      /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
      const setInitialFocus = jest.spyOn(page.rootInstance as any, 'setInitialFocus');
      const opened = jest.fn();
      page.root?.addEventListener('pdsModalOpen', opened);

      await page.rootInstance.showModal();
      await afterOpenDelay();

      expect(setInitialFocus).toHaveBeenCalledTimes(1);
      expect(opened).toHaveBeenCalledTimes(1);
    });

    it('restores focus and emits pdsModalClose once on hideModal()', async () => {
      const page = await openPage();
      page.rootInstance.open = true;
      await afterOpenDelay();
      /* eslint-disable-next-line @typescript-eslint/no-explicit-any */
      const focusTopModal = jest.spyOn(page.rootInstance as any, 'focusTopModal').mockImplementation(() => undefined);
      const closed = jest.fn();
      page.root?.addEventListener('pdsModalClose', closed);

      await page.rootInstance.hideModal();

      expect(focusTopModal).toHaveBeenCalledTimes(1);
      expect(closed).toHaveBeenCalledTimes(1);
    });
  });

  describe('reconnecting over an already-hydrated snapshot', () => {
    // A page-cache restore (Turbo, bfcache) can reconnect this element with its own
    // prior render already in its light DOM, nesting a stale dialog inside the fresh one.
    it('does not nest a second dialog', async () => {
      const page = await newSpecPage({
        components: [PdsModal],
        html: `
          <pds-modal>
            <dialog class="pds-modal__backdrop">
              <div class="pds-modal pds-modal--md" part="modal">
                <pds-modal-header>Title</pds-modal-header>
                <p>Body</p>
              </div>
            </dialog>
          </pds-modal>
        `,
      });

      expect(page.root?.querySelectorAll('dialog').length).toBe(1);
      expect(page.root?.querySelector('pds-modal-header')).not.toBeNull();
      expect(page.root?.querySelector('.pds-modal')?.textContent?.trim()).toContain('Body');
    });

    // pds-modal is the only adopter where the container class (`.pds-modal`) differs
    // from the staleness selector (`dialog.pds-modal__backdrop`) — the two-wrapper-level
    // structure is unique to this component, so this is verified directly rather than
    // relying solely on the generic reconnected-content.spec.ts coverage.
    it('drains a doubly-nested dialog to a single one with content intact', async () => {
      const page = await newSpecPage({
        components: [PdsModal],
        html: `
          <pds-modal>
            <dialog class="pds-modal__backdrop">
              <div class="pds-modal pds-modal--md" part="modal">
                <dialog class="pds-modal__backdrop">
                  <div class="pds-modal pds-modal--md" part="modal">
                    <pds-modal-header>Title</pds-modal-header>
                    <p>Body</p>
                  </div>
                </dialog>
              </div>
            </dialog>
          </pds-modal>
        `,
      });

      expect(page.root?.querySelectorAll('dialog').length).toBe(1);
      expect(page.root?.querySelectorAll('.pds-modal').length).toBe(1);
      expect(page.root?.querySelector('pds-modal-header')).not.toBeNull();
      expect(page.root?.querySelector('.pds-modal')?.textContent?.trim()).toContain('Body');
    });

    it('leaves pristine (never-hydrated) content alone', async () => {
      const page = await newSpecPage({
        components: [PdsModal],
        html: `<pds-modal><p>Body</p></pds-modal>`,
      });

      expect(page.root?.querySelectorAll('dialog').length).toBe(1);
      expect(page.root?.querySelector('.pds-modal')?.textContent?.trim()).toBe('Body');
    });

    it('is reconnect-safe (generic guard)', async () => {
      await expectReconnectSafe([PdsModal], `<pds-modal><p>Body</p></pds-modal>`);
    });
  });

  describe('size', () => {
    const modalBox = (page) => page.root.querySelector('.pds-modal') as HTMLElement;
    afterEach(() => {
      jest.restoreAllMocks();
    });

    it('applies a preset size as a class, with no inline width', async () => {
      const page = await newSpecPage({ components: [PdsModal], html: `<pds-modal size="lg"></pds-modal>` });

      expect(modalBox(page)).toHaveClass('pds-modal--lg');
      expect(modalBox(page).style.getPropertyValue('--pds-modal-max-width')).toBe('');
    });

    it('applies a custom length as the max-width', async () => {
      const page = await newSpecPage({ components: [PdsModal], html: `<pds-modal size="1250px"></pds-modal>` });

      expect(modalBox(page)).toHaveClass('pds-modal--custom');
      expect(modalBox(page)).not.toHaveClass('pds-modal--1250px');
      expect(modalBox(page).style.getPropertyValue('--pds-modal-max-width')).toBe('1250px');
    });

    it('falls back to md and warns when the size is neither a preset nor a valid length', async () => {
      // mock-doc's CSS getter hands out a fresh object each time, so stub the getter.
      jest.spyOn(globalThis, 'CSS', 'get').mockReturnValue({ supports: () => false } as unknown as typeof CSS);
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

      const page = await newSpecPage({ components: [PdsModal], html: `<pds-modal size="xl"></pds-modal>` });

      expect(modalBox(page)).toHaveClass('pds-modal--md');
      expect(modalBox(page)).not.toHaveClass('pds-modal--custom');
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('size "xl"'));
    });

    it('refuses a value that would add declarations, even where CSS.supports accepts anything', async () => {
      jest.spyOn(globalThis, 'CSS', 'get').mockReturnValue({ supports: () => true } as unknown as typeof CSS);
      jest.spyOn(console, 'warn').mockImplementation(() => undefined);

      const page = await newSpecPage({
        components: [PdsModal],
        html: `<pds-modal size="1px; position: fixed; inset: 0"></pds-modal>`,
      });

      expect(modalBox(page)).toHaveClass('pds-modal--md');
      expect(modalBox(page).getAttribute('style')).toBeNull();
    });

    it('treats keywords like none as invalid, not as an uncapped custom size', async () => {
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);

      const page = await newSpecPage({ components: [PdsModal], html: `<pds-modal size="none"></pds-modal>` });

      expect(modalBox(page)).toHaveClass('pds-modal--md');
      expect(warn).toHaveBeenCalledWith(expect.stringContaining('size "none"'));
    });

    it('reads a preset padded with spaces as that preset', async () => {
      const page = await newSpecPage({ components: [PdsModal], html: `<pds-modal size=" lg "></pds-modal>` });

      expect(modalBox(page)).toHaveClass('pds-modal--lg');
    });

    it('switches between a custom length and a preset', async () => {
      const page = await newSpecPage({ components: [PdsModal], html: `<pds-modal size="80vw"></pds-modal>` });

      page.root.setAttribute('size', 'sm');
      await page.waitForChanges();

      expect(modalBox(page)).toHaveClass('pds-modal--sm');
      expect(modalBox(page)).not.toHaveClass('pds-modal--custom');
      expect(modalBox(page).style.getPropertyValue('--pds-modal-max-width')).toBe('');
    });
  });
});
