import { Component, Element, Event, EventEmitter, h, Host, Listen, Method, Prop, State, Watch } from '@stencil/core';
import { computePosition, flip, offset, shift, size, autoUpdate } from '@floating-ui/dom';
import { cancelDebouncedEvent, debounceEvent, flushDebouncedEvent, prefersReducedMotion } from '@utils/utils';
import { emitNativeChange, isSpecTest, messageId, assignDescription } from '../../utils/form';
import { danger, enlarge } from '@pine-ds/icons/icons';
import { formatMessage, pluralize } from '../../i18n';
import { bindTruncationTooltips } from '../../utils/truncation-tooltip';
import type { PluralForms } from '../../i18n';
import type {
  MultiselectOption,
  MultiselectChangeEventDetail,
  MultiselectSearchEventDetail,
  MultiselectLoadOptionsEventDetail,
  MultiselectCreateEventDetail,
  MultiselectOptionActionEventDetail,
  AsyncResponse,
  CreateResponse,
} from './multiselect-interface';

// Names only: pds-icon's `icon` prop also fetches URLs and data: SVGs, unsanitized.
const PINE_ICON_NAME = /^[a-z0-9-]+$/i;

const TABBABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const DEFAULT_REQUIRED_MESSAGE = 'Please select at least one option.';

/**
 * @slot (default) - Static option elements for the multiselect
 * @slot empty - Custom empty state message when no options match
 * @slot loading - Custom loading indicator, shown while options load and the list has none to show yet
 * @slot trigger - Custom trigger element that replaces the built-in trigger. It opens the dropdown panel and receives `aria-expanded` and `aria-haspopup`; it supplies its own accessible name. Slot the focusable control itself, not a wrapper around it.
 * @slot footer - Links or buttons displayed below the options inside the dropdown panel
 * @part trigger - The trigger surface that opens the dropdown panel
 * @part pill-toggle - The chevron button inside the inline pill trigger
 * @part panel - The dropdown panel that holds the search input, selected items, options and footer. Rendered only while open.
 */
@Component({
  tag: 'pds-multiselect',
  styleUrl: 'pds-multiselect.scss',
  shadow: true,
  formAssociated: true,
})
export class PdsMultiselect {
  private triggerEl?: HTMLButtonElement | HTMLDivElement;
  private triggerTextTooltip = bindTruncationTooltips((textEl) => ({
    // Not the host, which holds the panel.
    hostEl: textEl.closest<HTMLElement>('[part="trigger"]') ?? textEl,
    contentEl: textEl,
    getTooltipText: () => this.getTriggerText(),
    manageTabIndex: false,
  }));
  private selectedItemTooltips = bindTruncationTooltips((item) => ({
    hostEl: item,
    contentEl: item,
    getTooltipText: () => item.textContent ?? '',
  }));
  private pillInlineTriggerEl?: HTMLDivElement;
  private searchInputEl?: HTMLInputElement;
  private containerEl?: HTMLElement;
  private listboxEl?: HTMLElement;
  private panelEl?: HTMLElement;
  private internals?: ElementInternals;
  private abortController?: AbortController;
  // The page this component's own request is fetching, so a next page shows at the bottom and a new search
  // beside the search input. Unset while loading belongs to the consumer.
  private loadingPage?: number;
  // The search the loaded options came from. Closing clears the search field but keeps those options.
  private lastFetchedQuery = '';
  // A search typed in the field whose results are on their way, until its fetch settles. Its last results stay listed
  // meanwhile, rather than being narrowed by text.
  private searchOnItsWay?: string;
  // A next page that failed or timed out, not asked for again until a new search loads or the fetch state resets.
  private failedPage?: { query: string; page: number };
  private fetchDebounceTimer?: number;
  private fetchTimeoutTimer?: number;
  private observer?: MutationObserver;
  private slottedOptionsKey?: string;
  private cleanupAutoUpdate?: () => void;
  private hoverlessQuery?: MediaQueryList;
  private hasDisabledSlottedTrigger = false;

  @Element() el!: HTMLPdsMultiselectElement;

  /**
   * A unique identifier used for the underlying component `id` attribute.
   */
  @Prop() componentId!: string;

  /**
   * Text to be displayed as the multiselect label.
   */
  @Prop() label?: string;

  /**
   * Placeholder text for the input field. Pass a translated string to localize it; defaults to English.
   * @defaultValue 'Select...'
   */
  @Prop() placeholder = 'Select...';

  /**
   * Placeholder text for the search input inside the dropdown panel. Pass a translated string to localize it; defaults to English.
   * @defaultValue 'Find...'
   */
  @Prop() searchPlaceholder = 'Find...';

  /**
   * Accessible label for the search input. Pass a translated string to localize it; defaults to English.
   * @defaultValue 'Search options'
   */
  @Prop() searchOptionsLabel = 'Search options';

  /**
   * Accessible label for the selected-items region. Pass a translated string to localize it; defaults to English.
   * @defaultValue 'Selected items'
   */
  @Prop() selectedItemsLabel = 'Selected items';

  /**
   * Accessible label for the options listbox (falls back to this when `label` is unset). Pass a translated string to localize it; defaults to English.
   * @defaultValue 'Options'
   */
  @Prop() optionsLabel = 'Options';

  /**
   * Text shown when no options match the search. Pass a translated string to localize it; defaults to English.
   * @defaultValue 'No options found'
   */
  @Prop() noOptionsFoundLabel = 'No options found';

  /**
   * Visible label for the create-new-option row. Pass a translated string to localize it; `{text}` is interpolated.
   * @defaultValue 'Add "{text}"'
   */
  @Prop() createOptionLabel = 'Add "{text}"';

  /**
   * Accessible label for the create-new-option row. Pass a translated string to localize it; `{text}` is interpolated.
   * @defaultValue 'Create new tag: {text}'
   */
  @Prop() createOptionAriaLabel = 'Create new tag: {text}';

  /**
   * Screen-reader announcement when an item is removed. Pass a translated string to localize it; `{item}` is interpolated.
   * @defaultValue '{item} removed'
   */
  @Prop() itemRemovedLabel = '{item} removed';

  /**
   * Accessible label for the remove button on each selected-item pill. Pass a translated string to localize it; defaults to English.
   * @defaultValue 'Remove'
   */
  @Prop() pillRemoveLabel = 'Remove';

  /**
   * Singular form of the selected-count trigger text. Pass a translated string to localize it; `{count}` is interpolated.
   * A single selection shows the item's name instead, so this applies to other counts that a locale's plural rules treat as singular, and to a single selection whose item has no text.
   * @defaultValue '{count} item'
   */
  @Prop() selectedCountLabelOne = '{count} item';

  /**
   * Plural (and fallback) form of the selected-count trigger text — used for English and any locale whose selected plural category isn't supplied via `selectedCountLabels`. Pass a translated string to localize it; `{count}` is interpolated.
   * @defaultValue '{count} items'
   */
  @Prop() selectedCountLabelOther = '{count} items';

  /**
   * Full CLDR plural forms for the selected-count trigger text, for locales with more than the English `one`/`other` categories (e.g. Polish `few`/`many`, Arabic `zero`/`two`). Accepts an object property or a JSON string attribute keyed by CLDR category — `{ one, other, few, many, two, zero }`. Any form omitted here falls back to `selectedCountLabelOne`/`selectedCountLabelOther`. `{count}` is interpolated. A single selection shows the item's name instead of any form, unless the item has no text.
   * @defaultValue undefined
   */
  @Prop() selectedCountLabels?: PluralForms | string;

  /**
   * Whether to close the panel after an option is selected.
   * Defaults to `false` (panel stays open for multi-select).
   */
  @Prop() closePanelOnSelect: boolean = false;

  /**
   * Specifies the name. Submitted with the form as part of a name/value pair.
   */
  @Prop() name?: string;

  /**
   * Array of selected option values.
   */
  @Prop({ mutable: true }) value: string[] = [];

  /**
   * Determines whether or not the multiselect is disabled.
   */
  @Prop() disabled: boolean = false;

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
   * Maximum number of selections allowed.
   */
  @Prop() maxSelections?: number;

  /**
   * Maximum height of the dropdown before scrolling.
   */
  @Prop() maxHeight: string = '300px';

  /**
   * Width of the trigger button (and reference for dropdown positioning).
   */
  @Prop() triggerWidth: string = '100%';

  /**
   * Minimum width of the dropdown panel.
   */
  @Prop() minWidth: string = '250px';

  /**
   * Width of the dropdown panel. Defaults to the trigger width.
   */
  @Prop() panelWidth?: string;

  /**
   * Visually hides the label but keeps it accessible.
   */
  @Prop() hideLabel: boolean = false;

  /**
   * Hides the selected items summary section in the dropdown panel.
   */
  @Prop() hideSelectedItems: boolean = false;

  /**
   * Display mode for selected items outside the dropdown panel.
   * `'count'` shows the item's name in the trigger when one is selected and
   * "N items" text otherwise (default). `'pill'` renders selected items as
   * dismissible pds-chip tags.
   * @default 'count'
   */
  @Prop() selectedDisplay: 'count' | 'pill' = 'count';

  /**
   * Position of pill chips when `selectedDisplay` is `'pill'`.
   * `'inline'` places chips inside the trigger; `'below'` places chips in a
   * flex-wrap row directly below the trigger.
   * @default 'inline'
   */
  @Prop() pillPosition: 'inline' | 'below' = 'inline';

  /**
   * Maximum chips shown inline before collapsing to a "+N more" badge.
   * Only applies when `selectedDisplay='pill'` and `pillPosition='inline'`.
   * @default 3
   */
  @Prop() maxInlinePills: number = 3;

  /**
   * Display mode for options in the dropdown panel.
   * `'text'` shows each option's text (default). `'chip'` shows each option as a
   * pds-chip, with a dot when the option has a `dotColor`.
   * @defaultValue 'text'
   */
  @Prop() optionDisplay: 'text' | 'chip' = 'text';

  /**
   * Display mode for each option's `description` in the dropdown panel.
   * `'text'` shows it as body text (default). `'code'` shows it in a monospace font, for values such as paths or IDs.
   * @defaultValue 'text'
   */
  @Prop() optionDescriptionDisplay: 'text' | 'code' = 'text';

  /**
   * Displays an error message below the multiselect and marks the multiselect as invalid, with or without `invalid`.
   */
  @Prop() errorMessage?: string;

  /**
   * Displays a message or hint below the multiselect. It's hidden while `error-message` is set.
   */
  @Prop() helperMessage?: string;

  /**
   * Determines whether or not the multiselect is invalid.
   */
  @Prop() invalid?: boolean;

  /**
   * If true, the multiselect is required.
   */
  @Prop() required: boolean = false;

  /**
   * The validation message the form reports when the multiselect is `required` and nothing is selected. Pass a translated string to localize it; defaults to English. An empty or whitespace-only value falls back to the default.
   * @defaultValue 'Please select at least one option.'
   */
  @Prop() requiredMessage = 'Please select at least one option.';

  /**
   * Whether the component is currently loading async options. While the list has no options to show, a loading
   * indicator fills it; otherwise the listed options stay in place and a small indicator appears beside the search
   * input.
   */
  @Prop({ mutable: true }) loading: boolean = false;

  /**
   * Options provided externally (for consumer-managed async).
   * When using `group` on options, keep each group block contiguous in the array.
   * The same `group` label appearing again after other items produces a separate header (same as native `<optgroup>`).
   */
  @Prop() options?: MultiselectOption[];

  /**
   * Function to format async results. Receives raw API response item.
   */
  @Prop() formatResult?: (item: unknown) => MultiselectOption;

  /**
   * URL endpoint for creating new options. When set, shows an "Add" option when no listed option's text contains the search.
   */
  @Prop() createUrl?: string;

  /**
   * CSRF token for authenticated requests. If not provided, attempts to read from meta tag.
   */
  @Prop() csrfToken?: string;

  /**
   * CSRF header name for authenticated requests. Defaults to `X-CSRF-Token`.
   */
  @Prop() csrfHeaderName?: string = 'X-CSRF-Token';

  /**
   * Shows an action icon on each option that has an `actionIcon`, such as an edit pencil.
   * The icon shows on the hovered or highlighted option; clicking it, or pressing Right Arrow on the highlighted option, emits `pdsMultiselectOptionAction`.
   */
  @Prop() optionActions: boolean = false;

  /**
   * Tooltip for an option's action icon when the option has no `actionLabel`. Pass a translated string to localize it; `{text}` is interpolated.
   * @defaultValue 'Edit {text}'
   */
  @Prop() optionActionLabel = 'Edit {text}';

  /**
   * Screen-reader hint on each option that has an action, naming the key that runs it. Pass a translated string to localize it; `{action}` is interpolated with the option's action label.
   * @defaultValue 'Press Right Arrow to {action}'
   */
  @Prop() optionActionDescription = 'Press Right Arrow to {action}';

  // Internal state
  @State() isOpen: boolean = false;
  @State() searchQuery: string = '';
  @State() highlightedIndex: number = -1;
  @State() internalOptions: MultiselectOption[] = [];
  @State() selectedItems: MultiselectOption[] = [];
  @State() currentPage: number = 1;
  @State() hasMore: boolean = false;
  @State() creating: boolean = false;
  @State() private removalAnnouncement: string = '';
  @State() private slottedTriggerEl?: HTMLElement;

  // Flag to prevent focusout from closing during open transition
  private isOpening: boolean = false;
  // Flag to suppress dismiss event when panel closes due to selection (not user dismissal)
  private isClosingViaSelection: boolean = false;
  // Set from open until pdsMultiselectOpen fires, so a close before the first position still emits it first
  private openEventPending: boolean = false;
  private finishOpeningPending: boolean = false;
  // Safari doesn't focus a clicked button, so focus found outside while opening only counts as leaving when it
  // was inside at open: then the search input isn't focused and the panel closes when the opening window ends
  private openedWithFocusInside: boolean = false;
  // Flag to track if initial async fetch has been triggered (prevents double fetch)
  private initialAsyncFetchTriggered: boolean = false;
  // Flag to track if value changed during loading and needs resolution after fetch completes
  private pendingUnresolvedFetch: boolean = false;
  // Counts resets and clear() calls, so an option created after one of them doesn't refill the field
  private selectionClears = 0;
  private namedBySlot = new WeakSet<MultiselectOption>();

  /**
   * Emitted when the user selects or deselects an option or removes a pill, when `create-url` adds and selects one,
   * and when `clear()` empties it; `detail` has the selected values and options as `values` and `items`, and what this
   * change selected and deselected as `added` and `removed`.
   *
   * A native `change` event also fires from the component right after this one, except for `clear()`, so a `change`
   * listener on the component, its form or the document hears it as it would a native `<select multiple>`.
   *
   * This event will not emit when programmatically setting the `value` property.
   */
  @Event() pdsMultiselectChange!: EventEmitter<MultiselectChangeEventDetail>;

  /**
   * Emitted when the search text changes, once `debounce` milliseconds (300 by default) have passed since the last
   * change. `detail` has `query`, the text as typed. Use it to load `options` yourself; with `async-url`, the
   * multiselect fetches on its own.
   */
  @Event() pdsMultiselectSearch!: EventEmitter<MultiselectSearchEventDetail>;

  /**
   * Emitted with `async-url` when the list is scrolled near its end, or the keyboard reaches the last loaded option,
   * and the response's `totalCount` says more options remain, as the multiselect fetches the next page itself.
   * `detail` has `query`, the search the loaded options came from, and `page`, the page being fetched. It's emitted
   * once per page while that page loads, not again for a page that just failed until a new search loads, and never
   * without `async-url`.
   */
  @Event() pdsMultiselectLoadOptions!: EventEmitter<MultiselectLoadOptionsEventDetail>;

  /**
   * Emitted when `create-url` has created an option: the request succeeded, and the new option was added and selected.
   * `detail` has `query`, the trimmed search text that was sent, and `newOption`, the option from the response.
   * `pdsMultiselectChange` follows it. A failed request emits nothing; it's logged to the console.
   */
  @Event() pdsMultiselectCreate!: EventEmitter<MultiselectCreateEventDetail>;

  /**
   * Emitted when the dropdown is dismissed with the Escape key, or by focus moving outside the
   * component, such as with a click elsewhere on the page.
   *
   * It doesn't fire when the panel closes any other way: from a selection (including with
   * `closePanelOnSelect`) or an option action, a click on the trigger, Tab, or the multiselect
   * becoming disabled. Safari doesn't focus a clicked button, so there a click on the trigger while
   * the panel is open fires this event, and the panel opens again.
   * Use it to restore parent UI state or run cleanup when the user cancels. `pdsMultiselectClose` follows it, and
   * fires on every close.
   */
  @Event() pdsMultiselectDismiss!: EventEmitter<void>;

  /**
   * Emitted when the dropdown panel opens, from a click on the trigger, the keyboard, or a custom trigger. It fires
   * once the panel is positioned, so the panel (`part="panel"`) can be measured in the handler. If the panel closes
   * before it's positioned, such as when it's toggled twice in one frame, it fires just before `pdsMultiselectClose`
   * instead, and there may be no panel to measure.
   */
  @Event() pdsMultiselectOpen!: EventEmitter<void>;

  /**
   * Emitted when the dropdown panel closes, however it closes: Escape, a click outside, a click on the trigger, Tab,
   * a selection with `closePanelOnSelect`, an option action, the multiselect becoming disabled, or its removal from
   * the page, which only listeners on the multiselect itself hear. Each `pdsMultiselectOpen` is followed by one
   * `pdsMultiselectClose`.
   */
  @Event() pdsMultiselectClose!: EventEmitter<void>;

  /**
   * Emitted when an option's action runs, from a click on its icon or Right Arrow on the highlighted option.
   * The panel closes and focus returns to the trigger first, so a modal opened from the handler restores focus to the trigger.
   */
  @Event() pdsMultiselectOptionAction!: EventEmitter<MultiselectOptionActionEventDetail>;

  private originalSearchEmitter?: EventEmitter<MultiselectSearchEventDetail>;

  connectedCallback() {
    // Initialize ElementInternals for form association (only once per element instance)
    if (this.el.attachInternals && !this.internals) {
      this.internals = this.el.attachInternals();
    }

    this.syncTruncationTooltips();
    // componentDidLoad runs once, so a moved element restarts here the observer disconnectedCallback
    // stopped, and catches up on option and trigger changes made while it was out of the page.
    if (this.observer !== undefined) {
      this.observeChildren();
      this.syncSlottedTrigger();
      this.updateOptionsFromSlot({ onlyIfChanged: true });
    }
    // autoUpdate listens to the scroll containers around where the trigger was, so it starts again.
    if (this.cleanupAutoUpdate !== undefined) this.positionDropdown();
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

  // Emits no pdsMultiselectChange, as a native control fires no change event on a form reset.
  formResetCallback() {
    this.closeKeepingFocus();
    this.clearSelection();
  }

  componentWillLoad() {
    this.originalSearchEmitter = this.pdsMultiselectSearch;
    this.syncSelectedItems();
    this.syncSlottedTrigger();
  }

  componentDidLoad() {
    this.setupDebounce();
    this.setupMutationObserver();
    this.setupSlotChangeListener();
    this.updateFormValue();

    // Ensure preselected values sync after DOM is fully ready
    // This handles cases where slot content loads after initial render (e.g., in docs/MDX)
    requestAnimationFrame(() => {
      this.updateOptionsFromSlot();
      this.syncSelectedItems();
    });

    // If we have preselected values and asyncUrl, fetch options to resolve them
    // This ensures the trigger shows "X items" instead of placeholder on initial render
    if (this.asyncUrl && this.ensureValueArray().length > 0) {
      this.initialAsyncFetchTriggered = true;
      this.fetchOptions('', 1);
    }
  }

  private setupSlotChangeListener() {
    const slot = this.el.shadowRoot?.querySelector('slot:not([name])') as HTMLSlotElement;
    if (slot) {
      slot.addEventListener('slotchange', () => {
        this.updateOptionsFromSlot();
        this.syncSelectedItems();
      });
      // Also call it immediately in case content is already slotted
      this.updateOptionsFromSlot();
    }
  }

  componentDidRender() {
    this.syncTruncationTooltips();
    this.finishOpening();
  }

  private syncTruncationTooltips() {
    const root = this.el.shadowRoot;
    this.triggerTextTooltip.sync([root?.querySelector<HTMLElement>('.pds-multiselect__trigger-text')]);
    this.selectedItemTooltips.sync(root?.querySelectorAll<HTMLElement>('.pds-multiselect__selected-item') ?? []);
  }

  disconnectedCallback() {
    this.triggerTextTooltip.destroy();
    this.selectedItemTooltips.destroy();
    this.observer?.disconnect();
    // Moved in one operation (a DOM morph, or a framework reparenting it), it's already back in the page and stays
    // open. Removed, it closes, so each pdsMultiselectOpen still gets its pdsMultiselectClose.
    if (this.el.isConnected) return;
    if (this.isOpen) this.closeDropdown();
    cancelDebouncedEvent(this.pdsMultiselectSearch);
    this.stopAutoUpdate();
    this.clearAsyncFetchState();
  }

  @Watch('debounce')
  protected setupDebounce() {
    const { pdsMultiselectSearch, debounce, originalSearchEmitter } = this;
    this.pdsMultiselectSearch = debounce === undefined
      ? originalSearchEmitter ?? pdsMultiselectSearch
      : debounceEvent(pdsMultiselectSearch, debounce);
    // After the swap, so an emit made while flushing goes to the new emitter, not the old one.
    flushDebouncedEvent(pdsMultiselectSearch);
  }

  @Watch('value')
  protected valueChanged(newValue: string[] | string) {
    // Handle JSON string values (from HTML attributes)
    if (typeof newValue === 'string') {
      try {
        const parsed = JSON.parse(newValue);
        if (Array.isArray(parsed)) {
          this.value = parsed;
          return; // The assignment will trigger this watcher again with the array
        }
      } catch {
        // Not valid JSON, treat as single value
        this.value = newValue ? [newValue] : [];
        return;
      }
    }
    this.syncSelectedItems();
    this.updateFormValue();

    // If using asyncUrl and some values couldn't be resolved, fetch options
    // This handles programmatic value changes where the options aren't loaded yet
    if (this.asyncUrl && this.hasUnresolvedValues()) {
      if (this.loading) {
        // Mark that we need to re-check after current fetch completes
        this.pendingUnresolvedFetch = true;
      } else {
        this.fetchOptions('', 1);
      }
    }
  }

  @Watch('options')
  protected optionsChanged() {
    if (this.options) {
      this.internalOptions = [...this.options];
    }
  }

  @Watch('internalOptions')
  protected internalOptionsChanged() {
    // Re-sync selected items when options become available
    // This handles the case where value is set before options are loaded (e.g., from slot)
    this.syncSelectedItems();
  }

  @Watch('isOpen')
  protected isOpenChanged() {
    this.slottedTriggerEl?.setAttribute('aria-expanded', String(this.isOpen));
  }

  @Watch('disabled')
  protected disabledChanged(disabled: boolean) {
    this.syncSlottedTrigger();
    // A disabled control can't stay open, or its options could still be toggled.
    if (disabled) this.closeKeepingFocus();
  }

  private closeKeepingFocus() {
    if (!this.isOpen) return;

    const activeElement = (this.el.getRootNode() as Document | ShadowRoot).activeElement;
    // A slotted trigger stays rendered when the panel closes, so focus on it or inside it stays put.
    const focusInside = this.el.contains(activeElement) && !this.slottedTriggerEl?.contains(activeElement);
    this.closeDropdown();
    // A disabled built-in trigger can't take focus back (falls to <body>, as natively); a slotted
    // trigger without its own disabled property only gets aria-disabled and stays focusable, so
    // focus would otherwise stay stranded on the closed panel's former content.
    if (focusInside) this.activeTriggerEl?.focus();
  }

  @Watch('required')
  @Watch('requiredMessage')
  protected requiredChanged() {
    this.updateFormValue();
  }

  /**
   * Sets focus on the trigger button.
   */
  @Method()
  async setFocus() {
    this.activeTriggerEl?.focus();
  }

  /**
   * Clears all selected values and resets the component. Works while disabled too, as setting a
   * native control's value from script does.
   */
  @Method()
  async clear() {
    const hadValues = this.value.length > 0 || this.searchQuery !== '';
    const removed = this.ensureValueArray();
    this.clearSelection();
    if (hadValues) {
      this.emitChange({ removed }, { fromScript: true });
    }
  }

  private clearSelection() {
    this.selectionClears++;
    this.value = [];
    this.searchQuery = '';
    this.syncSelectedItems();
    this.updateFormValue();
  }

  /**
   * Refetches the first page of options from `asyncUrl` for the current search, such as after an option is renamed
   * or recolored elsewhere. Selected items in that page pick up the new text and dot color without emitting a change;
   * other selected items keep the text and dot color they were last loaded with. Does nothing without `asyncUrl`.
   */
  @Method()
  async refreshOptions() {
    await this.fetchOptions(this.searchQuery, 1);
  }

  /**
   * Handle global keyboard events for accessibility.
   * Closes dropdown on Escape key press regardless of focus location. Taken in document's capture
   * phase, before a modal around the multiselect hears it on document and closes too.
   */
  @Listen('keydown', { target: 'document', capture: true })
  handleWindowKeyDown(event: KeyboardEvent) {
    if (!this.isOpen || event.defaultPrevented) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      this.pdsMultiselectDismiss.emit();
      this.closeDropdown();
      this.activeTriggerEl?.focus();
    }
  }

  private get activeTriggerEl(): HTMLElement | undefined {
    return this.slottedTriggerEl ?? this.triggerEl;
  }

  private syncSlottedTrigger() {
    const trigger = Array.from(this.el.children).find(
      child => child.getAttribute('slot') === 'trigger'
    ) as HTMLElement | undefined;

    if (trigger !== this.slottedTriggerEl) {
      const previous = this.slottedTriggerEl;
      if (previous) {
        previous.removeEventListener('click', this.handleTriggerClick);
        previous.removeEventListener('keydown', this.handleTriggerKeyDown);
        previous.removeAttribute('aria-expanded');
        previous.removeAttribute('aria-haspopup');
        previous.removeAttribute('aria-disabled');
        this.setSlottedTriggerDisabled(previous, false);
      }
      trigger?.addEventListener('click', this.handleTriggerClick);
      trigger?.addEventListener('keydown', this.handleTriggerKeyDown);
      this.slottedTriggerEl = trigger;
    }

    if (!trigger) return;
    trigger.setAttribute('aria-haspopup', 'listbox');
    trigger.setAttribute('aria-expanded', String(this.isOpen));
    if (this.disabled) {
      trigger.setAttribute('aria-disabled', 'true');
    } else {
      trigger.removeAttribute('aria-disabled');
    }
    this.setSlottedTriggerDisabled(trigger, this.disabled);
  }

  private setSlottedTriggerDisabled(trigger: HTMLElement, disabled: boolean) {
    if (!('disabled' in trigger)) {
      // A custom element gets its `disabled` property once it's defined, which can be after the multiselect loads.
      if (disabled && trigger.localName.includes('-') && customElements.get(trigger.localName) === undefined) {
        customElements.whenDefined(trigger.localName).then(() => this.syncSlottedTrigger());
      }
      return;
    }
    const control = trigger as HTMLElement & { disabled: boolean };
    // Only re-enable a trigger the multiselect disabled, so one the consumer disabled stays disabled.
    if (disabled && !control.disabled) {
      control.disabled = true;
      this.hasDisabledSlottedTrigger = true;
    } else if (!disabled && this.hasDisabledSlottedTrigger) {
      control.disabled = false;
      this.hasDisabledSlottedTrigger = false;
    }
  }

  private setupMutationObserver() {
    this.observer = new MutationObserver(records => {
      if (records.some(record => record.target === this.el)) {
        this.syncSlottedTrigger();
      }
      // Changes inside the slotted trigger, like re-rendered chips, can't change the options.
      const trigger = this.slottedTriggerEl;
      if (!trigger || records.some(record => !trigger.contains(record.target))) {
        this.updateOptionsFromSlot();
        // An option added inside an optgroup fires no slotchange, so async-url names selected values from it here.
        if (this.asyncUrl) this.syncSelectedItems();
      }
    });
    this.observeChildren();
  }

  private observeChildren() {
    this.observer?.observe(this.el, {
      childList: true,
      subtree: true,
    });
  }

  private updateOptionsFromSlot({ onlyIfChanged = false } = {}) {
    const slot = this.el.shadowRoot?.querySelector('slot:not([name])') as HTMLSlotElement;
    if (!slot) return;

    const options = this.parseSlottedOptions(slot.assignedElements({ flatten: true }));

    // Options from createOption live only in internalOptions, so an unchanged slot leaves them in place.
    const key = JSON.stringify(options);
    if (onlyIfChanged && key === this.slottedOptionsKey) return;

    // Only update if we actually found options AND we're not using async/external options
    // Don't clear internalOptions if slot returns empty (might be mid-DOM-update)
    if (options.length > 0 && !this.asyncUrl && !this.options) {
      this.internalOptions = options;
      this.slottedOptionsKey = key;
    }
  }

  private parseSlottedOptions(elements: Element[]): MultiselectOption[] {
    const options: MultiselectOption[] = [];

    elements.forEach(el => {
      if (el.tagName === 'OPTGROUP') {
        const optgroup = el as HTMLOptGroupElement;
        const groupLabel = optgroup.label;
        const groupDisabled = optgroup.disabled;
        optgroup.querySelectorAll('option').forEach((opt: HTMLOptionElement) => {
          const option = this.parseSlottedOption(opt, groupDisabled);
          if (groupLabel) {
            option.group = groupLabel;
          }
          options.push(option);
        });
      } else if (el.tagName === 'OPTION') {
        options.push(this.parseSlottedOption(el as HTMLOptionElement, false));
      }
    });

    return options;
  }

  private parseSlottedOption(opt: HTMLOptionElement, groupDisabled: boolean): MultiselectOption {
    const option: MultiselectOption = {
      id: opt.value,
      text: opt.textContent?.trim() || opt.value,
      disabled: opt.disabled || groupDisabled || undefined,
    };
    const dotColor = opt.getAttribute('data-dot-color');
    if (dotColor) {
      option.dotColor = dotColor;
    }
    const actionIcon = opt.getAttribute('data-action-icon');
    if (actionIcon) {
      option.actionIcon = actionIcon;
    }
    const actionLabel = opt.getAttribute('data-action-label');
    if (actionLabel) {
      option.actionLabel = actionLabel;
    }
    const description = opt.getAttribute('data-description');
    if (description) {
      option.description = description;
    }
    return option;
  }

  private clearAsyncFetchState() {
    this.failedPage = undefined;
    // Its fetch is cancelled here, so its results won't come.
    this.searchOnItsWay = undefined;
    if (this.fetchDebounceTimer !== undefined) {
      window.clearTimeout(this.fetchDebounceTimer);
      this.fetchDebounceTimer = undefined;
    }
    if (this.fetchTimeoutTimer !== undefined) {
      window.clearTimeout(this.fetchTimeoutTimer);
      this.fetchTimeoutTimer = undefined;
    }
    // Only a request this component started is its to end. Without one, `loading` belongs to a consumer that
    // fetches its own options, and closing mustn't clear it mid-fetch.
    if (!this.abortController) return;
    this.abortController.abort();
    this.abortController = undefined;
    this.loadingPage = undefined;
    // The aborted request no longer counts as current, so its own cleanup leaves loading alone. Nothing else
    // will end it: a reopen with options already listed doesn't fetch, and pagination waits on it.
    this.loading = false;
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

  private syncSelectedItems() {
    // Ensure value is an array (may be string from HTML attribute)
    const valueArray = this.ensureValueArray();
    const allOptions = this.getAllOptions();

    // Map values to options, preserving existing selectedItems for values not yet in options
    const newSelectedItems: MultiselectOption[] = [];
    const existingItemsMap = new Map(this.selectedItems.map(item => [String(item.id), item]));
    let slottedOptions: MultiselectOption[] | undefined;

    valueArray.forEach(val => {
      // First try to find in available options
      const option = allOptions.find(opt => String(opt.id) === String(val));

      if (option) {
        newSelectedItems.push(option);
      } else if (existingItemsMap.has(String(val))) {
        // If not in options but exists in current selectedItems, preserve it
        // This handles the case where async data hasn't loaded yet or newly created items
        newSelectedItems.push(existingItemsMap.get(String(val))!);
      } else if (this.asyncUrl) {
        // async-url doesn't list slotted options, but one still names a selected value.
        slottedOptions ??= this.parseSlottedOptions(this.slottedElements());
        const slottedOption = slottedOptions.find(opt => opt.id === String(val));
        if (slottedOption) {
          this.namedBySlot.add(slottedOption);
          newSelectedItems.push(slottedOption);
        }
      }
      // Note: We don't create placeholders for values without matching options.
    });

    this.selectedItems = newSelectedItems;
  }

  // Before the first render there's no slot, so read the children, through any slot that forwards options.
  private slottedElements(): Element[] {
    const slot = this.el.shadowRoot?.querySelector('slot:not([name])') as HTMLSlotElement | null;
    if (slot) return slot.assignedElements({ flatten: true });
    return Array.from(this.el.children).flatMap(el =>
      el.tagName === 'SLOT' ? (el as HTMLSlotElement).assignedElements({ flatten: true }) : [el],
    );
  }

  // A slotted name doesn't count, so the fetch that looks for the value's option still runs.
  private hasUnresolvedValues(): boolean {
    return this.ensureValueArray().length > this.selectedItems.filter(item => !this.namedBySlot.has(item)).length;
  }

  private ensureValueArray(): string[] {
    // Handle JSON string values passed via HTML attribute
    if (typeof this.value === 'string') {
      try {
        const parsed = JSON.parse(this.value as unknown as string);
        if (Array.isArray(parsed)) {
          this.value = parsed;
          return parsed;
        }
      } catch {
        // Not valid JSON, treat as single value
        const singleValue = this.value as unknown as string;
        this.value = singleValue ? [singleValue] : [];
        return this.value;
      }
    }
    return Array.isArray(this.value) ? this.value : [];
  }

  private getAllOptions(): MultiselectOption[] {
    return this.options || this.internalOptions;
  }


  private getFilteredOptions(): MultiselectOption[] {
    const allOptions = this.getAllOptions();
    // async-url's results for the search are listed as the server sent them, since it may match a search on more
    // than the text shown, such as an id. Typed ahead of them, the last results stay listed, with the loader beside
    // the search, until the new ones arrive: narrowing them by text would empty the list of anything matched
    // otherwise. Results for another query, such as a first page that resolved a value or earlier results kept after
    // a failed search, are filtered by text and description, unless they arrived while a typed search waited on its
    // debounce: they stand in for the earlier results then.
    const fromServer =
      !!this.asyncUrl &&
      !this.options &&
      (this.lastFetchedQuery === this.searchQuery || this.searchOnItsWay === this.searchQuery);
    const query = fromServer ? '' : this.searchQuery.toLowerCase();

    const filtered = allOptions.filter(opt => {
      // Filter by search query only - don't filter out selected items
      if (query) {
        return (
          opt.text.toLowerCase().includes(query) ||
          (typeof opt.description === 'string' && opt.description.toLowerCase().includes(query))
        );
      }
      return true;
    });

    // Offer to create the search when no listed option's text contains it. Options listed only because their
    // description matched, such as a path, keep it below them.
    const search = this.searchQuery.trim();
    if (!this.createUrl || !search || filtered.some(opt => opt.text.toLowerCase().includes(search.toLowerCase()))) {
      return filtered;
    }

    const createRow: MultiselectOption = { id: '__create__', text: search, isCreateOption: true };
    // A lone row stays put while the next search loads.
    if (filtered.length === 0) return [createRow];
    // Server results that matched the search otherwise, such as "Zebra" for "Zebras", keep it below them once the
    // server has answered this search.
    if (fromServer && this.lastFetchedQuery === this.searchQuery) return [...filtered, createRow];
    // Typed ahead of its results, it leads the earlier search's still listed, so the arrow keys reach it first and
    // Enter creates it right away, as when nothing is listed.
    return this.awaitingSearch ? [createRow, ...filtered] : [...filtered, createRow];
  }

  /**
   * A search typed in the field whose results haven't arrived: waiting on its debounce, or on the server. The
   * results listed meanwhile are an earlier search's.
   */
  private get awaitingSearch(): boolean {
    return this.searchOnItsWay !== undefined && this.searchOnItsWay === this.searchQuery && this.lastFetchedQuery !== this.searchQuery;
  }

  private updateFormValue() {
    if (isSpecTest()) return;

    if (this.internals?.setFormValue) {
      // Ensure value is an array before iterating
      const valueArray = this.ensureValueArray();

      // Submit as multiple values with same name (native select multiple behavior)
      const formData = new FormData();
      valueArray.forEach(val => {
        if (this.name) {
          formData.append(this.name, val);
        }
      });
      this.internals.setFormValue(formData);

      // Update validity state for required validation
      if (this.required && valueArray.length === 0) {
        this.internals.setValidity(
          { valueMissing: true },
          this.resolvedRequiredMessage(),
          this.activeTriggerEl
        );
      } else {
        this.internals.setValidity({});
      }
    }
  }

  // setValidity() throws when a flag is set and the message is empty, and turns null into "null".
  private resolvedRequiredMessage(): string {
    const message = this.requiredMessage;
    return typeof message === 'string' && message.trim() !== '' ? message : DEFAULT_REQUIRED_MESSAGE;
  }

  private getCsrfToken(): string | null {
    // Use provided token if available
    if (this.csrfToken) {
      return this.csrfToken;
    }

    // Try to read from meta tag
    const metaTag = document.querySelector('meta[name="csrf-token"]') as HTMLMetaElement;
    return metaTag?.content || null;
  }

  private async fetchOptions(query: string, page: number = 1) {
    if (!this.asyncUrl) return;

    // Another first page, such as one resolving a value, replaces a search's fetch: its results won't come, unless
    // its debounce hasn't run out yet.
    if (page === 1 && query !== this.searchOnItsWay && this.fetchDebounceTimer === undefined) {
      this.searchOnItsWay = undefined;
    }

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
    this.loadingPage = page;
    this.loading = true;

    // Set up timeout for fetch request
    this.fetchTimeoutTimer = window.setTimeout(() => {
      this.abortController?.abort();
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

      const csrfToken = this.getCsrfToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };

      if (csrfToken) {
        const headerName = this.csrfHeaderName || 'X-CSRF-Token';
        headers[headerName] = csrfToken;
      }

      const response = await fetch(url.toString(), {
        method: this.asyncMethod,
        signal: this.abortController.signal,
        headers,
        ...(this.asyncMethod === 'POST' && {
          body: JSON.stringify({ search: query, page }),
        }),
      });

      // Clear timeout on successful response
      if (this.fetchTimeoutTimer !== undefined) {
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
          } as MultiselectOption;
        }

        // Handle primitives by converting to safe shape
        return {
          id: String(item),
          text: String(item),
        } as MultiselectOption;
      });

      if (page === 1) {
        // The "Create" row leads an unanswered search and moves below its results once they arrive: a highlight
        // on it moves with it, so Enter still creates.
        const createHighlighted = this.getFilteredOptions()[this.highlightedIndex]?.isCreateOption === true;
        this.internalOptions = formattedResults;
        this.lastFetchedQuery = query;
        this.failedPage = undefined;
        if (createHighlighted) this.highlightedIndex = this.getFilteredOptions().findIndex(option => option.isCreateOption);
      } else {
        this.internalOptions = [...this.internalOptions, ...formattedResults];
      }

      this.hasMore = data.totalCount ? this.internalOptions.length < data.totalCount : false;
      this.currentPage = page;

    } catch (error) {
      // Clear timeout on error
      if (this.abortController === controller && this.fetchTimeoutTimer !== undefined) {
        window.clearTimeout(this.fetchTimeoutTimer);
        this.fetchTimeoutTimer = undefined;
      }

      if ((error as Error).name !== 'AbortError') {
        console.error('PdsMultiselect: Failed to fetch options', error);
      }
      // Still the current request, so it failed or timed out rather than being replaced: asking again for the same
      // page on every key press or scroll would repeat the failing request.
      if (this.abortController === controller && page > 1) this.failedPage = { query, page };
    } finally {
      if (this.abortController === controller) {
        if (page === 1 && this.searchOnItsWay === query) this.searchOnItsWay = undefined;
        this.loadingPage = undefined;
        this.loading = false;

        // Check if value changed during loading and still has unresolved values
        if (this.pendingUnresolvedFetch) {
          this.pendingUnresolvedFetch = false;
          if (this.hasUnresolvedValues()) this.fetchOptions('', 1);
        }
      }
    }
  }

  private async createOption(query: string) {
    if (!this.createUrl || !query.trim()) return;

    // Reentrancy guard: prevent duplicate POSTs if creation is already in-flight
    if (this.creating) return;

    this.creating = true;
    const clearsBefore = this.selectionClears;

    try {
      const url = new URL(this.createUrl, window.location.origin);

      const csrfToken = this.getCsrfToken();
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
      };

      if (csrfToken) {
        const headerName = this.csrfHeaderName || 'X-CSRF-Token';
        headers[headerName] = csrfToken;
      }

      const response = await fetch(url.toString(), {
        method: 'POST',
        headers,
        body: JSON.stringify({ text: query.trim() }),
      });

      if (!response.ok) throw new Error('Failed to create option');

      const data: CreateResponse = await response.json();

      const newOption: MultiselectOption = {
        id: data.id,
        text: data.text,
        ...data,
      };

      // Add to internal options first
      this.internalOptions = [...this.internalOptions, newOption];

      const selects = this.selectionClears === clearsBefore;

      // Select the new option
      if (selects) this.value = [...this.value, String(newOption.id)];

      // Sync selected items to update display with new option
      this.syncSelectedItems();

      // Emit create event
      this.pdsMultiselectCreate.emit({
        query: query.trim(),
        newOption,
      });

      // Emit change event with synced items
      if (selects) this.emitChange({ added: [String(newOption.id)] });

      // Clear search and keep dropdown open
      this.searchQuery = '';
      this.highlightedIndex = -1;

      // Focus back on search input
      requestAnimationFrame(() => {
        this.searchInputEl?.focus();
      });

    } catch (error) {
      console.error('PdsMultiselect: Failed to create option', error);
    } finally {
      this.creating = false;
    }
  }

  private handleTriggerClick = (e?: MouseEvent) => {
    if (this.disabled) return;
    // In inline-pill mode, ignore clicks that originated inside a pds-chip.
    // Chip close-button clicks are handled by handlePillRemove; chip body clicks should not toggle the panel.
    if (e && !this.slottedTriggerEl && this.selectedDisplay === 'pill' && this.pillPosition === 'inline') {
      const fromChip = e.composedPath().some(
        el => (el as { tagName?: string }).tagName?.toLowerCase() === 'pds-chip'
      );
      if (fromChip) return;
    }

    if (this.isOpen) {
      this.closeDropdown();
    } else {
      this.openDropdown();
    }
  };

  private handleTriggerKeyDown = (e: KeyboardEvent) => {
    if (this.disabled) return;
    // Ignore keydown events that bubbled from child elements (e.g. chip close buttons).
    // Only handle keys when the trigger itself is the event target.
    if (e.target !== this.activeTriggerEl) return;
    switch (e.key) {
      case 'ArrowDown':
      case 'ArrowUp':
      case 'Enter':
      case ' ':
        e.preventDefault();
        if (!this.isOpen) {
          this.openDropdown();
        }
        break;
    }
  };

  private handleSearchInputChange = (e: Event) => {
    const target = e.target as HTMLInputElement;
    this.searchQuery = target.value;
    this.highlightedIndex = -1;

    // Emit search event for consumer-managed async
    this.pdsMultiselectSearch.emit({ query: this.searchQuery });

    // Fetch from async URL if configured
    if (this.asyncUrl) {
      this.debouncedFetchAsyncOptions(this.searchQuery, 1);
    }
  };

  private handleSearchInputKeyDown = (e: KeyboardEvent) => {
    const filteredOptions = this.getFilteredOptions();

    switch (e.key) {
      case 'ArrowDown': {
        e.preventDefault();
        let nextIndex = this.highlightedIndex + 1;
        while (nextIndex < filteredOptions.length && filteredOptions[nextIndex]?.disabled) {
          nextIndex++;
        }
        if (nextIndex < filteredOptions.length) {
          this.highlightedIndex = nextIndex;
          this.keyboardNavigating = true;
          this.scrollOptionIntoView();
        }
        if (this.isOnLastLoadedOption(filteredOptions)) this.loadNextPage();
        break;
      }

      case 'ArrowUp': {
        e.preventDefault();
        // Clamp to 0 so ArrowUp from uninitialised state (-1) attempts the first option;
        // stays at -1 if that option is disabled.
        let prevIndex = Math.max(this.highlightedIndex - 1, 0);
        while (prevIndex > 0 && filteredOptions[prevIndex]?.disabled) {
          prevIndex--;
        }
        if (!filteredOptions[prevIndex]?.disabled) {
          this.highlightedIndex = prevIndex;
          this.keyboardNavigating = true;
          this.scrollOptionIntoView();
        }
        break;
      }

      case 'Enter':
        e.preventDefault();
        if (this.highlightedIndex >= 0) {
          const option = filteredOptions[this.highlightedIndex];
          if (option) {
            this.selectOption(option);
          }
        }
        break;

      // Right Arrow still moves the caret through typed text; a plain Right Arrow at the end runs the action.
      case 'ArrowRight': {
        const option = filteredOptions[this.highlightedIndex];
        const isPlainKey = !e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.isComposing;
        if (isPlainKey && option && this.hasOptionAction(option) && this.isCaretAtEndOfSearch()) {
          e.preventDefault();
          this.runOptionAction(option);
        }
        break;
      }

      // Escape is handled by the global @Listen('keydown') handler

      case 'Tab': {
        const row = e.shiftKey ? undefined : this.getSelectedItemTabbables()[0];
        if (row !== undefined) {
          row.focus();
          e.preventDefault();
        } else {
          this.tabPastOptions(e);
        }
        break;
      }
    }
  };

  private handleSelectedListKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Tab' && !e.shiftKey && e.composedPath()[0] === this.getSelectedItemTabbables().pop()) this.tabPastOptions(e);
  };

  private tabPastOptions(e: KeyboardEvent) {
    const firstFooterTabbable = e.shiftKey ? undefined : this.getFooterTabbables()[0];
    firstFooterTabbable?.focus();
    if (firstFooterTabbable?.matches(':focus')) {
      // Each option's checkbox is a tab stop, so jump past them to the footer.
      e.preventDefault();
    } else {
      this.closeDropdown();
      // Tab would move on to an option's checkbox, which closing removes, dropping focus to the page.
      // Land on the trigger instead, as Escape does; Shift+Tab already reaches it.
      const trigger = e.shiftKey ? undefined : this.activeTriggerEl;
      trigger?.focus();
      if (trigger?.matches(':focus')) e.preventDefault();
    }
  }

  private getSelectedItemTabbables(): HTMLElement[] {
    return Array.from(this.el.shadowRoot.querySelectorAll<HTMLElement>('.pds-multiselect__selected-item[tabindex="0"]'));
  }

  private handleFooterKeyDown = (e: KeyboardEvent) => {
    if (e.key !== 'Tab') return;
    const tabbables = this.getFooterTabbables();
    const focused = e.composedPath()[0];

    if (e.shiftKey && focused === tabbables[0]) {
      e.preventDefault();
      (this.getSelectedItemTabbables().pop() ?? this.searchInputEl)?.focus();
    } else if (!e.shiftKey && focused === tabbables[tabbables.length - 1]) {
      this.closeDropdown();
    }
  };

  private getFooterTabbables(): HTMLElement[] {
    const candidates: Element[] = [];
    Array.from(this.el.children)
      .filter(child => child.getAttribute('slot') === 'footer')
      .forEach(content => candidates.push(content, ...Array.from(content.querySelectorAll('*'))));

    // Browsers without checkVisibility (Safari before 17.4) count every control as visible.
    return candidates
      .map(el => (el.matches(TABBABLE_SELECTOR) ? el : el.shadowRoot?.querySelector(TABBABLE_SELECTOR)))
      .filter((el): el is HTMLElement => !!el && (el.checkVisibility?.() ?? true));
  }

  private isCaretAtEndOfSearch(): boolean {
    const input = this.searchInputEl;
    if (!input) return true;
    const end = input.value.length;
    return (input.selectionStart ?? end) === end && (input.selectionEnd ?? end) === end;
  }

  private hasOptionAction(option: MultiselectOption): boolean {
    return (
      this.optionActions &&
      typeof option.actionIcon === 'string' &&
      PINE_ICON_NAME.test(option.actionIcon) &&
      !option.isCreateOption &&
      !option.disabled
    );
  }

  // Without hover, revealing the icon would take a tap that also toggles the option, so touch shows every icon.
  private get isHoverless(): boolean {
    this.hoverlessQuery ??= window.matchMedia?.('(hover: none)');
    return !!this.hoverlessQuery?.matches;
  }

  private runOptionAction(option: MultiselectOption) {
    this.isClosingViaSelection = true;
    this.closeDropdown();
    this.activeTriggerEl?.focus();
    this.pdsMultiselectOptionAction.emit({ option });
  }

  private handleContainerFocusOut = () => {
    // Use setTimeout to delay the check - this allows click events and focus transitions to complete
    // before we decide to close the dropdown
    setTimeout(() => {
      // Don't close if we're in the middle of opening, already closed,
      // or closing due to a selection (not a user dismissal)
      if (!this.isOpen || this.isOpening || this.isClosingViaSelection) return;

      if (!this.hasFocusWithin()) {
        this.pdsMultiselectDismiss.emit();
        this.closeDropdown();
      }
    }, 0);
  };

  // Focus in our shadow root reads as the host itself; slotted trigger and footer content live in its light DOM
  private hasFocusWithin(): boolean {
    return this.el.contains((this.el.getRootNode() as Document | ShadowRoot).activeElement);
  }

  private openDropdown() {
    if (this.disabled || this.isOpen) return;

    this.openedWithFocusInside = this.hasFocusWithin();
    this.isOpening = true;
    this.isOpen = true;
    this.openEventPending = true;
    this.finishOpeningPending = true;
    this.highlightedIndex = -1;

    // Trigger initial fetch if async (skip if already fetching from componentDidLoad)
    if (this.asyncUrl && this.internalOptions.length === 0 && !this.initialAsyncFetchTriggered) {
      this.debouncedFetchAsyncOptions(this.searchQuery, 1);
    }
    // Reset the flag so subsequent opens can fetch if needed
    this.initialAsyncFetchTriggered = false;

    requestAnimationFrame(() => {
      this.finishOpening();
      // Cleared on this schedule even while the panel's render is held, so focus moving away still dismisses it
      setTimeout(() => {
        this.isOpening = false;
        if (this.isOpen && this.openedWithFocusInside && !this.hasFocusWithin()) {
          this.pdsMultiselectDismiss.emit();
          this.closeDropdown();
        }
      }, 50);
    });
  }

  // Child components still loading can hold the render that adds the panel past the next frame, or hold
  // componentDidRender after it, so both call this and the first to find the panel runs it.
  private finishOpening() {
    if (!this.finishOpeningPending || !this.panelEl) return;
    this.finishOpeningPending = false;

    const emitOpenEvent = () => this.emitOpenEvent();
    this.positionDropdown().then(emitOpenEvent, emitOpenEvent);
    // Focus the search input after the panel is positioned
    if (!this.openedWithFocusInside || this.hasFocusWithin()) this.searchInputEl?.focus();
  }

  private emitOpenEvent() {
    if (!this.openEventPending) return;
    this.openEventPending = false;
    this.pdsMultiselectOpen.emit();
  }

  private closeDropdown() {
    const wasOpen = this.isOpen;
    this.isOpen = false;
    this.finishOpeningPending = false;
    this.highlightedIndex = -1;
    this.searchQuery = '';

    // Reset the selection-close guard after the focusout handler's setTimeout has resolved
    if (this.isClosingViaSelection) {
      setTimeout(() => {
        this.isClosingViaSelection = false;
      }, 0);
    }

    // Clean up auto-update
    if (this.cleanupAutoUpdate) {
      this.stopAutoUpdate();
      this.clearAsyncFetchState();
    }

    if (wasOpen) {
      this.emitOpenEvent();
      this.pdsMultiselectClose.emit();
    }
  }

  private stopAutoUpdate() {
    this.cleanupAutoUpdate?.();
    this.cleanupAutoUpdate = undefined;
  }

  private positionDropdown(): Promise<void> {
    this.stopAutoUpdate();
    if (!this.containerEl || !this.panelEl) return Promise.resolve();
    // In inline pill mode, triggerEl is the small chevron button — use the full-width
    // wrapper div as the Floating UI reference so the panel aligns with the whole trigger.
    const referenceEl = this.slottedTriggerEl || this.pillInlineTriggerEl || this.triggerEl || this.containerEl;

    const { minWidth, panelWidth } = this;

    const updatePosition = () =>
      computePosition(referenceEl!, this.panelEl!, {
        placement: 'bottom-start',
        strategy: 'fixed',
        middleware: [
          offset(12),
          flip(),
          shift({ padding: 8 }),
          size({
            apply: ({ rects, elements }) => {
              Object.assign(elements.floating.style, {
                width: panelWidth ?? `${rects.reference.width}px`,
                minWidth,
              });
            },
          }),
        ],
      }).then(({ x, y }) => {
        if (this.panelEl) {
          this.panelEl.style.left = `${x}px`;
          this.panelEl.style.top = `${y}px`;
        }
      });

    // Initial position
    const initialPosition = updatePosition();

    // Set up auto-update for window resize and scroll
    this.cleanupAutoUpdate = autoUpdate(
      referenceEl!,
      this.panelEl,
      updatePosition
    );

    return initialPosition;
  }

  /** Smoothly, unless the reader asks for reduced motion: then the list jumps to the highlight. */
  private scrollOptionIntoView() {
    requestAnimationFrame(() => {
      const highlighted = this.listboxEl?.querySelector(`[data-index="${this.highlightedIndex}"]`) as HTMLElement;
      highlighted?.scrollIntoView({ block: 'nearest', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    });
  }

  /** `fromScript`, for `clear()`: a native control fires no `change` when script sets its value. */
  private emitChange(
    { added = [], removed = [] }: Pick<MultiselectChangeEventDetail, 'added' | 'removed'>,
    { fromScript = false } = {}
  ) {
    this.pdsMultiselectChange.emit({ values: this.value, items: this.selectedItems, added, removed });
    if (!fromScript) emitNativeChange(this.el);
  }

  private toggleOption(option: MultiselectOption) {
    if (option.disabled) return;

    // Handle create option
    if (option.isCreateOption) {
      // Prevent multiple create calls while one is in-flight
      if (!this.creating) {
        this.createOption(this.searchQuery);
      }
      return;
    }

    const optionId = String(option.id);
    const isSelected = this.value.includes(optionId);

    if (isSelected) {
      // Remove from selection
      this.value = this.value.filter(v => v !== optionId);
    } else {
      // Add to selection
      if (this.maxSelections && this.value.length >= this.maxSelections) {
        return;
      }

      this.value = [...this.value, optionId];
    }

    // Sync selected items to ensure no duplicates and accurate state
    this.syncSelectedItems();

    // Emit change event with synced items
    this.emitChange(isSelected ? { removed: [optionId] } : { added: [optionId] });

    if (this.closePanelOnSelect) {
      this.isClosingViaSelection = true;
      this.closeDropdown();
      this.activeTriggerEl?.focus();
    } else {
      // Keep focus on search input, don't close dropdown
      this.searchInputEl?.focus();
    }
  }

  private selectOption(option: MultiselectOption) {
    // For keyboard navigation - toggle the option
    this.toggleOption(option);
  }

  private handleOptionMouseDown = (option: MultiselectOption) => (e: MouseEvent) => {
    e.preventDefault(); // Prevent focus change
    this.toggleOption(option);
  };

  // mousedown already toggled the option. Without this, a click on the chip reaches the
  // checkbox through its label and toggles it a second time.
  private handleOptionClick = (e: MouseEvent) => {
    e.preventDefault();
  };

  /** Whether the keys moved the highlight last, rather than the pointer. */
  private keyboardNavigating = false;

  private handleOptionMouseEnter = (index: number, option: MultiselectOption) => (event: MouseEvent) => {
    const moved = this.pointerMoved(event);
    // While the keys move the highlight, the list or page can scroll an option under a pointer that hasn't moved,
    // and the browser reports that as an enter. Only moving the pointer takes the highlight back.
    if (this.keyboardNavigating && !moved) return;
    this.highlightOptionByPointer(index, option);
  };

  private handleOptionMouseMove = (index: number, option: MultiselectOption) => (event: MouseEvent) => {
    if (this.pointerMoved(event) && this.keyboardNavigating) this.highlightOptionByPointer(index, option);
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

  private highlightOptionByPointer(index: number, option: MultiselectOption) {
    if (option.disabled) return;
    this.highlightedIndex = index;
    this.keyboardNavigating = false;
  }

  private handleOptionActionMouseDown = (e: MouseEvent) => {
    // Stops the row's mousedown from toggling the option, and keeps focus in the search input.
    e.preventDefault();
    e.stopPropagation();
  };

  private handleOptionActionClick = (option: MultiselectOption) => () => {
    this.runOptionAction(option);
  };

  // Keeps focus in the search input so the panel stays open until the footer's click lands.
  private handleFooterMouseDown = (e: MouseEvent) => {
    e.preventDefault();
  };


  private handleScroll = (e: Event) => {
    const target = e.target as HTMLElement;
    const scrollBottom = target.scrollHeight - target.scrollTop - target.clientHeight;

    // Load more when near bottom (within 50px)
    if (scrollBottom < 50) this.loadNextPage();
  };

  /**
   * Asks for the page after the loaded ones, once. Scrolling near the bottom asks, and so does the keyboard
   * reaching the last loaded option: arrowing scrolls only that option into view, so how close that leaves the
   * list to its bottom depends on the rows below it.
   */
  private loadNextPage() {
    if (!this.asyncUrl || !this.hasMore || this.loading) return;
    // A fetch is already on its way: this same next page, asked for again before its debounce ran out, or a new
    // search, which the next page of the old results mustn't replace.
    if (this.fetchDebounceTimer !== undefined) return;
    const query = this.lastFetchedQuery;
    const page = this.currentPage + 1;
    if (this.failedPage?.query === query && this.failedPage.page === page) return;
    this.pdsMultiselectLoadOptions.emit({ query, page });
    this.debouncedFetchAsyncOptions(query, page);
  }

  /** Whether the highlight is on the last loaded option the keyboard can reach. A "Create" row isn't a result. */
  private isOnLastLoadedOption(filteredOptions: MultiselectOption[]) {
    if (this.highlightedIndex < 0 || filteredOptions[this.highlightedIndex]?.isCreateOption) return false;
    return !filteredOptions
      .slice(this.highlightedIndex + 1)
      .some(option => !option.isCreateOption && !option.disabled);
  }


  private getGroupedRenderItems(filteredOptions: MultiselectOption[]): Array<
    | { type: 'group'; group: string; options: Array<{ option: MultiselectOption; index: number }> }
    | { type: 'option'; option: MultiselectOption; index: number }
  > {
    type GroupItem = { type: 'group'; group: string; options: Array<{ option: MultiselectOption; index: number }> };
    type OptionItem = { type: 'option'; option: MultiselectOption; index: number };
    const items: Array<GroupItem | OptionItem> = [];
    let currentGroup: GroupItem | null = null;

    filteredOptions.forEach((option, index) => {
      const group = option.group;
      if (group !== undefined) {
        if (!currentGroup || currentGroup.group !== group) {
          currentGroup = { type: 'group', group, options: [] };
          items.push(currentGroup);
        }
        currentGroup.options.push({ option, index });
      } else {
        currentGroup = null;
        items.push({ type: 'option', option, index });
      }
    });

    return items;
  }

  private renderOption(option: MultiselectOption, index: number, valueArray: string[]) {
    const isSelected = valueArray.includes(String(option.id));
    const isCreateOption = option.isCreateOption;
    const isDisabled = option.disabled;
    const isHighlighted = index === this.highlightedIndex && !isCreateOption;
    const optionId = `${this.componentId}-option-${index}`;
    const isCreateDisabled = isCreateOption && this.creating;
    const hasAction = this.hasOptionAction(option);
    const hasDescription = !isCreateOption && this.optionDescription(option) !== '';
    const descriptionId = `${optionId}-description`;
    // The description is read as the option's description, not its name, so the name matches its pill.
    let optionLabel: string | undefined;
    if (isCreateOption) {
      optionLabel = formatMessage(this.createOptionAriaLabel, { text: option.text });
    } else if (hasDescription) {
      optionLabel = option.text;
    }
    const describedBy = [hasDescription ? descriptionId : '', hasAction ? `${optionId}-action-description` : '']
      .filter(id => id !== '')
      .join(' ');

    return (
      <li
        key={String(option.id)}
        id={optionId}
        class={{
          'pds-multiselect__option': true,
          'pds-multiselect__option--highlighted': isHighlighted,
          'pds-multiselect__option--selected': isSelected,
          'pds-multiselect__option--create': isCreateOption,
          'pds-multiselect__option--disabled': isDisabled || isCreateDisabled,
        }}
        role="option"
        aria-selected={isSelected ? 'true' : 'false'}
        aria-disabled={isDisabled || isCreateDisabled ? 'true' : undefined}
        aria-label={optionLabel}
        aria-describedby={describedBy !== '' ? describedBy : undefined}
        data-index={index}
        onMouseDown={this.handleOptionMouseDown(option)}
        onClick={this.handleOptionClick}
        onMouseEnter={this.handleOptionMouseEnter(index, option)}
        onMouseMove={this.handleOptionMouseMove(index, option)}
      >
        {isCreateOption ? (
          <pds-box class="pds-multiselect__create-option" align-items="center" gap="xs">
            <pds-icon name="add" size="small" aria-hidden="true" />
            <pds-text>{formatMessage(this.createOptionLabel, { text: option.text })}</pds-text>
          </pds-box>
        ) : (
          this.renderOptionContent(option, index, isSelected, hasDescription, descriptionId)
        )}
        {hasAction && this.renderOptionAction(option, optionId, isHighlighted)}
      </li>
    );
  }

  private renderOptionContent(
    option: MultiselectOption,
    index: number,
    isSelected: boolean,
    hasDescription: boolean,
    descriptionId: string
  ) {
    const checkbox = (
      <pds-checkbox
        componentId={`${this.componentId}-checkbox-${index}`}
        checked={isSelected}
        label={option.text}
        disabled={option.disabled}
        style={{ pointerEvents: 'none' }}
      >
        {this.optionDisplay === 'chip' && (
          <pds-chip
            slot="label"
            sentiment="subtle"
            dot={!!option.dotColor}
            dot-color={option.dotColor}
            max-width="100%"
          >
            {option.text}
          </pds-chip>
        )}
      </pds-checkbox>
    );

    if (!hasDescription) return checkbox;

    // The description sits under the checkbox, not in its label slot, so the box lines up with the text or chip
    // rather than centering on both lines.
    return (
      <div class="pds-multiselect__option-content">
        {checkbox}
        <span
          id={descriptionId}
          class={{
            'pds-multiselect__option-description': true,
            'pds-multiselect__option-description--code': this.optionDescriptionDisplay === 'code',
          }}
        >
          {this.optionDescription(option)}
        </span>
      </div>
    );
  }

  private optionDescription(option: MultiselectOption): string {
    return typeof option.description === 'string' ? option.description : '';
  }

  private renderOptionAction(option: MultiselectOption, optionId: string, isHighlighted: boolean) {
    const label = formatMessage(option.actionLabel ?? this.optionActionLabel, { text: option.text });

    return [
      <span
        class="pds-multiselect__option-action"
        title={label}
        aria-hidden="true"
        onMouseDown={this.handleOptionActionMouseDown}
        onClick={this.handleOptionActionClick(option)}
      >
        {/* With hover, the highlighted row is the only one showing its icon, so mount just that one. */}
        {(isHighlighted || this.isHoverless) && <pds-icon name={option.actionIcon} />}
      </span>,
      <span id={`${optionId}-action-description`} hidden>
        {formatMessage(this.optionActionDescription, { action: label })}
      </span>,
    ];
  }

  private renderSelectedItemsList() {
    if (this.hideSelectedItems || this.selectedItems.length === 0) return null;

    return (
      <div class="pds-multiselect__selected-section">
        <ul class="pds-multiselect__selected-list" role="list" onKeyDown={this.handleSelectedListKeyDown}>
          {this.selectedItems.map(item => (
            <li key={String(item.id)} class="pds-multiselect__selected-item">
              {item.text}
            </li>
          ))}
        </ul>
      </div>
    );
  }

  private renderDropdown() {
    if (!this.isOpen) return null;

    const filteredOptions = this.getFilteredOptions();
    // Any row counts, the "Create" row too: while a search loads, a listed row stays put and the loader shows beside
    // the search, rather than a loading row pushing it down on every keystroke.
    const listsOptions = filteredOptions.length > 0;
    const loadingRow = this.loading && !listsOptions;
    // A next page loads at the bottom, in the load-more row; anything else is a new search, or the consumer's load.
    const loadingNextPage = this.loading && (this.loadingPage ?? 1) > 1;
    // Busy only while there's no row to reach: a "Create" row can still be arrowed to and chosen, and some screen
    // readers stop announcing a busy listbox.
    const listboxBusy = this.loading && filteredOptions.length === 0;
    const valueArray = this.ensureValueArray();
    const hasSlottedEmpty = !!this.el.querySelector('[slot="empty"]');
    const hasSlottedLoading = !!this.el.querySelector('[slot="loading"]');
    const hasSlottedFooter = !!this.el.querySelector('[slot="footer"]');

    return (
      <div
        class="pds-multiselect__panel"
        part="panel"
        ref={el => (this.panelEl = el)}
        style={{ minWidth: this.minWidth }}
      >
        {/* Search input */}
        <div class="pds-multiselect__search">
          <pds-icon name="search" size="small" aria-hidden="true" />
          <input
            ref={el => (this.searchInputEl = el)}
            type="text"
            class="pds-multiselect__search-input"
            placeholder={this.searchPlaceholder}
            value={this.searchQuery}
            aria-label={this.searchOptionsLabel}
            aria-controls={`${this.componentId}-listbox`}
            aria-activedescendant={this.highlightedIndex >= 0 ? `${this.componentId}-option-${this.highlightedIndex}` : undefined}
            role="combobox"
            aria-haspopup="listbox"
            aria-expanded="true"
            aria-autocomplete="list"
            autocomplete="off"
            onInput={this.handleSearchInputChange}
            onKeyDown={this.handleSearchInputKeyDown}
          />
          {/* A visual cue while listed options reload, beside the search rather than in the list, which stays put.
              Hidden from assistive tech: the loader is a live region and would announce every search. */}
          {(this.loading || this.awaitingSearch) && listsOptions && !loadingNextPage && (
            <span class="pds-multiselect__search-loader" aria-hidden="true">
              <pds-loader size="var(--pine-dimension-sm)" />
            </span>
          )}
        </div>

        {/* Selected items section */}
        {this.renderSelectedItemsList()}

        {/* Options list */}
        <ul
          class="pds-multiselect__listbox"
          role="listbox"
          aria-multiselectable="true"
          aria-label={this.label || this.optionsLabel}
          id={`${this.componentId}-listbox`}
          ref={el => (this.listboxEl = el)}
          style={{ maxHeight: this.maxHeight }}
          aria-busy={listboxBusy ? 'true' : undefined}
          onScroll={this.handleScroll}
        >
          {/* Only while nothing is listed: a row above options already showing would push them down on every search. */}
          {loadingRow && (
            <li class="pds-multiselect__loading" role="presentation">
              {hasSlottedLoading ? (
                <slot name="loading" />
              ) : (
                <pds-loader size="xs" />
              )}
            </li>
          )}

          {!this.loading && filteredOptions.length === 0 && (
            <li class="pds-multiselect__empty" role="presentation">
              {hasSlottedEmpty ? (
                <slot name="empty" />
              ) : (
                <span>{this.noOptionsFoundLabel}</span>
              )}
            </li>
          )}

          {this.getGroupedRenderItems(filteredOptions).map((item, itemIndex) => {
            if (item.type === 'group') {
              return (
                <li
                  key={`group-${itemIndex}`}
                  role="group"
                  aria-label={item.group}
                  class="pds-multiselect__group"
                >
                  <span class="pds-multiselect__group-header" aria-hidden="true">
                    {item.group}
                  </span>
                  <ul class="pds-multiselect__group-list" role="presentation">
                    {item.options.map(({ option, index }) => this.renderOption(option, index, valueArray))}
                  </ul>
                </li>
              );
            }

            return this.renderOption(item.option, item.index, valueArray);
          })}

          {/* Stays while the next page loads, so the list doesn't lose its last row and gain one at the top. A new
              search hides it: no next page is loading, and the results may not have one. Hidden from assistive
              tech: a listbox holds only options and groups, and the loader is a live region that would sit in it.
              The status beside the listbox announces the load instead. */}
          {this.hasMore && (!this.loading || loadingNextPage) && (
            <li class="pds-multiselect__load-more" role="presentation" aria-hidden="true">
              <pds-loader size="var(--pine-dimension-sm)" />
            </li>
          )}
        </ul>

        {hasSlottedFooter && (
          <div
            class="pds-multiselect__footer"
            onMouseDown={this.handleFooterMouseDown}
            onKeyDown={this.handleFooterKeyDown}
          >
            <slot name="footer" />
          </div>
        )}
      </div>
    );
  }

  private handlePillRemove = (item: MultiselectOption) => () => {
    if (this.disabled) return;
    const optionId = String(item.id);
    this.value = this.value.filter(v => v !== optionId);
    this.syncSelectedItems();
    this.emitChange({ removed: [optionId] });
    // Clear first so screen readers re-announce even when the same item is removed twice
    this.removalAnnouncement = '';
    queueMicrotask(() => { this.removalAnnouncement = formatMessage(this.itemRemovedLabel, { item: item.text }); });
    this.isClosingViaSelection = true;
    if (this.isOpen) {
      this.searchInputEl?.focus();
    } else {
      this.activeTriggerEl?.focus();
    }
    setTimeout(() => { this.isClosingViaSelection = false; }, 0);
  };

  private renderInlinePills() {
    const hasSelections = this.selectedItems.length > 0;
    if (!hasSelections) {
      return (
        <span class="pds-multiselect__trigger-text pds-multiselect__trigger-text--placeholder">
          {this.placeholder || 'Select...'}
        </span>
      );
    }
    const variant = this.disabled ? 'text' : 'tag';
    const visibleItems = this.selectedItems.slice(0, Math.max(1, this.maxInlinePills));
    const overflowCount = this.selectedItems.length - visibleItems.length;
    return (
      <div
        class="pds-multiselect__pill-list pds-multiselect__pill-list--inline"
        aria-label={this.selectedItemsLabel}
      >
        {visibleItems.map(item => (
          <pds-chip
            key={String(item.id)}
            component-id={`${this.componentId}-pill-${item.id}`}
            variant={variant}
            size="sm"
            sentiment="neutral"
            dismiss-label={this.pillRemoveLabel}
            onPdsTagCloseClick={this.handlePillRemove(item)}
          >{item.text}</pds-chip>
        ))}
        {overflowCount > 0 && (
          <span class="pds-multiselect__pill-overflow">+{overflowCount}</span>
        )}
      </div>
    );
  }

  private renderBelowPills() {
    if (this.selectedItems.length === 0) return null;
    const variant = this.disabled ? 'text' : 'tag';
    return (
      <div
        class="pds-multiselect__pill-list pds-multiselect__pill-list--below"
        aria-label={this.selectedItemsLabel}
      >
        {this.selectedItems.map(item => (
          <pds-chip
            key={String(item.id)}
            component-id={`${this.componentId}-pill-${item.id}`}
            variant={variant}
            size="md"
            sentiment="neutral"
            dismiss-label={this.pillRemoveLabel}
            onPdsTagCloseClick={this.handlePillRemove(item)}
          >{item.text}</pds-chip>
        ))}
      </div>
    );
  }

  private getTriggerText(): string {
    const count = this.selectedItems.length;
    if (count === 0 || (this.selectedDisplay === 'pill' && this.pillPosition === 'below')) {
      // Fall back to a non-empty string: the trigger's accessible name comes from
      // this text, so an empty/undefined placeholder must never leave it nameless
      // (WCAG 4.1.2). The prop is localizable; this last-resort default is not.
      return this.placeholder || 'Select...';
    }
    // One selection shows its name; the count only says something once there's more than one.
    // An option without text still falls back to the count, so the trigger is never nameless.
    if (count === 1 && this.selectedItems[0].text?.trim()) {
      return this.selectedItems[0].text;
    }
    return pluralize(this.el, count, this.resolveCountForms());
  }

  /**
   * The text that sets the trigger's width. A single selection's name could be any length, so the
   * trigger keeps the width the count would give it and the name truncates inside that, rather than
   * widening a multiselect that has no width of its own.
   */
  private getTriggerSizerText(): string {
    const text = this.getTriggerText();
    const count = this.selectedItems.length;
    const showsName = count === 1 && text === this.selectedItems[0].text && !(this.selectedDisplay === 'pill' && this.pillPosition === 'below');
    return showsName ? pluralize(this.el, count, this.resolveCountForms()) : text;
  }

  /**
   * The `one`/`other` props are the ergonomic English defaults; `selectedCountLabels`
   * (object or JSON-string attribute) layers full CLDR forms on top for locales
   * that need `few`/`many`/`two`/`zero`. Malformed JSON degrades to the defaults.
   */
  private resolveCountForms(): PluralForms {
    const base: PluralForms = {
      one: this.selectedCountLabelOne,
      other: this.selectedCountLabelOther,
    };
    const extra = this.selectedCountLabels;
    if (!extra) return base;
    if (typeof extra === 'string') {
      try {
        const parsed = JSON.parse(extra);
        return parsed && typeof parsed === 'object' ? { ...base, ...parsed } : base;
      } catch {
        return base; // not valid JSON → fall back to the English-shape defaults
      }
    }
    return { ...base, ...extra };
  }

  render() {
    const hasSelections = this.selectedItems.length > 0;

    return (
      <Host
        aria-disabled={this.disabled ? 'true' : null}
        onMouseMove={this.trackPointer}
      >
        <div class="pds-multiselect" onFocusout={this.handleContainerFocusOut}>
          {this.label && (
            <label
              id={`${this.componentId}-label`}
              htmlFor={this.componentId}
              class={{
                'pds-multiselect__label': true,
                'visually-hidden': this.hideLabel,
              }}
            >
              {this.label}
            </label>
          )}

          <div
            class="pds-multiselect__wrapper"
            ref={el => (this.containerEl = el)}
            style={{ width: this.triggerWidth }}
          >
            {this.slottedTriggerEl ? (
              <slot name="trigger" />
            ) : this.selectedDisplay === 'pill' && this.pillPosition === 'inline' ? (
              <div
                ref={el => (this.pillInlineTriggerEl = el || undefined)}
                part="trigger"
                class={{
                  'pds-multiselect__trigger': true,
                  'pds-multiselect__trigger--open': this.isOpen,
                  'pds-multiselect__trigger--disabled': this.disabled,
                  'pds-multiselect__trigger--invalid': this.invalid || !!this.errorMessage,
                  'pds-multiselect__trigger--has-value': hasSelections,
                  'pds-multiselect__trigger--pill-inline': true,
                }}
                onClick={this.handleTriggerClick}
              >
                {this.renderInlinePills()}
                <button
                  ref={el => (this.triggerEl = el)}
                  type="button"
                  id={this.componentId}
                  part="pill-toggle"
                  class="pds-multiselect__pill-toggle"
                  disabled={this.disabled}
                  aria-expanded={this.isOpen ? 'true' : 'false'}
                  aria-haspopup="listbox"
                  aria-labelledby={this.label ? `${this.componentId}-label` : undefined}
                  aria-describedby={assignDescription(
                    this.componentId,
                    this.invalid || !!this.errorMessage,
                    this.helperMessage,
                    this.errorMessage
                  )}
                  aria-invalid={this.invalid || !!this.errorMessage ? 'true' : undefined}
                  onKeyDown={this.handleTriggerKeyDown}
                >
                  <pds-icon aria-hidden="true" class="pds-multiselect__icon" icon={enlarge} />
                </button>
              </div>
            ) : (
              <button
                ref={el => (this.triggerEl = el)}
                type="button"
                part="trigger"
                class={{
                  'pds-multiselect__trigger': true,
                  'pds-multiselect__trigger--open': this.isOpen,
                  'pds-multiselect__trigger--disabled': this.disabled,
                  'pds-multiselect__trigger--invalid': this.invalid || !!this.errorMessage,
                  'pds-multiselect__trigger--has-value': hasSelections,
                }}
                id={this.componentId}
                disabled={this.disabled}
                aria-expanded={this.isOpen ? 'true' : 'false'}
                aria-haspopup="listbox"
                aria-describedby={assignDescription(
                  this.componentId,
                  this.invalid || !!this.errorMessage,
                  this.helperMessage,
                  this.errorMessage
                )}
                aria-invalid={this.invalid || !!this.errorMessage ? 'true' : undefined}
                onClick={this.handleTriggerClick}
                onKeyDown={this.handleTriggerKeyDown}
              >
                <span class="pds-multiselect__trigger-label">
                  <span class="pds-multiselect__trigger-sizer" aria-hidden="true">{this.getTriggerSizerText()}</span>
                  <span class={{
                    'pds-multiselect__trigger-text': true,
                    'pds-multiselect__trigger-text--placeholder': !hasSelections || (this.selectedDisplay === 'pill' && this.pillPosition === 'below'),
                  }}>
                    {this.getTriggerText()}
                  </span>
                </span>
                <pds-icon aria-hidden="true" class="pds-multiselect__icon" icon={enlarge} />
              </button>
            )}

            {this.renderDropdown()}
          </div>

          {this.selectedDisplay === 'pill' && this.pillPosition === 'below' && this.renderBelowPills()}

          <span
            class="visually-hidden"
            aria-live="polite"
            aria-atomic="true"
          >
            {this.removalAnnouncement}
          </span>

          {/* Says a next page is loading, which the hidden load-more row can't. Outside the listbox, which holds only
              options and groups, and always present, so adding the loader is announced. */}
          {this.asyncUrl && (
            <span class="visually-hidden" role="status">
              {this.isOpen && this.loading && (this.loadingPage ?? 1) > 1 && <pds-loader />}
            </span>
          )}

          {this.helperMessage && !(this.errorMessage && this.errorMessage.length > 0) && (
            <p class="pds-multiselect__helper" id={messageId(this.componentId, 'helper')}>
              {this.helperMessage}
            </p>
          )}

          {this.errorMessage && (
            <p class="pds-multiselect__error" id={messageId(this.componentId, 'error')}>
              <pds-icon aria-hidden="true" icon={danger} size="small" />
              {this.errorMessage}
            </p>
          )}

          {/* Hidden slot for static options */}
          <div style={{ display: 'none' }}>
            <slot />
          </div>
        </div>
      </Host>
    );
  }
}
