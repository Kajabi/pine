import { Component, Element, Host, h, Prop, State, Watch } from '@stencil/core';
import { checkCircleFilled, userFilled } from '@pine-ds/icons/icons';
import { restoreReflectedDefault } from '@utils/reflected-attribute-default';

// Used when `badgeLabel` is unset; an empty string hides the badge instead.
const DEFAULT_BADGE_LABEL = 'Verified';

/**
 * @part asset-wrapper - Exposes the sized wrapper around the avatar's image, initials or icon, badge and status dot for styling.
 * @part button - Exposes the dropdown trigger button for styling. Appears only when `dropdown` is set.
 * @part initials - The text element that renders the avatar's initials, for restyling their color.
 * @part status - Exposes the status dot for styling, such as a custom color. Appears only when `status` is set.
*/
@Component({
  tag: 'pds-avatar',
  styleUrls: ['pds-avatar.scss'],
  shadow: true,
})
export class PdsAvatar {
  @Element() el: HTMLPdsAvatarElement;

  /**
   * The alt for a custom user image.
   * @defaultValue null
   */
  @Prop() alt?: string | null = null;

  /**
   * Determines whether the badge is visible or not.
   * @defaultValue false
   */
  @Prop() badge? = false;

  /**
   * Accessible label for the badge icon. Pass a translated string to localize
   * it; defaults to English. Pass an empty string to make the badge
   * decorative. Has no effect on dropdown avatars, where the trigger's
   * `triggerLabel` owns the accessible name.
   * @defaultValue 'Verified'
   */
  @Prop() badgeLabel?: string;

  /**
   * A unique identifier for this component instance. Does not set the host element's `id` attribute — set `id` directly if you need one.
   */
  @Prop() componentId: string;

  /**
   * Determines whether the avatar functions as a dropdown trigger.
   * @defaultValue false
   */
  @Prop() dropdown? = false;

  /**
   * The src for a custom user image.
   * @defaultValue null
   */
  @Prop() image?: string | null = null;

  /**
   * The initials to display in the avatar when no image is provided.
   * @defaultValue null
   */
  @Prop() initials?: string | null = null;

  /**
   * Sets the size of the avatar: `xs` (24px), `sm` (32px), `md` (40px), `lg` (56px), `xl` (64px),
   * or a custom CSS length such as `128px`.
   * @defaultValue lg
   */
  @Prop({ reflect: true, mutable: true }) size?:
  | 'xl' // 64px
  | 'lg' // 56px
  | 'md' // 40px
  | 'sm' // 32px
  | 'xs' // 24px
  | string = 'lg';

  /**
   * Displays a presence status indicator (a dot) on the avatar: `online`
   * (success), `away` (warning), or `offline` (neutral). For a simple
   * active/inactive presence, map active to `online` and inactive to `offline`.
   * Takes precedence over `badge` — they share the same corner, so the badge is
   * hidden while `status` is set.
   * @defaultValue null
   */
  @Prop({ reflect: true }) status?: 'online' | 'away' | 'offline' | null = null;

  /**
   * Accessible label for the presence status indicator. Pass a translated
   * string to localize it; defaults to English (`"{status} status"`). Has no
   * effect on dropdown avatars, where the trigger's `triggerLabel` owns the
   * accessible name — fold presence into `triggerLabel` there.
   * @defaultValue null
   */
  @Prop() statusLabel?: string;

  /**
   * Determines whether a ring is shown around the avatar in the `status` color.
   * Has no effect unless `status` is set.
   * @defaultValue false
   */
  @Prop() statusRing? = false;

  /**
   * Determines the variant of avatar. Changes appearance accordingly.
   * @defaultValue customer
   */
  @Prop({ reflect: true, mutable: true }) variant?: 'customer' | 'admin' = 'customer';

  /**
   * Accessible label for the dropdown trigger button. Pass a translated string
   * to localize it; defaults to English.
   * @defaultValue 'Avatar dropdown trigger'
   */
  @Prop() triggerLabel = 'Avatar dropdown trigger';

  @State() imageFailed = false;

  private imageEl?: HTMLImageElement;

  @Watch('image')
  retryImage() {
    this.imageFailed = false;
  }

  @Watch('size')
  restoreSizeDefault(newValue: typeof this.size) {
    this.size = restoreReflectedDefault(this.el, 'size', newValue, 'lg');
  }

  @Watch('variant')
  restoreVariantDefault(newValue: typeof this.variant) {
    this.variant = restoreReflectedDefault(this.el, 'variant', newValue, 'customer');
  }

  componentDidLoad() {
    const img = this.imageEl;
    if (!img?.complete || img.naturalWidth > 0 || typeof img.decode !== 'function') return;

    // An image that failed before the component could listen, such as server-rendered
    // markup, won't fire `error` again. Only decoding tells it from a sizeless SVG.
    const src = img.getAttribute('src');
    img.decode().catch(() => img.getAttribute('src') === src && this.failImage(img));
  }

  // An `error` for the old image can still arrive after `image` changes and before the
  // new one renders, so only a failure of the image currently set counts.
  private failImage(img: HTMLImageElement) {
    if (img.getAttribute('src') === this.image) this.imageFailed = true;
  }

  private handleImageError = (event: Event) => this.failImage(event.target as HTMLImageElement);

  private hasImage() {
    return this.image !== '' && this.image !== null && !this.imageFailed;
  }

  private avatarSize() {
    const sizes: { [key: string]: any } = {
      xs: '24px',
      sm: '32px',
      md: '40px',
      lg: '56px',
      xl: '64px',
    }

    if (sizes[this.size]) {
      return sizes[this.size];
    } else {
      return this.size
    }
  }

  private renderAssetWrapper = () => {
    const style = {
      height: this.avatarSize(),
      width: this.avatarSize()
    };

    return (
      <div style={style} part="asset-wrapper">
        {this.renderIconOrImage()}
        {this.renderBadge()}
        {this.renderStatus()}
      </div>
    )
  };

  private renderAvatar = () => {
    return (
      this.dropdown
        ?
        <button class="pds-avatar__button" type="button" part="button" aria-label={this.triggerLabel}>
        {this.renderAssetWrapper()}
        </button>
        :
        this.renderAssetWrapper()
    )
  };

  private renderBadge = () => {
    // Inside the dropdown trigger the button's aria-label is the name, so the
    // badge is decorative there, as the status dot is. An empty label is
    // decorative too, rather than an image with no name.
    const badgeLabel = this.badgeLabel ?? DEFAULT_BADGE_LABEL;
    const label = this.dropdown || badgeLabel === '' ? undefined : badgeLabel;

    return (
    // `badge` and `status` share the bottom-end corner; `status` wins so the
    // presence dot is never painted over the badge.
    this.badge && !this.status
    // Percentage is average size of icon in relation to total avatar size
    // of all preset sizes found in Figma.
    // Used to allow icons to scale to container size
      && <pds-icon
        color="var(--pine-color-purple-600)"
        class="pds-avatar__badge"
        icon={checkCircleFilled}
        size="33.53%"
        aria-label={label}
        aria-hidden={label === undefined ? 'true' : undefined}
      ></pds-icon>
    );
  };

  private renderStatus = () => {
    if (!this.status) return null;

    // Inside the dropdown trigger, the button's aria-label owns the accessible
    // name, so the dot's own label is never announced. Mark it decorative there
    // and let consumers convey presence via `triggerLabel`.
    if (this.dropdown) {
      return <span class="pds-avatar__status" part="status" aria-hidden="true"></span>;
    }

    return (
      <span
        class="pds-avatar__status"
        part="status"
        role="img"
        aria-label={this.statusLabel ?? `${this.status} status`}
      ></span>
    );
  };

  private renderIconOrImage = () => {
    if (this.image && !this.imageFailed) {
      return <img alt={this.alt} src={this.image} onError={this.handleImageError} ref={(el) => (this.imageEl = el)} />;
    }

    // The fallback for a failed image takes over its alt, so the avatar keeps the
    // image's name, or stays hidden when `alt` was empty.
    const alt = this.imageFailed ? this.alt : null;
    const named = alt != null && alt !== '';

    if (this.initials) {
      return (
        <svg
          class="pds-avatar__initials"
          part="initials"
          viewBox="0 0 32 32"
          role={named ? 'img' : undefined}
          aria-label={named ? alt : undefined}
          aria-hidden={alt === '' ? 'true' : undefined}
        >
          <text x="16" y="20" aria-hidden={named ? 'true' : undefined}>{this.initials}</text>
        </svg>
      );
    }

    // Percentage is average size of icon in relation to total avatar size
    // of all preset sizes found in Figma.
    // Used to allow icons to scale to container size
    return (
      <pds-icon
        color="var(--pine-color-brand)"
        icon={userFilled}
        size="33.53%"
        aria-label={named ? alt : undefined}
        aria-hidden={named ? undefined : 'true'}
      ></pds-icon>
    );
  };

  private classNames = () => (
    {
      'pds-avatar': true,
      [`pds-avatar--has-image`]: this.hasImage(), // Remove when FF supports :has selector
      [`pds-avatar--has-initials`]: this.initials !== '' && this.initials !== null,
      [`pds-avatar--${this.variant}`]: this.variant === 'admin',
      [`pds-avatar--status-ring`]: !!this.status && this.statusRing,
    }
  );

  render() {

    return (
      <Host
        class={{...this.classNames()}}
      >
        {this.renderAvatar()}
      </Host>
    );
  }
}
