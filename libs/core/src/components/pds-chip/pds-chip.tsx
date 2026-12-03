import { downSmall, remove } from '@pine-ds/icons/icons';
import { Component, Host, h, Prop, Event, EventEmitter, Element } from '@stencil/core';
import { HostStylingKeeper } from '@utils/attributes';
import type { ChipSentimentType, ChipSizeType, ChipVariantType } from '@utils/types';
import {
  claimWrapperFocus,
  FOCUSABLE_WRAPPER,
  releaseWrapperFocus,
  setupTruncationTooltip,
  type TruncationTooltipOptions,
} from '../../utils/truncation-tooltip';
import { normalizeColorValue } from '../../utils/utils';

const SENTIMENT_DOT_COLORS: Record<string, string> = {
  accent: 'var(--pine-chip-color-accent-dot)',
  danger: 'var(--pine-chip-color-danger-dot)',
  info: 'var(--pine-chip-color-info-dot)',
  neutral: 'var(--pine-chip-color-neutral-dot)',
  solid: 'var(--pine-chip-color-solid-dot)',
  subtle: 'var(--pine-chip-color-subtle-dot)',
  success: 'var(--pine-chip-color-success-dot)',
  warning: 'var(--pine-chip-color-warning-dot)',
};

// Beside the listbox and level with the option, so the tooltip never covers the other options.
function besideListbox(wrapper: HTMLElement | null): Pick<TruncationTooltipOptions, 'placement' | 'reference'> {
  const option = wrapper?.matches('[role="option"]') ? wrapper : null;
  const listbox = option?.closest('[role="listbox"]');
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

/**
 * @slot (default) - The chip's label text.
 * @part button - Exposes the trigger button for styling. Appears only on the dropdown variant.
 * @part dot - Exposes the dot for styling, such as a custom color. Appears only when `dot` is set.
 * @part icon - Exposes the icon component for styling, such as a custom color. Appears only when `icon` is set.
 */

@Component({
  tag: 'pds-chip',
  styleUrls: ['pds-chip.tokens.scss', 'pds-chip.scss'],
  shadow: true,
})
export class PdsChip {
  @Element() el: HTMLPdsChipElement;
  private hostKeeper = new HostStylingKeeper();

  connectedCallback() {
    this.hostKeeper.connect(this.el);
    // A moved chip reconnects without re-rendering, so componentDidRender won't re-bind what
    // disconnectedCallback tore down. Before the first render there's no label, and it binds there.
    if (this.maxWidth && this.labelTextEl) {
      this.initTruncationTooltip();
    }
  }

  /** The label span that clips; the overflow anchor for the truncation tooltip. */
  private labelTextEl?: HTMLElement;
  /** The node the tooltip is currently bound to, so a remount can re-bind. */
  private tooltipBoundEl?: HTMLElement | null;
  private truncationCleanup: (() => void) | null = null;

  /**
   * A unique identifier for this component instance. Does not set the host element's `id` attribute — set `id` directly if you need one.
   */
  @Prop() componentId: string;

  /**
   * Determines whether a dot should be displayed on the chip.
   * Note: This prop is ignored when sentiment is 'brand'.
   * @defaultValue false
   */
  @Prop() dot = false;

  /**
   * Sets the dot color. Accepts a sentiment name other than `brand` (e.g. `success`), a color token, or a [valid color value](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value).
   * Defaults to the dot color of the chip's sentiment. Only applies when `dot` is set.
   */
  @Prop() dotColor?: string;

  /**
   * The name of the icon to display before the chip text.
   */
  @Prop() icon?: string;

  /**
   * Sets the icon color. Accepts a sentiment name other than `brand` (e.g. `success`), a color token, or a [valid color value](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value).
   * Defaults to the chip's text color. Only applies when `icon` is set.
   */
  @Prop() iconColor?: string;

  /**
   * Sets the size of the chip.
   * @defaultValue 'md'
   */
  @Prop() size?: ChipSizeType;

  /**
   * Defines the color scheme of the chip.
   * @defaultValue 'neutral'
   */
  @Prop() sentiment: ChipSentimentType = 'neutral';

  /**
   * Sets the style variant of the chip.
   * Note: This prop is ignored when sentiment is 'brand'.
   * @defaultValue 'text'
   */
  @Prop() variant: ChipVariantType = 'text';

  /**
   * URL to navigate to when the remove button is clicked.
   * When provided, renders the close button as a link instead of a button.
   * Only applies to tag variant.
   */
  @Prop() removeUrl?: string;

  /**
   * HTTP method to use for the remove action.
   * Maps to the `data-method` and `data-turbo-method` attributes on the remove link, for frameworks that read link methods from them.
   * Only applies when removeUrl is provided.
   */
  @Prop() removeHttpMethod?: 'get' | 'post' | 'put' | 'patch' | 'delete';

  /**
   * Specifies where to open the linked document when removeUrl is provided.
   * Only applies when removeUrl is set.
   */
  @Prop() removeTarget?: '_blank' | '_self' | '_parent' | '_top';

  /**
   * Accessible label for the remove button. Pass a translated string to localize it; defaults to English.
   * @defaultValue 'Remove'
   */
  @Prop() dismissLabel = 'Remove';

  /**
   * Sets the maximum width of the chip, truncating the label with an ellipsis when it overflows.
   * Accepts any CSS length (e.g. '200px', '20ch'). The slot is documented as label text — slotting richer markup may not truncate the way you expect.
   */
  @Prop({ reflect: true }) maxWidth?: string;

  /**
   * Event emitted when the close button is clicked on a tag variant chip.
   */
  @Event() pdsTagCloseClick: EventEmitter<void>;

  // Bind (and re-bind) here, not just on load: changing variant/size remounts
  // the label span, so the tooltip has to re-attach to the current node or it
  // would keep measuring a detached one. Keyed on node identity so an unrelated
  // re-render doesn't tear a working tooltip down.
  componentDidRender() {
    if (this.maxWidth && this.labelTextEl) {
      if (this.labelTextEl !== this.tooltipBoundEl) {
        this.initTruncationTooltip();
      }
    } else if (this.tooltipBoundEl) {
      this.destroyTruncationTooltip();
    }
  }

  disconnectedCallback() {
    this.hostKeeper.disconnect();
    this.destroyTruncationTooltip();
  }

  // Reveal the clipped label on hover/focus, matching pds-text / pds-table-cell.
  private initTruncationTooltip() {
    this.destroyTruncationTooltip();

    if (this.labelTextEl) {
      const wrapper = this.el.closest<HTMLElement>(FOCUSABLE_WRAPPER);
      const usesWrapper = claimWrapperFocus(this.el, wrapper, () => this.initTruncationTooltip());
      // Hidden from assistive tech, a tab stop would be focusable with no name; hover still reveals it.
      const hidden = this.el.closest('[aria-hidden="true"]') !== null;
      this.truncationCleanup = setupTruncationTooltip({
        hostEl: this.el,
        contentEl: this.labelTextEl,
        // The dropdown variant's label span already sits inside
        // `<button class="pds-chip__button">`, which is already focusable and
        // bubbles focusin to the host — a tabindex on the span too would nest
        // a second tab stop inside the button.
        manageTabIndex: this.effectiveVariant !== 'dropdown' && !usesWrapper && !hidden,
        // A wrapping control sits outside the host, so its focus never reaches the host's listener.
        focusEl: usesWrapper ? wrapper : this.el,
        ...besideListbox(wrapper),
      });
      this.tooltipBoundEl = this.labelTextEl;
    }
  }

  private destroyTruncationTooltip() {
    releaseWrapperFocus(this.el);
    if (this.truncationCleanup) {
      this.truncationCleanup();
      this.truncationCleanup = null;
    }
    this.tooltipBoundEl = null;
  }

  private handleCloseClick = () => {
    this.pdsTagCloseClick.emit();
  };

  private get effectiveSize(): ChipSizeType {
    return this.size ?? 'md';
  }

  private classNames() {
    const classNames = ['pds-chip'];

    const size = this.effectiveSize;
    if (size && size !== 'md') {
      classNames.push('pds-chip--' + size);
    }

    // For brand sentiment, always use text variant
    const effectiveVariant = this.sentiment === 'brand' ? 'text' : this.variant;
    if (effectiveVariant) {
      classNames.push('pds-chip--' + effectiveVariant);
    }

    if (this.sentiment) {
      classNames.push('pds-chip--' + this.sentiment);
    }

    return classNames.join(' ');
  }

  private get effectiveVariant() {
    // For brand sentiment, force text variant behavior
    return this.sentiment === 'brand' ? 'text' : this.variant;
  }

  private get iconSize() {
    switch (this.effectiveSize) {
      case 'sm': return '10px';
      case 'lg': return '14px';
      default: return '12px';
    }
  }

  private setChipContent() {
    const isDropdown = this.effectiveVariant === 'dropdown';

    // For brand sentiment, ignore dot prop
    const showDot = this.sentiment === 'brand' ? false : this.dot;

    // ::slotted() can only select an assigned element, never a bare text
    // node — and a plain `<pds-chip>Some text</pds-chip>` slots text with no
    // wrapping element. Wrapping the slot itself in an internal span gives
    // maxWidth something to ellipsize regardless of what's slotted.
    // A focus-triggered tooltip needs a focusable anchor, but the label span
    // only earns a tab stop while its text is actually clipped — a chip whose
    // label fits has nothing to reveal. setupTruncationTooltip owns that
    // tabindex off the measurement for every variant except dropdown: its
    // label span already sits inside `<button class="pds-chip__button">`,
    // which is already focusable and bubbles focusin to the host, so
    // initTruncationTooltip passes `manageTabIndex: false` there to avoid
    // nesting a second tab stop inside the button. The same goes for a chip
    // that is the only clipped label in a consumer's own focusable control (FOCUSABLE_WRAPPER).
    const chipContent = isDropdown ? (
      <button class="pds-chip__button" type="button" part="button">
        {this.icon && <pds-icon class="pds-chip__icon" part="icon" icon={this.icon} size={this.iconSize} aria-hidden="true"></pds-icon>}
        {showDot && <i class="pds-chip__dot" part="dot" aria-hidden="true"></i>}
        <span class="pds-chip__label-text" ref={(el) => (this.labelTextEl = el)}>
          <slot></slot>
        </span>
        <pds-icon icon={downSmall} size={this.iconSize} aria-hidden="true"></pds-icon>
      </button>
    ) : (
      <span class="pds-chip__label">
        {this.icon && <pds-icon class="pds-chip__icon" part="icon" icon={this.icon} size={this.iconSize} aria-hidden="true"></pds-icon>}
        {showDot && <i class="pds-chip__dot" part="dot" aria-hidden="true"></i>}
        <span class="pds-chip__label-text" ref={(el) => (this.labelTextEl = el)}>
          <slot></slot>
        </span>
      </span>
    );

    return chipContent;
  }

  private get hostStyles() {
    // Hand maxWidth to the stylesheet as a custom property rather than an inline
    // max-width, so a consumer can override it from a stylesheet (e.g. a media
    // query) without !important — the same pattern pds-box uses for min-width.
    // The width and the min-width/box-sizing that make it work are applied in
    // pds-chip.scss under :host([max-width]).
    const styles: Record<string, string> = {};

    if (this.maxWidth) {
      styles['--pds-chip-max-width'] = this.maxWidth;
    }

    // Custom properties rather than inline colors on the dot/icon, so a
    // consumer's ::part(dot) or ::part(icon) rule still wins over the prop.
    const dotColor = normalizeColorValue(this.dotColor, { semanticMap: SENTIMENT_DOT_COLORS });
    if (dotColor !== undefined) {
      styles['--pds-chip-dot-color'] = dotColor;
    }

    const iconColor = normalizeColorValue(this.iconColor, { semanticMap: SENTIMENT_DOT_COLORS });
    if (iconColor !== undefined) {
      styles['--pds-chip-icon-color'] = iconColor;
    }

    return styles;
  }

  private renderCloseButton() {
    const CloseElement = this.removeUrl ? 'a' : 'button';

    const closeAttributes = () => {
      if (this.removeUrl) {
        // Link attributes
        const linkAttrs: any = {
          class: 'pds-chip__close',
          href: this.removeUrl,
          'aria-label': this.dismissLabel,
        };

        // Add target if specified
        if (this.removeTarget) {
          linkAttrs.target = this.removeTarget;
        }

        // Add HTTP method attributes if specified
        if (this.removeHttpMethod) {
          linkAttrs['data-method'] = this.removeHttpMethod;
          linkAttrs['data-turbo-method'] = this.removeHttpMethod;
        }

        // Build rel attribute by collecting all required values
        const relValues = [];

        // Add noopener noreferrer if target is _blank
        if (this.removeTarget === '_blank') {
          relValues.push('noopener', 'noreferrer');
        }

        // Add nofollow for non-GET methods (best practice)
        if (this.removeHttpMethod && this.removeHttpMethod !== 'get') {
          relValues.push('nofollow');
        }

        // Set rel attribute if we have any values
        if (relValues.length > 0) {
          linkAttrs.rel = relValues.join(' ');
        }

        return linkAttrs;
      }

      // Button attributes
      return {
        class: 'pds-chip__close',
        type: 'button',
        'aria-label': this.dismissLabel,
      };
    };

    return (
      <CloseElement {...closeAttributes()} onClick={this.handleCloseClick}>
        <pds-icon icon={remove} size={this.iconSize} aria-hidden="true"></pds-icon>
      </CloseElement>
    );
  }

  render() {
    const hostClass = this.classNames();
    const hostStyles = this.hostStyles;
    this.hostKeeper.record(hostClass, hostStyles);

    return (
      <Host class={hostClass} style={hostStyles}>
        {this.setChipContent()}
        {this.effectiveVariant === 'tag' && this.renderCloseButton()}
      </Host>
    );
  }
}
