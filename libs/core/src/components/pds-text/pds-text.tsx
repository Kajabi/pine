import { Component, h, Prop, Element, Watch } from '@stencil/core';
import { setColor } from '../../utils/utils';
import { FOCUSABLE_WRAPPER, setupTruncationTooltip } from '../../utils/truncation-tooltip';
import { TEXT_SIZES, TextSizeType } from '../../utils/types';

// Re-runs setup for each text bound to its wrapping control, keyed by host, so a truncated
// text that joins the same control later can take that control's focus away from it.
const textsUsingWrapper = new WeakMap<HTMLElement, () => void>();

/**
 * @part content - The text content container
 * @slot (default) - The text to display.
 */
@Component({
  tag: 'pds-text',
  styleUrl: 'pds-text.scss',
  shadow: true,
})
export class PdsText {
  @Element() el: HTMLPdsTextElement;
  private contentEl: HTMLElement;
  private truncationCleanup: (() => void) | null = null;
  /**
   * Sets the text alignment.
   */
  @Prop() align?: 'start' | 'center' | 'end' | 'justify';

  /**
   * Sets the text color. Accepts a preset (`primary`, `secondary`, `neutral`, `accent`, `danger`, `info`, `success` or `warning`), a color token, or a [valid color value](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value).
   * Without it, the text takes any inherited `--color` custom property, such as the one an enclosing `pds-text` or `pds-link` with `color` sets, and otherwise uses the body text color. `primary` is for text on a `--pine-color-primary` fill: it's white in the light theme and black in the dark theme.
   */
  @Prop() color?: string;

  /**
   * Sets the text decoration.
   */
  @Prop() decoration?: 'strikethrough' | 'underline-dotted';

  /**
   * Set the bottom margin for the text.
   */
  @Prop() gutter?: '2xl' | 'xl' | 'lg' | 'md' | 'sm' | 'xs' | '2xs';

  /**
   * If set or `true`, the text will be italic.
   */
  @Prop() italic?: boolean;

  /**
   * Sets how digits are spaced. `tabular` gives every digit the same width, so numbers stacked in a column line up.
   */
  @Prop() numeric?: 'tabular';

  /**
   * Sets the font size.
   */
  @Prop() size?: TextSizeType;

  /**
   * Sets the font weight.
   */
  @Prop() weight?:
    | 'extra-light'
    | 'light'
    | 'regular'
    | 'medium'
    | 'semibold'
    | 'bold';

  /**
   * Determines what semantic text tag to render.
   */
  @Prop() tag:
    | 'h1'
    | 'h2'
    | 'h3'
    | 'h4'
    | 'h5'
    | 'h6'
    | 'p'
    | 'span'
    | 'code'
    | 'pre'
    | 'strong'
    | 'em' = 'p';

  /**
   * If set or `true`, the text will be truncated. Must add a `width` to the element.
   * When text overflows, a tooltip showing the full text will appear on hover/focus.
   * Note: While the text is overflowing, the element receives tabindex="0" so the
   * tooltip can be reached by keyboard. Text that fits is left out of the tab order.
   * Inside a link or button (including `pds-button`, `pds-link`, `pds-tab`, and
   * `pds-dropdown-menu-item`) that holds no other truncated text or `pds-chip` with a
   * `max-width`, no tab stop is added; the tooltip appears when that control receives
   * keyboard focus.
   */
  @Prop({ reflect: true }) truncate?: boolean;

  @Watch('truncate')
  handleTruncateChange(newValue: boolean) {
    if (newValue) {
      this.initTruncationTooltip();
    } else {
      this.destroyTruncationTooltip();
    }
  }

  @Watch('size')
  validateSize(newValue?: string) {
    // Skip when the prop is omitted or explicitly cleared (an empty string is a
    // common "unset" sentinel), or its attribute was removed (Stencil sets the
    // prop to `null`). Any other unsupported value — including a
    // whitespace-only string — is a developer mistake worth warning about.
    if (newValue == null || newValue === '') {
      return;
    }

    if (!(TEXT_SIZES as readonly string[]).includes(newValue)) {
      const display = newValue.length > 80 ? `${newValue.slice(0, 80)}…` : newValue;
      console.warn(
        `pds-text: invalid size "${display}". Valid values are: ${TEXT_SIZES.join(', ')}.`,
      );
    }
  }

  componentWillLoad() {
    // Validate the initial value before the first render so the warning precedes
    // any attempt to apply an unknown size class. @Watch covers later changes.
    this.validateSize(this.size);
  }

  // componentDidLoad runs once, so a moved element re-binds here what disconnectedCallback tore
  // down. Before the first render there's no contentEl yet, and componentDidLoad binds it.
  connectedCallback() {
    if (this.truncate && this.contentEl) {
      this.initTruncationTooltip();
    }
  }

  componentDidLoad() {
    if (this.truncate) {
      this.initTruncationTooltip();
    }
  }

  disconnectedCallback() {
    this.destroyTruncationTooltip();
  }

  private initTruncationTooltip() {
    // Clean up any existing tooltip before setting up a new one
    this.destroyTruncationTooltip();

    if (this.contentEl) {
      const wrapper = this.el.closest<HTMLElement>(FOCUSABLE_WRAPPER);
      // A pds-chip with a max width binds its tooltip to the wrapper too.
      const others = wrapper === null ? [] : wrapper.querySelectorAll<HTMLPdsTextElement & HTMLPdsChipElement>('pds-text, pds-chip');
      // One focus on a shared wrapper would open every clipped text's tooltip at once, so texts sharing one each keep
      // their own stop, and a text bound before this one joined lets go: this one's focus bubbles to the wrapper too.
      let sharesWrapper = false;
      for (let i = 0; i < others.length; i++) {
        const other = others[i];
        // The property counts too: setting `truncate` runs setup before the next render reflects the attribute.
        if (other !== this.el && (other.truncate || other.maxWidth || other.hasAttribute('truncate') || other.hasAttribute('max-width'))) {
          sharesWrapper = true;
          textsUsingWrapper.get(other)?.();
        }
      }
      const usesWrapper = wrapper !== null && !sharesWrapper;
      this.truncationCleanup = setupTruncationTooltip({
        hostEl: this.el,
        contentEl: this.contentEl,
        // A wrapping link or button already takes focus, so its focus reveals the text instead of a nested tab stop.
        manageTabIndex: !usesWrapper,
        focusEl: usesWrapper ? wrapper : this.el,
      });
      if (usesWrapper) textsUsingWrapper.set(this.el, () => this.initTruncationTooltip());
    }
  }

  private destroyTruncationTooltip() {
    textsUsingWrapper.delete(this.el);
    if (this.truncationCleanup) {
      this.truncationCleanup();
      this.truncationCleanup = null;
    }
  }

  render() {
    const Tag = this.tag;

    const typeClasses = `
      pds-text
      ${
        this.align != null && this.align.trim() !== ''
          ? `pds-text--align-${this.align}`
          : ''
      }
      ${
        this.gutter != null && this.gutter.trim() !== ''
          ? `pds-text--gutter-${this.gutter}`
          : ''
      }
      ${
        this.size != null && this.size.trim() !== ''
          ? `pds-text--size-${this.size}`
          : ''
      }
      ${
        this.weight != null && this.weight.trim() !== ''
          ? `pds-text--weight-${this.weight}`
          : ''
      }
      ${
        this.decoration != null && this.decoration.trim() !== ''
          ? `pds-text--decoration-${this.decoration}`
          : ''
      }
      ${
        this.numeric != null && this.numeric.trim() !== ''
          ? `pds-text--numeric-${this.numeric}`
          : ''
      }
    `;

    return (
      <Tag
        ref={(el) => (this.contentEl = el)}
        style={this.color && setColor(this.color)}
        class={typeClasses}
        part="content"
      >
        <slot />
      </Tag>
    );
  }
}
