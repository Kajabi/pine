import { Component, Element, Event, EventEmitter, Host, h, Method, Prop, State, Watch } from '@stencil/core';
import { assignDescription, emitNativeChange, isRequired, isSpecTest, messageId, exposeTypeProperty } from '../../utils/form';
import { TextareaChangeEventDetail, TextareaInputEventDetail } from './textarea-interface';
import { cancelDebouncedEvent, debounceEvent, flushDebouncedEvent } from '@utils/utils';
import type { Attributes } from '@utils/attributes';
import { inheritAttributes, inheritAriaAttributes } from '@utils/attributes';
import { danger } from '@pine-ds/icons/icons';
import { formatMessage } from '../../i18n';

/**
 * @slot action - Content to be displayed in the label area, typically for help icons or links
 * @part action - Exposes the wrapper around the `action` slot for styling. Appears only when the `action` slot has content.
 */
@Component({
  tag: 'pds-textarea',
  styleUrls: [
    '../../global/styles/utils/label.scss',
    '../pds-input/pds-input.tokens.scss',
    'pds-textarea.scss'
  ],
  shadow: true,
  formAssociated: true,
})
export class PdsTextarea {

  private nativeTextarea?: HTMLTextAreaElement
  private focusedValue?: string | null;
  private inheritedAttributes: Attributes = {};
  private originalPdsInput?: EventEmitter<TextareaInputEventDetail>;
  private internals?: ElementInternals;
  private resizeObserver?: ResizeObserver;
  private characterCounter?: HTMLElement;
  private readonly _type = 'textarea' as const;
  /** Whether the current text counts against `maxLength`: typed, or kept through a runtime limit change. */
  private lengthChecked = false;

  @Element() el: HTMLPdsTextareaElement;

  /**
   * Emitted when the textarea loses focus.
   */
  @Event() pdsBlur!: EventEmitter<FocusEvent>;

  /**
   * Emitted when the textarea has focus.
   */
  @Event() pdsFocus!: EventEmitter<FocusEvent>;

  /**
   * Emitted after each `input` event, such as typing or pasting. With `debounce`, it waits until that many milliseconds have passed since the last one.
   * `detail` has `value`, the current text, and `event`, the native `input` event.
   *
   * This event will not emit when programmatically setting the `value` property.
   */
  @Event() pdsInput: EventEmitter<TextareaInputEventDetail>;

  /**
   * Emitted when the user changes the value and then leaves the textarea. `Enter` adds a new line, so it doesn't emit this event.
   * `detail` has `value`, the text, and `event`, the native event behind it, usually `change`.
   *
   * A native `change` event also fires from the component right after this one, so a `change` listener on the
   * component, its form or the document hears it as it would a native `<textarea>`. It doesn't fire for a value set from script, even
   * when this event does on leaving the field.
   *
   * This event will not emit when programmatically setting the `value` property, unless the field has focus at the time;
   * then it emits when the field loses focus.
   */
  @Event() pdsTextareaChange: EventEmitter<TextareaChangeEventDetail>;

  /**
   * Emitted when a key is pressed down in the textarea.
   */
  @Event() pdsKeyDown!: EventEmitter<KeyboardEvent>;

  /**
   * Sets focus on the native `textarea` in the `pds-textarea`. Use this method instead of the global
   * `textarea.focus()`.
   */
  @Method()
  async setFocus() {
    if (this.nativeTextarea) {
      this.nativeTextarea.focus();
    }
  }

  /**
   * Specifies if and how the browser provides `autocomplete` assistance for the field.
   */
  @Prop() autocomplete: string;

  /**
   * A unique identifier used for the underlying component `id` attribute.
   */
  @Prop() componentId!: string;

  /**
   * Determines whether or not the textarea is disabled.
   * @defaultValue false
   */
  @Prop() disabled = false;

  /**
   * Sets the number of milliseconds to wait after each input event before emitting `pdsInput`.
   */
  @Prop() debounce?: number;

  /**
   * Displays an error message below the textarea while `invalid` is set.
   */
  @Prop() errorMessage?: string;

  /**
   * Displays a message or hint below the textarea field.
   */
  @Prop() helperMessage?: string;

  /**
   * Determines whether or not the textarea is invalid. When `required` is set, the textarea sets it
   * itself each time `pdsTextareaChange` fires, replacing a value you set.
   * @defaultValue false
   */
  @Prop({mutable: true}) invalid = false;       // eslint-disable-line @stencil-community/strict-mutable

  /**
   * Text to be displayed as the textarea label.
   */
  @Prop() label?: string;

  /**
   * Visually hides the label text for instances where only the textarea should be displayed. Label remains accessible to assistive technology such as screen readers.
   * Note: When true, the action slot is also hidden to maintain a minimal UI.
   */
  @Prop() hideLabel: boolean;

  /**
   * Specifies the name. Submitted with the form name/value pair.
   */
  @Prop() name: string = this.componentId;

  /**
   * Specifies a short hint that describes the expected value of the textarea.
   */
  @Prop() placeholder?: string;

  /**
   * Determines whether or not the textarea is readonly.
   * @defaultValue false
   */
  @Prop() readonly = false;

  /**
   * Determines whether or not the textarea is required.
   * @defaultValue false
   */
  @Prop() required = false;

  /**
   * Sets number of rows of text visible without needing to scroll in the textarea.
   */
  @Prop() rows?: number;

  /**
   * Specifies the maximum number of characters allowed in the textarea. When set, displays a character counter.
   */
  @Prop({ reflect: true }) maxLength?: number;

  /**
   * Applies highlight styling to the textarea field.
   */
  @Prop({ reflect: true }) highlight?: boolean;

  /**
   * The value of the textarea.
   */
  @Prop({mutable: true}) value?: string | null = '';

  @State() hasFocus = false;


  /**
   * If true, the textarea has action content in the label area
   */
  @State() hasAction = false;

  /**
   * Template for the character-counter's accessible label. Pass a translated
   * string to localize it; `{current}` and `{max}` are interpolated.
   * @defaultValue '{current} of {max} characters'
   */
  @Prop() characterCountLabel = '{current} of {max} characters';

  @Watch('debounce')
  protected debounceChanged() {
    const { pdsInput, debounce, originalPdsInput } = this;

    this.pdsInput = debounce === undefined ? originalPdsInput ?? pdsInput : debounceEvent(pdsInput, debounce);
    // After the swap, so an emit made while flushing goes to the new emitter, not the old one.
    flushDebouncedEvent(pdsInput);
  }

  /**
   * Update the native input element when the value changes
   */
  @Watch('value')
  protected valueChanged() {
    const nativeTextarea = this.nativeTextarea;
    const value = this.getValue();

    if (nativeTextarea && nativeTextarea.value !== value) {
      // Set from outside rather than typed, so it isn't checked against maxLength, as on a native textarea.
      this.lengthChecked = false;
      nativeTextarea.value = value;
    }

    // Update form value for Form Associated Custom Elements API
    this.updateFormValue();

    // Update character counter position in case content changes affect sizing
    if (this.maxLength && typeof ResizeObserver !== 'undefined') {
      this.updateCharacterCounterPosition();
    }
  }

  @Watch('maxLength')
  protected maxLengthChanged() {
    // Setup or teardown ResizeObserver based on maxLength
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }

    if (this.maxLength && this.nativeTextarea) {
      this.setupResizeObserver();
    }

    // Lowering the limit under the current text marks it too long, as it did before.
    this.lengthChecked = true;
    this.updateValidity();
  }

  @Watch('disabled')
  @Watch('readonly')
  @Watch('required')
  /**
   * None of these props changes the value, so nothing else recomputes validity for them: a field
   * that renders disabled or readonly and required keeps whatever validity it had once it becomes
   * editable, and toggling required at runtime wouldn't otherwise start (or stop) blocking an empty value.
   */
  protected disabledOrRequiredChanged() {
    // Eagerly synced, not left to the next render: Stencil patches the native textarea's
    // `disabled`/`readOnly`/`required` asynchronously, so reading its validity right here, still
    // inside this synchronous watcher, would see the value these props had before this change.
    if (this.nativeTextarea) {
      this.nativeTextarea.disabled = this.disabled;
      this.nativeTextarea.readOnly = this.readonly;
      this.nativeTextarea.required = this.required;
    }
    this.updateFormValue();
  }

  /**
   * Emits an `pdsInput` event.
   */
  private emitInputChange(event?: Event) {
    const { value } = this;
    this.pdsInput.emit({ value, event });
  }

  /**
   * Emits an `pdsTextareaChange` event.
   */
  private emitValueChange(event?: Event) {
    const textarea = event.target as HTMLTextAreaElement;
    isRequired(textarea, this);

    const { value } = textarea;

    // Checks for both null and undefined values
    const newValue = value == null ? value : value.toString();
    this.focusedValue = newValue;
    this.pdsTextareaChange.emit({ value: newValue, event });
  }

  private getValue(): string {
    return this.value || '';
  }

  private onBlur = (ev: FocusEvent) => {
    this.hasFocus = false;

    if (this.focusedValue !== this.value) {
      this.emitValueChange(ev);
    }

    this.pdsBlur.emit(ev);
  };

  private onFocus = (ev: FocusEvent) => {
    this.hasFocus = true;
    this.focusedValue = this.value;

    this.pdsFocus.emit(ev);
  };

  private onInput = (ev: Event) => {
    const input = ev.target as HTMLTextAreaElement | null;
    if (input) {
      // Handle maxLength validation
      if (this.maxLength && input.value.length > this.maxLength) {
        // Prevent input beyond maxLength
        input.value = input.value.substring(0, this.maxLength);
      }
      this.lengthChecked = true;
      this.value = input.value || '';
    }
    this.emitInputChange(ev);

    // Update counter position when content changes
    if (this.maxLength && typeof ResizeObserver !== 'undefined') {
      // Use requestAnimationFrame to ensure DOM is updated
      requestAnimationFrame(() => {
        this.updateCharacterCounterPosition();
      });
    }
  };

  // Only the inner textarea's own change fires the native one: the blur path also catches a value
  // set from script while focused, and a native textarea fires no change for that.
  private onTextareaChange = (ev: Event) => {
    this.emitValueChange(ev);
    emitNativeChange(this.el);
  };

  private onKeyDown = (ev: KeyboardEvent) => {
    this.pdsKeyDown.emit(ev);
  };

  private textareaClassNames() {
    const classNames = ['pds-textarea__field'];

    if (this.invalid && this.invalid === true) {
      classNames.push('is-invalid');
    }

    return classNames.join('  ');
  }

  connectedCallback() {
    // Keep the raw emitter before the first wrap, so clearing debounce can restore it.
    this.originalPdsInput ??= this.pdsInput;
    this.debounceChanged();
    // Initialize ElementInternals for form association (only once per element instance)
    if (this.el.attachInternals && !this.internals) {
      this.internals = this.el.attachInternals();
    }
  }

  disconnectedCallback() {
    cancelDebouncedEvent(this.pdsInput);
    // Clean up ResizeObserver
    if (this.resizeObserver) {
      this.resizeObserver.disconnect();
    }
  }

  componentWillLoad() {
    this.inheritedAttributes = {
      ...inheritAriaAttributes(this.el),
      ...inheritAttributes(this.el),
    };
    this.hasAction = this.el.querySelector('[slot="action"]') !== null;
  }

  componentDidLoad() {
    // Set initial form value
    this.updateFormValue();

    // Setup ResizeObserver for character counter positioning
    this.setupResizeObserver();

    // Expose type property on the element instance to match native form element behavior
    exposeTypeProperty(this.el, () => this._type);
  }

  /**
   * Sets up ResizeObserver to track textarea resize for character counter positioning
   */
  private setupResizeObserver() {
    if (!this.maxLength || !this.nativeTextarea) return;

    // ResizeObserver may not be available in test environments
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => {
        // Use requestAnimationFrame to ensure DOM updates are complete
        requestAnimationFrame(() => {
          this.updateCharacterCounterPosition();
        });
      });

      this.resizeObserver.observe(this.nativeTextarea);

      // Initial positioning with a small delay to ensure counter is rendered
      requestAnimationFrame(() => {
        this.updateCharacterCounterPosition();
      });
    }
  }

  /**
   * Updates character counter position to stay within textarea boundaries during resize
   */
  private updateCharacterCounterPosition() {
    if (!this.characterCounter || !this.nativeTextarea) return;

    // Skip positioning in test environments where ResizeObserver isn't available
    if (typeof ResizeObserver === 'undefined') return;

    // Ensure the character counter has been rendered and has dimensions
    if (this.characterCounter.offsetWidth === 0 || this.characterCounter.offsetHeight === 0) {
      // Counter not ready or component hidden - return and let resize/input observers handle positioning later
      return;
    }

    // Position based on textarea's actual dimensions (which change during manual resize)
    const textareaWidth = this.nativeTextarea.offsetWidth;
    const textareaHeight = this.nativeTextarea.offsetHeight;
    const counterWidth = this.characterCounter.offsetWidth;
    const counterHeight = this.characterCounter.offsetHeight;

    // Calculate position within textarea boundaries with padding from edges
    const rightPosition = textareaWidth - counterWidth - 8;
    const bottomPosition = textareaHeight - counterHeight - 8;

    // Ensure counter stays within textarea boundaries even when resized very small
    const finalLeft = Math.max(8, Math.min(rightPosition, textareaWidth - counterWidth - 8));
    const finalTop = Math.max(8, Math.min(bottomPosition, textareaHeight - counterHeight - 8));

    // Apply absolute positioning within the field wrapper
    this.characterCounter.style.position = 'absolute';
    this.characterCounter.style.left = `${finalLeft}px`;
    this.characterCounter.style.top = `${finalTop}px`;
    this.characterCounter.style.right = 'auto';
    this.characterCounter.style.bottom = 'auto';
  }

  /**
   * Renders the character counter when maxLength is set
   */
  private renderCharacterCounter() {
    if (!this.maxLength) {
      return null;
    }

    const currentLength = this.getValue().length;
    return (
      <div
        class="pds-textarea__character-counter"
        ref={(el) => this.characterCounter = el}
        role="status"
        aria-live="polite"
        aria-label={formatMessage(this.characterCountLabel, { current: currentLength, max: this.maxLength })}
      >
        {currentLength} / {this.maxLength}
      </div>
    );
  }

  private renderAction() {
    const hasAction = this.el.querySelector('[slot="action"]') !== null;
    if (hasAction) {
      return (
        <div class="pds-textarea__action" part="action">
          <slot name="action"></slot>
        </div>
      );
    }
    return null;
  }

  /**
   * Updates the form value using ElementInternals API
   */
  private updateFormValue() {
    if (isSpecTest()) return;

    if (this.internals && this.internals.setFormValue) {
      const value = this.getValue();
      this.internals.setFormValue(value || null);

      this.updateValidity();
    }
  }

  /**
   * Reports the textarea's validity to ElementInternals. `tooLong` is computed from the
   * `maxLength` prop and the value rather than read from the native textarea: native
   * `validity.tooLong` is only ever set for user edits (never for a programmatic value), and its
   * `maxlength` attribute is still stale inside the `maxLength` watcher. Like the native check, it
   * only applies once `lengthChecked` is set: after the user types, or the limit changes at runtime.
   * Every path that reports validity goes through here so a later `disabled`/`required`/value
   * change can't drop it.
   */
  private updateValidity() {
    if (isSpecTest() || !this.internals?.setValidity) return;

    const native = this.nativeTextarea;
    // Disabled and readonly controls are barred from constraint validation, including the
    // synthetic tooLong below, which the browser would never report for them.
    if (this.disabled || this.readonly || !native) {
      this.internals.setValidity({});
      return;
    }

    if (this.lengthChecked && (this.maxLength ?? 0) > 0 && native.value.length > this.maxLength) {
      this.internals.setValidity({ tooLong: true }, 'Value exceeds maxLength', native);
      return;
    }

    // Native `tooLong` is left out: after maxLength is raised or cleared it still reflects the old limit.
    const { valueMissing, customError } = native.validity;
    this.internals.setValidity({ valueMissing, customError }, native.validationMessage, native);
  }


  /**
   * Form Associated Custom Elements API: Called when the form is reset
   */
  formResetCallback() {
    this.value = '';
    this.updateFormValue();
  }

  /**
   * Form Associated Custom Elements API: Called when the form is disabled
   */
  formDisabledCallback(disabled: boolean) {
    this.disabled = disabled;
  }

  /**
   * Form Associated Custom Elements API: Called to restore form state
   */
  formStateRestoreCallback(state: string | FormData | null) {
    if (typeof state === 'string') {
      this.value = state;
    } else if (state instanceof FormData && this.name) {
      // Extract value from FormData using the textarea's name
      const value = state.get(this.name);
      if (typeof value === 'string') {
        this.value = value;
      }
    }
  }

  render() {
    const value = this.getValue();

    return (
      <Host
        aria-disabled={this.disabled ? 'true' : null}
        aria-readonly={this.readonly ? 'true' : null}
        has-action={this.hasAction && !this.hideLabel ? 'true' : null}
      >
        <div class="pds-textarea">
          {this.label &&
            <div
              class={{
                'pds-textarea__label-wrapper': true,
                'visually-hidden': this.hideLabel,
              }}
            >
              <label htmlFor={this.componentId}>
                <span>{this.label}</span>
              </label>
              {!this.hideLabel && this.renderAction()}
            </div>
          }
          <div class="pds-textarea__field-wrapper">
            <textarea
              ref={(el) => this.nativeTextarea = el }
              aria-describedby={assignDescription(this.componentId, this.invalid, this.helperMessage, this.errorMessage)}
              aria-invalid={this.invalid ? "true" : undefined}
              autocomplete={this.autocomplete}
              class={this.textareaClassNames()}
              disabled={this.disabled}
              id={this.componentId}
              maxlength={this.maxLength}
              name={this.name}
              placeholder={this.placeholder}
              readOnly={this.readonly}
              required={this.required}
              rows={this.rows}
              onBlur={this.onBlur}
              onChange={this.onTextareaChange}
              onFocus={this.onFocus}
              onInput={this.onInput}
              onKeyDown={this.onKeyDown}
              {...this.inheritedAttributes}
            >
              {value}
            </textarea>
            {this.renderCharacterCounter()}
          </div>
          {this.helperMessage &&
            <p
              class="pds-textarea__helper-message"
              id={messageId(this.componentId, 'helper')}
            >
              {this.helperMessage}
            </p>
          }
          {this.invalid &&
            <p
              aria-live="assertive"
              class="pds-textarea__error-message"
              id={messageId(this.componentId, 'error')}
            >
              <pds-icon aria-hidden="true" icon={danger} size="small" />
              {this.errorMessage}
            </p>
          }
        </div>
      </Host>
    );
  }
}
