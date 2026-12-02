import { Component, Element, Host, Method, Prop, State, Watch, h } from '@stencil/core';
import { closest } from '@utils/closest';
import { isScrolledFromInlineStart } from '../../../utils/scroll';
import { setupTruncationTooltip } from '../../../utils/truncation-tooltip';

/**
 * @part cell - Set on the `pds-table-cell` element itself, so `::part(cell)` matches it only from a shadow root that contains it. Style `pds-table-cell` directly instead. In a `selectable` table, each row's selection cell sits in the row's shadow root: it has the `checkbox-cell` part when first rendered and `cell` after any re-render, so target both with `pds-table-row::part(checkbox-cell), pds-table-row::part(cell)`.
 * @slot (default) - The cell's content.
 */
@Component({
  tag: 'pds-table-cell',
  styleUrls: ['pds-table-cell.scss'],
  shadow: true,
})
export class PdsTableCell {
  @Element() hostElement: HTMLPdsTableCellElement;
  private tableRef: HTMLPdsTableElement;
  private scrollContainer: HTMLElement | null = null;
  private setupTimer: number | undefined;
  private setupRetries: number = 0;
  private truncationCleanup: (() => void) | null = null;
  private hasLoaded = false;

  componentWillRender() {
    // The shadow-crossing `closest` util, not the native one -- a selectable row's checkbox
    // cell lives inside pds-table-row's own shadow root, which native `closest` can't see past.
    this.tableRef = closest('pds-table', this.hostElement) as HTMLPdsTableElement;
  }

  // Fires again each time the cell is moved (a sort re-appends every row), unlike componentDidLoad,
  // so it re-binds what disconnectedCallback tore down. The tooltip binds to the host, which exists before load.
  connectedCallback() {
    if (!this.hasLoaded) return;

    this.tableRef = closest('pds-table', this.hostElement) as HTMLPdsTableElement;
    this.cleanupScrollListener();
    if (this.needsScrollShadow) {
      this.setupScrollListener();
    }

    if (this.truncate) {
      this.initTruncationTooltip();
    }
  }

  componentDidLoad() {
    this.hasLoaded = true;

    if (this.needsScrollShadow) {
      // For responsive tables with fixed columns, set up scroll detection
      // This enables the first column to show a shadow when the table is scrolled horizontally
      this.setupScrollListener();
    }

    if (this.truncate) {
      this.initTruncationTooltip();
    }
  }

  disconnectedCallback() {
    this.cleanupScrollListener();
    this.destroyTruncationTooltip();
  }

  private get needsScrollShadow(): boolean {
    return Boolean(this.tableRef?.responsive && this.tableRef.fixedColumn);
  }

  private setupScrollListener() {
    if (!this.tableRef) return;

    // Query shadowRoot once and cache the container
    const container = this.tableRef.shadowRoot?.querySelector('.pds-table-responsive-container') as HTMLElement;

    if (container) {
      // Container available immediately
      this.scrollContainer = container;
      this.scrollContainer.addEventListener('scroll', this.handleScroll, { passive: true });
      this.handleScroll(); // Initial check
      this.setupRetries = 0; // Reset counter on success
    } else {
      // Container not ready, set up timer for retry with bounds
      this.setupTimer = window.setTimeout(() => {
        if (this.scrollContainer) return; // Already found
        this.setupRetries = (this.setupRetries || 0) + 1;
        if (this.setupRetries <= 50) {
          this.setupScrollListener();
        } else {
          console.warn('Failed to find responsive container after 50 attempts');
        }
      }, 100);
    }
  }

  private cleanupScrollListener() {
    if (this.scrollContainer) {
      this.scrollContainer.removeEventListener('scroll', this.handleScroll);
      this.scrollContainer = null;
    }

    if (this.setupTimer !== undefined) {
      window.clearTimeout(this.setupTimer);
      this.setupTimer = undefined;
    }

    this.setupRetries = 0; // Reset retry counter
    // Without a listener there's no way to know the scroll position any more, so the shadow
    // this drove shouldn't linger -- matters when a rebind tears this down without setting it
    // back up (responsive turned off while scrolled), not just on disconnect.
    this.tableScrolling = false;
  }

  /**
   * Re-binds the scroll listener to the table's current responsive container. Called by
   * `pds-table` after a live `responsive` toggle: the cell stays in light DOM across that change,
   * so it never reconnects on its own and would otherwise keep listening to a container the
   * table already replaced or removed.
   */
  @Method()
  async rebindScrollListener(): Promise<void> {
    this.cleanupScrollListener();
    if (this.hostElement.isConnected && this.needsScrollShadow) {
      this.setupScrollListener();
    }
  }

  /**
   * Sets the text alignment within the cell.
   */
  @Prop() cellAlign?: 'start' | 'center' | 'end' | 'justify';

  /**
   * Keeps the content on one line and cuts off what doesn't fit the column with an ellipsis.
   * When text overflows, a tooltip showing the full text will appear on hover/focus.
   * Note: While the content is overflowing, the cell receives tabindex="0" so the
   * tooltip can be reached by keyboard. Content that fits is left out of the tab order.
   */
  @Prop() truncate: boolean;

  @Watch('truncate')
  handleTruncateChange(newValue: boolean) {
    if (newValue) {
      this.initTruncationTooltip();
    } else {
      this.destroyTruncationTooltip();
    }
  }

  /**
   * Determines if the table is currently scrolling.
   * @defaultValue false
   */
  @State() private tableScrolling: boolean = false;

  private initTruncationTooltip() {
    this.destroyTruncationTooltip();

    this.truncationCleanup = setupTruncationTooltip({
      hostEl: this.hostElement,
      contentEl: this.hostElement,
      getTooltipText: () => this.hostElement.textContent || '',
    });
  }

  private destroyTruncationTooltip() {
    if (this.truncationCleanup) {
      this.truncationCleanup();
      this.truncationCleanup = null;
    }
  }

  private classNames() {
    const classNames = [];

    if (this.tableRef && this.tableRef.compact) {
      classNames.push('is-compact');
    }

    if (this.cellAlign) {
      classNames.push(`pds-table-cell--align-${this.cellAlign}`);
    }

    if (this.truncate) {
      classNames.push('is-truncated');
    }

    if (this.tableRef && this.tableRef.fixedColumn && this.tableScrolling) {
      classNames.push('has-scrolled');
    }

    return classNames.join(' ');
  }

  /**
   * Handles scroll events to update fixed column shadow state.
   * Updates the tableScrolling state to control CSS classes for fixed column shadows.
   * @private
   */
  private handleScroll = () => {
    if (!this.scrollContainer) {
      return;
    }

    try {
      this.tableScrolling = isScrolledFromInlineStart(this.scrollContainer);
    } catch (error) {
      console.warn('Scroll handler error:', error);
    }
  };

  render() {
    return (
      <Host
        class={this.classNames()}
        role="gridcell"
        part="cell"
        style={
          this.tableRef &&
          this.tableRef.fixedColumn &&
          this.tableRef.selectable
            ? { '--fixed-cell-position': '40px' }
            : {}
          }
        >
        <slot></slot>
      </Host>
    );
  }
}
