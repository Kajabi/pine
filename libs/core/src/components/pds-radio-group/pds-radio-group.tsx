import { Component, Host, h, Prop, Element, Watch, Event, EventEmitter, Listen, forceUpdate } from '@stencil/core';
import { HostStylingKeeper } from '@utils/attributes';
import { messageId } from '../../utils/form';
import { danger } from '@pine-ds/icons/icons';
import { RadioGroupChangeEventDetail } from './radio-group-interface';

// The label and message ids a group without component-id generates for itself.
const STALE_REFERENCE = /^radio-group-.+__(label|helper-message|error-message)$/;

/**
 * @slot (default) - Child pds-radio components
 * @lightDom renders-markup
 */
@Component({
  tag: 'pds-radio-group',
  styleUrls: ['pds-radio-group.scss'],
  scoped: true,
})
export class PdsRadioGroup {
  @Element() el: HTMLPdsRadioGroupElement;

  /**
   * A unique identifier for this component instance, used to build its helper and error message `id`s.
   * Does not set the host element's `id` attribute — set `id` directly if you need one.
   */
  @Prop() componentId: string;

  /**
   * Stable group ID generated once during component initialization.
   * Used to maintain DOM stability and accessibility relationships across re-renders.
   */
  private _groupId: string;

  /**
   * Layout direction for the radio group.
   * @defaultValue column
   */
  @Prop() direction: 'row' | 'column' = 'column';

  /**
   * Displays an error message below the radio group. It's part of the group's accessible description, with or without `invalid`.
   */
  @Prop() errorMessage: string;

  /**
   * Displays a message or hint below the radio group.
   */
  @Prop() helperMessage: string;

  /**
   * Spacing between radio items. Accepts t-shirt sizes (none, xxs, xs, sm, md, lg, xl, xxl) or core spacing tokens (025, 050, 100, etc.).
   * @defaultValue xs
   */
  @Prop() gap: string = 'xs';

  /**
   * Determines whether or not the radio group is disabled.
   * @defaultValue false
   */
  @Prop() disabled = false;

  /**
   * Determines whether or not the radio group is invalid.
   * @defaultValue false
   */
  @Prop() invalid = false;

  /**
   * Text to be displayed as the radio group label. It also names the group, unless you set `aria-label` or `aria-labelledby` on it.
   */
  @Prop() groupLabel: string;

  /**
   * String used for radio `name` attribute. Applied to all child radios.
   * Required for proper radio group behavior (mutual exclusivity and form submission).
   */
  @Prop() name: string;

  /**
   * Determines whether or not the radio group is required.
   * @defaultValue false
   */
  @Prop() required = false;

  /**
   * Emitted when the user checks a radio in the group, by a click or an arrow key. `detail` has that radio's `value`
   * and `componentId`, and `checked`, which is always `true`.
   */
  @Event() pdsRadioGroupChange: EventEmitter<RadioGroupChangeEventDetail>;

  @Watch('name')
  @Watch('disabled')
  @Watch('invalid')
  @Watch('required')
  handlePropsChange() {
    this.updateChildRadios();
  }

  @Listen('change')
  handleRadioChange(event: Event) {
    const target = event.target as HTMLInputElement;

    // Only handle events from radio inputs
    if (target.type !== 'radio') {
      return;
    }

    // Only emit if the radio is being checked (not unchecked)
    if (target.checked) {
      const radioElement = target.closest('pds-radio') as HTMLPdsRadioElement;
      if (radioElement) {
        this.pdsRadioGroupChange.emit({
          checked: true,
          value: radioElement.value,
          componentId: radioElement.componentId,
        });
      }
    }
  }

  private updateChildRadios() {
    const radios = this.el.querySelectorAll('pds-radio');
    radios.forEach((radio) => {
      if (this.name) {
        radio.setAttribute('name', this.name);
      } else {
        radio.removeAttribute('name');
      }
      if (this.disabled) {
        radio.setAttribute('disabled', 'true');
      } else {
        radio.removeAttribute('disabled');
      }
      if (this.invalid) {
        radio.setAttribute('invalid', 'true');
      } else {
        radio.removeAttribute('invalid');
      }
      if (this.required) {
        radio.setAttribute('required', 'true');
      } else {
        radio.removeAttribute('required');
      }
    });
  }

  private hostKeeper = new HostStylingKeeper();
  private hostAriaObserver?: MutationObserver;

  // The aria-labelledby of the last render, the group's own or the consumer's.
  private renderedLabelledBy?: string;

  connectedCallback() {
    this.hostKeeper.connect(this.el);
    // A name set while the group was detached never reaches the observer.
    this.syncName();

    if (typeof MutationObserver === 'undefined') return;

    // Consumers can name the group after render (a prop change, an i18n swap, a morph); re-render so their name wins.
    this.hostAriaObserver = new MutationObserver(() => this.syncName());
    this.hostAriaObserver.observe(this.el, { attributeFilter: ['aria-label', 'aria-labelledby'] });
  }

  disconnectedCallback() {
    this.hostKeeper.disconnect();
    this.hostAriaObserver?.disconnect();
    this.hostAriaObserver = undefined;
  }

  // Re-renders only when the group's name would change, so its own aria-labelledby write doesn't loop back.
  private syncName() {
    if (this._groupId === undefined) return;
    if (this.getAriaLabelledBy() !== this.renderedLabelledBy) forceUpdate(this);
  }

  componentWillLoad() {
    // Generate stable group ID once during initialization
    // This ensures DOM stability and accessibility relationships remain consistent across re-renders
    if (this.componentId) {
      this._groupId = this.componentId;
    } else {
      // Generate unique ID with fallback for test environments where crypto.randomUUID may not be available
      const uniqueId = typeof crypto !== 'undefined' && crypto.randomUUID
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).substring(2, 9)}`;
      this._groupId = `radio-group-${uniqueId}`;
    }

    // A restored or cloned host can still carry the ARIA references an earlier instance wrote, pointing at that
    // instance's label and messages. Drop those tokens so this render writes its own, and keep any others.
    ['aria-labelledby', 'aria-describedby'].forEach((name) => {
      const ids = this.el.getAttribute(name)?.split(/\s+/).filter(Boolean);
      if (!ids) return;
      const kept = ids.filter((id) => !STALE_REFERENCE.test(id) || id.startsWith(`${this._groupId}__`));
      if (kept.length === ids.length) return;
      if (kept.length) this.el.setAttribute(name, kept.join(' '));
      else this.el.removeAttribute(name);
    });
  }

  componentDidLoad() {
    if (!this.name) {
      console.warn('pds-radio-group: name prop is required for proper radio group functionality');
    }
    this.updateChildRadios();
  }

  // Unwraps a stale nested .pds-radio-group__radios and discards stale label/message siblings left by a page-cache (Turbo, bfcache) reconnect.
  componentDidRender() {
    const radiosContainer = this.el.querySelector('.pds-radio-group__radios');
    if (radiosContainer === null) return;

    const staleSelector = '.pds-radio-group__radios, .pds-radio-group__label, .pds-radio-group__message';
    const findStale = () => Array.from(radiosContainer.children).find((child) => child.matches(staleSelector));

    let stale = findStale();
    while (stale !== undefined) {
      if (stale.matches('.pds-radio-group__radios')) {
        Array.from(stale.childNodes).forEach((node) => radiosContainer.insertBefore(node, stale));
      }
      stale.remove();
      stale = findStale();
    }
  }

  private classNames() {
    const classNames = [];

    if (this.invalid) {
      classNames.push('is-invalid');
    }
    // The host always uses flex-direction: column, so the label stays above.
    // The direction prop now only affects the .pds-radio-group__radios container.
    // No class needed on host for direction.

    return classNames.join(' ');
  }

  private getGapValue(): string {
    // Map t-shirt sizes to dimension tokens
    const gapMap: Record<string, string> = {
      none: 'var(--pine-dimension-none)',
      xxs: 'var(--pine-dimension-2xs)',
      xs: 'var(--pine-dimension-xs)',
      sm: 'var(--pine-dimension-sm)',
      md: 'var(--pine-dimension-md)',
      lg: 'var(--pine-dimension-lg)',
      xl: 'var(--pine-dimension-xl)',
      xxl: 'var(--pine-dimension-2xl)',
    };

    // If it's a t-shirt size, use the mapped value
    if (gapMap[this.gap]) {
      return gapMap[this.gap];
    }

    // Otherwise, assume it's a dimension token like "100", "200", etc.
    return `var(--pine-dimension-${this.gap})`;
  }

  private get labelId(): string {
    return `${this._groupId}__label`;
  }

  // Names the group from its visible label, unless the consumer named it with their own aria-label or aria-labelledby.
  // A blank aria-label (an empty translation, say) names nothing, so it falls back to groupLabel.
  private getAriaLabelledBy(): string | undefined {
    const hostLabelledBy = this.el.getAttribute('aria-labelledby');
    if (hostLabelledBy?.trim() && hostLabelledBy !== this.labelId) return hostLabelledBy;
    if (this.el.getAttribute('aria-label')?.trim()) return undefined;

    return this.groupLabel ? this.labelId : undefined;
  }

  private getAriaDescribedBy(): string | undefined {
    const messageIds: string[] = [];

    if (this.errorMessage) {
      messageIds.push(messageId(this._groupId, 'error'));
    }

    if (this.helperMessage) {
      messageIds.push(messageId(this._groupId, 'helper'));
    }

    return messageIds.length > 0 ? messageIds.join(' ') : undefined;
  }

  render() {
    const gapValue = this.getGapValue();
    const ariaDescribedBy = this.getAriaDescribedBy();
    const ariaLabelledBy = this.getAriaLabelledBy();
    const hostClass = this.classNames();
    this.renderedLabelledBy = ariaLabelledBy;
    // A DOM morph strips what the component wrote on its host; put back its role, name and description.
    // Only its own aria-labelledby, so a consumer's that the server dropped stays dropped.
    this.hostKeeper.record(hostClass, { '--pds-radio-group-gap': gapValue }, {
      role: 'radiogroup',
      'aria-describedby': ariaDescribedBy,
      'aria-labelledby': ariaLabelledBy === this.labelId ? ariaLabelledBy : undefined,
    });

    return (
      <Host
        class={hostClass}
        role="radiogroup"
        aria-labelledby={ariaLabelledBy}
        aria-describedby={ariaDescribedBy}
        style={{
          '--pds-radio-group-gap': gapValue,
        }}
      >
        {this.groupLabel && (
          <div class="pds-radio-group__label" id={this.labelId}>
            {this.groupLabel}
          </div>
        )}
        <div class={{
          'pds-radio-group__radios': true,
          'pds-radio-group__radios--row': this.direction === 'row',
          'pds-radio-group__radios--column': this.direction === 'column',
        }}>
          <slot onSlotchange={() => this.updateChildRadios()} />
        </div>
        {this.helperMessage && (
          <div
            class="pds-radio-group__message"
            id={messageId(this._groupId, 'helper')}
          >
            {this.helperMessage}
          </div>
        )}
        {this.errorMessage && (
          <div
            class="pds-radio-group__message pds-radio-group__message--error"
            id={messageId(this._groupId, 'error')}
            aria-live="assertive"
          >
            <pds-icon aria-hidden="true" icon={danger} size="small" />
            {this.errorMessage}
          </div>
        )}
      </Host>
    );
  }
}

