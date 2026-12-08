import { Component, Element, Host, h, Prop, Watch } from '@stencil/core';
import { HostStylingKeeper } from '@utils/attributes';
import { restoreReflectedDefault } from '@utils/reflected-attribute-default';

const PRESET_SIZES: { [key: string]: string } = {
  xs: '24px',
  sm: '32px',
  md: '48px',
  lg: '64px',
  xl: '80px',
};

// CSS's length units, so an unknown one such as `24bananas` falls back even where CSS.supports can't judge it.
const LENGTH_UNITS =
  'px|em|rem|ex|rex|ch|rch|cap|rcap|ic|ric|lh|rlh|cm|mm|q|in|pt|pc|vw|vh|vi|vb|vmin|vmax|' +
  '[sld]vw|[sld]vh|[sld]vi|[sld]vb|[sld]vmin|[sld]vmax|cqw|cqh|cqi|cqb|cqmin|cqmax';

// A number with a unit (sign and exponent allowed), a bare zero, or a CSS function such as var() or calc(),
// which may span lines. The number's two forms can't both match the same digits, which keeps a long run of
// digits linear.
const LENGTH_SHAPE = new RegExp(
  `^(?:[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)(?:e[+-]?\\d+)?(?:${LENGTH_UNITS}|%)|[+-]?0|(?:var|calc|min|max|clamp)\\([\\s\\S]+\\))$`,
  'i'
);

// A length the SVG can take. A bare word such as `auto` passes CSS.supports but leaves the SVG with no size. The
// shape check runs everywhere, because server rendering's CSS.supports accepts anything, and the browser's
// CSS.supports then rules out what it can't parse.
const isCustomLength = (value: string): boolean =>
  LENGTH_SHAPE.test(value) &&
  (typeof CSS === 'undefined' || typeof CSS.supports !== 'function' || CSS.supports('width', value));

const isPresetSize = (value: string): boolean => Object.prototype.hasOwnProperty.call(PRESET_SIZES, value);

/**
 * @part loader-svg - Exposes the spinner SVG element for color customization.
 * @slot label - Label text. Defaults to "Loading...". Text outside this slot isn't shown or read.
 */

@Component({
  tag: 'pds-loader',
  styleUrls: ['pds-loader.scss'],
  shadow: true,
})
export class PdsLoader {
  @Element() el: HTMLPdsLoaderElement;
  private hostKeeper = new HostStylingKeeper();

  connectedCallback() {
    this.hostKeeper.connect(this.el);
  }

  disconnectedCallback() {
    this.hostKeeper.disconnect();
  }

  /**
   * If false, the loader will be hidden.
   */
  @Prop() isLoading: boolean = true;

  /**
   * Determines whether the loader should display a label.
   */
  @Prop() showLabel?: boolean = false;

  /**
   * Sets the size of the spinner loader: `xs` (24px), `sm` (32px), `md` (48px), `lg` (64px), `xl` (80px),
   * or a custom CSS length such as `128px`. Any other non-empty value renders at `md`, with a console warning. The `typing`
   * variant ignores it.
   */
  @Prop({ reflect: true, mutable: true }) size?:
  | 'xs' // 24px
  | 'sm' // 32px
  | 'md' // 48px
  | 'lg' // 64px
  | 'xl' // 80px
  | string = 'md';

  /**
   * Determines the type of loader.
   */
  @Prop() variant: 'spinner' | 'typing' = 'spinner';

  componentWillLoad() {
    this.warnOnInvalidSize();
  }

  @Watch('size')
  restoreSizeDefault(newValue: typeof this.size) {
    this.size = restoreReflectedDefault(this.el, 'size', newValue, 'md');
    this.warnOnInvalidSize();
  }

  @Watch('variant')
  variantChanged() {
    this.warnOnInvalidSize();
  }

  /** The SVG's width and height, or undefined when `size` is neither a preset nor a length the SVG can take. */
  private resolveSize(): string | undefined {
    const size = (this.size ?? '').trim() || 'md';
    if (isPresetSize(size)) return PRESET_SIZES[size];
    return isCustomLength(size) ? size : undefined;
  }

  // An unknown size would reach the SVG as an invalid length and collapse it to nothing, with no sign why.
  private warnOnInvalidSize() {
    if (this.variant !== 'spinner' || this.resolveSize() !== undefined) return;
    console.warn(`pds-loader: invalid size "${String(this.size).slice(0, 50)}", using md`);
  }

  private loaderSize() {
    return this.resolveSize() ?? PRESET_SIZES.md;
  }

  private getSvgStyle = () => {
    if (this.size !== undefined) {
      return {
        height: this.loaderSize(),
        width: this.loaderSize(),
      };
    }
  };

  render() {
    const hostClass = `pds-loader ${this.isLoading ? '' : 'pds-loader--hidden'}`;
    // Explicit 'true': a boolean `true` lands as an empty value, which ARIA reads as unset.
    const hostAttributes = {
      'aria-hidden': this.isLoading ? null : 'true',
      'aria-busy': this.isLoading ? 'true' : null,
      'aria-live': 'polite',
    };
    this.hostKeeper.record(hostClass, {}, hostAttributes);

    return (
      <Host class={hostClass} {...hostAttributes}>
        {this.variant === 'spinner' && (
          <div class="pds-loader--spinner">
            <svg style={this.getSvgStyle()} viewBox="0 0 200 200" fill="none" part="loader-svg">
              <defs>
                <linearGradient id="spinner-secondHalf">
                  <stop offset="0%" stop-opacity="0" stop-color="currentColor" />
                  <stop offset="100%" stop-opacity="0.5" stop-color="currentColor" />
                </linearGradient>
                <linearGradient id="spinner-firstHalf">
                  <stop offset="0%" stop-opacity="1" stop-color="currentColor" />
                  <stop offset="100%" stop-opacity="0.5" stop-color="currentColor" />
                </linearGradient>
              </defs>

              <g class="pds-loader__spinner-path">
                <path stroke="url(#spinner-secondHalf)" d="M 4 100 A 96 96 0 0 1 196 100" />
                <path stroke="url(#spinner-firstHalf)" d="M 196 100 A 96 96 0 0 1 4 100" />

                <path stroke="currentColor" stroke-linecap="round" d="M 4 100 A 96 96 0 0 1 4 98" />
              </g>
            </svg>
          </div>
        )}

        {this.variant === 'typing' && (
          <div class="pds-loader--typing">
            <span></span>
            <span></span>
            <span></span>
          </div>
        )}

        <div class={`pds-loader__label ${this.showLabel ? '' : 'pds-loader--hidden'}`}>
          <slot name="label">Loading...</slot>
        </div>
      </Host>
    );
  }
}
