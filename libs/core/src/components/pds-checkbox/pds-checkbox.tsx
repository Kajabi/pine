import { Component, Element, h, Prop, Host, Event, EventEmitter, State, Watch } from '@stencil/core';
import { assignDescription, emitNativeChange, isSpecTest, messageId, exposeTypeProperty, reportNativeValidity } from '../../utils/form';
import { CheckboxChangeEventDetail } from './checkbox-interface';
import { danger } from '@pine-ds/icons/icons';

import { inheritAriaAttributes, HostStylingKeeper } from '@utils/attributes';
import type { Attributes } from '@utils/attributes';

/**
 * @slot label - Content displayed as the checkbox label in place of the `label` text. Clicking it toggles the checkbox.
 */
@Component({
  tag: 'pds-checkbox',
  styleUrls: ['../../global/styles/utils/label.scss', 'pds-checkbox.scss'],
  shadow: true,
  formAssociated: true,
})
export class PdsCheckbox {
  private inheritedAttributes: Attributes = {};
  private internals?: ElementInternals;
  private nativeInput?: HTMLInputElement;
  private readonly _type = 'checkbox' as const;

  @Element() el: HTMLPdsCheckboxElement;
  private hostKeeper = new HostStylingKeeper();

  @State() private hasLabelSlot = false;

  /**
   * It determines whether or not the checkbox is checked.
   */
  @Prop({ mutable: true }) checked?: boolean = false;

  /**
   * A unique identifier used for the underlying component `id` attribute and the label `for` attribute.
   */
  @Prop() componentId!: string;

  /**
   * It determines whether or not the checkbox is disabled.
   */
  @Prop() disabled: boolean;

  /**
   * Displays an error message below the checkbox. It becomes the checkbox's accessible description only while `invalid` is set.
   */
  @Prop() errorMessage: string;

  /**
   * Displays a message or hint below the checkbox.
   */
  @Prop() helperMessage: string;

  /**
   * Shows the checkbox as indeterminate, for a checkbox whose group is only partly selected. It's exposed to screen readers as mixed.
   * Changing `checked` clears it. Has no visual style when `variant` is `pill`.
   */
  @Prop({ mutable: true }) indeterminate: boolean;

  /**
   * Determines whether or not the checkbox is invalid. Independent of the native/ElementInternals
   * constraint validation `required` drives (which blocks form submission on its own) — set this
   * to also show the error styling and `aria-invalid`.
   */
  @Prop() invalid: boolean;

  /**
   * Text to be displayed as the checkbox label.
   */
  @Prop() label: string;

    /**
   * Visually hides the label text for instances where only the checkbox should be displayed. Label remains accessible to assistive technology such as screen readers. Ignored when `variant` is `pill`.
   */
    @Prop() hideLabel: boolean;

  /**
   * Specifies the name. Submitted with the form name/value pair when checked, or with `unchecked-value` while unchecked.
   */
  // Reflected because a form-associated element submits under its name attribute, so a name set as a property posts too.
  @Prop({ reflect: true }) name: string;

  /**
   * It determines whether or not the checkbox is required.
   */
  @Prop() required: boolean;

  /**
   * Provides a string submitted in form data under `name` while the checkbox is unchecked.
   * When unset, an unchecked checkbox submits nothing, like a native checkbox.
   */
  @Prop() uncheckedValue?: string;

  /**
   * The value of the checkbox that is submitted with a form.
   */
  @Prop() value: string;

  /**
   * Sets the style variant of the checkbox. `pill` renders the label as a pill-shaped choice; the native input still handles keyboard, form, and screen reader behavior.
   * @defaultValue default
   */
  @Prop() variant: 'default' | 'pill' = 'default';

  /**
   * Emitted when the user toggles the checkbox, by a click or `Space`, carrying the `value` and the new `checked` state.
   *
   * A native `change` event also fires from the component right after this one, so a `change` listener on the
   * component, its form or the document hears it as it would a native checkbox.
   *
   * This event will not emit when programmatically setting the `checked` property.
   */
  @Event() pdsCheckboxChange: EventEmitter<CheckboxChangeEventDetail>;

  /**
   * Emitted when the user toggles the checkbox, just before `pdsCheckboxChange`, carrying the `value` and `checked`.
   * `checked` is still the state from before the toggle, so read the new state from `pdsCheckboxChange`.
   *
   * This event will not emit when programmatically setting the `checked` property.
   */
  @Event() pdsCheckboxInput: EventEmitter<CheckboxChangeEventDetail>;

  @Watch('checked')
  updateIndeterminate() {
    this.indeterminate = undefined
  }

  private handleCheckboxChange = (e: Event) => {
    if (this.disabled) {
      return;
    }

    const target = e.target as HTMLInputElement;
    this.checked = target.checked;

    this.updateFormValue();

    this.pdsCheckboxChange.emit({
      checked: target.checked,
      value: this.value
    });
    emitNativeChange(this.el);
  }

  private handleInput = () => {
    this.pdsCheckboxInput.emit({
      checked: this.checked,
      value: this.value
    });
  }

  private classNames() {
    const classNames = [];

    if (this.invalid) { classNames.push('is-invalid'); }
    if (this.indeterminate) { classNames.push('is-indeterminate'); }
    if (this.disabled) { classNames.push('is-disabled'); }
    if (this.hasLabelSlot) { classNames.push('has-label-slot'); }
    if (this.variant === 'pill') { classNames.push('pds-checkbox--pill'); }

    return classNames.join('  ');
  }

  connectedCallback() {
    this.hostKeeper.connect(this.el);
    // Initialize ElementInternals for form association (only once per element instance)
    if (this.el.attachInternals && !this.internals) {
      this.internals = this.el.attachInternals();
    }

    // Expose type property on the element instance to match native form element behavior
    exposeTypeProperty(this.el, () => this._type);
  }

  disconnectedCallback() {
    this.hostKeeper.disconnect();
  }

  componentDidLoad() {
    this.updateFormValue();
  }

  @Watch('checked')
  checkedChanged() {
    // Eagerly synced, not left to the next render: Stencil patches the native input's `checked`
    // asynchronously, so reading its validity right here, still inside this synchronous watcher,
    // would see the value it had before this change.
    if (this.nativeInput) this.nativeInput.checked = !!this.checked;
    this.updateFormValue();
  }

  @Watch('disabled')
  @Watch('required')
  /**
   * Neither prop changes checked, so nothing else recomputes validity for them: a checkbox that
   * renders disabled and required keeps whatever validity it had while disabled once re-enabled,
   * and toggling required at runtime wouldn't otherwise start (or stop) blocking an unchecked box.
   */
  disabledOrRequiredChanged() {
    // Eagerly synced, not left to the next render: Stencil patches the native input's
    // `disabled`/`required` asynchronously, so reading its validity right here, still inside this
    // synchronous watcher, would see the value these props had before this change.
    if (this.nativeInput) {
      this.nativeInput.disabled = !!this.disabled;
      this.nativeInput.required = !!this.required;
    }
    this.updateFormValue();
  }

  @Watch('uncheckedValue')
  uncheckedValueChanged() {
    this.updateFormValue();
  }

  private updateFormValue() {
    if (isSpecTest()) return;

    if (this.internals && this.internals.setFormValue) {
      // The restoration state keeps the unchecked value even while disabled, so a back-forward restore
      // brings back an unchecked-then-disabled checkbox instead of losing it to a null state.
      this.internals.setFormValue(this.formValue(), this.checkedValue());
    }

    // Set validity based on native checkbox validation (required + unchecked)
    reportNativeValidity(this.internals, this.disabled, this.nativeInput, this.nativeInput);
  }

  // Unchecked sends uncheckedValue when set, even an empty string, otherwise nothing, and nothing while disabled.
  // The checked value isn't withheld while disabled, since that would change what existing forms submit.
  private formValue(): string | null {
    if (this.disabled && !this.checked) return null;
    return this.checkedValue();
  }

  private checkedValue(): string | null {
    if (this.checked) return this.value || 'on';
    return this.uncheckedValue ?? null;
  }

  formStateRestoreCallback(state: string | FormData | null) {
    if (state instanceof FormData) {
      // For checkboxes, restore if the value exists in FormData
      const value = this.value || 'on';
      this.checked = state.get(this.name as string) === value;
    } else if (typeof state === 'string') {
      // Restore from string state
      this.checked = state === (this.value || 'on');
    }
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

  componentWillLoad() {
    this.inheritedAttributes = {
      ...inheritAriaAttributes(this.el)
    }
    this.updateHasLabelSlot();
  }

  private updateHasLabelSlot = () => {
    this.hasLabelSlot = Array.from(this.el.children).some((child) => child.getAttribute('slot') === 'label');
  };

  render() {
    const hostClass = this.classNames();
    this.hostKeeper.record(hostClass);

    return (
      <Host class={hostClass}>
        <label htmlFor={this.componentId}>
          <input
            ref={(el) => (this.nativeInput = el as HTMLInputElement)}
            type="checkbox"
            aria-describedby={assignDescription(this.componentId, this.invalid, this.helperMessage, this.errorMessage)}
            aria-invalid={this.invalid ? "true" : undefined}
            id={this.componentId}
            indeterminate={this.indeterminate}
            name={this.name}
            value={this.value}
            checked={this.checked}
            required={this.required}
            disabled={this.disabled}
            onChange={this.handleCheckboxChange}
            onInput={this.handleInput}
            class={this.variant === 'pill' ? 'visually-hidden' : undefined}
            {...this.inheritedAttributes}
          />
          <span class={this.hideLabel && this.variant !== 'pill' ? 'visually-hidden' : ''}>
            <slot name="label" onSlotchange={this.updateHasLabelSlot} />
            {/* A text node, not slot fallback: older ChromeDriver text extraction skips fallback content. */}
            {!this.hasLabelSlot && this.label}
          </span>
        </label>
        {this.helperMessage &&
          <div
            class={'pds-checkbox__message'}
            id={messageId(this.componentId, 'helper')}
          >
            {this.helperMessage}
          </div>
        }
        {this.errorMessage &&
          <div
            class={`pds-checkbox__message pds-checkbox__message--error`}
            id={messageId(this.componentId, 'error')}
            aria-live="assertive"
          >
            <pds-icon aria-hidden="true" icon={danger} size="small" />
            {this.errorMessage}
          </div>
        }
      </Host>
    );
  }
}
