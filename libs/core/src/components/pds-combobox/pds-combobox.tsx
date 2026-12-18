import { Component, Element, Event, EventEmitter, h, Host, Prop, State, Watch, Method } from '@stencil/core';
import type { BasePdsProps } from '@utils/interfaces';
import { assignDescription, emitNativeChange, isSpecTest, messageId } from '../../utils/form';
import type { ChipSentimentType } from '@utils/types';
import { autoUpdate, computePosition, flip, offset, shift } from '@floating-ui/dom';
import { cancelDebouncedEvent, debounceEvent, flushDebouncedEvent } from '@utils/utils';
import { closest } from '@utils/closest';
import { besideListbox, bindTruncationTooltips, createTruncationTooltip, flattenedText, type TruncationTooltipControl } from '../../utils/truncation-tooltip';
import DOMPurify from 'dompurify';
import { downSmall } from '@pine-ds/icons/icons';
import {
  FlyoutController,
  buildPanelEntries,
  findGroup,
  groupBadgeOf,
  groupIconOf,
  groupLabelOf,
  isGroupDisabled,
  isOptionDisabled,
  optionBadgeOf,
  optionIconOf,
  panelColumn,
  parentOptgroupOf,
} from './grouped-options-panel';
import type { OptionBadge, PanelEntry, PanelGroup, PanelItem } from './grouped-options-panel';
import type {
  ComboboxOption,
  ComboboxChangeEventDetail,
  ComboboxSearchEventDetail,
  ComboboxLoadOptionsEventDetail,
  AsyncResponse,
} from './combobox-interface';

/** How long the keyboard's tooltip waits for the list to settle after the highlight moves or the list scrolls. */
const KEYBOARD_TOOLTIP_DELAY = 150;

const DEFAULT_REQUIRED_MESSAGE = 'Please select an option.';

/**
 * An option's tooltip text: its label, and its badge's after a comma when the badge is cut too, as
 * the option's accessible name reads, so the keyboard's one tooltip reveals both.
 */
function optionTooltipText(row: HTMLElement, text: HTMLElement): string {
  const label = flattenedText(text).trim();
  const badge = cutBadgeOf(row);
  return badge === null ? label : `${label}, ${badge.textContent?.trim() ?? ''}`;
}

/** The option's badge chip when its label is cut, or null. */
function cutBadgeOf(row: HTMLElement): HTMLElement | null {
  const badge = row.querySelector<HTMLElement>('.pds-combobox__option-badge');
  const badgeText = badge?.shadowRoot?.querySelector<HTMLElement>('.pds-chip__label-text');
  return badge && badgeText && badgeText.scrollWidth > badgeText.clientWidth ? badge : null;
}

/**
 * `smooth`, unless the reader asks for reduced motion: then a highlight that moves out of view jumps
 * there, rather than animating the list through the rows between.
 */
function scrollBehavior(smooth: boolean): ScrollBehavior {
  if (!smooth) return 'auto';
  return window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches === true ? 'auto' : 'smooth';
}

/**
 * Whether `el` shows at least partly inside the nearest ancestor that scrolls it. A positioned layer,
 * such as a flyout beside the list, ends the search: the list behind it doesn't clip it.
 */
function isInScrollView(el: HTMLElement): boolean {
  // Hidden, as a flyout whose row left the list is, it has nothing to anchor to.
  if (getComputedStyle(el).visibility === 'hidden') return false;
  for (let parent = el.parentElement; parent !== null; parent = parent.parentElement) {
    const style = getComputedStyle(parent);
    if (style.overflowY === 'auto' || style.overflowY === 'scroll') {
      const box = el.getBoundingClientRect();
      const view = parent.getBoundingClientRect();
      return box.bottom > view.top && box.top < view.bottom;
    }
    if (style.position === 'absolute' || style.position === 'fixed') return true;
  }
  return true;
}

/**
 * @slot (default) - The options: `<option>` and `<optgroup>` elements, and `<pds-text>` group headings. Other elements are ignored, and so are all of them while `options` or `async-url` is set, except that with `async-url` the `<option>` whose value is `value` names it until a fetch returns it.
 * @slot trigger-content - Custom content for the button trigger when customTriggerContent is true
 * @slot empty - Custom empty state message when no options match
 * @slot loading - Custom loading indicator, shown while options load and the list has none to show yet, or above the listed options when there's no search field
 * @part button-trigger - Exposes the button trigger for styling. Appears only when `trigger` is `button`.
 * @part chip-trigger - Exposes the chip trigger for styling. Appears only when `trigger` is `chip`.
 * @part combobox - Exposes the outer container around the label, trigger and messages for styling.
 * @part input - Exposes the native `input` element for styling. Appears only when `trigger` is `input`, the default.
 */
@Component({
  tag: 'pds-combobox',
  styleUrl: 'pds-combobox.scss',
  shadow: true,
  formAssociated: true,
})
export class PdsCombobox implements BasePdsProps {
  /** Reference to the host element */
  @Element() el!: HTMLPdsComboboxElement;

  /**
   * A unique identifier used for the underlying component `id` attribute.
   */
  @Prop() componentId!: string;

  /**
   * The name of the form control. Submitted with the form as part of a name/value pair.
   */
  @Prop({ reflect: true }) name?: string;

  /**
   * Enable custom layout content for options. Options with data-layout attribute will render their HTML content.
   * That HTML is copied, so only attributes carry over: a value set only as a property is lost.
   * ⚠️ Security Warning: Only use with trusted content. Basic XSS protection is applied, but avoid user-generated content.
   * @default false
   */
  @Prop() customOptionLayouts: boolean = false;

  /**
   * Enable custom layout content for the button trigger via the trigger-content slot.
   * When true, uses slot content for initial state but updates dynamically with selected option layout.
   * ⚠️ Security Warning: Only use with trusted content. Basic XSS protection is applied, but avoid user-generated content.
   * @default false
   */
  @Prop() customTriggerContent: boolean = false;

  /**
   * If true, the combobox is disabled.
   */
  @Prop() disabled: boolean = false;

  /**
   * Displays an error message below the combobox and marks the combobox as invalid, with or without `invalid`.
   */
  @Prop() errorMessage?: string;

  /**
   * Placement of the dropdown relative to the trigger.
   * @default 'bottom-start'
   */
  @Prop() dropdownPlacement: 'bottom-start' | 'bottom-end' | 'top-start' | 'top-end' = 'bottom-start';

  /**
   * Width of the dropdown, including its padding. Any valid CSS width value.
   * Without it, the dropdown is 252px wide, 244px with grouped options and 236px with a panel search.
   */
  @Prop() dropdownWidth?: string;

  /**
   * Where to mount the dropdown: `host` keeps it in the combobox, and `body` (“append to body”) mounts it in
   * the nearest `<dialog>` or on `document.body`. Use `body` inside a `pds-modal` or another `overflow: hidden`
   * container so the list isn't clipped. Page CSS can't reach a `body` dropdown, so style it with custom
   * properties on `pds-combobox`; it shows the default empty and loading content, not the slots.
   * @default 'host'
   */
  @Prop() dropdownMount: 'host' | 'body' = 'host';

  /**
   * Accessible prefix for the row that returns to the group list when `group-display` is
   * `drill-in`, read before the open group's label. Pass a translated string to localize it; defaults to English.
   * @defaultValue 'Back'
   */
  @Prop() drillInBackLabel = 'Back';

  /**
   * Text shown when no options match the search. Pass a translated string to localize it; defaults to English.
   * @defaultValue 'No options found'
   */
  @Prop() noOptionsFoundLabel = 'No options found';

  /**
   * Maximum width of a group's flyout when `group-display` is `flyout`. Any valid CSS width
   * value, including its padding.
   * @default '388px'
   */
  @Prop() flyoutMaxWidth: string = '388px';

  /**
   * Minimum width of a group's flyout when `group-display` is `flyout`. Any valid CSS width
   * value, including its padding. The flyout is as wide as its options, between this and
   * `flyout-max-width`.
   * @default '288px'
   */
  @Prop() flyoutMinWidth: string = '288px';

  /**
   * How option groups are shown: `inline` lists each group's label above its options, for a few groups;
   * `flyout` lists the groups and opens one beside the dropdown, for many groups. `drill-in` replaces the
   * list with a group's options, for narrow spaces such as a side panel, and `flyout` drills in when there's
   * no room beside the dropdown.
   * @default 'inline'
   */
  @Prop() groupDisplay: 'inline' | 'flyout' | 'drill-in' = 'inline';

  /**
   * Displays a message or hint below the combobox. It's hidden while `error-message` is set.
   */
  @Prop() helperMessage?: string;

  /**
   * Visually hides the label text for instances where only the combobox should be displayed.
   * The visible `<label>` is omitted (same pattern as `pds-select`) so label spacing does not reserve layout;
   * the trigger uses `aria-label` so the name stays available to assistive technology.
   */
  @Prop() hideLabel: boolean = false;

  /**
   * Determines whether or not the combobox is invalid.
   */
  @Prop() invalid?: boolean;

  /**
   * Text to be displayed as the combobox label.
   */
  @Prop() label?: string;

  /**
   * Maximum height of the dropdown. Can be any valid CSS height value (e.g., '200px', '10rem').
   * When content exceeds this height, the dropdown will scroll.
   */
  @Prop() maxHeight?: string;

  /**
   * Determines the combobox mode: 'filter' (filter options as you type) or 'select-only' (show all options; the
   * `panel-search` field still filters them). With `async-url`, the endpoint filters the options in either mode.
   * In filter mode, reopening the menu while the input still shows the label of the selected option temporarily lists
   * all options until you type (so you can switch to a different choice without clearing the field first).
   * @default 'filter'
   */
  @Prop() mode: 'filter' | 'select-only' = 'filter';

  /**
   * Shows a search field at the top of the dropdown for the `button` and `chip` triggers, which
   * can't be typed into. Search filters the options the same way typing in the `input` trigger
   * does; in a grouped display it also matches group labels. With `async-url`, the endpoint does the matching.
   * @default false
   */
  @Prop() panelSearch: boolean = false;

  /**
   * Placeholder text for the input field.
   */
  @Prop() placeholder?: string;

  /**
   * If true, the combobox is required.
   */
  @Prop() required: boolean = false;

  /**
   * The validation message the form reports when the combobox is `required` and nothing is selected. Pass a translated string to localize it; defaults to English. An empty or whitespace-only value falls back to the default.
   * @defaultValue 'Please select an option.'
   */
  @Prop() requiredMessage = 'Please select an option.';

  /**
   * Accessible label for the search input inside the dropdown panel (`panel-search`). Pass a translated string to localize it; defaults to English.
   * @defaultValue 'Search options'
   */
  @Prop() searchOptionsLabel = 'Search options';

  /**
   * Placeholder text for the search input inside the dropdown panel (`panel-search`). Pass a translated string to localize it; defaults to English.
   * @defaultValue 'Find...'
   */
  @Prop() searchPlaceholder = 'Find...';

  /**
   * Determines the combobox trigger: 'input' (editable input), 'button' (button-like, non-editable), or 'chip' (chip-like, non-editable).
   * @default 'input'
   */
  @Prop() trigger: 'input' | 'button' | 'chip' = 'input';

  /**
   * Width of the trigger (button or input). Any valid CSS width value.
   * Changing it after load from one length or percentage to another eases to the new width, unless reduced motion is on.
   * @default 'fit-content'
   */
  @Prop() triggerWidth: string = 'fit-content';

  /**
   * The visual variant for the button trigger. Matches Pine button variants.
   * @default 'secondary'
   */
  @Prop() triggerVariant: 'secondary' | 'primary' | 'accent' | 'destructive' = 'secondary';

  /**
   * The shape of the button trigger. Use 'input' to render the trigger with input-like styling
   * (subtle border radius, input height) for use in form or filter rows alongside PdsSelect and PdsMultiselect.
   * @default 'pill'
   */
  @Prop() triggerShape: 'pill' | 'input' = 'pill';

  /**
   * Determines whether the button trigger's label and the option labels should truncate and display with an ellipsis.
   * When a label overflows, a tooltip showing the full label will appear on hover, and from the keyboard: on the trigger when it takes focus, on a text option when the arrow keys highlight it, and on a chip option when they move focus onto it.
   * Custom layouts and group rows aren't affected.
   * @defaultValue false
   */
  @Prop({ reflect: true }) truncate = false;

  /**
   * The sentiment for the chip trigger. Matches Pine chip sentiments.
   * Used only while the selected option has no `chip-*` attributes, which replace all four `chip-*` props.
   * @default 'neutral'
   */
  @Prop() chipSentiment: ChipSentimentType = 'neutral';


  /**
   * Whether the chip trigger should be displayed in a larger size.
   * Used only while the selected option has no `chip-*` attributes, which replace all four `chip-*` props.
   * @default false
   */
  @Prop() chipLarge: boolean = false;

  /**
   * The name of the icon to display in the chip trigger.
   * Used only while the selected option has no `chip-*` attributes, which replace all four `chip-*` props.
   */
  @Prop() chipIcon?: string;

  /**
   * Whether a dot should be displayed on the chip trigger.
   * Used only while the selected option has no `chip-*` attributes, which replace all four `chip-*` props.
   * @default false
   */
  @Prop() chipDot: boolean = false;

  /**
   * The `value` of the selected option.
   */
  @Prop({ mutable: true }) value: string = '';

  /**
   * URL endpoint for async data fetching. The options it returns for a search are listed as it sends them, without
   * being filtered by their text again, so the endpoint can match a search on more than an option's text, such as
   * its id.
   */
  @Prop() asyncUrl?: string;

  /**
   * HTTP method for async requests.
   */
  @Prop() asyncMethod: 'GET' | 'POST' = 'GET';

  /**
   * Debounce delay in milliseconds for search/fetch.
   */
  @Prop() debounce: number = 300;

  /**
   * Timeout in milliseconds for async fetch requests.
   */
  @Prop() fetchTimeout: number = 30000;

  /**
   * Whether the component is currently loading async options. While the list has no options to show, a loading
   * indicator fills it. With the `input` trigger or `panel-search`, options already listed stay in place and a small
   * indicator appears beside the search field; otherwise the indicator shows above them.
   */
  @Prop({ mutable: true }) loading: boolean = false;

  /**
   * The options to list, as an alternative to slotted `<option>` elements, such as results you load yourself.
   * Each is `{ id, text }`, with optional `group`, `groupIcon`, `groupBadge`, `icon`, `badge` and `disabled`.
   * While it's set, slotted options are ignored. It's a property only, so set it from JavaScript or a framework.
   */
  @Prop() options?: ComboboxOption[];

  /**
   * Function to format async results. Receives raw API response item.
   */
  @Prop() formatResult?: (item: unknown) => ComboboxOption;

  /**
   * Emitted when the user picks an option, even the one already selected, or when `clear()` empties it; `detail`
   * has the picked option's value and option as `value` and `item`, or an empty string and `null` after `clear()`.
   *
   * A native `change` event also fires from the component right after this one, except for `clear()` or a pick of
   * the option already selected, so a `change` listener on the component, its form or the document hears it as it
   * would a native `<select>`.
   *
   * This event will not emit when programmatically setting the `value` property.
   */
  @Event() pdsComboboxChange!: EventEmitter<ComboboxChangeEventDetail>;

  /**
   * Emitted when the search text changes, in the `input` trigger or in the `panel-search` field, once `debounce`
   * milliseconds (300 by default) have passed since the last change. `detail` has `query`, the text as typed. With `panel-search`, it's also emitted with an empty `query` when the dropdown closes with text in
   * the search field, which is cleared. A form reset also emits it with an empty `query` when the last search had text.
   * Use it to load `options` yourself; with `async-url`, the combobox fetches on its own.
   */
  @Event() pdsComboboxSearch!: EventEmitter<ComboboxSearchEventDetail>;

  /**
   * Emitted with `async-url` when the list is scrolled near its end, or the keyboard reaches the last loaded option,
   * and the response's `totalCount` says more options remain, as the combobox fetches the next page itself. `detail`
   * has `query`, the search the loaded options came from, and `page`, the page being fetched. It's emitted once per
   * page while that page loads, not again for a page that just failed until a new search loads, and never without
   * `async-url`.
   */
  @Event() pdsComboboxLoadOptions!: EventEmitter<ComboboxLoadOptionsEventDetail>;

  /**
   * Internal state for the display text shown in the input/trigger
   */
  @State() displayText: string = '';

  /**
   * Internal state for filtered options and group labels
   */
  @State() filteredItems: (HTMLOptionElement | HTMLOptGroupElement | HTMLPdsTextElement)[] = [];

  /**
   * Internal state for the currently highlighted option index
   */
  @State() highlightedIndex: number = -1;

  /**
   * Internal state for dropdown open/close
   */
  @State() isOpen: boolean = false;

  /**
   * The optgroup whose flyout is open, when `groupDisplay` is `flyout`.
   */
  @State() openGroup: HTMLOptGroupElement | null = null;

  /**
   * Which way drill-in just moved, so the list slides that way: `in` to a group, `out` back to the
   * groups. Cleared once the slide ends, so later renders don't animate.
   */
  @State() drillDirection: 'in' | 'out' | null = null;

  /**
   * The group row highlighted in the grouped panel. It counts only while no option is
   * highlighted (`highlightedIndex` is -1); see `highlightedGroupRow`.
   */
  @State() highlightedGroup: HTMLOptGroupElement | null = null;

  /** The keys, not the pointer, moved the highlight last; the focus ring shows only then. */
  @State() keyboardNavigating: boolean = false;

  /**
   * A drill-in group row the first arrow showed rather than moved past. `aria-activedescendant`
   * already pointed at it, so the status region says it instead.
   */
  @State() revealedGroupLabel: string | null = null;

  /**
   * The pointer in the panel can hover: a mouse or pen, not touch. Touch browsers keep a tapped row
   * hovered, so group rows shade on `:hover` only for a pointer that can hover. Checked on the
   * pointer itself rather than `(hover: hover)`, which a touch-first device with a trackpad fails.
   */
  @State() pointerCanHover: boolean = true;

  /**
   * What's typed in the dropdown's own search field (`panelSearch`).
   */
  @State() panelQuery: string = '';

  /**
   * `groupDisplay` is `flyout` but there's no room beside the dropdown, so groups drill in instead.
   */
  @State() flyoutFallback: boolean = false;

  /**
   * Internal state for the currently selected option
   */
  @State() selectedOption: HTMLOptionElement | null = null;

  /**
   * Internal state for the sanitized layout content of the selected option
   */
  @State() selectedOptionLayoutContent: string = '';

  /**
   * Internal state to track chip properties for automatic rendering
   */
  @State() selectedOptionChipProps: any = null;

  /**
   * Internal state for async options.
   */
  @State() internalOptions: ComboboxOption[] = [];

  /**
   * Internal state for current page (pagination).
   */
  @State() currentPage: number = 1;

  /**
   * Internal state for hasMore (pagination).
   */
  @State() hasMore: boolean = false;

  private inputEl?: HTMLInputElement;
  private optionEls: HTMLOptionElement[] = [];
  private allItems: (HTMLOptionElement | HTMLOptGroupElement | HTMLPdsTextElement)[] = [];
  private triggerEl?: HTMLElement;
  private listboxEl?: HTMLElement;
  private portalEl: HTMLElement | null = null;
  /** The portal's shadow root, which holds the dropdown and a copy of the combobox's styles. */
  private portalRoot: ShadowRoot | null = null;
  private cleanupPositionAutoUpdate?: () => void;
  private bodyPortalAutoUpdateActive = false;
  private triggerVisibility?: IntersectionObserver;
  /** Deferred so portal teardown runs after Stencil reconciles `isOpen === false`. */
  private deferredPortalTeardownId?: ReturnType<typeof setTimeout>;
  private internals?: ElementInternals;
  private validityAnchorEl?: HTMLElement;
  private isUpdatingFromSelection: boolean = false;
  private abortController?: AbortController;
  // The page the current `async-url` request loads: a first page refreshes the listed options, a later one adds to them.
  // State, so a search that replaces a next-page request while still loading moves the cue to the search.
  @State() private fetchingPage?: number;
  private fetchDebounceTimer?: number;
  private fetchTimeoutTimer?: number;
  private observer?: MutationObserver;
  private originalSearchEmitter?: EventEmitter<ComboboxSearchEventDetail>;
  private flyout = new FlyoutController<HTMLOptGroupElement>(
    () => this.openGroup,
    group => {
      this.openGroup = group;
    },
  );
  /** The groups in the flyout panel's last render, so a row's index finds its optgroup. */
  private renderedGroups: PanelGroup[] = [];

  /**
   * Where each ungrouped option and optgroup built from the `options` prop came in the data, so
   * the flyout and drill-in panels draw them in that order. Slotted markup is already in order.
   */
  private panelPositions = new WeakMap<Element, number>();
  /** Each option's source entry, keyed by element because options can share an id. */
  private optionItems = new WeakMap<HTMLOptionElement, ComboboxOption>();
  private namedBySlot = new WeakMap<HTMLOptionElement, string>();
  private panelSearchEl?: HTMLInputElement;
  /** With panel search, the options' list, which takes focus while a group is drilled into. */
  private panelTreeEl?: HTMLElement;
  /** What panel search last focused this open: the search field, or the list while drilled in. */
  private panelFocusEl?: HTMLElement;
  /** Room for a flyout was checked for this open. */
  private flyoutRoomChecked = false;
  /** The highlighted option sits in a list or flyout that hasn't rendered yet; focus it after the next render. */
  private pendingOptionFocus = false;
  /**
   * Set on opening on a selection: the list brings it into view at once rather than animating
   * through the rows, without moving focus onto it. Used once: cleared after the first scroll, so
   * later highlight moves glide to the nearest edge; when an opening focuses the option (the button
   * and chip triggers' opening keys, in a list whose options take focus); and on closing.
   */
  private openingOnSelection = false;
  /** Set while the scroll that centered the selection on opening is still to arrive; it has asked for its page. */
  private skipScrollPage = false;
  /** Group rows' DOM ids, stable across renders so `aria-activedescendant` can point at a row. */
  private groupIds = new WeakMap<HTMLOptGroupElement, string>();
  private groupIdCount = 0;

  /**
   * A tooltip for each clipped option's text, by its text element. The pointer opens one by hovering
   * its row; the keyboard, which keeps focus on the trigger and moves `aria-activedescendant`
   * instead, opens the highlighted option's through `show`.
   */
  private optionTooltips = new Map<HTMLElement, TruncationTooltipControl>();
  /** The option tooltip the keyboard's highlight opened. */
  private keyboardTooltip?: TruncationTooltipControl;
  private keyboardTooltipTimer?: ReturnType<typeof setTimeout>;
  /** The button trigger's clipped label, revealed on hover and keyboard focus while the list is closed. */
  private triggerTooltip = bindTruncationTooltips(el => ({
    hostEl: this.triggerEl ?? el,
    contentEl: el,
    // The trigger takes focus itself, so the label adds no tab stop of its own.
    manageTabIndex: false,
    focusEl: this.triggerEl ?? el,
  }));

  /**
   * In filter mode, after choosing an option the input still shows the label and would
   * otherwise filter the list to matching substrings only. While this flag is true,
   * the list shows every option until the user types (then normal filtering applies).
   */
  private expandFilterListWhileOpen = false;

  connectedCallback() {
    // Initialize ElementInternals for form association (only once per element instance)
    if (this.el.attachInternals && !this.internals) {
      this.internals = this.el.attachInternals();
    }
    // Moving the element reconnects it without rendering it again, after disconnectedCallback
    // removed its tooltips.
    this.syncTruncationTooltips();
    // Still open after a move, the list follows the trigger into its dialog, if any, and autoUpdate
    // starts again on the scroll containers around it now.
    if (this.isOpen && this.portalEl !== null) {
      this.ensureBodyPortal();
      this.stopBodyPortalAutoUpdate();
      this.startBodyPortalAutoUpdate();
    }
    // An option added inside an optgroup, or while out of the page, fires no slotchange, so
    // async-url names `value` from it here.
    if (typeof MutationObserver !== 'undefined') {
      this.observer ??= new MutationObserver(() => this.nameValueFromSlot());
      this.observer.observe(this.el, { childList: true, subtree: true });
    }
    this.nameValueFromSlot();
  }

  /**
   * Form Associated Custom Elements API: Called when the form is disabled
   */
  formDisabledCallback(disabled: boolean) {
    // Also fires when this element's own `disabled` attribute is merely present, even as the
    // literal string "false" (a consumer's or React's attribute serialization can write that) —
    // the platform treats any value as disabled, independent of fieldset state. A real disabled
    // fieldset ancestor confirms this is genuinely that, not this element's own attribute.
    if (disabled && !this.el.closest('fieldset[disabled]')) return;
    this.disabled = disabled;
  }

  // Emits no pdsComboboxChange, as a native control fires no change event on a form reset.
  formResetCallback() {
    const fetchesOptions = this.asyncUrl !== undefined && this.asyncUrl !== '';
    // A fetch started before the reset would load results for text the field no longer shows.
    if (fetchesOptions) this.clearAsyncFetchState();
    this.closeKeepingFocus();
    this.clearSelection();
    // Replaces a search still waiting on its debounce, and tells consumers who filter `options` from this
    // event that the field is empty again, as closing a panel search does.
    if (this.lastSearchQuery !== '') this.emitSearch('');
    if (fetchesOptions && this.lastFetchedQuery !== '') {
      // Dropped rather than kept until the reload lands, so if it fails the next open fetches again.
      this.internalOptions = [];
      this.hasMore = false;
      this.currentPage = 1;
      this.updateOptionsFromAsync();
      this.debouncedFetchAsyncOptions('', 1);
    }
  }

  componentWillLoad() {
    this.originalSearchEmitter = this.pdsComboboxSearch;
    this.updateOptions();
  }

  componentDidLoad() {
    this.setupDebounce();

    // Check for value-based preselection if no option is selected yet
    if (!this.selectedOption && this.value && this.optionEls.length > 0) {
      const matchingOption = this.optionEls.find(opt => opt.value === this.value);
      if (matchingOption) {
        this.setSelectedOption(matchingOption);
        // Update the display text to show the option's text content
        this.displayText = this.getOptionLabel(matchingOption);
        // Keep this.value as the actual option value
        // this.value remains unchanged (already matches matchingOption.value)
      }
    }

    // Initialize form value with current value
    this.updateFormValue(this.selectedOption?.value ?? this.value ?? '');
  }

  disconnectedCallback() {
    this.triggerTooltip.destroy();
    this.cancelKeyboardTooltipTimer();
    this.watchPageScroll(false);
    this.syncOptionTooltips([]);
    // Moved in one operation, it's already back in the page and stays open.
    if (this.el.isConnected) return;
    // Before the teardown below, which cancels the cleared search and refetch that closing queues.
    void this.close();
    if (this.deferredPortalTeardownId !== undefined) {
      clearTimeout(this.deferredPortalTeardownId);
      this.deferredPortalTeardownId = undefined;
    }
    this.observer?.disconnect();
    this.stopWatchingTriggerVisibility();
    cancelDebouncedEvent(this.pdsComboboxSearch);
    this.clearAsyncFetchState();
    this.removeBodyPortal();
    this.flyout.reset();
  }

  componentDidRender() {
    // A `trigger` change renders a new trigger element, which the browser's message has to point at.
    if (this.triggerEl !== this.validityAnchorEl) this.updateValidity();

    // A render queued before removal would restart what disconnectedCallback tore down.
    if (!this.el.isConnected) {
      // Settled as if focused, so the first render after it's added back doesn't pull focus into the list.
      this.panelFocusEl = this.hidesPanelSearch ? this.panelTreeEl : this.panelSearchEl;
      this.pendingOptionFocus = false;
      this.endHeightGlide();
      return;
    }

    if (this.usesBodyPortal && this.isOpen) {
      this.syncBodyPortal();
    }

    // Opening places the dropdown a tick later, which can run before the dropdown has rendered and
    // then skips it, leaving it without its dropdown-width and max-height. Place a newly rendered
    // dropdown here too.
    let placing: Promise<void> | undefined;
    if (this.isOpen && this.triggerEl && this.listboxEl && this.listboxEl !== this.placedListboxEl) {
      this.placedListboxEl = this.listboxEl;
      placing = this.positionDropdown();
    }

    this.glideDrillHeight();

    const row = this.listboxEl?.querySelector('.pds-combobox__group-row--open') as HTMLElement | null | undefined;
    const flyoutEl = row?.querySelector('.pds-combobox__flyout') as HTMLElement | null | undefined;
    if (this.isOpen && this.listboxEl && row && flyoutEl) {
      this.flyout.position(row, this.listboxEl, flyoutEl);
    } else {
      this.flyout.stopPositioning();
    }

    if (this.pendingOptionFocus) {
      this.pendingOptionFocus = false;
      // Unplaced, a new dropdown hangs below the field; focusing or scrolling to an option then scrolls the page.
      if (placing !== undefined) void placing.then(() => this.updateOptionFocus());
      else this.updateOptionFocus();
    }

    this.syncTruncationTooltips();

    // Panel search keeps focus in the search field, or in the list while a group hides the field.
    const panelFocusEl = this.hidesPanelSearch ? this.panelTreeEl : this.panelSearchEl;
    if (this.isOpen && this.usesPanelSearch && panelFocusEl && panelFocusEl !== this.panelFocusEl) {
      this.focusPanel(panelFocusEl);
    }
  }

  /**
   * Binds Pine's truncation tooltip to the button trigger's label and, with `truncate`, to each
   * option's text, and opens the one the keyboard highlights. The trigger's goes while the list is
   * open, so it doesn't sit beside an option's.
   */
  private syncTruncationTooltips() {
    const root = this.el.shadowRoot;
    const triggerText = this.isOpen ? null : root.querySelector<HTMLElement>('.pds-combobox__button-trigger-text');
    this.triggerTooltip.sync([triggerText]);

    const optionsRoot = this.portalRoot ?? root;
    const texts = this.truncate && this.isOpen
      ? Array.from(optionsRoot.querySelectorAll<HTMLElement>('.pds-combobox__option-text'))
      : [];
    this.syncOptionTooltips(texts);

    const highlighted =
      this.keyboardNavigating && this.highlightedIndex >= 0
        ? optionsRoot.querySelector<HTMLElement>(`[data-option-index="${this.highlightedIndex}"] .pds-combobox__option-text`)
        : null;
    this.showKeyboardTooltip(highlighted ? this.optionTooltips.get(highlighted) : undefined);
  }

  private syncOptionTooltips(texts: HTMLElement[]) {
    const current = new Set(texts);
    this.optionTooltips.forEach((tooltip, text) => {
      if (current.has(text)) return;
      tooltip.destroy();
      this.optionTooltips.delete(text);
      if (tooltip === this.keyboardTooltip) this.keyboardTooltip = undefined;
    });
    texts.forEach(text => {
      if (this.optionTooltips.has(text)) return;
      const row = text.closest<HTMLElement>('[data-option-index]') ?? text;
      // The text adds no tab stop, and focus on the option doesn't show it: the keyboard reaches every
      // option through `show`, once the list has settled, even where the keys move focus onto it. Beside
      // the list, as a chip option's tooltip, so it never covers the option the keys move to next.
      this.optionTooltips.set(text, createTruncationTooltip({
        hostEl: row,
        contentEl: text,
        manageTabIndex: false,
        showOnFocus: false,
        getTooltipText: () => optionTooltipText(row, text),
        // A cut badge alone opens it too: the badge's own tooltip leaves the row's focus to this one.
        isClipped: () => text.scrollWidth > text.clientWidth || cutBadgeOf(row) !== null,
        ...besideListbox(row),
      }));
    });
  }

  /**
   * Moves the keyboard's tooltip to `tooltip`, or closes it. Opened after `delay`, long enough for
   * the list to be placed and to finish scrolling the option into view, so the text is measured and
   * the tooltip anchored where the option ends up. A scroll in the meantime restarts the wait.
   */
  private showKeyboardTooltip(tooltip: TruncationTooltipControl | undefined, { reopen = false, delay = KEYBOARD_TOOLTIP_DELAY } = {}) {
    if (tooltip === this.keyboardTooltip && !reopen) return;
    this.cancelKeyboardTooltipTimer();
    this.keyboardTooltip?.hide();
    this.keyboardTooltip = tooltip;
    if (tooltip === undefined) {
      this.watchPageScroll(false);
      return;
    }
    this.watchPageScroll(true);
    this.keyboardTooltipTimer = setTimeout(() => {
      this.keyboardTooltipTimer = undefined;
      if (this.keyboardTooltip !== tooltip) return;
      // Scrolled out of the list's view, as by dragging the scrollbar, it would open outside the list.
      const text = Array.from(this.optionTooltips).find(([, control]) => control === tooltip)?.[0];
      if (text === undefined || isInScrollView(text)) tooltip.show();
    }, delay);
  }

  /**
   * The keyboard's tooltip is placed once, against the screen: while one is up, a scroll of the page
   * or anything around the combobox hides it and brings it back beside its option, as the list's own does.
   */
  private watchPageScroll(on: boolean) {
    if (on === this.watchingPageScroll) return;
    this.watchingPageScroll = on;
    if (on) window.addEventListener('scroll', this.onPageScroll, { capture: true, passive: true });
    else window.removeEventListener('scroll', this.onPageScroll, { capture: true });
  }

  private watchingPageScroll = false;

  private onPageScroll = () => {
    if (this.keyboardTooltip === undefined) this.watchPageScroll(false);
    else this.showKeyboardTooltip(this.keyboardTooltip, { reopen: true });
  };

  private cancelKeyboardTooltipTimer() {
    if (this.keyboardTooltipTimer === undefined) return;
    clearTimeout(this.keyboardTooltipTimer);
    this.keyboardTooltipTimer = undefined;
  }

  /**
   * Scrolls just enough to show `el`, as `scrollIntoView({ block: 'nearest' })` does. In the drill-in
   * panel it scrolls the list alone, and never sideways: while a drill-in slide offsets a row past
   * the list's edge, `scrollIntoView` also scrolls the list horizontally to reach it, which eats most
   * of the slide. It doesn't scroll the page or a scrolling ancestor. A smooth scroll is instant
   * under `prefers-reduced-motion: reduce`.
   */
  private scrollIntoViewNearest(el: HTMLElement, smooth: boolean) {
    const behavior = scrollBehavior(smooth);
    if (!this.showsGroupedPanel || this.effectiveGroupDisplay !== 'drill-in') {
      el.scrollIntoView({ block: 'nearest', behavior });
      return;
    }
    // The row back is the drilled-in header, above the scrolling options: always in view.
    if (el.classList.contains('pds-combobox__group-back-trigger')) return;
    const list = this.scrollListEl;
    if (!list) return;
    const offset = el.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientTop;
    const top = list.scrollTop + offset;
    const bottom = list.scrollTop + offset + el.offsetHeight - list.clientHeight;
    const target = top < list.scrollTop ? top : bottom > list.scrollTop ? bottom : null;
    if (target !== null) list.scrollTo({ top: target, behavior });
  }

  /**
   * Opening on a selection out of view centers it in the list at once, as focusing it would, with
   * options on both sides; one already in view stays put, as a native select leaves it. Only the
   * list scrolls, never the page or a scrolling ancestor. A list that doesn't scroll on its own,
   * without `max-height`, scrolls the page to the selection's nearest edge instead, as highlighting it would.
   */
  private centerInList(el: HTMLElement) {
    const list = this.scrollListEl;
    if (!list) return;
    if (list.scrollHeight <= list.clientHeight) {
      this.scrollIntoViewNearest(el, false);
      return;
    }
    const offset = el.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientTop;
    if (offset >= 0 && offset + el.offsetHeight <= list.clientHeight) return;
    const before = list.scrollTop;
    list.scrollTop += offset - (list.clientHeight - el.offsetHeight) / 2;
    // Near the bottom, ask for the next page here, keeping the highlight on the selection once it appends, as the
    // keyboard does. This scroll's event can arrive after the page, before it renders, so it doesn't ask again.
    if (list.scrollTop !== before && list.scrollHeight - list.scrollTop - list.clientHeight < 50) {
      this.skipScrollPage = true;
      this.loadNextPage({ keepHighlight: true });
    }
  }

  /** A new query lists other options, so they start at the top rather than where opening on the selection left them. */
  private scrollListToTop() {
    const list = this.scrollListEl;
    if (list && list.scrollTop !== 0) list.scrollTop = 0;
  }

  /**
   * The element that scrolls the panel's rows. Every layer is a header (the search field, or a
   * drilled-in group's row back) above the rows that scroll: drilled in, the group's options;
   * otherwise the list under the search field, or the panel itself.
   */
  private get scrollListEl(): HTMLElement | undefined {
    const list = this.usesPanelSearch ? this.panelTreeEl : this.listboxEl;
    return list?.querySelector<HTMLElement>('.pds-combobox__group-back > .pds-combobox__drill-in-options') ?? list;
  }

  private focusPanel(el: HTMLElement) {
    this.panelFocusEl = el;
    // Before the dropdown is positioned it sits in the page's flow; don't scroll to it.
    el.focus({ preventScroll: true });
    // A search started by typing in the list carries its first character; type on after it.
    if (el === this.panelSearchEl && this.panelQuery !== '') {
      this.panelSearchEl.setSelectionRange?.(this.panelQuery.length, this.panelQuery.length);
    }
    this.updateAriaActiveDescendant();
  }

  /** Switching display mode leaves no flyout or hover timer from the last one. */
  @Watch('groupDisplay')
  protected groupDisplayChanged() {
    this.flyout.reset();
    this.openGroup = null;
    // The reset isn't a drill-out, so it doesn't slide either.
    this.drillDirection = null;
    this.endHeightGlide();
  }

  @Watch('openGroup')
  protected openGroupChanged(next: HTMLOptGroupElement | null, previous: HTMLOptGroupElement | null) {
    this.handPanelFocusToList();
    this.revealedGroupLabel = null;
    // Only moves between the drill-in panel's views slide; search results don't.
    if (!this.isOpen || this.effectiveGroupDisplay !== 'drill-in' || !this.showsGroupedPanel) return;
    if (next !== null && previous === null) this.drillDirection = 'in';
    else if (next === null && previous !== null) this.drillDirection = 'out';
    else return;
    // The views differ in height; measured now, before the next one renders, so it can glide.
    const panel = this.listboxEl;
    if (!panel) return;
    const from = panel.getBoundingClientRect().height;
    this.drillFromHeight = from;
    // Pinned there until componentDidRender measures the new view, however late: a child component
    // that renders late could otherwise let the browser paint the new view at its full height first.
    panel.style.height = `${from}px`;
    panel.classList.add('pds-combobox__listbox--height-hold');
    this.syncPanelOverflow();
  }

  private releaseHeightHold() {
    const panel = this.listboxEl;
    panel?.style.removeProperty('height');
    panel?.classList.remove('pds-combobox__listbox--height-hold');
  }

  /** The dropdown's height before a drill, so componentDidRender can ease it to the new view's. */
  private drillFromHeight?: number;

  /**
   * Hands the dropdown's height before and after a drill to the SCSS glide. Neither is known ahead,
   * so they're measured: CSS can't animate to the height its content turns out to be.
   */
  private glideDrillHeight() {
    const from = this.drillFromHeight;
    this.drillFromHeight = undefined;
    const panel = this.listboxEl;
    if (from === undefined || !panel) return;
    // A drill back mid-glide starts from where the last one is now, then measures the real height.
    this.releaseHeightHold();
    panel.classList.remove('pds-combobox__listbox--height-glide');
    this.syncPanelOverflow();
    const to = panel.getBoundingClientRect().height;
    if (Math.abs(to - from) < 1) {
      this.endHeightGlide();
      return;
    }
    panel.style.setProperty('--pds-combobox-glide-from', `${from}px`);
    panel.style.setProperty('--pds-combobox-glide-to', `${to}px`);
    panel.classList.add('pds-combobox__listbox--height-glide');
    this.syncPanelOverflow();
    // A glide cut short without ending (the panel hidden mid-way) still cleans up. JSX has no
    // `onAnimationCancel`; adding the same listener again is a no-op.
    panel.addEventListener('animationcancel', this.onHeightGlideCancel);
  }

  private onHeightGlideCancel = (event: AnimationEvent) => {
    const panel = this.listboxEl;
    if (event.animationName !== 'pds-combobox-height-glide' || event.target !== panel) return;
    // Turning around mid-glide cancels the old glide as the new one starts; only a glide with none
    // left running cleans up.
    const running = panel.getAnimations().some(a => (a as CSSAnimation).animationName === 'pds-combobox-height-glide');
    // A drill waiting to render glides from here next; it cleans up then.
    if (!running && this.drillFromHeight === undefined) this.endHeightGlide();
  };

  /** Ends a glide, and a drill still waiting to glide, so nothing starts once it renders. */
  private endHeightGlide() {
    this.drillFromHeight = undefined;
    this.releaseHeightHold();
    const panel = this.listboxEl;
    panel?.classList.remove('pds-combobox__listbox--height-glide');
    this.syncPanelOverflow();
    panel?.style.removeProperty('--pds-combobox-glide-from');
    panel?.style.removeProperty('--pds-combobox-glide-to');
    panel?.removeEventListener('animationcancel', this.onHeightGlideCancel);
  }

  /**
   * With `max-height`, the panel's own scroll, set inline so it outranks the stylesheet: hidden under a
   * fixed search field, and while the height glides (so no scrollbar flashes), otherwise auto.
   */
  private syncPanelOverflow() {
    if ((this.maxHeight ?? '') === '' || !this.listboxEl) return;
    const gliding =
      this.listboxEl.classList.contains('pds-combobox__listbox--height-glide') ||
      this.listboxEl.classList.contains('pds-combobox__listbox--height-hold');
    this.listboxEl.style.overflowY = this.usesPanelSearch || gliding ? 'hidden' : 'auto';
  }

  /** A flyout with no room beside the dropdown drills in, which can hide the focused search field too. */
  @Watch('flyoutFallback')
  protected flyoutFallbackChanged() {
    this.handPanelFocusToList();
  }

  /**
   * Drilling into a group hides the search field, so focus moves to the list before the field
   * unmounts: focus lost with it would leave the combobox and close the dropdown.
   */
  private handPanelFocusToList() {
    if (this.isOpen && this.hidesPanelSearch && this.panelTreeEl) this.focusPanel(this.panelTreeEl);
  }

  private onPanelPointer = (event: PointerEvent) => {
    const canHover = event.pointerType !== 'touch';
    if (this.pointerCanHover !== canHover) this.pointerCanHover = canHover;
  };

  private onDrillAnimationEnd = (event: AnimationEvent) => {
    // Only the component's own ends (the slide by name, the glide by its target): slotted consumer
    // content can animate inside the list too.
    if (event.animationName === 'pds-combobox-drill') this.drillDirection = null;
    if (event.animationName === 'pds-combobox-height-glide' && event.target === this.listboxEl && this.drillFromHeight === undefined) {
      this.endHeightGlide();
    }
  };

  @Watch('disabled')
  protected disabledChanged(disabled: boolean) {
    if (disabled) this.closeKeepingFocus();
    this.updateValidity();
  }

  @Watch('required')
  @Watch('requiredMessage')
  protected updateValidity() {
    this.validityAnchorEl = this.triggerEl;
    if (isSpecTest() || !this.internals?.setValidity) return;

    if (this.required && !this.disabled && !this.value) {
      this.internals.setValidity({ valueMissing: true }, this.resolvedRequiredMessage(), this.triggerEl);
    } else {
      this.internals.setValidity({});
    }
  }

  // setValidity() throws when a flag is set and the message is empty, and turns null into "null".
  private resolvedRequiredMessage(): string {
    const message = this.requiredMessage;
    return typeof message === 'string' && message.trim() !== '' ? message : DEFAULT_REQUIRED_MESSAGE;
  }

  private closeKeepingFocus() {
    if (!this.isOpen) return;
    const shadowActive = this.el.shadowRoot?.activeElement ?? null;
    const focusInDropdown =
      !!this.portalEl?.shadowRoot?.activeElement || (!!shadowActive && !!this.listboxEl?.contains(shadowActive));
    this.isOpen = false;
    this.highlightedIndex = -1;
    this.isArrowKeyNavigationMode = false;
    this.clearExpandFilterList();
    this.updateAriaActiveDescendant();
    // Closing removes the search field or option that held focus. A button or chip trigger can still
    // take it (aria-disabled), so focus doesn't fall to the page; a disabled input can't, as natively.
    if (focusInDropdown && this.trigger !== 'input') this.restoreFocusToTrigger();
  }

  @Watch('isOpen')
  protected isOpenChanged(isOpen: boolean) {
    if (isOpen) {
      this.watchTriggerVisibility();
    } else {
      this.stopWatchingTriggerVisibility();
    }

    if (!isOpen) {
      // An opening that closed before its scroll ran mustn't carry over to the next highlight.
      this.openingOnSelection = false;
      this.skipScrollPage = false;
      // A next page that failed can be asked for again once the list reopens.
      this.failedPage = undefined;
      this.endHeightGlide();
      this.revealedGroupLabel = null;
      this.drillDirection = null;
      this.openGroup = null;
      this.highlightedGroup = null;
      this.keyboardNavigating = false;
      this.flyout.reset();
      if (this.panelQuery !== '') {
        // The field reopens empty, so tell consumers who filter `options` from this event.
        this.panelQuery = '';
        this.emitSearch('');
      }
      // And with `async-url`, start loading the unsearched list now, so it's ready by the reopen.
      if (this.usesPanelSearch && this.asyncUrl && this.lastFetchedQuery !== '') {
        this.debouncedFetchAsyncOptions('', 1);
      }
      this.panelFocusEl = undefined;
      this.flyoutRoomChecked = false;
      this.flyoutFallback = false;
    }

    if (isOpen && this.deferredPortalTeardownId !== undefined) {
      clearTimeout(this.deferredPortalTeardownId);
      this.deferredPortalTeardownId = undefined;
    }

    if (isOpen && this.usesBodyPortal) {
      // Rapid reopen can cancel deferred teardown while the portal still holds the previous
      // listbox node; clear portal state before the next render attaches the new listbox, and
      // reset Floating UI autoUpdate bookkeeping.
      this.removeBodyPortal();
    }

    if (!isOpen && this.usesBodyPortal) {
      if (this.deferredPortalTeardownId !== undefined) {
        clearTimeout(this.deferredPortalTeardownId);
      }
      this.deferredPortalTeardownId = setTimeout(() => {
        this.deferredPortalTeardownId = undefined;
        if (!this.el.isConnected) {
          return;
        }
        if (!this.isOpen) {
          this.removeBodyPortal();
        }
      }, 0);
      return;
    }

    if (!isOpen) {
      this.removeBodyPortal();
    }
  }

  private get usesBodyPortal(): boolean {
    return this.dropdownMount === 'body';
  }

  private get labelId(): string {
    return `${this.componentId}-label`;
  }

  /** One check for "the `<label>` is rendered", so the label and the reference to it can't disagree. */
  private get hasVisibleLabel(): boolean {
    return Boolean(this.label) && !this.hideLabel;
  }

  /**
   * The button and chip triggers are `div`s, which `<label for>` can't name, so they point at the
   * visible label instead. With `hide-label` there is no visible label and `aria-label` names them.
   * With panel search the trigger is a button, which has no value, so its own text (the selection
   * or placeholder) joins the label in its name.
   */
  private get triggerLabelledBy(): string | undefined {
    if (!this.hasVisibleLabel) return undefined;
    return this.usesPanelSearch ? `${this.labelId} ${this.componentId}` : this.labelId;
  }

  /** The div triggers' `aria-label` when the label is hidden; with panel search it names the selection too. */
  private get triggerAriaLabel(): string | undefined {
    if (!this.hideLabel) return undefined;
    const shown = this.selectedLabel || this.placeholder;
    return this.usesPanelSearch && shown ? `${this.label}, ${shown}` : this.label;
  }

  /** `<label for>` only works on the input trigger; for a div trigger a click on the label focuses it. */
  private onLabelClick = () => {
    if (this.trigger !== 'input' && !this.disabled) {
      this.triggerEl?.focus();
    }
  };

  private get listboxId(): string {
    return `${this.componentId}-listbox`;
  }

  private optionDomId(optionIndex: number): string {
    return `${this.componentId}-option-${optionIndex}`;
  }

  private groupDomId(optgroup: HTMLOptGroupElement): string {
    let id = this.groupIds.get(optgroup);
    if (id === undefined) {
      id = `${this.componentId}-group-${this.groupIdCount++}`;
      this.groupIds.set(optgroup, id);
    }
    return id;
  }

  @Watch('debounce')
  protected setupDebounce() {
    const { pdsComboboxSearch, debounce, originalSearchEmitter } = this;
    this.pdsComboboxSearch = debounce === undefined
      ? originalSearchEmitter ?? pdsComboboxSearch
      : debounceEvent(pdsComboboxSearch, debounce);
    // After the swap, so an emit made while flushing goes to the new emitter, not the old one.
    flushDebouncedEvent(pdsComboboxSearch);
  }

  @Watch('options')
  protected optionsChanged() {
    if (this.options) {
      this.internalOptions = [...this.options];
      this.updateOptionsFromAsync();
    }
  }

  @Watch('value')
  handleValueChange() {
    this.filterOptions();
    // Sync with form internals for form association
    this.updateFormValue(this.value);

    // Find and select option that matches the value (for external value changes)
    // Only do this if we're not already updating from a selection
    if (!this.isUpdatingFromSelection && this.value && this.optionEls.length > 0) {
      const currentSelectedValue = this.selectedOption ? this.selectedOption.value : null;

      // If the value doesn't match the currently selected option's value, we need to update
      if (this.value !== currentSelectedValue) {
        const matchingOption = this.optionEls.find(opt => opt.value === this.value);
        if (matchingOption) {
          this.isUpdatingFromSelection = true;
          this.setSelectedOption(matchingOption);
          // Update the display text to show the option's text content
          this.displayText = this.getOptionLabel(matchingOption);
          // Keep this.value as the actual option value (already correct)
          this.isUpdatingFromSelection = false;
        }
      }
    }
    this.nameValueFromSlot();
  }

  @Watch('selectedOption')
  handleSelectedOptionChange() {
    // Update the layout content when selected option changes
    this.selectedOptionLayoutContent = this.selectedOption && this.isOptionLayout(this.selectedOption)
      ? this.getOptionLayoutContent(this.selectedOption)
      : '';

    // Update chip properties for automatic rendering when selected option changes
    this.selectedOptionChipProps = this.selectedOption && this.isOptionChip(this.selectedOption)
      ? this.getOptionChipProps(this.selectedOption)
      : null;

    // Update display text when selected option changes
    if (this.selectedOption) {
      this.displayText = this.getOptionLabel(this.selectedOption);
      this.value = this.selectedOption.value;
      // Update form internals with the actual option value
      this.updateFormValue(this.selectedOption.value);
    } else {
      this.displayText = '';
      this.value = '';
      this.updateFormValue('');
    }
  }

  private updateFormValue(value: string) {
    if (isSpecTest()) return;

    if (this.internals && this.internals.setFormValue) {
      this.internals.setFormValue(value);
      this.updateValidity();
    }
  }

  private clearAsyncFetchState() {
    this.keyboardPage = undefined;
    this.keyboardPageValue = undefined;
    this.failedPage = undefined;
    if (this.fetchDebounceTimer !== undefined) {
      window.clearTimeout(this.fetchDebounceTimer);
      this.fetchDebounceTimer = undefined;
    }
    if (this.fetchTimeoutTimer !== undefined) {
      window.clearTimeout(this.fetchTimeoutTimer);
      this.fetchTimeoutTimer = undefined;
    }
    // Its fetch is cancelled here, so its results won't come.
    this.searchOnItsWay = undefined;
    // Only a request of its own: with none in flight, `loading` may be a consumer's own, still waiting on theirs.
    if (this.abortController === undefined) return;
    this.abortController.abort();
    this.abortController = undefined;
    this.fetchingPage = undefined;
    // The aborted request no longer counts as current, so its own cleanup leaves loading alone. Nothing else
    // will end it: a reopen with options already listed doesn't fetch, and pagination waits on it.
    this.loading = false;
  }

  /** The query behind the options loaded from `async-url`. */
  private lastFetchedQuery = '';

  /** A first page asked for from `async-url` whose results haven't arrived: waiting on its debounce, or on the server. */
  private searchOnItsWay?: string;

  /**
   * A search whose first page failed or timed out. While it's the text searched, the results listed are an earlier
   * search's, so they're filtered by text as without `async-url`.
   */
  private unansweredSearch?: string;

  /** The text a search matches: the panel's search field with `panel-search`, the input otherwise. */
  private get searchedText(): string {
    return this.usesPanelSearch ? this.panelQuery : this.displayText;
  }

  /** A search for the text in the field whose results haven't arrived. The results listed meanwhile are an earlier one's. */
  private get awaitingSearch(): boolean {
    // Set only by an `async-url` fetch, so it needs no check of its own.
    return this.searchOnItsWay === this.searchedText && this.lastFetchedQuery !== this.searchedText;
  }
  /** The next page the keyboard asked for: once it appends, the option the keyboard reached stays highlighted. */
  private keyboardPage?: number;
  /** The option the keyboard had reached when it asked for `keyboardPage`. */
  private keyboardPageValue?: string;
  /** A next page that failed or timed out, not asked for again until a new search loads or the fetch state resets. */
  private failedPage?: { query: string; page: number };

  /** The query last sent on `pdsComboboxSearch`. */
  private lastSearchQuery = '';

  private emitSearch(query: string) {
    this.lastSearchQuery = query;
    this.pdsComboboxSearch.emit({ query });
  }

  private debouncedFetchAsyncOptions(query: string, page: number = 1) {
    if (!this.asyncUrl) return;

    if (this.fetchDebounceTimer !== undefined) {
      window.clearTimeout(this.fetchDebounceTimer);
    }

    if (page === 1) this.searchOnItsWay = query;
    const delay = Math.max(0, this.debounce ?? 0);
    this.fetchDebounceTimer = window.setTimeout(() => {
      this.fetchDebounceTimer = undefined;
      this.fetchOptions(query, page);
    }, delay);
  }

  private async fetchOptions(query: string, page: number = 1) {
    if (!this.asyncUrl) return;

    // Abort any pending request and clear existing timeout
    this.abortController?.abort();
    if (this.fetchTimeoutTimer !== undefined) {
      window.clearTimeout(this.fetchTimeoutTimer);
      this.fetchTimeoutTimer = undefined;
    }

    // This request's own controller: a newer request replaces this.abortController, and once it has, this one's
    // cleanup must leave the newer request's loading state and timeout alone.
    const controller = new AbortController();
    this.abortController = controller;
    this.fetchingPage = page;
    this.loading = true;

    // Set up timeout for fetch request
    this.fetchTimeoutTimer = window.setTimeout(() => {
      controller.abort();
      this.fetchTimeoutTimer = undefined;
    }, this.fetchTimeout);

    try {
      // Guard against malformed asyncUrl
      let url: URL;
      try {
        url = new URL(this.asyncUrl, window.location.origin);
      } catch (urlError) {
        throw new TypeError(`Invalid asyncUrl: ${this.asyncUrl}`);
      }

      if (this.asyncMethod === 'GET') {
        url.searchParams.set('search', query);
        url.searchParams.set('page', String(page));
      }

      const response = await fetch(url.toString(), {
        method: this.asyncMethod,
        signal: controller.signal,
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
        },
        ...(this.asyncMethod === 'POST' && {
          body: JSON.stringify({ search: query, page }),
        }),
      });

      // Clear timeout on successful response
      if (this.abortController === controller && this.fetchTimeoutTimer !== undefined) {
        window.clearTimeout(this.fetchTimeoutTimer);
        this.fetchTimeoutTimer = undefined;
      }

      if (!response.ok) throw new Error('Failed to fetch options');

      const data: AsyncResponse = await response.json();

      const formattedResults = data.results.map(item => {
        // If formatResult is provided, use it
        if (this.formatResult) {
          return this.formatResult(item);
        }

        // Defensive check: ensure item is an object before spreading
        if (typeof item === 'object' && item !== null) {
          return {
            id: item.id,
            text: item.text,
            ...item,
          } as ComboboxOption;
        }

        // Handle primitives by converting to safe shape
        return {
          id: String(item),
          text: String(item),
        } as ComboboxOption;
      });

      // The option the keyboard reached, kept highlighted once the page it asked for appends below it. A page that
      // scrolling asked for leaves the highlight and the scroll position alone, as the rebuild always has.
      // The highlight it has now, if any, or the option it had reached when it asked, so an option the keyboard reached
      // is kept even if the highlight was cleared while the page loaded.
      const highlightedValue =
        page > 1 && this.keyboardPage === page ? this.highlightedOptionValue() ?? this.keyboardPageValue : undefined;

      if (page === 1) {
        this.internalOptions = formattedResults;
        // Only once its results have loaded: a failed or aborted fetch leaves the last query's.
        this.lastFetchedQuery = query;
        this.unansweredSearch = undefined;
        this.failedPage = undefined;
      } else {
        this.internalOptions = [...this.internalOptions, ...formattedResults];
      }

      this.hasMore = data.totalCount ? this.internalOptions.length < data.totalCount : false;
      this.currentPage = page;

      // Update DOM options from async data
      this.updateOptionsFromAsync();
      if (highlightedValue !== undefined) this.restoreHighlight(highlightedValue);

    } catch (error) {
      // Clear timeout on error
      if (this.abortController === controller && this.fetchTimeoutTimer !== undefined) {
        window.clearTimeout(this.fetchTimeoutTimer);
        this.fetchTimeoutTimer = undefined;
      }

      if ((error as Error).name !== 'AbortError') {
        console.error('PdsCombobox: Failed to fetch options', error);
      }
      // Still the current request, so it failed or timed out rather than being replaced: asking again for the same
      // page on every key press or scroll would repeat the failing request.
      if (this.abortController === controller && page > 1) this.failedPage = { query, page };
      // A first page that failed rather than being replaced leaves an earlier search's results listed under it, so
      // the list is filtered again, by text.
      if (this.abortController === controller && page === 1) {
        this.unansweredSearch = query;
        if (this.isOpen) this.filterOptions();
      }
    } finally {
      if (this.abortController === controller) {
        if (page === 1 && this.searchOnItsWay === query) this.searchOnItsWay = undefined;
        if (this.keyboardPage === page) {
          this.keyboardPage = undefined;
          this.keyboardPageValue = undefined;
        }
        // Settled, so it no longer counts as in flight: a later reset leaves a consumer's own loading alone.
        this.abortController = undefined;
        this.fetchingPage = undefined;
        this.loading = false;
      }
    }
  }

  private highlightedOptionValue(): string | undefined {
    if (this.highlightedIndex < 0) return undefined;
    const selectable = this.filteredItems.filter(item => item.tagName === 'OPTION') as HTMLOptionElement[];
    return selectable[this.highlightedIndex]?.value;
  }

  /** Highlights the option with `value` again after the list was rebuilt, once its row has rendered. */
  private restoreHighlight(value: string) {
    const selectable = this.filteredItems.filter(item => item.tagName === 'OPTION') as HTMLOptionElement[];
    const index = selectable.findIndex(option => option.value === value);
    if (index < 0) return;
    this.highlightedIndex = index;
    this.pendingOptionFocus = true;
  }

  private updateOptionsFromAsync() {
    if (!this.asyncUrl && !this.options) return;

    // Clear existing slot-based options when using async
    this.optionEls = [];
    this.allItems = [];

    // Create option elements from async data. Grouped options are nested in an optgroup, as
    // slotted markup would be, so grouping, filtering and labels work the same either way. Each
    // group is listed where it first appears with all of its options, even when the data
    // interleaves groups, so an option never renders under another group's label. Ungrouped
    // options come first, so none reads as part of the group above it. The flyout and drill-in
    // panels draw groups as rows, where that can't happen, so they keep the data's order instead.
    const asyncOptions = this.options || this.internalOptions;
    const groups = new Map<string, HTMLOptGroupElement>();
    const ungrouped: HTMLOptionElement[] = [];
    const groupEntries: HTMLOptGroupElement[] = [];
    this.panelPositions = new WeakMap();
    asyncOptions.forEach((opt, position) => {
      const optionEl = document.createElement('option') as HTMLOptionElement;
      optionEl.value = String(opt.id);
      optionEl.textContent = opt.text;
      this.optionItems.set(optionEl, opt);
      if (opt.disabled === true) optionEl.setAttribute('disabled', '');
      // Only strings group an option or name an icon; anything else from JS is ignored, not coerced.
      if (typeof opt.icon === 'string' && opt.icon !== '') optionEl.setAttribute('data-icon', opt.icon);
      this.setBadgeAttributes(optionEl, opt.badge);

      if (typeof opt.group !== 'string' || opt.group === '') {
        ungrouped.push(optionEl);
        this.panelPositions.set(optionEl, position);
        return;
      }

      let optgroup = groups.get(opt.group);
      if (!optgroup) {
        optgroup = document.createElement('optgroup');
        optgroup.label = opt.group;
        groups.set(opt.group, optgroup);
        groupEntries.push(optgroup);
        this.panelPositions.set(optgroup, position);
      }
      if (!optgroup.hasAttribute('data-icon') && typeof opt.groupIcon === 'string' && opt.groupIcon !== '') {
        optgroup.setAttribute('data-icon', opt.groupIcon);
      }
      if (!optgroup.hasAttribute('data-badge')) this.setBadgeAttributes(optgroup, opt.groupBadge);
      optgroup.appendChild(optionEl);
    });

    [...ungrouped, ...groupEntries].forEach(entry => {
      if (entry.tagName === 'OPTGROUP') {
        this.allItems.push(entry);
        Array.from(entry.children).forEach(child => {
          this.optionEls.push(child as HTMLOptionElement);
          this.allItems.push(child as HTMLOptionElement);
        });
      } else {
        this.optionEls.push(entry as HTMLOptionElement);
        this.allItems.push(entry);
      }
    });

    // A rebuild replaces every optgroup. Follow the open group to its new element by label, so the
    // flyout stays open across reloads and pagination, or close it if the group is gone. The hover
    // timers still hold the old element, so they're cleared either way. filterOptions, below,
    // resets the highlight.
    if (this.openGroup !== null && !groupEntries.includes(this.openGroup)) {
      this.flyout.reset();
      this.openGroup = groups.get(this.openGroup.label) ?? null;
    }

    // Re-apply the selection to the rebuilt options: when `value` is set before async options have
    // loaded, and after any rebuild, which detaches the previously selected option element.
    if (this.value && (!this.selectedOption || !this.optionEls.includes(this.selectedOption))) {
      const matchingOption = this.optionEls.find(opt => opt.value === this.value);
      if (matchingOption) {
        // Relinking a selection keeps the same value, so it keeps any text being typed too, which
        // the selectedOption watcher would otherwise reset to the label.
        const typed = this.selectedOption && !this.showsSlottedName ? this.displayText : undefined;
        this.setSelectedOption(matchingOption);
        if (typed !== undefined) this.displayText = typed;
      } else {
        this.nameValueFromSlot();
      }
    }

    this.filterOptions();
  }

  /** With `async-url`, names a `value` no selected option has from a slotted option, until a fetch returns it. */
  private nameValueFromSlot() {
    const selected = this.selectedOption;
    if (!this.asyncUrl || (selected?.value ?? '') === this.value) return;
    const option = this.slottedElements()
      .flatMap(el => (el.tagName === 'OPTGROUP' ? Array.from(el.children) : [el]))
      .find(el => el.tagName === 'OPTION' && (el as HTMLOptionElement).value === this.value) as HTMLOptionElement | undefined;
    if (!this.value || option === undefined) {
      // A name rendered for an earlier value doesn't name this one. Once loaded, dropping it also
      // empties `value` through the selection's watcher, so the new value is set back.
      if (selected !== null && this.namedBySlot.has(selected)) {
        const value = this.value;
        this.setSelectedOption(null);
        this.displayText = '';
        this.value = value;
      }
      return;
    }
    const typed = selected === null ? this.displayText : '';
    const name = this.getOptionLabel(option);
    this.namedBySlot.set(option, name);
    this.setSelectedOption(option);
    // Text typed while nothing was selected stays until focus leaves, as it does over a selection.
    this.displayText = typed === '' ? name : typed;
  }

  /** The field shows a slotted option's name, not typed text: no search, and a fetched name replaces it. */
  private get showsSlottedName(): boolean {
    const option = this.selectedOption;
    return option !== null && this.namedBySlot.has(option) && [this.namedBySlot.get(option), this.getOptionLabel(option)].includes(this.displayText);
  }

  // Get all elements from the slot. Before the first render there's no slot yet, so read the
  // host's own children that it will hold (through any slot passing options on): otherwise a
  // combobox created with a `value`, such as a form re-rendered after a pick, paints its
  // placeholder for a frame, until `slotchange` finds the selected option.
  private slottedElements(): Element[] {
    const slot = this.el.shadowRoot?.querySelector('slot[name="option"], slot:not([name])') as HTMLSlotElement | null | undefined;
    return slot
      ? slot.assignedElements({ flatten: true })
      : Array.from(this.el.children)
          .filter(el => !el.getAttribute('slot'))
          .flatMap(el => (el.tagName === 'SLOT' ? (el as HTMLSlotElement).assignedElements({ flatten: true }) : [el]));
  }

  private updateOptions() {
    // Skip slot-based options if using async
    if (this.asyncUrl || this.options) {
      this.updateOptionsFromAsync();
      return;
    }

    const allElements = this.slottedElements();

    // Separate options from group labels and flatten optgroups
    this.allItems = [];
    this.optionEls = [];

    allElements.forEach(el => {
      if (el.tagName === 'OPTION') {
        this.optionEls.push(el as HTMLOptionElement);
        this.allItems.push(el as HTMLOptionElement);
      } else if (el.tagName === 'OPTGROUP') {
        const optgroup = el as HTMLOptGroupElement;
        this.allItems.push(optgroup);
        // Add optgroup children (options)
        Array.from(optgroup.children).forEach(child => {
          if (child.tagName === 'OPTION') {
            this.optionEls.push(child as HTMLOptionElement);
            this.allItems.push(child as HTMLOptionElement);
          }
        });
      } else if (el.tagName === 'PDS-TEXT') {
        this.allItems.push(el as HTMLPdsTextElement);
      }
    });

    // Set initial selected option based on value property
    let initialSelected: HTMLOptionElement | null = null;

    // Check if value property matches any option
    if (this.value) {
      initialSelected = this.optionEls.find(opt => opt.value === this.value) || null;
      if (initialSelected) {
        // Update the display text to show the option's text content
        this.displayText = this.getOptionLabel(initialSelected);
        // Keep this.value as the actual option value (already correct)
      }
    }

    // For chip triggers, ensure we always have a selected option
    const firstEnabled = this.optionEls.find(opt => !isOptionDisabled(opt));
    if (initialSelected === null && this.trigger === 'chip' && firstEnabled !== undefined) {
      initialSelected = firstEnabled;
      this.value = initialSelected.value;
      this.displayText = this.getOptionLabel(initialSelected);
      console.warn('PDS Combobox: Chip triggers should always have a selected option. Automatically selected the first enabled option.');
    }

    // Update selection if we found a different selected option or if we don't have one
    if (initialSelected && initialSelected !== this.selectedOption) {
      this.setSelectedOption(initialSelected);
    } else if (!this.selectedOption && initialSelected) {
      this.setSelectedOption(initialSelected);
    }

    this.filterOptions();
  }

  // Helper method to get option label, falling back to text content if no label attribute
  private getOptionLabel(option: HTMLOptionElement): string {
    return option.label || option.textContent || '';
  }

  // Helper method to get option layout content
  private getOptionLayoutContent(option: HTMLOptionElement): string {
    return this.sanitizeHtml(option.innerHTML || '');
  }

      // HTML sanitization using DOMPurify library to prevent XSS attacks
  private sanitizeHtml(html: string): string {
    // Configure DOMPurify to allow Pine Design System components while removing dangerous content
    const config = {
      // Allow all custom elements (including pds-* components)
      CUSTOM_ELEMENT_HANDLING: {
        tagNameCheck: (tagName: string) => {
          // Allow all pds-* tags and standard safe HTML tags
          return tagName.startsWith('pds-') || /^[a-z]+$/i.test(tagName);
        },
        attributeNameCheck: (attr: string) => {
          // Allow standard HTML attributes, data-* attributes, and Pine component attributes
          return /^[a-zA-Z][a-zA-Z0-9-]*$/.test(attr) || attr.startsWith('data-') || attr.startsWith('aria-');
        },
        allowCustomizedBuiltInElements: false,
      },
      // Allow standard safe attributes
      ALLOW_DATA_ATTR: true,
      ALLOW_ARIA_ATTR: true,
      // Specifically forbid dangerous tags
      FORBID_TAGS: ['script', 'iframe', 'object', 'embed', 'form', 'input', 'textarea', 'select', 'button', 'style'],
      // Forbid all event handler attributes
      FORBID_ATTR: [
        'onerror', 'onload', 'onclick', 'onmouseover', 'onmouseout', 'onmousemove',
        'onfocus', 'onblur', 'onchange', 'onsubmit', 'onkeydown', 'onkeyup', 'onkeypress',
        'onmousedown', 'onmouseup', 'ondblclick', 'oncontextmenu', 'onscroll'
      ],
      // Safe protocol whitelist
      ALLOWED_URI_REGEXP: /^(?:(?:(?:f|ht)tps?|mailto|tel|callto|cid|xmpp|data):|[^a-z]|[a-z+.\-]+(?:[^a-z+.\-:]|$))/i,
    };

    return DOMPurify.sanitize(html, config);
  }

  // Helper method to check if option should render as layout
  private isOptionLayout(option: HTMLOptionElement): boolean {
    return this.customOptionLayouts && option.hasAttribute('data-layout');
  }

  // Helper method to check if option has chip attributes (new automatic approach)
  private isOptionChip(option: HTMLOptionElement): boolean {
    return option.hasAttribute('chip-sentiment') ||
           option.hasAttribute('chip-large') ||
           option.hasAttribute('chip-icon') ||
           option.hasAttribute('chip-dot');
  }

  // Helper method to get chip properties from option attributes
  private getOptionChipProps(option: HTMLOptionElement) {
    return {
      sentiment: option.getAttribute('chip-sentiment') || 'neutral',
      large: option.hasAttribute('chip-large'),
      icon: option.getAttribute('chip-icon') || undefined,
      dot: option.hasAttribute('chip-dot')
    };
  }

  // Helper method to check if option is selected (single source of truth)
  private isOptionSelected(option: HTMLOptionElement): boolean {
    return this.selectedOption === option;
  }

  // Helper method to set selected option (centralized state management)
  private setSelectedOption(option: HTMLOptionElement | null): void {
    this.selectedOption = option;

    // Immediately update chip properties for automatic rendering to ensure reactivity
    if (option && this.isOptionChip(option)) {
      this.selectedOptionChipProps = this.getOptionChipProps(option);
    } else {
      this.selectedOptionChipProps = null;
    }

    // Immediately update layout content too, the same way: the @Watch('selectedOption') below
    // isn't active yet the first time this runs, during componentWillLoad's initial selection,
    // so a preselected layout option would otherwise show its plain label until some later change
    // triggers the watcher.
    this.selectedOptionLayoutContent = option && this.isOptionLayout(option)
      ? this.getOptionLayoutContent(option)
      : '';
  }

  private filterOptions() {
    // A new list replaces the rows a slide or height glide was animating, so their end events may
    // never come.
    this.drillDirection = null;
    this.endHeightGlide();
    // Ensure allItems includes optionEls if not already populated (for edge cases)
    if (this.allItems.length === 0 && this.optionEls.length > 0) {
      this.allItems = [...this.optionEls];
    }

    const searchesPanel = this.usesPanelSearch;
    // async-url's results are listed as the server sent them, since it may match a search on more than the label
    // shown, such as an id. Typed ahead of them, the last results stay listed, with the loader beside the search,
    // until the new ones arrive: narrowing them by label would empty the list of anything matched otherwise. A
    // search that failed leaves them listed under it, so they're filtered by label then, as without async-url.
    const fromServer = !!this.asyncUrl && !this.options && this.unansweredSearch !== this.searchedText;
    if (
      (this.mode === 'select-only' && !searchesPanel) ||
      this.expandFilterListWhileOpen ||
      (searchesPanel && this.panelQuery === '') ||
      fromServer
    ) {
      this.filteredItems = [...this.allItems];
    } else {
      const val = (searchesPanel ? this.panelQuery : this.displayText).toLowerCase();
      const filteredOptions = this.optionEls.filter(option => {
        // Outside inline mode a group's label is part of what search matches, so "tag" finds
        // every option in the Tag group.
        if (this.groupDisplay !== 'inline') {
          const groupLabel = groupLabelOf(option);
          if (groupLabel !== null && groupLabel.toLowerCase().includes(val)) return true;
        }
        // `data-search-text`, when set, is what search matches, so an option can be found by more
        // than its label without a custom layout. A layout option otherwise matches its text.
        const searchText = option.getAttribute('data-search-text');
        if (searchText) return searchText.toLowerCase().includes(val);
        if (this.isOptionLayout(option)) return (option.textContent || '').toLowerCase().includes(val);
        return this.getOptionLabel(option).toLowerCase().includes(val);
      });

      // Rebuild filtered items maintaining group structure - simplified approach
      this.filteredItems = [];
      let currentGroupLabel: HTMLOptGroupElement | HTMLPdsTextElement | null = null;

      this.allItems.forEach(item => {
        if (item.tagName === 'OPTGROUP' || item.tagName === 'PDS-TEXT') {
          currentGroupLabel = item as HTMLOptGroupElement | HTMLPdsTextElement;
        } else if (item.tagName === 'OPTION' && filteredOptions.includes(item as HTMLOptionElement)) {
          const optionEl = item as HTMLOptionElement;
          const parent = optionEl.parentElement;
          let labelToUse: HTMLOptGroupElement | HTMLPdsTextElement | null = null;
          if (parent && parent.tagName === 'OPTGROUP') {
            // Only use the actual parent optgroup as label
            labelToUse = parent as HTMLOptGroupElement;
          } else if (currentGroupLabel && currentGroupLabel.tagName === 'PDS-TEXT') {
            // Allow pds-text to label subsequent top-level options until another label appears
            labelToUse = currentGroupLabel as HTMLPdsTextElement;
          }
          if (labelToUse && !this.filteredItems.includes(labelToUse)) {
            this.filteredItems.push(labelToUse);
          }
          this.filteredItems.push(optionEl);
        }
      });
    }
    this.highlightedIndex = -1;
    this.highlightedGroup = null;
  }

  private clearExpandFilterList() {
    this.expandFilterListWhileOpen = false;
  }

  /**
   * When reopening the dropdown in filter mode with the input still showing the
   * committed selection label, show the full option list until the user edits the query.
   */
  private prepareExpandFilterListOnOpen() {
    if (
      this.mode === 'filter' &&
      this.selectedOption &&
      this.displayText === this.getOptionLabel(this.selectedOption)
    ) {
      this.expandFilterListWhileOpen = true;
    } else {
      this.expandFilterListWhileOpen = false;
    }
  }

  private positionDropdown() {
    if (!this.triggerEl || !this.listboxEl) {
      return;
    }

    const strategy = this.usesBodyPortal ? 'fixed' : 'absolute';
    const zIndex = this.usesBodyPortal
      ? 'var(--pine-z-index-priority)'
      : 'var(--pine-z-index-raised)';

    // Unset, the panel's own width applies, which differs with its padding (see the dropdown panel styles).
    this.listboxEl.style.width = this.dropdownWidth ?? '';

    if (this.maxHeight) {
      this.listboxEl.style.maxHeight = this.maxHeight;
      // With panel search, the options list scrolls under a fixed search field.
      this.syncPanelOverflow();
    }

    this.listboxEl.offsetHeight;

    return computePosition(this.triggerEl, this.listboxEl, {
      placement: this.dropdownPlacement,
      strategy,
      middleware: [offset(8), flip(), shift({ padding: 5 })],
    }).then(({ x, y, placement }) => {
      if (!this.listboxEl) {
        return;
      }

      // Where it landed after flipping, so the opening motion moves away from the field.
      this.listboxEl.dataset.placement = placement;

      Object.assign(this.listboxEl.style, {
        left: `${x}px`,
        top: `${y}px`,
        position: strategy,
        zIndex,
      });
      this.checkFlyoutRoom();
    });
  }

  /**
   * Once per open, after the dropdown is placed: with no room for a flyout on either side of it,
   * `flyout` drills in instead. `flyout-min-width` is resolved through CSS, so any length works.
   */
  private checkFlyoutRoom() {
    if (!this.isOpen || this.groupDisplay !== 'flyout' || this.flyoutRoomChecked || !this.listboxEl) return;
    this.flyoutRoomChecked = true;

    const probe = document.createElement('div');
    // Fixed, like the flyout, so a percentage resolves against the viewport as the flyout's does.
    probe.style.cssText = 'position:fixed;visibility:hidden;width:0;';
    probe.style.minWidth = this.flyoutMinWidth;
    this.listboxEl.appendChild(probe);
    const needed = parseFloat(getComputedStyle(probe).minWidth);
    probe.remove();

    const rect = this.listboxEl.getBoundingClientRect();
    const room = Math.max(window.innerWidth - rect.right, rect.left);
    const fallback = Number.isFinite(needed) && needed > 0 && rect.width > 0 && room < needed;
    if (fallback !== this.flyoutFallback) this.flyoutFallback = fallback;
  }

  /** The dropdown element last placed on rendering, so each newly rendered one is placed once. */
  private placedListboxEl?: HTMLElement;

  private openDropdownPositioning() {
    if (!this.triggerEl || !this.listboxEl) {
      return;
    }

    void this.positionDropdown();
  }

  private startBodyPortalAutoUpdate() {
    if (this.bodyPortalAutoUpdateActive || !this.triggerEl || !this.listboxEl) {
      return;
    }

    this.cleanupPositionAutoUpdate = autoUpdate(this.triggerEl, this.listboxEl, () => {
      void this.positionDropdown();
    });
    this.bodyPortalAutoUpdateActive = true;
  }

  private stopBodyPortalAutoUpdate() {
    this.cleanupPositionAutoUpdate?.();
    this.cleanupPositionAutoUpdate = undefined;
    this.bodyPortalAutoUpdateActive = false;
  }

  /**
   * With `dropdown-mount="body"`, once the trigger is fully out of view, scrolled or clipped by any
   * container or the window, the list closes rather than float away from it, matching
   * pds-dropdown-menu. A list mounted in the field scrolls along with its trigger, so it's left
   * open: that also keeps the combobox from closing itself when it scrolls a container to reveal a
   * highlighted row. An IntersectionObserver measures against the layout viewport, so panning a
   * pinch-zoomed page doesn't close it.
   */
  private watchTriggerVisibility() {
    this.stopWatchingTriggerVisibility();
    if (!this.usesBodyPortal || typeof IntersectionObserver === 'undefined' || !this.triggerEl) {
      return;
    }

    // Only a trigger seen in view this opening closes the list when it leaves.
    let triggerSeen = false;
    let broughtIntoView = false;

    this.triggerVisibility = new IntersectionObserver((entries) => {
      if (!this.isOpen) {
        return;
      }

      if (entries[entries.length - 1].isIntersecting) {
        triggerSeen = true;
      } else if (triggerSeen) {
        this.closeFromTriggerScrolledOut();
      } else if (!broughtIntoView) {
        // Opened with its trigger out of view, from the keyboard after an earlier close or from a
        // script, the trigger is scrolled into view so the list opens beside it. A trigger that
        // still can't be seen leaves the list open.
        broughtIntoView = true;
        this.triggerEl?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      }
    });
    this.triggerVisibility.observe(this.triggerEl);
  }

  private stopWatchingTriggerVisibility() {
    this.triggerVisibility?.disconnect();
    this.triggerVisibility = undefined;
  }

  /**
   * Closed because its trigger left the view. Unlike a click or Tab, scrolling doesn't blur
   * anything, so focus can still be on the panel search field -- about to be unmounted along with
   * the rest of the portal. Only a body-mounted list closes this way, and its options never take
   * focus, so the search field is the one thing in it that can hold focus. Restoring focus to the trigger then,
   * as `disabledChanged` does for its own non-user-driven close, keeps it from falling to
   * `<body>`; `preventScroll` matters here, since the trigger may be out of view too, and letting
   * the browser scroll it back on focus would undo the very scroll that closed this. Anywhere else
   * focus already was -- the trigger itself, or outside the combobox entirely -- is left alone.
   */
  private closeFromTriggerScrolledOut() {
    const focusInDropdown = !!this.portalEl?.shadowRoot?.activeElement;
    // Read from the combobox's own root: document.activeElement stops at the outermost shadow host,
    // so inside another component's shadow root it would never be the combobox.
    const rootActive = (this.el.getRootNode() as Document | ShadowRoot).activeElement;
    const focusLeftComponent = !focusInDropdown && rootActive !== this.el && document.activeElement !== this.portalEl;

    this.isOpen = false;
    this.highlightedIndex = -1;
    this.clearExpandFilterList();
    this.isArrowKeyNavigationMode = false;
    this.updateAriaActiveDescendant();

    if (focusInDropdown) {
      this.triggerEl?.focus({ preventScroll: true });
    }

    // Only once focus has actually left the combobox, same as onComboboxFocusOut: a trigger="input"
    // user still typing keeps their in-progress text instead of having it snapped back.
    if (focusLeftComponent && this.selectedOption && this.displayText !== this.getOptionLabel(this.selectedOption)) {
      // If there's a selected option but the display text doesn't match, restore the selected
      // option's display text. The @Watch('selectedOption') will handle value and form internals if needed.
      this.displayText = this.getOptionLabel(this.selectedOption);
    }
  }

  private getPortalMountRoot(): HTMLElement {
    return this.findNearestDialogForPortal(this.el) ?? document.body;
  }

  /**
   * Resolves the native `<dialog>` to host the portaled listbox so it stays in the same top layer
   * as `showModal()`. `Element.closest('dialog')` stops at shadow boundaries and can miss a
   * dialog that only wraps slotted content; this walks assigned slots and shadow hosts, and
   * falls back to `pds-modal`'s dialog when the combobox lives inside that subtree.
   */
  private findNearestDialogForPortal(from: HTMLElement): HTMLDialogElement | null {
    const seen = new Set<Node>();
    let current: Node | null = from;

    while (current && !seen.has(current)) {
      seen.add(current);

      if (current.nodeType === Node.ELEMENT_NODE && (current as Element).localName === 'dialog') {
        return current as HTMLDialogElement;
      }

      if (current.nodeType === Node.ELEMENT_NODE) {
        const assigned = (current as HTMLElement).assignedSlot;
        if (assigned) {
          current = assigned;
          continue;
        }
      }

      const parent = current.parentNode;
      if (parent) {
        current = parent instanceof ShadowRoot ? parent.host : parent;
        continue;
      }

      break;
    }

    const pineModal = from.closest('pds-modal');
    if (pineModal) {
      const pineDialog = pineModal.querySelector('dialog');
      if (pineDialog) {
        return pineDialog as HTMLDialogElement;
      }
    }

    return null;
  }

  private ensureBodyPortal(): HTMLElement {
    if (this.portalEl !== null) {
      const target = this.getPortalMountRoot();
      if (this.portalEl.parentElement !== target) {
        target.appendChild(this.portalEl);
        // What differs from the new parent may not be what differed from the old one.
        this.copyPortalContext();
      }
      return this.portalEl;
    }

    this.portalEl = document.createElement('div');
    this.portalEl.className = 'pds-combobox-dropdown-portal';
    // The copied stylesheet's `:host` rules match this div too; keep it out of layout. It still
    // passes `dir` and the theme down.
    this.portalEl.style.display = 'contents';
    this.portalRoot = this.portalEl.attachShadow({ mode: 'open' });
    this.getPortalMountRoot().appendChild(this.portalEl);
    this.copyPortalContext();
    return this.portalEl;
  }

  /**
   * Gives the portal what the dropdown would otherwise get inside the combobox: its styles (so it
   * needs no global CSS), the reading direction and language, a theme set on an ancestor, and
   * custom properties set between the combobox and where the portal mounts. A snapshot: the portal
   * is rebuilt on every open, so a theme switched while it's open applies from the next open.
   */
  private copyPortalContext() {
    const portal = this.portalEl;
    const root = this.portalRoot;
    const source = this.el.shadowRoot;
    if (!portal || !root) return;

    if (source?.adoptedStyleSheets?.length) {
      root.adoptedStyleSheets = source.adoptedStyleSheets;
    } else if (source && !root.querySelector('style')) {
      source.querySelectorAll('style').forEach(style => root.appendChild(style.cloneNode(true)));
    }

    const computed = getComputedStyle(this.el);
    portal.dir = computed.direction || 'ltr';
    const lang = closest('[lang]', this.el)?.getAttribute('lang');
    if (lang) portal.lang = lang;
    const theme = closest('[data-theme]', this.el)?.getAttribute('data-theme');
    if (theme) portal.setAttribute('data-theme', theme);

    const outside = portal.parentElement ? getComputedStyle(portal.parentElement) : null;
    for (let i = 0; i < computed.length; i++) {
      const property = computed[i];
      if (!property.startsWith('--')) continue;
      const value = computed.getPropertyValue(property);
      if (outside && value === outside.getPropertyValue(property)) continue;
      portal.style.setProperty(property, value.trim());
    }
  }

  private syncBodyPortal() {
    if (!this.listboxEl) {
      return;
    }

    this.ensureBodyPortal();
    const root = this.portalRoot!;
    for (const stale of Array.from(root.children)) {
      if (stale !== this.listboxEl && stale.tagName !== 'STYLE') {
        stale.remove();
      }
    }

    if (this.listboxEl.parentNode !== root) {
      root.appendChild(this.listboxEl);
      void this.positionDropdown();
      this.startBodyPortalAutoUpdate();
    }
  }

  private removeBodyPortal() {
    this.stopBodyPortalAutoUpdate();

    if (this.portalEl?.parentNode) {
      this.portalEl.parentNode.removeChild(this.portalEl);
    }

    this.portalEl = null;
    this.portalRoot = null;

    if (this.listboxEl && !this.listboxEl.isConnected) {
      this.listboxEl = undefined;
    }
  }

  private handleInput = (e: Event) => {
    const target = e.target as HTMLInputElement;
    this.clearExpandFilterList();
    this.displayText = target.value;
    this.isOpen = true;
    this.filterOptions();
    this.scrollListToTop();

    // Emit search event for consumer-managed async
    this.emitSearch(this.displayText);

    // Fetch from async URL if configured
    if (this.asyncUrl) {
      this.debouncedFetchAsyncOptions(this.displayText, 1);
    }

    setTimeout(() => this.openDropdownPositioning(), 0);
  };

  /** Every trigger's click and opening keys, not typing, open through here, so they list, fetch and highlight alike. */
  private openDropdown() {
    this.isOpen = true;
    this.prepareExpandFilterListOnOpen();
    this.filterOptions();
    this.fetchAsyncOptionsOnOpen();
    // Set once, here: the key handlers' opening tick can run after the next key press, and setting it again there would undo that key.
    this.setInitialHighlightedIndex();
  }

  private handleInputClick = () => {
    // Open dropdown when input is clicked (but not when tabbed into)
    if (!this.isOpen) {
      this.openDropdown();
      setTimeout(() => {
        this.openDropdownPositioning();
        if (this.trigger === 'input' && this.expandFilterListWhileOpen && this.inputEl) {
          this.inputEl.select();
        }
      }, 0);
    }
  };

  private handleKeyDown = (e: KeyboardEvent) => {
    if (!this.isOpen && (e.key === 'ArrowDown' || e.key === 'ArrowUp' || (e.altKey && e.key === 'ArrowDown'))) {
      e.preventDefault();
      this.keyboardNavigating = true;
      this.openDropdown();
      setTimeout(() => {
        this.openDropdownPositioning();
        // For input trigger, keep focus on input and use aria-activedescendant
        // For button trigger, move focus to first option for keyboard navigation
        if (this.trigger === 'input') {
          this.focusFirstOption();
        } else {
          this.focusFirstOptionForArrowKeys();
        }
      }, 0);
      return;
    }

    if (!this.isOpen) {
      return;
    }

    if (this.handleGroupedPanelKey(e)) return;
    // The input trigger's text keeps Space, and Home and End too while the grouped panel shows.
    if (this.trigger === 'input' && (e.key === ' ' || (this.showsGroupedPanel && (e.key === 'Home' || e.key === 'End')))) return;

    // Get only the option elements (skip group labels) for navigation
    const selectableOptions = this.filteredItems.filter(item => item.tagName === 'OPTION') as HTMLOptionElement[];

    switch (e.key) {
      case 'ArrowDown':
        e.preventDefault();
        // If no option is highlighted, start at the first
        this.highlightOptionAt(selectableOptions, this.highlightedIndex < 0 ? 0 : this.highlightedIndex + 1);
        break;
      case 'ArrowUp':
        e.preventDefault();
        // If no option is highlighted, start at the last
        this.highlightOptionAt(selectableOptions, this.highlightedIndex < 0 ? selectableOptions.length - 1 : this.highlightedIndex - 1);
        break;
      case 'Home':
        e.preventDefault();
        this.highlightOptionAt(selectableOptions, 0);
        break;
      case 'End':
        e.preventDefault();
        this.highlightOptionAt(selectableOptions, selectableOptions.length - 1);
        break;
      case 'PageDown':
        e.preventDefault();
        this.highlightOptionAt(selectableOptions, this.highlightedIndex + 10);
        break;
      case 'PageUp':
        e.preventDefault();
        this.highlightOptionAt(selectableOptions, this.highlightedIndex - 10);
        break;
      case 'Enter':
      case ' ': {
        e.preventDefault();
        // An option in a flyout the pointer has since closed isn't on screen; don't choose it.
        if (this.showsGroupedPanel && this.activeDescendantId === undefined) break;
        const option = selectableOptions[this.highlightedIndex];
        if (option !== undefined && !isOptionDisabled(option)) {
          this.handleOptionClick(option);
          this.restoreFocusToTrigger();
        }
        break;
      }
      case 'Escape':
        e.preventDefault();
        this.isOpen = false;
        this.highlightedIndex = -1;
        this.clearExpandFilterList();
        this.isArrowKeyNavigationMode = false; // Reset arrow-key navigation mode
        this.restoreFocusToTrigger();
        break;
      case 'Tab':
        // Allow normal tab behavior to close dropdown and move focus
        // Inert for this key press so Tab skips the list (a scrolling list is a Tab stop in Chrome; a layout
        // option can hold a link). A prevented Tab (panel search, Shift+Tab from an option) leaves focus put.
        if (!e.defaultPrevented && this.listboxEl) {
          const list = this.listboxEl;
          list.inert = true;
          setTimeout(() => (list.inert = false));
        }
        this.isOpen = false;
        this.highlightedIndex = -1;
        this.clearExpandFilterList();
        this.isArrowKeyNavigationMode = false; // Reset arrow-key navigation mode
        break;
    }
  };

  /**
   * The tree keys in the grouped panel. Up, Down, Home, End, PageUp and PageDown move within one
   * level; Right, Enter or Space opens a group at its first option; Left, or Escape, closes the
   * open group back to its row. Returns false for keys the listbox handling covers, such as
   * Enter on an option.
   */
  private handleGroupedPanelKey(e: KeyboardEvent): boolean {
    if (!this.showsGroupedPanel) return false;
    const highlightShown = this.keyboardNavigating;
    this.keyboardNavigating = true;
    // In the input trigger, Left and Right still move the caret through typed text, and Space,
    // Home and End edit it, as they do in the panel's search field.
    if (this.trigger === 'input') {
      if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && this.displayText !== '') return false;
      if (e.key === ' ' || e.key === 'Home' || e.key === 'End') return false;
    }

    const entries = this.panelEntries();
    const drilledIn = this.effectiveGroupDisplay === 'drill-in' && this.openGroup !== null;
    const current = this.currentPanelItem();
    const column = panelColumn(entries, this.openGroup, current, drilledIn);
    if (column.length === 0) return false;
    const position = current === null ? -1 : column.indexOf(current);
    // Drill-in doesn't shade a group row the pointer or a click-open highlighted, so the first Up or
    // Down shows that row rather than moving past one the user never saw.
    const unseenRow = !highlightShown && this.effectiveGroupDisplay === 'drill-in' && current !== null && typeof current !== 'number' && current !== this.openGroup;

    const moveTo = (to: number) => {
      e.preventDefault();
      this.highlightPanelItem(column[Math.max(0, Math.min(column.length - 1, to))]);
      this.revealedGroupLabel = null;
      return true;
    };
    const reveal = () => {
      e.preventDefault();
      // The row's name, badge and all, as the row itself is named.
      const optgroup = current as HTMLOptGroupElement;
      const badge = groupBadgeOf(optgroup);
      this.revealedGroupLabel = badge === null ? optgroup.label : `${optgroup.label}, ${badge.label}`;
      return true;
    };

    switch (e.key) {
      case 'ArrowDown':
        return unseenRow ? reveal() : moveTo(position < 0 ? 0 : position + 1);
      case 'ArrowUp':
        return unseenRow ? reveal() : moveTo(position < 0 ? column.length - 1 : position - 1);
      case 'Home':
        return moveTo(0);
      case 'End':
        return moveTo(column.length - 1);
      case 'PageDown':
        return moveTo(position < 0 ? 0 : position + 10);
      case 'PageUp':
        return moveTo(position < 0 ? column.length - 1 : position - 10);
      case 'ArrowRight':
      case 'Enter':
      case ' ': {
        if (current === null || typeof current === 'number') return false;
        e.preventDefault();
        if (!drilledIn || current !== this.openGroup) {
          this.expandGroup(entries, current);
        } else if (e.key === 'ArrowRight') {
          // On the row back of a drilled-in group: down into its options.
          if (column.length > 1) this.highlightPanelItem(column[1]);
        } else {
          this.leaveDrilledInGroup();
        }
        return true;
      }
      case 'ArrowLeft':
      case 'Escape': {
        // Escape with no group open closes the panel, through the listbox handling.
        if (this.openGroup === null) return false;
        e.preventDefault();
        this.collapseToGroup(this.openGroup);
        return true;
      }
    }
    return false;
  }

  /**
   * Where the keyboard is in the grouped panel. An option highlighted in a group that has since
   * closed (the pointer left its flyout) counts as its group's row, so the keys carry on from
   * what's showing rather than from an option that isn't.
   */
  private currentPanelItem(): PanelItem | null {
    if (this.highlightedIndex < 0) return this.highlightedGroup;
    const selectable = this.filteredItems.filter(item => item.tagName === 'OPTION') as HTMLOptionElement[];
    const group = parentOptgroupOf(selectable[this.highlightedIndex]);
    return group !== null && group !== this.openGroup ? group : this.highlightedIndex;
  }

  /**
   * Highlights the option at `index`, kept within the list. Disabled options can be highlighted,
   * so assistive tech announces them as unavailable, but not chosen.
   */
  private highlightOptionAt(options: HTMLOptionElement[], index: number) {
    if (options.length === 0) return;
    // Only the keys move it, so it shows the keyboard's ring, as in the grouped panel.
    this.keyboardNavigating = true;
    this.highlightedIndex = Math.max(0, Math.min(options.length - 1, index));
    this.updateOptionFocus();
    if (this.highlightedIndex === options.length - 1) this.loadNextPage({ keepHighlight: true });
  }

  /** Highlights a group row or an option, opening or closing flyouts to match. */
  private highlightPanelItem(item: PanelItem) {
    if (typeof item === 'number') {
      this.highlightedIndex = item;
    } else {
      this.highlightedIndex = -1;
      this.highlightedGroup = item;
    }
    this.updateOptionFocus();
    if (this.isLastPanelRow(item)) this.loadNextPage({ keepHighlight: true });
  }

  /**
   * Whether `item` is the grouped panel's last row, in the order the panel shows: its last ungrouped option, or
   * its last group's row or that group's last option. The panel orders rows its own way, so the last option in
   * `filteredItems` may not be the last row, and a group row isn't an option.
   */
  private isLastPanelRow(item: PanelItem): boolean {
    const entries = this.panelEntries();
    const last = entries[entries.length - 1];
    if (last === undefined) return false;
    if (last.kind === 'option') return item === last.index;
    const options = last.group.options;
    return item === last.group.optgroup || (options.length > 0 && item === options[options.length - 1].index);
  }

  private expandGroup(entries: ReturnType<typeof buildPanelEntries>, optgroup: HTMLOptGroupElement) {
    this.flyout.open(optgroup);
    const first = findGroup(entries, optgroup)?.options[0];
    if (first !== undefined) this.highlightPanelItem(first.index);
    // Its options render after this change; scroll to the first one then.
    this.pendingOptionFocus = true;
  }

  /** Closes the open group and highlights its row, as a tree's Left does from a child. */
  private collapseToGroup(optgroup: HTMLOptGroupElement) {
    this.flyout.reset();
    this.openGroup = null;
    this.highlightPanelItem(optgroup);
    // The row renders after this change (in drill-in it replaces the row back); scroll to it then.
    this.pendingOptionFocus = true;
  }

  /**
   * Sets focus on the trigger: the native `input`, or the `button` or `chip` trigger.
   */
  @Method()
  async setFocus() {
    if (this.inputEl) {
      this.inputEl.focus();
    } else {
      this.triggerEl?.focus();
    }
  }

  /**
   * Sets the initial highlighted index when dropdown opens. Highlights the selected option unless
   * it's disabled. Otherwise highlights the first enabled option, or, in the grouped panel, the
   * first row with something to choose, or nothing when every option is disabled.
   */
  private setInitialHighlightedIndex() {
    this.openingOnSelection = false;
    const selectableOptions = this.filteredItems.filter(item => item.tagName === 'OPTION') as HTMLOptionElement[];

    if (selectableOptions.length === 0) {
      this.highlightedIndex = -1;
      return;
    }

    // If there's a selected option, find its index in the filtered options. A disabled one can be
    // the value, as in a native select, but it isn't highlighted.
    if (this.selectedOption && !isOptionDisabled(this.selectedOption)) {
      const selectedIndex = selectableOptions.findIndex(option => option === this.selectedOption);
      if (selectedIndex >= 0) {
        this.highlightedIndex = selectedIndex;
        // In the grouped panel, open on the selection's group, however the dropdown was opened.
        if (this.showsGroupedPanel) {
          this.openGroup = parentOptgroupOf(this.selectedOption);
          // Opening on the selection isn't drilling in, so it doesn't slide.
          this.drillDirection = null;
        }
        // Bring the selection into view once it has rendered, however the dropdown was opened, as a
        // native select opens on its selection. Without this a long list opens at the top, the
        // selection out of sight. This doesn't move focus onto the option; the button and chip
        // triggers' opening keys still focus it where options take focus (focusFirstOptionForArrowKeys).
        this.openingOnSelection = true;
        this.pendingOptionFocus = true;
        return;
      }
    }

    // In the grouped panel, the first row with something to choose: a group stays closed until
    // it's opened.
    if (this.showsGroupedPanel) {
      const first = this.panelEntries().find(entry =>
        entry.kind === 'group' ? !isGroupDisabled(entry.group) : !isOptionDisabled(entry.option),
      );
      this.highlightedIndex = first?.kind === 'option' ? first.index : -1;
      this.highlightedGroup = first?.kind === 'group' ? first.group.optgroup : null;
      return;
    }

    // No selected option or selected option not in filtered results, highlight the first enabled option
    this.highlightedIndex = selectableOptions.findIndex(option => !isOptionDisabled(option));
  }

  /**
   * Focus management helper - scrolls to the highlighted option when dropdown opens, keeping focus on the trigger
   */
  private focusFirstOption() {
    if (this.isOpen) {
      const selectableOptions = this.filteredItems.filter(item => item.tagName === 'OPTION');
      if (selectableOptions.length > 0) {
        // DON'T focus the option elements - keep focus on trigger and use aria-activedescendant
        // This prevents the focusout event that was closing the dropdown
        // But still call updateOptionFocus for scrolling
        this.updateOptionFocus();
      }
    }
  }

  /**
   * Focus management helper - actually focuses the highlighted option when opened via arrow keys
   */
  private focusFirstOptionForArrowKeys() {
    if (!this.isOpen) {
      return;
    }
    // Where opening from the keys focuses the option, it isn't the scroll-only opening on a selection.
    // A body-mounted list, the panel search and the grouped panel keep focus off the options, so
    // there it still brings the selection into view at once, as a click does.
    if (!this.usesBodyPortal && !this.usesPanelSearch && !this.showsGroupedPanel) {
      this.openingOnSelection = false;
    }

    // Body-mounted listboxes stay outside modal focus traps; keep focus on the trigger.
    if (this.usesBodyPortal) {
      this.isArrowKeyNavigationMode = true;
      this.focusFirstOption();
      return;
    }

    this.isArrowKeyNavigationMode = true;

    const selectableOptions = this.filteredItems.filter(item => item.tagName === 'OPTION');
    if (selectableOptions.length > 0) {
      // By index, through the same path as arrowing: it opens the option's flyout group first
      // when it isn't rendered, and highlights it once it is.
      this.updateOptionFocus();
    }
  }

  // Track if we're in arrow-key navigation mode (focus should move between options)
  private isArrowKeyNavigationMode: boolean = false;

  /**
   * Focus management helper - updates visual state and scrolling for the currently highlighted option
   * Note: We don't actually focus the option to prevent focusout events that close the dropdown
   */
  private updateOptionFocus() {
    if (this.listboxEl === undefined || this.listboxEl === null) {
      // Opening renders the list on the next frame, which can come after the opening tick; finish then.
      if (this.isOpen) this.pendingOptionFocus = true;
      return;
    }

    // A row highlighted outright; an option highlighted in a closed group opens it below instead.
    const groupRow = this.showsGroupedPanel && this.highlightedIndex < 0 ? this.highlightedGroup : null;
    if (groupRow !== null) {
      // Arrowing onto another row closes a flyout that hover left open.
      if (this.effectiveGroupDisplay === 'flyout' && this.openGroup !== null && this.openGroup !== groupRow) {
        this.flyout.reset();
        this.openGroup = null;
      }
      // Matched by id, not a selector: componentId is consumer text and may not be selector-safe.
      const id = this.groupDomId(groupRow);
      const row = Array.from(this.listboxEl.querySelectorAll('[role="treeitem"]'))
        .find(item => item.id === id);
      // The row's trigger, not its item: the row back's item wraps the group's options, and showing
      // all of a group taller than the list would scroll the row back itself out of view.
      const trigger = Array.from(row?.children ?? []).find(child => child.classList.contains('pds-combobox__group-row-trigger'));
      if (trigger) this.scrollIntoViewNearest(trigger as HTMLElement, false);
      this.updateAriaActiveDescendant();
      return;
    }

    if (this.highlightedIndex < 0) return;

    // In the flyout panel only the open group's options are rendered: open the highlighted
    // option's group, and finish once it has rendered. Through the controller, so a hover timer
    // left running by the pointer can't close or switch the group the keys just moved into.
    if (this.showsGroupedPanel) {
      const selectable = this.filteredItems.filter(item => item.tagName === 'OPTION') as HTMLOptionElement[];
      const group = parentOptgroupOf(selectable[this.highlightedIndex]);
      const changed = group !== this.openGroup;
      if (group !== null) {
        this.flyout.open(group);
      } else {
        this.flyout.reset();
        this.openGroup = null;
      }
      if (changed) {
        this.pendingOptionFocus = true;
        return;
      }
    }

    const optionElements = this.listboxEl.querySelectorAll('[role="option"]');
    // By index, not position: the flyout panel renders only some options.
    const currentOption = this.listboxEl.querySelector(
      `[data-option-index="${this.highlightedIndex}"]`,
    ) as HTMLElement | null;

    if (currentOption) {
      // Check if any option currently has focus OR if we're in arrow-key navigation mode
      const hasOptionFocus = Array.from(optionElements).some(el => el === document.activeElement);

      // The panel's search field keeps focus and points at the option with aria-activedescendant,
      // and so does the trigger over the grouped panel, whose group rows can't take focus and
      // whose options are hidden while a flyout is placed.
      const shouldFocusOption =
        !this.usesBodyPortal &&
        !this.usesPanelSearch &&
        !this.showsGroupedPanel &&
        !this.openingOnSelection &&
        (hasOptionFocus || this.isArrowKeyNavigationMode);

      if (shouldFocusOption) {
        currentOption.focus();
      }

      // Always scroll the option into view; in a flyout, by scrolling the flyout rather than the page.
      // Opening on a selection centers it, in a flyout as in the list, and brings the group's own row
      // into the list too.
      const flyout = currentOption.closest('.pds-combobox__flyout') as HTMLElement | null;
      if (flyout) {
        // A flyout whose row the panel has scrolled away stays hidden, with nothing to sit beside:
        // bring the row into the panel first, centered as the list centers an option.
        if (this.openingOnSelection) {
          const rowTrigger = flyout.closest('[role="treeitem"]')?.querySelector<HTMLElement>('.pds-combobox__group-row-trigger');
          if (rowTrigger) this.centerInList(rowTrigger);
        }
        this.flyout.reveal(flyout, currentOption, this.openingOnSelection);
      } else if (this.openingOnSelection) {
        this.centerInList(currentOption);
      } else {
        this.scrollIntoViewNearest(currentOption, true);
      }
      this.openingOnSelection = false;
    }

    // Always update aria-activedescendant on the trigger element
    this.updateAriaActiveDescendant();
  }

  /** The highlighted group row in the grouped panel, or null while an option is highlighted. */
  private get highlightedGroupRow(): HTMLOptGroupElement | null {
    if (!this.showsGroupedPanel) return null;
    if (this.highlightedIndex < 0) return this.highlightedGroup;
    // An option left highlighted in a flyout that has since closed shows as its group's row.
    const current = this.currentPanelItem();
    return typeof current === 'number' ? null : current;
  }

  /**
   * The id of the highlighted option or group row, only while it's rendered. In the flyout panel
   * an option in a closed group isn't in the DOM, and drilled into a group the other groups' rows
   * aren't; `aria-activedescendant` must not point at a missing element.
   */
  private get activeDescendantId(): string | undefined {
    if (!this.isOpen) return undefined;
    const groupRow = this.highlightedGroupRow;
    if (groupRow !== null) {
      const drilledIntoAnother = this.effectiveGroupDisplay === 'drill-in' && this.openGroup !== null && this.openGroup !== groupRow;
      return drilledIntoAnother ? undefined : this.groupDomId(groupRow);
    }
    if (this.highlightedIndex < 0) return undefined;
    if (this.showsGroupedPanel) {
      const selectable = this.filteredItems.filter(item => item.tagName === 'OPTION') as HTMLOptionElement[];
      const group = parentOptgroupOf(selectable[this.highlightedIndex]);
      if (group !== null && group !== this.openGroup) return undefined;
    }
    return this.optionDomId(this.highlightedIndex);
  }

  /** Points the focused element's aria-activedescendant at the highlighted option, or clears it. */
  private updateAriaActiveDescendant() {
    // With panel search, the element with focus owns it, not the trigger: the search field, or
    // the list while a drilled-in group hides the field.
    const target = this.usesPanelSearch ? (this.hidesPanelSearch ? this.panelTreeEl : this.panelSearchEl) : this.triggerEl;
    if (!target) return;
    const id = this.activeDescendantId;
    if (id !== undefined) {
      target.setAttribute('aria-activedescendant', id);
    } else {
      target.removeAttribute('aria-activedescendant');
    }
  }

  /**
   * Focus management helper - restores focus to the trigger element. Deferred a tick so it runs
   * after the state change that triggered it finishes rendering. Re-checks what holds focus when
   * the timer fires: if a caller has since moved focus to a specific other element (e.g.
   * `await`ing the public `close()` method, then focusing another field), that focus wins and this
   * restore is skipped instead of yanking it back to the trigger. Focus that fell back to `<body>`
   * or to the combobox's own host element in the meantime -- the browser's default when this same
   * teardown removed whatever actually held it, such as a filter input or a body-portaled panel --
   * doesn't count as that, and still gets restored to the trigger. The host is read from the
   * combobox's own root, since inside another component's shadow DOM `document.activeElement` is
   * that component's host instead.
   */
  private restoreFocusToTrigger() {
    setTimeout(() => {
      const active = document.activeElement;
      const rootActive = (this.el.getRootNode() as Document | ShadowRoot).activeElement;
      if (active && active !== document.body && rootActive !== this.el) return;

      if (this.inputEl) {
        this.inputEl.focus({ preventScroll: true });
      } else if (this.triggerEl) {
        this.triggerEl.focus({ preventScroll: true });
      }
    }, 0);
  }

  /**
   * Returns the `value` of the selected option, or `null` when none is selected.
   */
  @Method()
  async getSelectedValue(): Promise<string | null> {
    return this.selectedOption ? this.selectedOption.value : null;
  }

  /**
   * Clears the selected value and resets the component. Works while disabled too, as setting a
   * native control's value from script does. Emits `pdsComboboxChange` with an empty `value` and a
   * `null` `item` when something was selected or typed.
   */
  @Method()
  async clear() {
    const hadValue = this.value !== '' || this.displayText !== '';

    this.clearSelection();

    if (hadValue) {
      this.pdsComboboxChange.emit({ value: '', item: null });
    }
  }

  /**
   * Opens the dropdown as a click on the trigger would: focuses the trigger, lists the options,
   * fetches the first page with `async-url` if nothing has loaded, and highlights the selected
   * option, scrolled to the center of the list (or its flyout) when out of view, or the first enabled
   * one (nothing, until `async-url` options have loaded). Unlike an opening arrow key, it doesn't turn on the keyboard highlight ring or move focus
   * into the list for `button`/`chip` triggers. Does nothing while already open, disabled, or while
   * the trigger can't take focus (a hidden, `inert` or `visibility: hidden` host): nothing could
   * focus out of it again to close it.
   */
  @Method()
  async open() {
    if (this.disabled || this.isOpen) return;

    this.setFocus();
    // Read from the combobox's own root: document.activeElement stops at the outermost shadow
    // host. Stencil's mock-doc doesn't move focus, so spec tests skip the check.
    if (!isSpecTest() && (this.el.getRootNode() as Document | ShadowRoot).activeElement !== this.el) return;
    this.openDropdown();
    if (this.trigger === 'button' || this.trigger === 'chip') {
      this.isArrowKeyNavigationMode = true;
    }
    setTimeout(() => {
      this.openDropdownPositioning();
      if (this.trigger === 'input' && this.expandFilterListWhileOpen && this.inputEl) {
        this.inputEl.select();
      }
    }, 0);
  }

  /**
   * Closes the dropdown without picking an option, the same as it closing when focus leaves the
   * combobox: a typed filter that was never committed reverts to the selected option's label, and
   * focus returns to the trigger when it was inside the dropdown. Does nothing while already
   * closed.
   */
  @Method()
  async close() {
    if (!this.isOpen) return;

    const shadowActive = this.el.shadowRoot?.activeElement ?? null;
    const focusInDropdown =
      !!this.portalEl?.shadowRoot?.activeElement || (!!shadowActive && !!this.listboxEl?.contains(shadowActive));

    this.isOpen = false;
    this.highlightedIndex = -1;
    this.clearExpandFilterList();
    this.isArrowKeyNavigationMode = false;
    this.updateAriaActiveDescendant();

    if (this.selectedOption && this.displayText !== this.getOptionLabel(this.selectedOption)) {
      this.displayText = this.getOptionLabel(this.selectedOption);
    }

    if (focusInDropdown) this.restoreFocusToTrigger();
  }

  private clearSelection() {
    this.displayText = '';
    this.setSelectedOption(null);
    this.value = '';
    this.filterOptions();
    this.updateFormValue('');
  }

  // Event handler for option click
  private onOptionClick = (event: Event) => {
    const idx = Number((event.currentTarget as HTMLElement).getAttribute('data-option-index'));
    const selectableOptions = this.filteredItems.filter(item => item.tagName === 'OPTION') as HTMLOptionElement[];
    const option = selectableOptions[idx];
    if (isOptionDisabled(option)) return;
    this.handleOptionClick(option);
    // The search field closes with the panel; send focus back to the trigger instead of losing it.
    // (Enter and Space already restore focus in the key handler.)
    if (this.usesPanelSearch) this.restoreFocusToTrigger();
  };

  // Event handler for mouse enter on option
  private onOptionMouseEnter = (event: MouseEvent) => {
    const moved = this.pointerMoved(event);
    // While the keys move the highlight, the list or page can scroll an option under a pointer that hasn't moved,
    // and the browser reports that as an enter. Only moving the pointer takes the highlight back.
    if (this.keyboardNavigating && !moved) return;
    this.highlightOptionByPointer(event.currentTarget as HTMLElement);
  };

  private onOptionMouseMove = (event: MouseEvent) => {
    if (this.pointerMoved(event) && this.keyboardNavigating) this.highlightOptionByPointer(event.currentTarget as HTMLElement);
  };

  /**
   * Where the pointer last was over the component, in the viewport. A scroll moves what's under the pointer but not
   * this, so an option the scroll brings under it reports the same place.
   */
  private pointerX?: number;
  private pointerY?: number;

  private trackPointer = (event: MouseEvent) => {
    this.pointerMoved(event);
  };

  private pointerMoved(event: MouseEvent): boolean {
    const moved = this.pointerX !== undefined && (this.pointerX !== event.clientX || this.pointerY !== event.clientY);
    this.pointerX = event.clientX;
    this.pointerY = event.clientY;
    return moved;
  }

  private highlightOptionByPointer(row: HTMLElement) {
    this.highlightedIndex = Number(row.getAttribute('data-option-index'));
    this.keyboardNavigating = false;
  }

  // Group rows in the flyout panel carry their group's index, as options carry theirs.
  private groupFromEvent(event: Event): HTMLOptGroupElement | null {
    const index = Number((event.currentTarget as HTMLElement).getAttribute('data-group-index'));
    return this.renderedGroups[index]?.optgroup ?? null;
  }

  private onGroupRowMouseEnter = (event: Event) => {
    const group = this.groupFromEvent(event);
    if (group !== null) this.flyout.enter(group);
  };

  private onGroupRowMouseLeave = (event: Event) => {
    const group = this.groupFromEvent(event);
    if (group !== null) this.flyout.leave(group);
  };

  // The pointer highlights a group's row as it does an option, so the keys carry on from there.
  private onGroupRowTriggerMouseEnter = (event: Event) => {
    const group = this.groupFromEvent(event);
    if (group !== null) this.highlightGroupRowByPointer(group);
  };

  private onGroupBackMouseEnter = () => {
    if (this.openGroup !== null) this.highlightGroupRowByPointer(this.openGroup);
  };

  private highlightGroupRowByPointer(group: HTMLOptGroupElement) {
    this.highlightedIndex = -1;
    this.highlightedGroup = group;
    this.keyboardNavigating = false;
    // So revealing this row again later is announced again.
    this.revealedGroupLabel = null;
  }

  private onGroupRowClick = (event: Event) => {
    const group = this.groupFromEvent(event);
    if (group === null) return;
    this.flyout.open(group);
    // Highlight the group's first option, so the arrow keys carry on from the group just opened
    // rather than from wherever the highlight was before.
    const first = this.renderedGroups.find(entry => entry.optgroup === group)?.options[0];
    if (first !== undefined) {
      this.highlightedIndex = first.index;
      this.updateAriaActiveDescendant();
    }
  };

  // Prevent blur on mousedown
  private onOptionMouseDown = (event: Event) => {
    event.preventDefault();
  };

  // Event handler for option keyboard events
  private onOptionKeyDown = (event: KeyboardEvent) => {
    // The option goes when Tab closes the list, so Tab leaves from the trigger: Shift+Tab stops
    // there, and Tab carries on past it.
    if (event.key === 'Tab') {
      this.triggerEl?.focus();
      if (event.shiftKey) event.preventDefault();
    }
    // Delegate to main keyboard handler
    this.handleKeyDown(event);
  };

  // Get the label of the selected option
  private get selectedLabel(): string {
    return this.displayText || '';
  }

  // Get the layout content of the selected option for button trigger
  private get selectedLayoutContent(): string {
    return this.selectedOptionLayoutContent;
  }

  // Check if selected option has layout
  private get selectedHasLayout(): boolean {
    return this.selectedOption ? this.isOptionLayout(this.selectedOption) : false;
  }

  // Extract chip sentiment from selected option's attributes, layout content, or slotted trigger content
  private get selectedChipSentiment(): ChipSentimentType {
    // First priority: Check selected option's chip attributes (new automatic approach)
    if (this.selectedOption && this.isOptionChip(this.selectedOption)) {
      const sentiment = this.selectedOption.getAttribute('chip-sentiment') as ChipSentimentType;
      if (sentiment) return sentiment;
    }

    // Second priority: Check selected option's layout content (existing custom layout approach)
    if (this.selectedOption && this.isOptionLayout(this.selectedOption)) {
      const chipElement = this.selectedOption.querySelector('pds-chip');
      const sentiment = chipElement?.getAttribute('sentiment') as ChipSentimentType;
      if (sentiment) return sentiment;
    }

    // Third priority: Check if we have custom trigger content with a chip (initial state)
    if (this.customTriggerContent) {
      const slottedChip = this.el.querySelector('pds-chip[slot="trigger-content"]');
      if (slottedChip) {
        const sentiment = slottedChip.getAttribute('sentiment') as ChipSentimentType;
        if (sentiment) return sentiment;
      }
    }

    // Fallback: Use component props
    return this.chipSentiment;
  }


  // Extract chip large from selected option's attributes, layout content, or slotted trigger content
  private get selectedChipLarge(): boolean {
    // First priority: Check selected option's chip attributes (new automatic approach)
    if (this.selectedOption && this.isOptionChip(this.selectedOption)) {
      if (this.selectedOption.hasAttribute('chip-large')) return true;
    }

    // Second priority: Check selected option's layout content (existing custom layout approach)
    if (this.selectedOption && this.isOptionLayout(this.selectedOption)) {
      const chipElement = this.selectedOption.querySelector('pds-chip');
      if (chipElement?.getAttribute('size') === 'lg') return true;
    }

    // Third priority: Check if we have custom trigger content with a chip (initial state)
    if (this.customTriggerContent) {
      const slottedChip = this.el.querySelector('pds-chip[slot="trigger-content"]');
      if (slottedChip && slottedChip.getAttribute('size') === 'lg') {
        return true;
      }
    }

    // Fallback: Use component props
    return this.chipLarge;
  }

  // Extract chip icon from selected option's attributes, layout content, or slotted trigger content
  private get selectedChipIcon(): string | undefined {
    // First priority: Check selected option's chip attributes (new automatic approach)
    if (this.selectedOption && this.isOptionChip(this.selectedOption)) {
      const icon = this.selectedOption.getAttribute('chip-icon');
      if (icon) return icon;
    }

    // Second priority: Check selected option's layout content (existing custom layout approach)
    if (this.selectedOption && this.isOptionLayout(this.selectedOption)) {
      const chipElement = this.selectedOption.querySelector('pds-chip');
      const icon = chipElement?.getAttribute('icon');
      if (icon) return icon;
    }

    // Third priority: Check if we have custom trigger content with a chip (initial state)
    if (this.customTriggerContent) {
      const slottedChip = this.el.querySelector('pds-chip[slot="trigger-content"]');
      if (slottedChip) {
        const icon = slottedChip.getAttribute('icon');
        if (icon) return icon;
      }
    }

    // Fallback: Use component props
    return this.chipIcon;
  }

  // Extract chip dot from selected option's attributes, layout content, or slotted trigger content
  private get selectedChipDot(): boolean {
    // First priority: Check selected option's chip attributes (new automatic approach)
    if (this.selectedOption && this.isOptionChip(this.selectedOption)) {
      if (this.selectedOption.hasAttribute('chip-dot')) return true;
    }

    // Second priority: Check selected option's layout content (existing custom layout approach)
    if (this.selectedOption && this.isOptionLayout(this.selectedOption)) {
      const chipElement = this.selectedOption.querySelector('pds-chip');
      if (chipElement?.hasAttribute('dot')) return true;
    }

    // Third priority: Check if we have custom trigger content with a chip (initial state)
    if (this.customTriggerContent) {
      const slottedChip = this.el.querySelector('pds-chip[slot="trigger-content"]');
      if (slottedChip && slottedChip.hasAttribute('dot')) {
        return true;
      }
    }

    // Fallback: Use component props
    return this.chipDot;
  }

  // Handler for button trigger click
  private onButtonTriggerClick = () => {
    // The button and chip triggers are divs, so a click reaches them even while disabled.
    if (this.disabled) return;
    if (!this.isOpen) {
      this.openDropdown();
      // For button trigger, prepare for arrow-key navigation mode
      this.isArrowKeyNavigationMode = true;
      setTimeout(() => this.openDropdownPositioning(), 0);
    } else {
      this.isOpen = false;
      // Reset navigation mode when closing
      this.clearExpandFilterList();
      this.isArrowKeyNavigationMode = false;
    }
  };

  /**
   * With `async-url`, fetches when the dropdown opens: the first page if nothing has loaded.
   * The panel's search field opens empty, so results left from the last search are refetched for
   * an empty query.
   */
  private fetchAsyncOptionsOnOpen() {
    if (!this.asyncUrl) return;
    if (this.usesPanelSearch && (this.internalOptions.length === 0 || this.lastFetchedQuery !== '')) {
      this.debouncedFetchAsyncOptions('', 1);
    } else if (this.internalOptions.length === 0) {
      this.debouncedFetchAsyncOptions(this.showsSlottedName ? '' : this.displayText, 1);
    }
  }

  // Handler for button trigger keyboard events
  private onButtonTriggerKeyDown = (e: KeyboardEvent) => {
    // Disabled takes it out of the tab order, but setFocus() or a click can still focus it.
    if (this.disabled) {
      // Keep Space from scrolling the page, as on a native disabled button.
      if (e.key === ' ') e.preventDefault();
      return;
    }
    // Escape closes an open group before the dropdown. Other keys reach the tree through handleKeyDown.
    if (this.isOpen && e.key === 'Escape' && this.handleGroupedPanelKey(e)) return;
    if ((e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown' || e.key === 'ArrowUp') && !this.isOpen) {
      e.preventDefault();
      e.stopPropagation(); // Prevent the event from bubbling and triggering click
      this.keyboardNavigating = true;
      this.openDropdown();
      setTimeout(() => {
        this.openDropdownPositioning();
        // For all button trigger keyboard opening, focus the first option so subsequent navigation works
        this.focusFirstOptionForArrowKeys();
      }, 0);
    } else if (e.key === 'Escape') {
      // Only an open dropdown claims Escape; a closed one leaves it to a modal or popover around it. A cut
      // trigger label's tooltip, while open, takes that Escape first, as every truncation tooltip does.
      if (this.isOpen) {
        e.preventDefault();
        this.isOpen = false;
        this.highlightedIndex = -1;
        this.clearExpandFilterList();
        this.updateAriaActiveDescendant(); // Clear aria-activedescendant
        this.restoreFocusToTrigger();
      }
    } else if (this.isOpen) {
      // Delegate other keys to main keyboard handler when dropdown is open
      this.handleKeyDown(e);
    }
  };

  // Handler for button trigger keyup events - prevents space key from triggering synthetic click
  private onButtonTriggerKeyUp = (e: KeyboardEvent) => {
    if (e.key === ' ') {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  // Close dropdown when focus leaves the combobox
  private onComboboxFocusOut = (event: FocusEvent) => {
    const relatedTarget = event.relatedTarget as Node | null;

    const isRelatedTargetInListbox =
      relatedTarget &&
      (this.listboxEl?.contains(relatedTarget) || this.portalEl?.contains(relatedTarget));
    // `contains` doesn't cross into the shadow root, where the trigger lives; with panel search,
    // focus leaves the search field for the trigger whenever it's clicked to close.
    const isRelatedTargetInCombobox =
      relatedTarget !== null && (this.el.contains(relatedTarget) || !!this.el.shadowRoot?.contains(relatedTarget));

    // Don't close if focus is moving to an option in the listbox or staying within the combobox
    if (!isRelatedTargetInCombobox && !isRelatedTargetInListbox) {
      this.isOpen = false;
      this.highlightedIndex = -1;
      this.clearExpandFilterList();
      this.isArrowKeyNavigationMode = false; // Reset arrow-key navigation mode
      this.updateAriaActiveDescendant(); // Clear aria-activedescendant

      // If there's a selected option but the display text doesn't match, restore the selected option's display text
      if (this.selectedOption && this.displayText !== this.getOptionLabel(this.selectedOption)) {
        this.displayText = this.getOptionLabel(this.selectedOption);
        // The @Watch('selectedOption') will handle value and form internals if needed
      }
    }
  };

  /** A pick that fills the field from its placeholder fades in; a value it loads with doesn't. */
  private fadesValueIn = false;

  private handleOptionClick(option: HTMLOptionElement) {
    if (isOptionDisabled(option)) return;
    if (this.selectedIcon === null) this.fadesValueIn = true;
    // A native select fires no change when the option already selected is picked again.
    const changed = option.value !== this.value;
    // Update reactive state - single source of truth
    // The @Watch('selectedOption') will handle displayText, value, and form internals
    this.setSelectedOption(option);
    // Re-picking the option already selected doesn't run the selectedOption watcher, so a value
    // cleared from script would otherwise stay empty while both change events report the pick.
    this.value = option.value;

    this.isOpen = false;
    this.clearExpandFilterList();
    const item = this.optionItems.get(option);
    this.pdsComboboxChange.emit({
      value: option.value,
      // Copied because the list is rebuilt from these objects.
      item: item !== undefined ? { ...item, id: item.id, text: item.text } : { id: option.value, text: this.getOptionLabel(option) },
    });
    if (changed) emitNativeChange(this.el);
  }

  /**
   * The row shown while options load, at the top of the list or of a drilled-in group's options. While options are
   * listed there, only when no search field shows a cue instead (a button or chip trigger without `panel-search`, or
   * a drilled-in group): beside a search field, a row above the options would push them down on every search.
   */
  private renderLoadingRow(listsOptions: boolean) {
    // The next page's cue is the load-more row. A first page reloading with no search to show the cue beside keeps
    // this row: nothing is typed there, so nothing jumps per keystroke.
    if (!this.loading || (listsOptions && (this.hasSearchCue || !this.reloadsFirstPage))) return null;
    const hasSlottedLoading = !this.usesBodyPortal && !!this.el.querySelector('[slot="loading"]');
    return (
      <li class="pds-combobox__loading" role="presentation">
        {hasSlottedLoading ? <slot name="loading" /> : <pds-loader size="xs" />}
      </li>
    );
  }

  /**
   * The row after the last option while more can load, inside whatever scrolls them. It stays while the next page
   * loads, so the options above it keep their place.
   */
  private renderLoadMoreRow(listsOptions: boolean) {
    if (!this.hasMore) return null;
    // A search refreshing the first page isn't loading the next one, so the row waits for its answer.
    if (this.loading && (!listsOptions || this.reloadsFirstPage)) return null;
    // Hidden from assistive tech: a listbox holds only options and groups, and the loader is a live region that
    // would sit in it. The row is there for the scroll that loads more; the status beside the listbox announces it.
    return (
      <li class="pds-combobox__load-more" role="presentation" aria-hidden="true">
        <pds-loader size="var(--pine-dimension-sm)" />
      </li>
    );
  }

  /** Drilled into a group: the group and its place among the panel's entries; otherwise null. */
  private drilledInEntry(entries: PanelEntry[]) {
    if (this.effectiveGroupDisplay !== 'drill-in' || this.openGroup === null) return null;
    const position = entries.findIndex(entry => entry.kind === 'group' && entry.group.optgroup === this.openGroup);
    const open = entries[position];
    return open?.kind === 'group' ? { group: open.group, position } : null;
  }

  private handleScroll = (e: Event) => {
    // The keyboard's tooltip is anchored where its option was: hide it while the list scrolls, and
    // bring it back beside the option once the scrolling stops.
    if (this.keyboardTooltip !== undefined) this.showKeyboardTooltip(this.keyboardTooltip, { reopen: true });
    const target = e.target as HTMLElement;
    const scrollBottom = target.scrollHeight - target.scrollTop - target.clientHeight;

    // Opening on a selection near the bottom already asked for this scroll's page.
    if (this.skipScrollPage) {
      this.skipScrollPage = false;
      return;
    }
    // Load more when near bottom (within 50px)
    if (scrollBottom < 50) this.loadNextPage();
  };

  /**
   * Asks for the page after the loaded ones, once. Scrolling near the bottom asks, and so does the keyboard
   * reaching the last loaded option: arrowing scrolls only that option into view, so how close that leaves the
   * list to its bottom depends on the rows below it, and without `max-height` the list doesn't scroll at all.
   * The keyboard, and opening on a selection near the bottom, keep the highlight once the page appends.
   */
  private loadNextPage({ keepHighlight = false } = {}) {
    if (!this.asyncUrl || !this.hasMore || this.loading) return;
    // A fetch is already on its way: this same next page, asked for again before its debounce ran out, or a new
    // search, which the next page of the old results mustn't replace.
    if (this.fetchDebounceTimer !== undefined) return;
    // The query the loaded options came from: the field can show other text, such as the chosen option's label.
    const query = this.lastFetchedQuery;
    const page = this.currentPage + 1;
    if (this.failedPage?.query === query && this.failedPage.page === page) return;
    this.keyboardPage = keepHighlight ? page : undefined;
    this.keyboardPageValue = keepHighlight ? this.highlightedOptionValue() : undefined;
    this.pdsComboboxLoadOptions.emit({ query, page });
    this.debouncedFetchAsyncOptions(query, page);
  }

  private renderDropdown() {
    if (!this.isOpen) {
      return null;
    }

    const hasSlottedEmpty = !this.usesBodyPortal && !!this.el.querySelector('[slot="empty"]');
    // Drilled in, the group's options scroll under the row back, so their loading rows go with them.
    const drilledIn = this.showsGroupedPanel && this.drilledInEntry(this.panelEntries()) !== null;

    const selectableOptions = this.filteredItems.filter(item => item.tagName === 'OPTION') as HTMLOptionElement[];

    const withSearch = this.usesPanelSearch;
    // While a drilled-in group hides the search field, the list takes focus in its place.
    const listTakesFocus = this.hidesPanelSearch;
    const list = (
      <ul
        key="panel-list"
        class={{
          'pds-combobox__listbox': !withSearch,
          'pds-combobox__listbox-options': withSearch,
          'pds-combobox__listbox-options--drilled-in': listTakesFocus,
          'pds-combobox__listbox--grouped': this.groupDisplay !== 'inline',
          'pds-combobox__listbox--drill-in': this.drillDirection === 'in',
          'pds-combobox__listbox--drill-out': this.drillDirection === 'out',
          'pds-combobox__listbox--pointer-hover': this.pointerCanHover,
          'pds-combobox__listbox--truncate': this.truncate,
        }}
        onAnimationEnd={this.onDrillAnimationEnd}
        onPointerMove={this.onPanelPointer}
        onPointerDown={this.onPanelPointer}
        role={this.showsGroupedPanel ? 'tree' : 'listbox'}
        id={this.listboxId}
        aria-label={this.label || 'Options'}
        aria-multiselectable="false"
        // Busy only while there's no row to reach: some screen readers stop announcing a busy list.
        aria-busy={this.loading && !this.listsOptions ? 'true' : undefined}
        // Focusable but out of the tab order with panel search, so it can take focus when a
        // drilled-in group hides the field. Dropping it while focused would blur the list and close.
        tabIndex={withSearch ? -1 : undefined}
        aria-activedescendant={listTakesFocus ? this.activeDescendantId : undefined}
        onKeyDown={withSearch ? this.onPanelTreeKeyDown : undefined}
        ref={el => {
          if (withSearch) this.panelTreeEl = el as HTMLElement;
          else this.listboxEl = el as HTMLElement;
        }}
        onScroll={this.handleScroll}
      >
        {!drilledIn && this.renderLoadingRow(this.listsOptions)}

        {!this.loading && this.filteredItems.length === 0 && (
          <li class="pds-combobox__empty" role="presentation">
            {hasSlottedEmpty ? (
              <slot name="empty" />
            ) : (
              <span>{this.noOptionsFoundLabel}</span>
            )}
          </li>
        )}

        {this.showsGroupedPanel ? this.renderGroupedPanel() : this.renderListboxItems(selectableOptions.length)}

        {!drilledIn && this.renderLoadMoreRow(this.listsOptions)}
      </ul>
    );

    if (!withSearch) return list;

    // The search field sits above the list; the wrapper is what's positioned and portaled.
    return (
      <div
        class="pds-combobox__listbox pds-combobox__listbox--with-search"
        ref={el => (this.listboxEl = el as HTMLElement)}
        onAnimationEnd={this.onDrillAnimationEnd}
        onMouseDown={this.onPanelMouseDown}
        // Portaled, the panel sits outside .pds-combobox, so its focusout wouldn't reach that handler.
        onFocusout={this.usesBodyPortal ? this.onComboboxFocusOut : undefined}
      >
        {!listTakesFocus && this.renderPanelSearch()}
        {list}
      </div>
    );
  }

  // A press on the panel's padding, captions or status rows keeps focus in the search field;
  // otherwise it would blur the field, closing a portaled panel or stranding the keys.
  private onPanelMouseDown = (event: MouseEvent) => {
    if (event.target !== this.panelSearchEl) event.preventDefault();
  };

  /**
   * The listbox's items. Each optgroup's options sit in a `group` named for it, as in
   * `pds-multiselect`, so assistive tech announces the group on entering it; a `pds-text` label
   * stays a caption above the options that follow it.
   */
  private renderListboxItems(setSize: number) {
    const rendered = [];
    let optionIndex = 0;
    let group: { optgroup: HTMLOptGroupElement; key: string; options: unknown[]; members: HTMLOptionElement[] } | null = null;

    const closeGroup = () => {
      if (group === null) return;
      const { optgroup, key, options, members } = group;
      const groupIcon = groupIconOf(optgroup);
      const badge = groupBadgeOf(optgroup);
      // As in the grouped displays: disabled when there's nothing left in it to choose.
      const disabled = members.length > 0 && members.every(member => isOptionDisabled(member));
      rendered.push(
        <li
          key={key}
          class={{ 'pds-combobox__group': true, 'pds-combobox__group--disabled': disabled }}
          role="group"
          aria-label={badge === null ? optgroup.label : `${optgroup.label}, ${badge.label}`}
          aria-disabled={disabled ? 'true' : undefined}
        >
          <div
            class={{
              'pds-combobox__group-label': true,
              'pds-combobox__group-label--with-icon': groupIcon !== null,
              'pds-combobox__group-label--with-badge': badge !== null,
            }}
            aria-hidden="true"
          >
            {groupIcon !== null && (
              // `name`, not `icon`: `icon` also loads URLs and data: SVGs, unsanitized.
              <pds-icon name={groupIcon} size="small" aria-hidden="true" class="pds-combobox__group-icon" />
            )}
            {badge === null ? optgroup.label : <span class="pds-combobox__group-label-text">{optgroup.label}</span>}
            {this.renderBadge(badge, 'pds-combobox__group-badge')}
          </div>
          <ul class="pds-combobox__group-list" role="presentation">
            {options}
          </ul>
        </li>,
      );
      group = null;
    };

    this.filteredItems.forEach((item, itemIdx) => {
      if (item.tagName === 'OPTGROUP') {
        closeGroup();
        group = { optgroup: item as HTMLOptGroupElement, key: `optgroup-${itemIdx}`, options: [], members: [] };
      } else if (item.tagName === 'PDS-TEXT') {
        closeGroup();
        rendered.push(
          <li key={`pds-text-${itemIdx}`} class="pds-combobox__group-label" role="presentation">
            {(item as HTMLPdsTextElement).textContent}
          </li>,
        );
      } else if (item.tagName === 'OPTION') {
        const option = item as HTMLOptionElement;
        if (group !== null && parentOptgroupOf(option) !== group.optgroup) closeGroup();
        const rendering = this.renderOption(option, optionIndex, { posinset: optionIndex + 1, setsize: setSize });
        optionIndex++;
        if (group !== null) {
          group.options.push(rendering);
          group.members.push(option);
        } else {
          rendered.push(rendering);
        }
      }
    });
    closeGroup();
    return rendered;
  }

  /** `panelSearch` applies to the triggers that can't be typed into. */
  private get usesPanelSearch(): boolean {
    return this.panelSearch && this.trigger !== 'input';
  }

  /** `groupDisplay`, with `flyout` drilling in when there's no room beside the dropdown. */
  private get effectiveGroupDisplay(): 'inline' | 'flyout' | 'drill-in' {
    return this.groupDisplay === 'flyout' && this.flyoutFallback ? 'drill-in' : this.groupDisplay;
  }

  /**
   * The popup's role, for the triggers' `aria-haspopup`: a `tree` while the grouped panel shows
   * groups, and a `listbox` of options otherwise, search results included.
   */
  private get popupRole(): 'tree' | 'listbox' {
    return this.showsGroupedPanel ? 'tree' : 'listbox';
  }

  /**
   * The input trigger's `aria-haspopup`. While closed it names what opening shows: the full list,
   * so the grouped panel in a grouped display, even though the input still holds the selection's
   * label.
   */
  private get inputPopupRole(): 'tree' | 'listbox' {
    if (this.isOpen) return this.popupRole;
    return this.effectiveGroupDisplay === 'inline' ? 'listbox' : 'tree';
  }

  /**
   * The button and chip triggers' `aria-haspopup`. With panel search the trigger opens the panel,
   * which starts as a tree in a grouped display, so typing in the panel doesn't change it.
   */
  private get triggerPopupRole(): 'tree' | 'listbox' {
    if (!this.usesPanelSearch) return this.popupRole;
    return this.groupDisplay === 'inline' ? 'listbox' : 'tree';
  }

  /**
   * Drilled into a group with panel search: the group's row back takes the search field's place,
   * since one group's options don't need searching. Typing searches the whole list again.
   */
  private get hidesPanelSearch(): boolean {
    return this.usesPanelSearch && this.showsGroupedPanel && this.effectiveGroupDisplay === 'drill-in' && this.openGroup !== null;
  }

  /** The grouped panel is showing groups rather than search results. */
  private get showsGroupedPanel(): boolean {
    if (this.effectiveGroupDisplay === 'inline') return false;
    const searching = this.usesPanelSearch
      ? this.panelQuery !== ''
      : this.mode === 'filter' && !this.expandFilterListWhileOpen && this.displayText !== '';
    return !searching;
  }

  private onPanelSearchInput = (event: Event) => {
    this.setPanelQuery((event.target as HTMLInputElement).value);
  };

  private setPanelQuery(query: string) {
    this.panelQuery = query;
    this.clearExpandFilterList();
    this.filterOptions();
    this.scrollListToTop();
    this.emitSearch(this.panelQuery);
    if (this.asyncUrl !== undefined && this.asyncUrl !== '') {
      this.debouncedFetchAsyncOptions(this.panelQuery, 1);
    }
    // The list changes size, so place the dropdown again, as typing in the input trigger does.
    setTimeout(() => this.openDropdownPositioning(), 0);
  }

  // Space, Home and End edit the search text rather than moving through the options.
  private onPanelSearchKeyDown = (event: KeyboardEvent) => {
    if (event.key === ' ' || event.key === 'Home' || event.key === 'End') return;
    if (this.handlePanelTab(event)) return;
    this.handleKeyDown(event);
  };

  /**
   * Keys in the list while a drilled-in group hides the search field. Backspace, like ArrowLeft,
   * steps back to the groups; a character starts a search of the whole list. Characters typed
   * before the search field renders and takes focus still land on the list, so they add to the
   * query rather than starting it again.
   */
  private onPanelTreeKeyDown = (event: KeyboardEvent) => {
    if (this.handlePanelTab(event)) return;
    if (event.key === 'Backspace') {
      event.preventDefault();
      if (!this.leaveDrilledInGroup() && this.panelQuery !== '') this.setPanelQuery(this.panelQuery.slice(0, -1));
      return;
    }
    // AltGr (Ctrl+Alt on Windows) and Option on macOS type characters too; Meta and Ctrl alone are
    // shortcuts.
    if (event.key.length === 1 && event.key !== ' ' && !event.metaKey && (!event.ctrlKey || event.altKey)) {
      event.preventDefault();
      this.flyout.reset();
      // The query first, so leaving the group reads as search results, not a slide back.
      this.setPanelQuery(this.panelQuery + event.key);
      this.openGroup = null;
      return;
    }
    this.handleKeyDown(event);
  };

  // Tab closes the dropdown and lands on the trigger, as Escape does: the focused field or list is
  // about to unmount, so the browser can't tab on from it. The next Tab continues from the trigger.
  private handlePanelTab(event: KeyboardEvent): boolean {
    if (event.key !== 'Tab') return false;
    event.preventDefault();
    this.handleKeyDown(event);
    this.restoreFocusToTrigger();
    return true;
  }

  /** Returns from a drilled-in group to the group list; false when not drilled in. */
  private leaveDrilledInGroup(): boolean {
    if (!this.showsGroupedPanel || this.effectiveGroupDisplay !== 'drill-in' || this.openGroup === null) return false;
    this.collapseToGroup(this.openGroup);
    return true;
  }

  private onGroupBackClick = () => {
    this.leaveDrilledInGroup();
  };

  private renderPanelSearch() {
    return (
      <div
        key="panel-search"
        class={{
          'pds-combobox__panel-search': true,
          // Coming back from a group, the search field slides in with the groups.
          'pds-combobox__panel-search--drill-out': this.drillDirection === 'out',
        }}
      >
        <pds-icon name="search" size="regular" aria-hidden="true" />
        <input
          ref={el => (this.panelSearchEl = el as HTMLInputElement)}
          type="text"
          class="pds-combobox__panel-search-input"
          placeholder={this.searchPlaceholder}
          value={this.panelQuery}
          role="combobox"
          aria-label={this.searchOptionsLabel}
          aria-haspopup={this.popupRole}
          aria-controls={this.listboxId}
          aria-autocomplete="list"
          aria-expanded="true"
          aria-activedescendant={this.activeDescendantId}
          autocomplete="off"
          onInput={this.onPanelSearchInput}
          onKeyDown={this.onPanelSearchKeyDown}
        />
        {this.renderSearchLoader()}
      </div>
    );
  }

  /** Whether the list shows any option, which the loading row, `aria-busy` and the search cue all go by. */
  private get listsOptions() {
    return this.filteredItems.some(item => item.tagName === 'OPTION');
  }

  /**
   * Whether a search field shows, for the reload cue to sit beside: the input trigger or `panel-search`. A
   * drilled-in group hides the panel search, so the list keeps its own loading row there.
   */
  private get hasSearchCue() {
    return this.trigger === 'input' || (this.usesPanelSearch && !this.hidesPanelSearch);
  }

  /** Whether the loading is a first page refreshing the list (or the consumer's own), not the next page. */
  private get reloadsFirstPage() {
    return this.fetchingPage === undefined || this.fetchingPage === 1;
  }

  /** Whether options already listed are reloading: they stay put, so the cue sits by the search instead. */
  private get reloadsListedOptions() {
    return this.isOpen && ((this.loading && this.reloadsFirstPage) || this.awaitingSearch) && this.listsOptions;
  }

  /**
   * A visual cue while listed options reload, beside the search rather than in the list, which stays put. Hidden
   * from assistive tech: the loader is a live region and would announce every search.
   */
  private renderSearchLoader(extraClass?: string) {
    if (!this.reloadsListedOptions) return null;
    return (
      <span class={`pds-combobox__search-loader${extraClass ? ` ${extraClass}` : ''}`} aria-hidden="true">
        <pds-loader size="var(--pine-dimension-sm)" />
      </span>
    );
  }

  /**
   * An option, as a listbox `option` or, given a tree `level`, a `treeitem`. `posinset` and
   * `setsize` place it among its siblings.
   */
  private renderOption(
    option: HTMLOptionElement,
    index: number,
    { posinset, setsize, level }: { posinset: number; setsize: number; level?: number },
  ) {
    const isSelected = this.isOptionSelected(option);
    const isHighlighted = this.highlightedIndex === index;
    const isLayout = this.isOptionLayout(option);
    const isChip = this.isOptionChip(option);
    const isDisabled = isOptionDisabled(option);
    const tree = level !== undefined;
    const badge = isLayout || isChip ? null : optionBadgeOf(option);

    return (
      <li
        key={option.value}
        id={this.optionDomId(index)}
        role={tree ? 'treeitem' : 'option'}
        // A single-select tree marks only the selected item; a listbox marks every option.
        aria-selected={isSelected ? 'true' : tree ? undefined : 'false'}
        aria-disabled={isDisabled ? 'true' : undefined}
        aria-level={level}
        aria-setsize={setsize}
        aria-posinset={posinset}
        // A badged row is named outright, "Example, New": its flex children each read as a block, so
        // a hidden comma between them would come out "Example , New".
        aria-label={
          isLayout || isChip
            ? option.getAttribute('aria-label') || this.getOptionLabel(option)
            : badge && `${this.getOptionLabel(option)}, ${badge.label}`
        }
        // Never a Tab stop: Tab from the trigger would land on an option the close removes.
        tabindex="-1"
        class={{
          'pds-combobox__option': true,
          'pds-combobox__option--highlighted': isHighlighted,
          // The keyboard's place, as on the group rows (`--keyboard`).
          'pds-combobox__option--keyboard': isHighlighted && this.keyboardNavigating,
          'pds-combobox__option--layout': isLayout,
          'pds-combobox__option--chip': isChip,
          'pds-combobox__option--disabled': isDisabled,
          'pds-combobox__option--with-badge': badge !== null,
        }}
        data-option-index={index}
        onMouseDown={this.onOptionMouseDown}
        onClick={this.onOptionClick}
        onMouseEnter={this.onOptionMouseEnter}
        onMouseMove={this.onOptionMouseMove}
        onKeyDown={this.onOptionKeyDown}
      >
        {isLayout ? (
          <pds-box class="pds-combobox__option-layout-wrapper" innerHTML={this.getOptionLayoutContent(option)} />
        ) : isChip ? (
          this.renderOptionChip(option)
        ) : (
          [this.renderOptionLabel(option), this.renderOptionBadge(option)]
        )}
        {isSelected && <pds-icon icon="check" size="regular" aria-hidden="true" class="pds-combobox__option-check" />}
      </li>
    );
  }

  /** Copies an `options` badge to an option's or optgroup's `data-badge*` attributes; only strings count. */
  private setBadgeAttributes(element: HTMLOptionElement | HTMLOptGroupElement, badge: unknown) {
    if (typeof badge !== 'object' || badge === null) return;
    const { label, sentiment, icon } = badge as Record<string, unknown>;
    if (typeof label !== 'string' || label.trim() === '') return;
    element.setAttribute('data-badge', label);
    if (typeof sentiment === 'string') element.setAttribute('data-badge-sentiment', sentiment);
    if (typeof icon === 'string') element.setAttribute('data-badge-icon', icon);
  }

  /** An option's badge, after its text. */
  private renderOptionBadge(option: HTMLOptionElement) {
    return this.renderBadge(optionBadgeOf(option), 'pds-combobox__option-badge');
  }

  /** A badge as a `pds-chip`: after an option's text, or a group's label. */
  private renderBadge(badge: OptionBadge | null, className: string) {
    if (badge === null) return null;
    return (
      <pds-chip
        size="sm"
        sentiment={badge.sentiment}
        // A Pine icon name only, checked by optionBadgeOf; pds-chip's `icon` also loads URLs.
        icon={badge.icon ?? undefined}
        // A long label, often a translated one, truncates rather than squeezing the option's text.
        maxWidth="50%"
        class={className}
      >
        {badge.label}
      </pds-chip>
    );
  }

  /**
   * An option's text, after its `data-icon` when it has one. Beside a badge the text is always
   * wrapped, so it can shrink and wrap rather than push the badge out of the row.
   */
  private renderOptionLabel(option: HTMLOptionElement) {
    const icon = optionIconOf(option);
    const label = this.truncate ? (
      <span key={this.getOptionLabel(option)} class="pds-combobox__option-text">
        {this.getOptionLabel(option)}
      </span>
    ) : this.getOptionLabel(option);
    if (icon === null) {
      return optionBadgeOf(option) === null ? label : <span class="pds-combobox__option-label">{label}</span>;
    }
    return (
      <span class="pds-combobox__option-label">
        {/* `name`, not `icon`: `icon` also loads URLs and data: SVGs, unsanitized. */}
        <pds-icon name={icon} size="regular" aria-hidden="true" class="pds-combobox__option-icon" />
        {label}
      </span>
    );
  }

  /** The grouped panel's rows, in the order the panel draws them and the keyboard moves through. */
  private panelEntries(): PanelEntry[] {
    // Slotted markup is already in order; only options from data record positions.
    if (this.options === undefined && !this.asyncUrl) return buildPanelEntries(this.filteredItems);
    return buildPanelEntries(this.filteredItems, element => this.panelPositions.get(element));
  }

  /**
   * `flyout`: one row per group, its options in a flyout beside it. `drill-in`: the same rows, and
   * an opened group replaces them with its row, drawn as a row back, above its options. Either way
   * it's a tree: the rows and ungrouped options are level 1, a group's options level 2.
   */
  private renderGroupedPanel() {
    const entries = this.panelEntries();
    const setsize = entries.length;

    const drilled = this.drilledInEntry(entries);
    if (drilled) return this.renderGroupBackRow(drilled.group, { posinset: drilled.position + 1, setsize });

    this.renderedGroups = [];
    return entries.map((entry, position) => {
      const placement = { posinset: position + 1, setsize };
      if (entry.kind === 'option') return this.renderOption(entry.option, entry.index, { ...placement, level: 1 });
      this.renderedGroups.push(entry.group);
      return this.renderGroupRow(entry.group, this.renderedGroups.length - 1, placement);
    });
  }

  /** A group's options, as its children in the tree. */
  private renderGroupOptions(group: PanelGroup) {
    return group.options.map(({ option, index }, position) =>
      this.renderOption(option, index, { posinset: position + 1, setsize: group.options.length, level: 2 }),
    );
  }

  /**
   * Drilled into a group: its treeitem, expanded. Its row reads as a way back ("Back: Tag") and
   * leads its options. It leaves out the group's badge: the row is a way back, not a group to
   * choose, and the badge was on the row that opened it. An option's own badge still shows.
   */
  private renderGroupBackRow(group: PanelGroup, { posinset, setsize }: { posinset: number; setsize: number }) {
    const id = this.groupDomId(group.optgroup);
    const disabled = isGroupDisabled(group);
    return (
      <li
        key="group-back"
        id={id}
        class={{
          'pds-combobox__group-back': true,
          'pds-combobox__group-back--disabled': disabled,
          // As the group rows: shaded for the keys, and by `:hover` for the pointer.
          'pds-combobox__group-back--highlighted': this.keyboardNavigating && this.highlightedGroupRow === group.optgroup,
          'pds-combobox__group-back--keyboard': this.keyboardNavigating && this.highlightedGroupRow === group.optgroup,
        }}
        role="treeitem"
        aria-expanded="true"
        aria-disabled={disabled ? 'true' : undefined}
        aria-level={1}
        aria-posinset={posinset}
        aria-setsize={setsize}
        aria-labelledby={`${id}-label`}
      >
        <div
          class="pds-combobox__group-row-trigger pds-combobox__group-back-trigger"
          onMouseDown={this.onOptionMouseDown}
          onMouseEnter={this.onGroupBackMouseEnter}
          onClick={this.onGroupBackClick}
        >
          <span class="pds-combobox__group-row-label" id={`${id}-label`}>
            <pds-icon name="caret-left" size="regular" aria-hidden="true" class="pds-combobox__group-row-caret" />
            <span class="visually-hidden">{this.drillInBackLabel}: </span>
            {group.label}
          </span>
        </div>
        <ul class="pds-combobox__drill-in-options" role="group" aria-label={group.label} onScroll={this.handleScroll}>
          {this.renderLoadingRow(group.options.length > 0)}
          {this.renderGroupOptions(group)}
          {this.renderLoadMoreRow(group.options.length > 0)}
        </ul>
      </li>
    );
  }

  private renderGroupRow(group: PanelGroup, groupIndex: number, { posinset, setsize }: { posinset: number; setsize: number }) {
    const flyout = this.effectiveGroupDisplay === 'flyout';
    const isOpen = flyout && this.openGroup === group.optgroup;
    // `--has-selection` is a state hook only (tests read it), not styled. The fill follows
    // `--highlighted` (always in flyout, in drill-in only for the keys) and a flyout's `--open` row.
    const hasSelection = flyout && group.options.some(({ option }) => this.isOptionSelected(option));
    const isCurrent = this.highlightedGroupRow === group.optgroup;
    const disabled = isGroupDisabled(group);
    const id = this.groupDomId(group.optgroup);

    return (
      <li
        key={`group-${groupIndex}`}
        id={id}
        class={{
          'pds-combobox__group-row': true,
          'pds-combobox__group-row--open': isOpen,
          'pds-combobox__group-row--has-selection': hasSelection,
          'pds-combobox__group-row--highlighted': isCurrent && (flyout || this.keyboardNavigating),
          'pds-combobox__group-row--keyboard': isCurrent && this.keyboardNavigating,
          'pds-combobox__group-row--disabled': disabled,
        }}
        role="treeitem"
        aria-expanded={isOpen ? 'true' : 'false'}
        aria-disabled={disabled ? 'true' : undefined}
        aria-level={1}
        aria-posinset={posinset}
        aria-setsize={setsize}
        // A badged row is named outright, "Facebook, Premium", as a badged option is: labelling it
        // by the label and the chip would read "Facebook Premium", with no pause between them.
        aria-labelledby={group.badge === null ? `${id}-label` : undefined}
        aria-label={group.badge === null ? undefined : `${group.label}, ${group.badge.label}`}
        data-group-index={groupIndex}
        onMouseEnter={flyout ? this.onGroupRowMouseEnter : undefined}
        onMouseLeave={flyout ? this.onGroupRowMouseLeave : undefined}
      >
        {/* A pointer shortcut: every option it reveals is reachable with the arrow keys. */}
        <div
          class="pds-combobox__group-row-trigger"
          data-group-index={groupIndex}
          onMouseDown={this.onOptionMouseDown}
          onMouseEnter={this.onGroupRowTriggerMouseEnter}
          onClick={this.onGroupRowClick}
        >
          <span class="pds-combobox__group-row-label" id={`${id}-label`}>
            {group.icon !== null && (
              // `name`, not `icon`: `icon` also loads URLs and data: SVGs, unsanitized.
              <pds-icon name={group.icon} size="regular" aria-hidden="true" class="pds-combobox__group-icon" />
            )}
            {group.label}
          </span>
          {this.renderBadge(group.badge, 'pds-combobox__group-badge')}
          <pds-icon name="caret-right" size="regular" aria-hidden="true" class="pds-combobox__group-row-caret" />
        </div>
        {isOpen && (
          <ul
            class="pds-combobox__flyout"
            role="group"
            aria-label={group.label}
            style={{ minWidth: this.flyoutMinWidth, maxWidth: this.flyoutMaxWidth }}
          >
            {this.renderGroupOptions(group)}
          </ul>
        )}
      </li>
    );
  }

  // Helper method to render the caret icon
  private renderCaretIcon() {
    return <pds-icon icon="caret-down" aria-hidden="true" class="pds-combobox__button-trigger-chevron" />;
  }

  private get chipTriggerIconSize() {
    return this.selectedChipLarge ? '14px' : '12px';
  }

  private renderChipTriggerCaret() {
    return <pds-icon icon={downSmall} size={this.chipTriggerIconSize} aria-hidden="true" class="pds-combobox__chip-trigger-chevron" />;
  }

  // Helper method to render layout content
  private renderLayoutContent() {
    return (
      <div class="pds-combobox__button-trigger-layout-wrapper" innerHTML={this.selectedLayoutContent} />
    );
  }

  // Helper method to render default text content
  private renderDefaultContent() {
    const icon = this.selectedIcon;
    return (
      <span
        class={{
          'pds-combobox__button-trigger-label': true,
          'pds-combobox__button-trigger-label--placeholder': !this.selectedLabel,
          'pds-combobox__button-trigger-label--with-icon': icon !== null,
          'pds-combobox__button-trigger-label--value-in': icon !== null && this.fadesValueIn,
        }}
      >
        {icon !== null && (
          // `name`, not `icon`: `icon` also loads URLs and data: SVGs, unsanitized.
          <pds-icon name={icon} size="regular" aria-hidden="true" class="pds-combobox__button-trigger-icon" />
        )}
        {this.truncate ? (
          // Keyed so a new label is a new element, which rebinds its tooltip.
          <span key={this.selectedLabel || this.placeholder} class="pds-combobox__button-trigger-text">
            {this.selectedLabel || this.placeholder}
          </span>
        ) : (
          this.selectedLabel || this.placeholder
        )}
      </span>
    );
  }

  /** The selection's icon for the button trigger: the option's own, or else its group's. */
  private get selectedIcon(): string | null {
    const option = this.selectedOption;
    if (!option) return null;
    const optgroup = parentOptgroupOf(option);
    return optionIconOf(option) ?? (optgroup !== null ? groupIconOf(optgroup) : null);
  }

  // Helper method to check if we should show layout content
  private shouldShowLayoutContent(): boolean {
    return this.selectedHasLayout && !!this.selectedLayoutContent;
  }

  // Helper method to build chip trigger CSS classes
  private getChipTriggerClass(): string {
    const classes = ['pds-combobox__chip-trigger'];

    // Add sentiment class
    classes.push(`pds-combobox__chip-trigger--${this.selectedChipSentiment}`);

    // Always use dropdown variant for chip triggers
    classes.push('pds-combobox__chip-trigger--dropdown');

    // Add large class if needed
    if (this.selectedChipLarge) {
      classes.push('pds-combobox__chip-trigger--large');
    }

    // Add dot class if needed
    if (this.selectedChipDot) {
      classes.push('pds-combobox__chip-trigger--dot');
    }

    return classes.join(' ');
  }

  private renderButtonTriggerContent() {
    // Case 1: Custom trigger content with layout priority
    if (this.customTriggerContent) {
      if (this.shouldShowLayoutContent()) {
        return [this.renderLayoutContent(), this.renderCaretIcon()];
      }
      // Fall back to slot content when no layout is available
      return <slot name="trigger-content" />;
    }

    // Case 2: Standard mode with layout content
    if (this.shouldShowLayoutContent()) {
      return [this.renderLayoutContent(), this.renderCaretIcon()];
    }

    // Case 3: Standard mode with default text content
    return [this.renderDefaultContent(), this.renderCaretIcon()];
  }

  private renderChipTriggerContent() {
    // Case 1: Custom trigger content with layout priority
    if (this.customTriggerContent) {
      if (this.shouldShowLayoutContent()) {
        // When using custom layouts, the chip handles its own dropdown arrow
        return this.renderChipTriggerLayoutContent();
      }
      // Fall back to slot content when no layout is available - chip handles its own dropdown arrow
      return <slot name="trigger-content" />;
    }

    // Case 2: Standard mode with layout content
    if (this.shouldShowLayoutContent()) {
      // When using custom layouts, the chip handles its own dropdown arrow
      return this.renderChipTriggerLayoutContent();
    }

    // Case 3: Automatic chip mode - selected option has chip attributes
    if (this.selectedOption && this.selectedOptionChipProps) {
      // Render as chip automatically - chip handles its own dropdown arrow
      return this.renderSelectedOptionAsChip();
    }

    // Case 4: Standard mode with default text content
    // pds-chip has no brand dropdown to match, so a brand trigger keeps the button caret, icon size and dot placement.
    if (this.selectedChipSentiment === 'brand') {
      return [this.renderChipTriggerDefaultContent('regular', true), this.renderCaretIcon()];
    }
    return [this.renderChipTriggerDefaultContent(this.chipTriggerIconSize), this.renderChipTriggerCaret()];
  }

  // Helper method to render selected option as chip for trigger (automatic approach)
  private renderSelectedOptionAsChip() {
    if (!this.selectedOption || !this.selectedOptionChipProps) return null;

    return (
      <pds-chip
        sentiment={this.selectedOptionChipProps.sentiment as any}
        variant="dropdown" // Always use dropdown variant for triggers
        size={this.selectedOptionChipProps.large ? 'lg' : undefined}
        icon={this.selectedOptionChipProps.icon}
        dot={this.selectedOptionChipProps.dot}
        class="pds-combobox__chip-trigger-auto"
      >
        {this.getOptionLabel(this.selectedOption)}
      </pds-chip>
    );
  }

  // Helper method to render chip trigger layout content
  private renderChipTriggerLayoutContent() {
    return (
      <div class="pds-combobox__chip-trigger-layout-wrapper" innerHTML={this.getModifiedLayoutContentForTrigger()} />
    );
  }

  // Helper method to modify layout content for trigger use (ensure dropdown variant)
  private getModifiedLayoutContentForTrigger(): string {
    let content = this.selectedLayoutContent;

    // If the content contains a pds-chip, ensure it has variant="dropdown"
    if (content.includes('<pds-chip')) {
      // Use a temporary div to parse and modify the HTML
      const tempDiv = document.createElement('div');
      tempDiv.innerHTML = content;

      const chipElement = tempDiv.querySelector('pds-chip');
      if (chipElement) {
        chipElement.setAttribute('variant', 'dropdown');
        content = tempDiv.innerHTML;
      }
    }

    return content;
  }

  // Helper method to render chip trigger default content
  private renderChipTriggerDefaultContent(iconSize: string, dotBeforeIcon = false) {
    const dot = this.selectedChipDot && <i class="pds-combobox__chip-trigger-dot" aria-hidden="true" />;
    return (
      <span class="pds-combobox__chip-trigger-label">
        {dotBeforeIcon && dot}
        {this.selectedChipIcon && <pds-icon icon={this.selectedChipIcon} size={iconSize} aria-hidden="true" class="pds-combobox__chip-trigger-icon" />}
        {!dotBeforeIcon && dot}
        {this.selectedLabel || this.placeholder}
      </span>
    );
  }

  // Helper method to render option as chip (new automatic approach)
  private renderOptionChip(option: HTMLOptionElement) {
    const chipProps = this.getOptionChipProps(option);
    return (
      <pds-chip
        sentiment={chipProps.sentiment as any}
        variant="text" // Dropdown options use text variant, not dropdown
        size={chipProps.large ? 'lg' : undefined}
        icon={chipProps.icon}
        dot={chipProps.dot}
        maxWidth={this.truncate ? '100%' : undefined}
        class="pds-combobox__option-chip"
      >
        {this.getOptionLabel(option)}
      </pds-chip>
    );
  }



  // Mirrors pds-multiselect and pds-select: an error message on its own puts the
  // field in an invalid state, so assistive tech agrees with the visual treatment.
  private isInvalid(): boolean {
    return Boolean(this.invalid) || Boolean(this.errorMessage);
  }

  private renderMessages() {
    const hasErrorMessage = Boolean(this.errorMessage);
    const showHelperMessage = Boolean(this.helperMessage) && !hasErrorMessage;

    return [
      showHelperMessage && (
        <p class="pds-combobox__helper" id={messageId(this.componentId, 'helper')}>
          {this.helperMessage}
        </p>
      ),
      hasErrorMessage && (
        <p class="pds-combobox__error" id={messageId(this.componentId, 'error')} aria-live="assertive">
          <pds-icon icon="danger" size="small" aria-hidden="true" />
          {this.errorMessage}
        </p>
      ),
    ];
  }

  render() {
    const triggerClass = [
      'pds-combobox__button-trigger',
      `pds-combobox__button-trigger--${this.triggerVariant}`,
      this.triggerShape === 'input' && 'pds-combobox__button-trigger--input-shape',
      this.truncate && 'pds-combobox__button-trigger--truncate',
    ]
      .filter(Boolean)
      .join(' ');
    const ariaRequired = this.required && !this.usesPanelSearch ? 'true' : undefined;
    return (
      <Host aria-disabled={this.disabled ? 'true' : null} onMouseMove={this.trackPointer}>
        <div class="pds-combobox" tabIndex={-1} onFocusout={this.onComboboxFocusOut} part="combobox">
          {this.hasVisibleLabel && (
            <label
              htmlFor={this.trigger === 'input' ? this.componentId : undefined}
              id={this.labelId}
              class="pds-combobox__label"
              onClick={this.onLabelClick}
            >
              {this.label}
            </label>
          )}
          {this.trigger === 'input' ? (
            <div class="pds-combobox__input-wrapper" style={{ width: this.triggerWidth }}>
              <input
                ref={el => {
                  this.inputEl = el as HTMLInputElement;
                  this.triggerEl = el as HTMLElement;
                }}
                class={{
                  'pds-combobox__input': true,
                  'pds-combobox__input--invalid': this.isInvalid(),
                }}
                type="text"
                role="combobox"
                aria-autocomplete="list"
                aria-haspopup={this.inputPopupRole === 'tree' ? 'tree' : undefined}
                aria-controls={this.listboxId}
                aria-describedby={assignDescription(this.componentId, this.isInvalid(), this.helperMessage, this.errorMessage)}
                aria-invalid={this.isInvalid() ? 'true' : undefined}
                aria-required={ariaRequired}
                aria-activedescendant={this.usesPanelSearch ? undefined : this.activeDescendantId}
                aria-expanded={this.isOpen ? 'true' : 'false'}
                aria-disabled={this.disabled ? 'true' : 'false'}
                aria-label={this.hideLabel ? this.label : undefined}
                id={this.componentId}
                value={this.displayText}
                placeholder={this.placeholder}
                disabled={this.disabled}
                onInput={this.handleInput}
                onClick={this.handleInputClick}
                onKeyDown={this.handleKeyDown}
                autocomplete="off"
                part="input"
              />
              {this.reloadsListedOptions ? (
                this.renderSearchLoader('pds-combobox__input-icon')
              ) : (
                <pds-icon icon="enlarge" aria-hidden="true" class="pds-combobox__input-icon" />
              )}
            </div>
          ) : this.trigger === 'chip' ? (
            <div
              class={this.getChipTriggerClass()}
              style={{ width: this.triggerWidth }}
              role={this.usesPanelSearch ? 'button' : 'combobox'}
              aria-haspopup={this.triggerPopupRole}
              aria-controls={this.listboxId}
              aria-describedby={assignDescription(this.componentId, this.isInvalid(), this.helperMessage, this.errorMessage)}
              aria-invalid={this.isInvalid() ? 'true' : undefined}
              aria-required={ariaRequired}
              aria-activedescendant={this.usesPanelSearch ? undefined : this.activeDescendantId}
              aria-expanded={this.isOpen ? 'true' : 'false'}
              aria-disabled={this.disabled ? 'true' : 'false'}
              aria-label={this.triggerAriaLabel}
              aria-labelledby={this.triggerLabelledBy}
              id={this.componentId}
              tabIndex={this.disabled ? -1 : 0}
              onClick={this.onButtonTriggerClick}
              data-layout={this.customTriggerContent}
              onKeyDown={this.onButtonTriggerKeyDown}
              onKeyUp={this.onButtonTriggerKeyUp}
              ref={el => (this.triggerEl = el as HTMLElement)}
              part="chip-trigger"
            >
              {this.renderChipTriggerContent()}
            </div>
          ) : (
            <div
              class={triggerClass}
              style={{ width: this.triggerWidth }}
              role={this.usesPanelSearch ? 'button' : 'combobox'}
              aria-haspopup={this.triggerPopupRole}
              aria-controls={this.listboxId}
              aria-describedby={assignDescription(this.componentId, this.isInvalid(), this.helperMessage, this.errorMessage)}
              aria-invalid={this.isInvalid() ? 'true' : undefined}
              aria-required={ariaRequired}
              aria-activedescendant={this.usesPanelSearch ? undefined : this.activeDescendantId}
              aria-expanded={this.isOpen ? 'true' : 'false'}
              aria-disabled={this.disabled ? 'true' : 'false'}
              aria-label={this.triggerAriaLabel}
              aria-labelledby={this.triggerLabelledBy}
              id={this.componentId}
              tabIndex={this.disabled ? -1 : 0}
              onClick={this.onButtonTriggerClick}
              data-layout={this.customTriggerContent}
              onKeyDown={this.onButtonTriggerKeyDown}
              onKeyUp={this.onButtonTriggerKeyUp}
              ref={el => (this.triggerEl = el as HTMLElement)}
              part="button-trigger"
            >
              {this.renderButtonTriggerContent()}
            </div>
          )}
          {this.renderMessages()}
          {/* Hide the slot so options are not visible */}
          <div style={{ display: 'none' }}>
            <slot onSlotchange={() => this.updateOptions()}></slot>
          </div>
          {this.renderDropdown()}
          {/* Says a next page is loading, which the hidden load-more row can't. Outside the listbox, which holds only
              options and groups, and always present, so adding the loader is announced. */}
          {this.asyncUrl && (
            <span key="paging-status" class="visually-hidden" role="status">
              {this.isOpen && this.loading && !this.reloadsFirstPage && <pds-loader />}
            </span>
          )}
          {/* Announces the group drilled into, which focus alone doesn't. Rendered for any grouped
              display, so it's in place before a flyout falls back to drilling in. */}
          {this.groupDisplay !== 'inline' && [
            <span key="drill-status" class="visually-hidden" role="status" aria-live="polite">
              {this.isOpen && this.effectiveGroupDisplay === 'drill-in' && this.openGroup !== null ? this.openGroup.label : ''}
            </span>,
            // Its own region: sharing one, revealing a row then opening it would leave the text the
            // same, and opening the group would go unannounced.
            <span key="reveal-status" class="visually-hidden" role="status" aria-live="polite">
              {this.isOpen ? this.revealedGroupLabel ?? '' : ''}
            </span>,
          ]}
        </div>
      </Host>
    );
  }
}
