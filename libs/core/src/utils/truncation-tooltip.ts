import { PlacementType } from './types';
import {
  computePosition,
  flip,
  offset,
  shift,
} from '@floating-ui/dom';
import type { ReferenceElement } from '@floating-ui/dom';
import { findPortalTarget, isTopLayerInDocument, onTopLayerClose } from './portal-target';

export interface TruncationTooltipOptions {
  /** The host element (for hover listeners and positioning anchor; focus listeners too, unless `focusEl` is set) */
  hostEl: HTMLElement;
  /** The inner element where overflow actually occurs (inside shadow root) */
  contentEl: HTMLElement;
  /** Function that returns the full text to display in the tooltip (default: the text `contentEl` shows, read through any `<slot>` it holds) */
  getTooltipText?: () => string;
  /** Tooltip placement preference (default: 'top') */
  placement?: PlacementType;
  /**
   * What the tooltip is positioned against (default: `hostEl`). A virtual
   * element lets it sit beside a larger region than the host.
   */
  reference?: ReferenceElement;
  /**
   * Whether to give `contentEl` a tab stop while its text is clipped (default: true).
   *
   * Set to `false` when `contentEl` already sits inside its own focusable
   * control (e.g. a wrapping `<button>` or `<pds-button>`) that already
   * receives focus and triggers this tooltip via `focusEl`'s `focusin`
   * listener. Managing the tabindex there too would nest a second, nameless
   * tab stop inside an already-interactive element.
   */
  manageTabIndex?: boolean;
  /**
   * The element whose keyboard focus shows the tooltip (default: `hostEl`).
   *
   * Pass the wrapping control when it sits outside `hostEl`, so focusing it
   * still reveals the text once `manageTabIndex` is `false`. Focus on another
   * tab stop nested in it, beside `hostEl`, doesn't.
   */
  focusEl?: HTMLElement;
  /**
   * Whether keyboard focus on `focusEl` shows the tooltip (default: true).
   *
   * Set to `false` when the caller shows it from the keyboard itself, through `show`, such as for an
   * option the keys move focus onto: the caller waits for the list to settle, where focus would show
   * it at once and anchor it where the option was before it scrolled.
   */
  showOnFocus?: boolean;
  /**
   * Whether there's clipped text to reveal (default: `contentEl` overflows). Pass it when the
   * tooltip also reveals text outside `contentEl`, such as a badge beside it.
   */
  isClipped?: () => boolean;
}

// Controls that clipped text can sit inside that already take focus, so the text adds no tab stop of its own.
// Not any `[tabindex]`: a focusable scroll region full of chips would show every chip's tooltip at once.
export const FOCUSABLE_WRAPPER =
  'a[href], button, summary, pds-button, pds-link, pds-tab, pds-dropdown-menu-item, [role="option"], [role="treeitem"]';

/**
 * Places a tooltip for an option beside its list, level with the option, so it never covers the
 * other options: beside the listbox for an option, and beside the group or tree that holds it for
 * a row in a tree, such as a flyout's. Anything else keeps the default placement.
 */
export function besideListbox(wrapper: HTMLElement | null): Pick<TruncationTooltipOptions, 'placement' | 'reference'> {
  const option = wrapper?.matches('[role="option"], [role="treeitem"]') ? wrapper : null;
  const listbox = option?.matches('[role="option"]')
    ? option.closest('[role="listbox"]')
    : option?.parentElement?.closest('[role="group"], [role="tree"]');
  if (!option || !listbox) return {};

  return {
    placement: 'right',
    reference: {
      getBoundingClientRect: () => {
        const { top, bottom, height } = option.getBoundingClientRect();
        const { left, right, width } = listbox.getBoundingClientRect();
        return { x: left, y: top, top, left, bottom, right, width, height };
      },
    },
  };
}

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;
const DOCUMENT_FRAGMENT_NODE = 11;

const isInShadowRoot = (node: Node): boolean => {
  const root = node.getRootNode();
  return root.nodeType === DOCUMENT_FRAGMENT_NODE && Boolean((root as ShadowRoot).host);
};

/**
 * The text `el` actually shows, with every `<slot>` it holds replaced by the
 * nodes it shows.
 *
 * `textContent` counts a slot as empty, so a component that renders a clipped
 * text around a slot of its own — `pds-alert` renders `<pds-text truncate><slot/></pds-text>` —
 * would leave the tooltip with nothing to show and so no tooltip at all, even
 * though the text is clipped and holds a tab stop.
 *
 * Text nodes only, as `textContent` counts too: Stencil leaves comment nodes
 * among slotted content to mark where it was relocated from, and their data is
 * not text anyone reads.
 */
export function flattenedText(el: Element): string {
  let text = '';

  const add = (node: Node) => {
    const slot = node as HTMLSlotElement;
    // Inside a shadow root `flatten` gives exactly what renders, fallback included, even when that's nothing.
    // Outside one it returns nothing though the slot still renders its children, so they're read as any element's.
    if (node.nodeName === 'SLOT' && typeof slot.assignedNodes === 'function' && isInShadowRoot(slot)) {
      slot.assignedNodes({ flatten: true }).forEach(add);
    } else if (node.nodeType === ELEMENT_NODE) {
      text += flattenedText(node as Element);
    } else if (node.nodeType === TEXT_NODE) {
      text += node.textContent ?? '';
    }
  };

  el.childNodes.forEach(add);

  return text;
}

/** CSS class prefix used for truncation tooltip portal elements */
const TOOLTIP_CLASS = 'pds-truncation-tooltip';

// Some browsers fire mouseenter on whatever a removed tooltip uncovers, though the pointer hasn't moved.
// After Escape, that isn't a hover until the pointer moves.
let hoverHeldByEscape = false;

function holdHoverUntilPointerMoves(): void {
  hoverHeldByEscape = true;
  window.addEventListener('mousemove', releaseHover, true);
}

function releaseHover(): void {
  hoverHeldByEscape = false;
  window.removeEventListener('mousemove', releaseHover, true);
}

/**
 * Closes whichever truncation tooltip is open. One shows at a time, so clipped text nested in a
 * clipped control, such as a badge chip in a combobox option, never stacks two tooltips.
 */
let closeOpenTooltip: (() => void) | null = null;

/**
 * Injects the truncation tooltip styles into the document head.
 * Uses the same design tokens as pds-tooltip for visual consistency.
 * Only injects once — checks the DOM to avoid duplicates.
 *
 * Z-Index Strategy:
 * Uses --pine-z-index-nuclear (9999) to ensure tooltips appear above all other UI elements.
 * This is necessary because tooltips are portaled to document.body, or into the modal dialog or
 * open popover around the host (the top layer, which no z-index reaches from the body), and must overlay:
 * - Modal dialogs
 * - Dropdown menus
 * - Other floating UI elements
 * If you encounter z-index conflicts, ensure your overlays use Pine's z-index tokens
 * or adjust --pine-z-index-nuclear in your theme.
 */
function injectStyles(): void {
  if (document.querySelector('[data-pds-truncation-tooltip]')) return;

  const style = document.createElement('style');
  style.setAttribute('data-pds-truncation-tooltip', '');
  style.textContent = `
    .${TOOLTIP_CLASS} {
      position: fixed;
      z-index: var(--pine-z-index-nuclear, 9999);
    }
    .${TOOLTIP_CLASS}__content {
      background-color: var(--pine-color-primary, #1a1a2e);
      border-radius: calc(var(--pine-dimension-xs, 4px) * 1.25);
      box-shadow: var(--pine-box-shadow, 0 2px 8px rgba(0,0,0,0.15));
      color: var(--pine-color-text-primary, #fff);
      cursor: text;
      font-family: var(--pine-font-family-body, sans-serif);
      font-size: var(--pine-font-size-body-sm, 0.875rem);
      letter-spacing: var(--pine-letter-spacing, normal);
      line-height: var(--pine-line-height-body, 1.5);
      max-width: 320px;
      opacity: 0;
      padding: var(--pine-dimension-xs, 4px) calc(var(--pine-dimension-md, 12px) / 2);
      transition: opacity 0.15s ease-in-out, visibility 0.15s ease-in-out;
      user-select: text;
      visibility: hidden;
      width: max-content;
      word-break: break-word;
    }
    .${TOOLTIP_CLASS}--visible .${TOOLTIP_CLASS}__content {
      opacity: 1;
      visibility: visible;
    }
    :is(dialog, [popover]) > .${TOOLTIP_CLASS} {
      font-style: normal;
      font-weight: normal;
      text-align: start;
      text-indent: 0;
      text-transform: none;
      white-space: normal;
      word-spacing: normal;
    }
  `;
  document.head.appendChild(style);
}

/**
 * Checks if an element's content is overflowing horizontally (i.e. text is truncated).
 */
function isOverflowing(el: HTMLElement): boolean {
  return el.scrollWidth > el.clientWidth;
}

/**
 * Engines without `:focus-visible` throw on the selector, so there every
 * focus counts as visible rather than none.
 */
function isFocusVisible(el: Element): boolean {
  try {
    return el.matches(':focus-visible');
  } catch {
    return true;
  }
}

/**
 * Sets up automatic tooltip behavior for a truncated element: `createTruncationTooltip` for a
 * caller that only needs to tear it down.
 *
 * @returns A cleanup function that removes all listeners, observers, and DOM elements.
 */
export function setupTruncationTooltip(options: TruncationTooltipOptions): () => void {
  return createTruncationTooltip(options).destroy;
}

export interface TruncationTooltipControl {
  /**
   * Shows the tooltip while the text is clipped, and keeps it open until `hide`,
   * as keyboard focus does. For a place the keyboard reaches without moving
   * focus, such as an option tracked with `aria-activedescendant`.
   */
  show(): void;
  /** Undoes `show`. A pointer still over the host, or focus still in it, keeps the tooltip open. */
  hide(): void;
  /** Removes all listeners, observers, and DOM elements. */
  destroy(): void;
}

/**
 * Sets up automatic tooltip behavior for a truncated element.
 *
 * When the element's text overflows, hovering the host element or giving it
 * keyboard focus will display a tooltip showing the full text content. The
 * tooltip is rendered as a portal on document.body, or in the modal dialog or open popover around
 * the host, and positioned with Floating UI. Opening one closes any other truncation tooltip.
 *
 * Also owns the element's `tabindex` while it is clipped — see syncTabIndex.
 *
 * @returns `show` and `hide`, for a place the keyboard reaches without moving focus, and `destroy`,
 * which removes all listeners, observers, and DOM elements.
 */
export function createTruncationTooltip(options: TruncationTooltipOptions): TruncationTooltipControl {
  const { hostEl, contentEl, getTooltipText = () => flattenedText(contentEl), placement = 'top', reference = hostEl, manageTabIndex = true, focusEl = hostEl, showOnFocus = true, isClipped = () => isOverflowing(contentEl) } = options;

  injectStyles();

  let portalEl: HTMLElement | null = null;
  let stopWatchingPortalHost: (() => void) | null = null;
  let isHovering = false;
  let isHoveringPortal = false;
  let isFocused = false;
  let dismissed = false;
  let isShownByCaller = false;
  let hideTimeout: ReturnType<typeof setTimeout> | null = null;
  let resizeObserver: ResizeObserver | null = null;
  let resizeDebounce: ReturnType<typeof setTimeout> | null = null;
  let ownsTabIndex = false;
  let disposed = false;

  /**
   * The tab stop exists only to give the tooltip a focusable anchor, so it
   * belongs on the element while the text is actually clipped and not a moment
   * longer. Deriving it from the caller's prop instead leaves a dead stop on
   * every element that opted into truncation but happens to fit — in a row of
   * chips that doubles the tab stops, half of them landing on a span with no
   * role, no name of its own, and nothing to reveal.
   *
   * Ownership is tracked rather than inferred from the value: if the consumer
   * already put a tabindex on the element (a roving -1, say), that is theirs
   * and we never touch it.
   */
  function syncTabIndex(): void {
    if (!manageTabIndex) return;
    if (isOverflowing(contentEl)) {
      if (!ownsTabIndex && contentEl.hasAttribute('tabindex')) return;
      ownsTabIndex = true;
      contentEl.setAttribute('tabindex', '0');
    } else if (ownsTabIndex) {
      ownsTabIndex = false;
      contentEl.removeAttribute('tabindex');
    }
  }

  // Use ResizeObserver to re-evaluate overflow when the element resizes
  // Debounced to prevent performance issues during rapid window resizing
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      if (resizeDebounce) {
        clearTimeout(resizeDebounce);
      }
      resizeDebounce = setTimeout(() => {
        resizeDebounce = null;
        syncTabIndex();
        // If tooltip is showing but text no longer overflows, hide it
        if (portalEl && portalEl.isConnected && !isClipped()) {
          hideTooltip();
        }
      }, 100);
    });
    resizeObserver.observe(contentEl);
  }

  // Measure now so the common case is right on the first paint, rather than
  // waiting out the observer's debounce.
  syncTabIndex();

  // A web font swapping in changes scrollWidth without changing the clipped
  // box's size, so ResizeObserver never fires for it — the element would keep
  // whatever the fallback font measured. Re-measure once the fonts settle.
  if (typeof document !== 'undefined' && document.fonts !== undefined) {
    document.fonts.ready.then(() => {
      if (!disposed) syncTabIndex();
    });
  }

  function createPortal(): void {
    if (portalEl) return;

    const text = getTooltipText();
    if (!text || text.trim() === '') return;

    portalEl = document.createElement('div');
    portalEl.className = TOOLTIP_CLASS;
    portalEl.setAttribute('role', 'tooltip');
    portalEl.setAttribute('aria-hidden', 'false');

    const contentDiv = document.createElement('div');
    contentDiv.className = `${TOOLTIP_CLASS}__content`;
    contentDiv.textContent = text.trim();

    portalEl.appendChild(contentDiv);
    if (closeOpenTooltip !== null && closeOpenTooltip !== closeForAnother) closeOpenTooltip();
    closeOpenTooltip = closeForAnother;
    const portalHost = findPortalTarget(hostEl, isTopLayerInDocument);
    portalHost.appendChild(portalEl);
    // Closing that host moves no pointer, so a tooltip opened by touch would outlive it unseen.
    if (portalHost !== document.body) stopWatchingPortalHost = onTopLayerClose(portalHost, closeWithPortalHost);

    // Allow the user to hover into the tooltip to select/copy text
    portalEl.addEventListener('mouseenter', handlePortalMouseEnter);
    portalEl.addEventListener('mouseleave', handlePortalMouseLeave);

    window.addEventListener('keydown', dismissOnEscape, true);

    positionTooltip().then(() => {
      if (portalEl) {
        portalEl.classList.add(`${TOOLTIP_CLASS}--visible`);
      }
    });
  }

  async function positionTooltip(): Promise<void> {
    if (!portalEl) return;

    try {
      const { x, y } = await computePosition(reference, portalEl, {
        placement,
        strategy: 'fixed',
        middleware: [offset(4), flip(), shift({ padding: 5 })],
      });

      Object.assign(portalEl.style, {
        left: `${x}px`,
        top: `${y}px`,
      });
    } catch {
      // Fallback: position above the element with bounds checking
      if (portalEl) {
        const rect = reference.getBoundingClientRect();
        const portalRect = portalEl.getBoundingClientRect();
        const padding = 5;

        // Ensure tooltip stays within viewport bounds
        const left = Math.max(padding, Math.min(rect.left, window.innerWidth - portalRect.width - padding));
        const top = Math.max(padding, rect.top - portalRect.height - 8);

        portalEl.style.left = `${left}px`;
        portalEl.style.top = `${top}px`;
      }
    }
  }

  function removePortal(): void {
    isHoveringPortal = false;
    if (closeOpenTooltip === closeForAnother) closeOpenTooltip = null;
    if (stopWatchingPortalHost !== null) {
      stopWatchingPortalHost();
      stopWatchingPortalHost = null;
    }
    if (portalEl) {
      window.removeEventListener('keydown', dismissOnEscape, true);
      portalEl.removeEventListener('mouseenter', handlePortalMouseEnter);
      portalEl.removeEventListener('mouseleave', handlePortalMouseLeave);
      portalEl.classList.remove(`${TOOLTIP_CLASS}--visible`);
      // Check if portal is still in the DOM before removing
      if (portalEl.parentNode && portalEl.isConnected) {
        try {
          portalEl.parentNode.removeChild(portalEl);
        } catch (e) {
          // Portal was already removed, ignore error
        }
      }
      portalEl = null;
    }
  }

  function cancelHideTimeout(): void {
    if (hideTimeout !== null) {
      clearTimeout(hideTimeout);
      hideTimeout = null;
    }
  }

  function showTooltip(): void {
    cancelHideTimeout();
    if (dismissed || !isClipped()) return;
    createPortal();
  }

  function hideTooltip(): void {
    if (isHovering || isHoveringPortal || isFocused || isShownByCaller) return;
    removePortal();
  }

  // Another tooltip opened. Hover and focus stay as they are, so the next event here opens this one again.
  function closeForAnother(): void {
    isShownByCaller = false;
    cancelHideTimeout();
    removePortal();
  }

  // Hover and focus can't outlast a host that's no longer shown, so none of them keeps it open.
  function closeWithPortalHost(): void {
    isHovering = false;
    isFocused = false;
    isShownByCaller = false;
    cancelHideTimeout();
    removePortal();
  }

  // Taken in the window's capture phase, before any overlay around the host hears it, so that overlay closes on the
  // next Escape. The tooltip stays hidden until the pointer or focus leaves and comes back, or a caller's `show`.
  function dismissOnEscape(event: KeyboardEvent): void {
    if (event.key !== 'Escape') return;
    event.preventDefault();
    dismissed = true;
    holdHoverUntilPointerMoves();
    removePortal();
  }

  /**
   * Schedules tooltip removal after a short delay.
   *
   * The 100ms delay serves two purposes:
   * 1. Gives users time to move their cursor from the truncated text to the tooltip portal
   *    without it closing, enabling text selection/copying from the tooltip
   * 2. Prevents flickering when the user briefly moves the cursor during normal interaction
   */
  function scheduleHide(): void {
    cancelHideTimeout();
    hideTimeout = setTimeout(() => {
      hideTimeout = null;
      hideTooltip();
    }, 100);
  }

  function handleMouseEnter(): void {
    isHovering = true;
    if (hoverHeldByEscape) {
      hostEl.addEventListener('mousemove', showOnHover);
      return;
    }
    showOnHover();
  }

  function showOnHover(): void {
    hostEl.removeEventListener('mousemove', showOnHover);
    dismissed = false;
    showTooltip();
  }

  // Over the text again after another tooltip closed this one, with no new mouseenter: the host is
  // still hovered, as when the pointer moves from a cut badge back to the cut label beside it.
  // Not showOnHover: that's a fresh hover, and would undo an Escape the pointer hasn't left since.
  function handleMouseOver(event: MouseEvent): void {
    if (portalEl || !isHovering || hoverHeldByEscape) return;
    if (event.composedPath().includes(contentEl)) showTooltip();
  }

  function handleMouseLeave(): void {
    isHovering = false;
    hostEl.removeEventListener('mousemove', showOnHover);
    scheduleHide();
  }

  function handlePortalMouseEnter(): void {
    isHoveringPortal = true;
    cancelHideTimeout();
  }

  function handlePortalMouseLeave(): void {
    isHoveringPortal = false;
    scheduleHide();
  }

  // A second tab stop inside focusEl, such as another clipped text, bubbles its focus here too. Its event.target is
  // retargeted to the stop's outermost element in focusEl's tree, which sits beside hostEl rather than around or in it.
  function isFocusForHost(target: Node): boolean {
    return focusEl === hostEl || target === focusEl || target.contains(hostEl) || hostEl.contains(target);
  }

  // Keyboard focus only: focus from a click would pin the tooltip open after the pointer leaves.
  // Events from inside a shadow root arrive retargeted to its host, so test the innermost target.
  function showForVisibleFocus(event: Event): void {
    if (!isFocusVisible(event.composedPath()[0] as Element)) return;
    if (!isFocusForHost(event.target as Node)) return;
    isFocused = true;
    showTooltip();
  }

  function handleFocusIn(event: FocusEvent): void {
    dismissed = false;
    showForVisibleFocus(event);
  }

  // A key press after a click makes focus visible in place, with no new focusin. keyup, not
  // keydown, so Tab's focus move lands first; Escape asks to dismiss, never to reveal.
  // Also while focused with the tooltip closed, as after another tooltip closed it: a key brings it back.
  function handleKeyUp(event: KeyboardEvent): void {
    if ((isFocused && portalEl) || event.key === 'Escape') return;
    showForVisibleFocus(event);
  }

  function handleFocusOut(): void {
    isFocused = false;
    scheduleHide();
  }

  hostEl.addEventListener('mouseenter', handleMouseEnter);
  hostEl.addEventListener('mouseleave', handleMouseLeave);
  hostEl.addEventListener('mouseover', handleMouseOver);
  if (showOnFocus) {
    focusEl.addEventListener('focusin', handleFocusIn);
    focusEl.addEventListener('focusout', handleFocusOut);
    focusEl.addEventListener('keyup', handleKeyUp);
  }

  // A new reveal, as a fresh focus is: it undoes an Escape that dismissed this tooltip before.
  const show = (): void => {
    if (disposed) return;
    isShownByCaller = true;
    dismissed = false;
    // Already open, from hover: the host may have moved since, so anchor it again.
    if (portalEl) void positionTooltip();
    else showTooltip();
  };

  // At once, not after scheduleHide's delay: the caller is moving the tooltip somewhere else.
  const hide = (): void => {
    if (!isShownByCaller) return;
    isShownByCaller = false;
    cancelHideTimeout();
    hideTooltip();
  };

  const destroy = (): void => {
    disposed = true;
    isShownByCaller = false;
    cancelHideTimeout();
    if (resizeDebounce) {
      clearTimeout(resizeDebounce);
      resizeDebounce = null;
    }
    if (resizeObserver) {
      resizeObserver.disconnect();
    }
    // Hand the element back as we found it — truncation may simply have been
    // turned off, in which case the element outlives this teardown.
    if (ownsTabIndex) {
      ownsTabIndex = false;
      contentEl.removeAttribute('tabindex');
    }
    hostEl.removeEventListener('mouseenter', handleMouseEnter);
    hostEl.removeEventListener('mouseleave', handleMouseLeave);
    hostEl.removeEventListener('mouseover', handleMouseOver);
    hostEl.removeEventListener('mousemove', showOnHover);
    focusEl.removeEventListener('focusin', handleFocusIn);
    focusEl.removeEventListener('focusout', handleFocusOut);
    focusEl.removeEventListener('keyup', handleKeyUp);
    removePortal();
  };

  return { show, hide, destroy };
}

export interface TruncationTooltipBinding {
  /**
   * Binds a tooltip to each of `els` that has none yet, and removes the rest.
   * Missing elements are skipped. Call it after every render.
   */
  sync(els: ArrayLike<HTMLElement | null | undefined>): void;
  /** Removes every tooltip it bound. */
  destroy(): void;
}

/**
 * Keeps tooltips bound to the elements a component's render clips, for a component
 * that re-renders while those elements stay in place.
 *
 * Each tooltip holds listeners and an observer on its element, so it is rebound
 * only when a different set of elements renders: rebinding on every render would
 * tear down a tooltip the pointer is still inside, and a component can render
 * again on every keystroke or when it opens its popover.
 *
 * Call `sync` from `componentDidRender`, and from `connectedCallback` too, since
 * moving an element reconnects it without rendering it again. Call `destroy` from
 * `disconnectedCallback`.
 *
 * @param getOptions - The options for one element, read when it is bound.
 */
export function bindTruncationTooltips(
  getOptions: (el: HTMLElement) => TruncationTooltipOptions,
): TruncationTooltipBinding {
  let bound: HTMLElement[] = [];
  let cleanups: (() => void)[] = [];

  const destroy = () => {
    cleanups.forEach((cleanup) => cleanup());
    cleanups = [];
    bound = [];
  };

  const sync = (els: ArrayLike<HTMLElement | null | undefined>) => {
    const next = Array.from(els).filter((el): el is HTMLElement => el != null);
    if (next.length === bound.length && next.every((el, index) => el === bound[index])) return;

    destroy();
    bound = next;
    cleanups = next.map((el) => setupTruncationTooltip(getOptions(el)));
  };

  return { sync, destroy };
}
