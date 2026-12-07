import { Component, Host, h, Prop, Event, EventEmitter, Element, State, forceUpdate } from '@stencil/core';
import { HostStylingKeeper } from '@utils/attributes';
import { assignDescription, messageId, exposeTypeProperty } from '../../utils/form';
import { danger } from '@pine-ds/icons/icons';

/**
 * @slot image - Custom image content to display instead of the default radio input. Ignored when `variant` is `pill`.
 * @part image-container - The container for the image
 * @lightDom renders-markup
 */
@Component({
  tag: 'pds-radio',
  styleUrls: ['../../global/styles/utils/label.scss', 'pds-radio.scss'],
  scoped: true,
})
export class PdsRadio {
  private readonly _type = 'radio' as const;

  @Element() el: HTMLPdsRadioElement;
  private hostKeeper = new HostStylingKeeper();
  private hostDescriptionObserver?: MutationObserver;

  @State() private _hasImage = false;

  /**
   * Determines whether or not the radio is checked. It keeps the value you set and doesn't change when the user picks a radio.
   * @defaultValue false
   */
  @Prop() checked = false;

  /**
   * A unique identifier used for the underlying component `id` attribute and the label `for` attribute.
   */
  @Prop() componentId!: string;

  /**
   * Determines whether or not the radio is disabled.
   * @defaultValue false
   */
  @Prop() disabled = false;

  /**
   * Displays an error message below the radio. It becomes the radio's accessible description only while `invalid` is set.
   */
  @Prop() errorMessage: string;

  /**
   * Displays a message or hint below the radio.
   */
  @Prop() helperMessage: string;

  /**
   * Adds a border around the radio component for better visual separation. Ignored when `variant` is `pill`.
   * @defaultValue false
   */
  @Prop() hasBorder = false;

    /**
   * Determines whether or not the radio is invalid.
   * @defaultValue false
   */
    @Prop() invalid = false;

  /**
   * Text to be displayed as the radio label.
   */
  @Prop() label: string;

  /**
   * Visually hides the label text for instances where only the radio should be displayed. Label remains accessible to assistive technology such as screen readers. Ignored when `variant` is `pill`.
   */
  @Prop() hideLabel: boolean;

  /**
   * String used for radio `name` attribute.
   */
  @Prop() name: string;

  /**
   * Determines whether or not the radio is required.
   * @defaultValue false
   */
  @Prop() required = false;

  /**
   * The value of the radio that is submitted with a form.
   */
  @Prop() value: string;

  /**
   * Sets the style variant of the radio. `pill` renders the label as a pill-shaped choice; the native input still handles keyboard, form, and screen reader behavior.
   * @defaultValue default
   */
  @Prop() variant: 'default' | 'pill' = 'default';

  /**
   * Emitted with `true` when the user checks the radio, by a click or an arrow key. The radio is `event.target`, so read its `value` there.
   * Not emitted when picking another radio unchecks this one. Not emitted inside `pds-radio-group` either; listen for `pdsRadioGroupChange` there.
   */
  @Event() pdsRadioChange: EventEmitter<boolean>;

  private handleRadioChange = (e: Event) => {
    if (this.disabled) {
      return;
    }

    const target = e.target as HTMLInputElement;
    const isChecked = target.checked;

    // If this radio is inside a pds-radio-group, don't emit the individual event
    // The group will handle emitting its own event
    if (this.el.closest('pds-radio-group')) {
      return;
    }

    this.pdsRadioChange.emit(isChecked);
  }

  private hasImageSlot(): boolean {
    const imageSlot = this.el.querySelector('[slot="image"]');
    return !!imageSlot;
  }

  private hasImage(): boolean {
    return this._hasImage;
  }

  private isPill(): boolean {
    return this.variant === 'pill';
  }

  private classNames() {
    const classNames = [];

    if (this.invalid) {
      classNames.push('is-invalid');
    }
    if (this.disabled) {
      classNames.push('is-disabled');
    }
    // A pill is its own bordered shape, so has-border doesn't stack a card around it.
    if (this.hasBorder && !this.isPill()) {
      classNames.push('has-border');
    }
    if (this.isPill()) {
      classNames.push('pds-radio--pill');
    }
    if (this.hasImage() && !this.isPill()) {
      classNames.push('has-image');
    }

    return classNames.join(' ');
  }

  componentWillLoad() {
    this._hasImage = this.hasImageSlot();
  }

  connectedCallback() {
    this.hostKeeper.connect(this.el);
    // Expose type property on the element instance to match native form element behavior
    exposeTypeProperty(this.el, () => this._type);
    // An aria-describedby set while the radio was detached never reaches the observer.
    forceUpdate(this);

    if (typeof MutationObserver === 'undefined') return;

    // Consumers set aria-describedby on the host, sometimes after render, but only the inner input is announced.
    this.hostDescriptionObserver = new MutationObserver(() => forceUpdate(this));
    this.hostDescriptionObserver.observe(this.el, { attributeFilter: ['aria-describedby'] });
  }

  disconnectedCallback() {
    this.hostKeeper.disconnect();
    this.hostDescriptionObserver?.disconnect();
    this.hostDescriptionObserver = undefined;
  }

  // The input shares the host's tree, so the host's IDs resolve from it as they are, even to elements added later.
  private describedBy(): string | undefined {
    // HTML splits ID lists on ASCII whitespace only, and an ID may contain a no-break space.
    const hostIds = this.el.getAttribute('aria-describedby')?.split(/[\t\n\f\r ]+/) ?? [];
    const ids = [...hostIds, assignDescription(this.componentId, this.invalid, this.helperMessage, this.errorMessage)];
    return [...new Set(ids.filter(Boolean))].join(' ') || undefined;
  }

  // Discards stale hidden label/message/wrapper copies left by a page-cache (Turbo, bfcache) reconnect, rescuing real [slot="image"] content stranded inside a stale image-container first.
  componentDidRender() {
    const freshImageContainer = this.el.querySelector('.pds-radio__image-container:not([hidden])');
    const staleSelector =
      '.pds-radio__image-container[hidden], .pds-radio__content-wrapper[hidden], label[hidden], .pds-radio__message[hidden]';

    Array.from(this.el.querySelectorAll(staleSelector)).forEach((stale) => {
      const imageSlotContent = stale.querySelector('[slot="image"]');
      if (imageSlotContent !== null && freshImageContainer !== null) {
        freshImageContainer.appendChild(imageSlotContent);
      }
      stale.remove();
    });
  }

  render() {
    const renderLabelAndMessages = () => [
      <label htmlFor={this.componentId} key={`${this.componentId}-label`}>
        <input
          aria-describedby={this.describedBy()}
          aria-invalid={this.invalid ? "true" : undefined}
          type="radio"
          id={this.componentId}
          name={this.name}
          value={this.value}
          checked={this.checked}
          required={this.required}
          disabled={this.disabled}
          onChange={this.handleRadioChange}
          class={this.hasImage() || this.isPill() ? 'visually-hidden' : ''}
        />
        <span class={this.hideLabel && !this.isPill() ? 'visually-hidden' : ''}>
          {this.label}
        </span>
      </label>,
      this.helperMessage && (
        <div
          key={`${this.componentId}-helper`}
          class={'pds-radio__message'}
          id={messageId(this.componentId, 'helper')}
        >
          {this.helperMessage}
        </div>
      ),
      this.errorMessage && (
        <div
          key={`${this.componentId}-error`}
          class={`pds-radio__message pds-radio__message--error`}
          id={messageId(this.componentId, 'error')}
          aria-live="assertive"
        >
          <pds-icon aria-hidden="true" icon={danger} size="small" />
          {this.errorMessage}
        </div>
      )
    ];

    const hostClass = this.classNames();
    this.hostKeeper.record(hostClass);

    const showImage = this.hasImage() && !this.isPill();

    return (
      <Host class={hostClass}>
        {showImage && (
          <div class="pds-radio__image-container" part="image-container">
            <slot name="image" onSlotchange={() => (this._hasImage = this.hasImageSlot())} />
          </div>
        )}
        {showImage ? (
          <div class="pds-radio__content-wrapper">
            {renderLabelAndMessages()}
          </div>
        ) : (
          renderLabelAndMessages()
        )}
      </Host>
    );
  }
}
