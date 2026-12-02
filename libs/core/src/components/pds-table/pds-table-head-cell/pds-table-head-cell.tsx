import { Component, Element, Host, Prop, h, Event, EventEmitter, State, Method } from '@stencil/core';

import { downSmall, upSmall } from '@pine-ds/icons/icons';
import { closest } from '@utils/closest';
import { isScrolledFromInlineStart } from '../../../utils/scroll';

/**
 * @part head-cell - Set on the `pds-table-head-cell` element itself, so `::part(head-cell)` matches it only from a shadow root that contains it. Style `pds-table-head-cell` directly instead. In a `selectable` table, the select-all cell sits in `pds-table-head`'s shadow root: it has the `checkbox-cell` part when first rendered and `head-cell` after any re-render, so target both with `pds-table-head::part(checkbox-cell), pds-table-head::part(head-cell)`.
 * @part sort-icon - Exposes the sort direction icon for styling. Appears only on a `sortable` column while it's the active sort.
 * @slot (default) - The column's heading text.
 */
@Component({
  tag: 'pds-table-head-cell',
  styleUrls: ['pds-table-head-cell.scss'],
  shadow: true,
})
export class PdsTableHeadCell {
  @Element() hostElement: HTMLPdsTableHeadCellElement;
  private tableRef: HTMLPdsTableElement;
  private scrollContainer: HTMLElement | null = null;
  private setupTimer: number | undefined;
  private setupRetries: number = 0;
  private headObserver?: MutationObserver;
  private hasLoaded = false;

  /**
   * Sets the text alignment within the head cell.
   */
  @Prop() cellAlign?: 'start' | 'center' | 'end' | 'justify';

  /**
   * Determines whether the table column is sortable when set to `true`.
   */
  @Prop() sortable: boolean;

  /**
   * Sets the width of the column. Accepts any CSS length (e.g. '148px', '12rem', '20%').
   * When the table's `tableLayout` is `fixed`, the column keeps this width whatever its content.
   * Otherwise the column is at least this wide and can grow to fit its content.
   */
  @Prop({ reflect: true }) width?: string;

  /**
   * Emitted when a `sortable` head cell is clicked, carrying the cell's trimmed text as `column` and the new
   * direction, `asc` or `desc`, as `direction`. Each column keeps its own direction and every click reverses it, so a
   * column's first click gives `desc`, or the reverse of `defaultSortDirection` on the default sort column.
   * `pds-table` sorts its rows when the event reaches it, so to sort the rows yourself, call `preventDefault()` in a
   * listener on the head cell or `pds-table-head`, or in the capture phase.
   */
  @Event() pdsTableSort: EventEmitter<{ column: string; direction: string }>;

  /**
   * The direction of sorting.
   */
  @State() private sortingDirection: 'asc' | 'desc' = 'asc';

  /**
   * Determines if the table is currently scrolling.
   * @defaultValue false
   */
  @State() private tableScrolling: boolean = false;

  /**
   * Determines if the table row is currently selected.
   * @defaultValue false
   */
  @State() isSelected: boolean = false;

  /**
   * Determines if the parent table-head has the border attribute.
   * @defaultValue false
   */
  @State() private hasHeadBorder: boolean = false;

  /**
   * Determines if the parent table-head has the background attribute.
   * @defaultValue false
   */
  @State() private hasHeadBackground: boolean = false;

  /**
   * Determines if this column is the currently active sorted column.
   * @defaultValue false
   */
  @State() private isActive: boolean = false;

  /**
   * Programmatically sets this column as the active sort column with the specified direction.
   * Used by pds-table to apply a default sort on initial load.
   * @param direction - The sort direction to apply ('asc' or 'desc')
   */
  @Method()
  async setActiveSort(direction: 'asc' | 'desc') {
    if (!this.sortable) return;

    this.sortingDirection = direction;
    this.isActive = true;
    this.hostElement.classList.add('is-active');
  }

  /**
   * Clears the active sort state from this column.
   * Used internally when another column becomes active.
   */
  @Method()
  async clearActiveSort() {
    this.isActive = false;
    this.hostElement.classList.remove('is-active');
  }

  componentWillLoad() {
    // Set initial references and state before first render. The shadow-crossing `closest`
    // util, not the native one -- the select-all cell lives inside pds-table-head's own shadow
    // root, which native `closest` can't see past.
    this.tableRef = closest('pds-table', this.hostElement) as HTMLPdsTableElement;

    const tableHead = closest('pds-table-head', this.hostElement) as HTMLElement;
    if (tableHead) {
      this.hasHeadBorder = tableHead.hasAttribute('border');
      this.hasHeadBackground = tableHead.hasAttribute('background');
    }
  }

  // Fires again each time the cell is moved (such as a reparent or DOM morph), unlike
  // componentDidLoad, so it re-binds what disconnectedCallback tore down.
  connectedCallback() {
    if (!this.hasLoaded) return;

    this.tableRef = closest('pds-table', this.hostElement) as HTMLPdsTableElement;
    if (this.tableRef && this.tableRef.responsive && this.tableRef.fixedColumn) {
      this.setupScrollListener();
    }

    this.setupHeadObserver();
  }

  componentDidLoad() {
    this.hasLoaded = true;

    if (this.tableRef && this.tableRef.responsive && this.tableRef.fixedColumn) {
      // For responsive tables with fixed columns, set up scroll detection
      // This enables the first column header to show a shadow when the table is scrolled horizontally
      this.setupScrollListener();
    }

    this.setupHeadObserver();
  }

  // Watches the parent table-head's border and background attributes.
  private setupHeadObserver() {
    const tableHead = closest('pds-table-head', this.hostElement) as HTMLElement;
    if (tableHead && typeof MutationObserver !== 'undefined') {
      // Defensive guard: disconnect existing observer before creating a new one
      if (this.headObserver) {
        this.headObserver.disconnect();
      }

      this.headObserver = new MutationObserver(() => {
        // Update state when border or background attributes change
        this.hasHeadBorder = tableHead.hasAttribute('border');
        this.hasHeadBackground = tableHead.hasAttribute('background');
      });

      this.headObserver.observe(tableHead, {
        attributes: true,
        attributeFilter: ['border', 'background']
      });
    }
  }

  disconnectedCallback() {
    this.cleanupScrollListener();

    if (this.headObserver) {
      this.headObserver.disconnect();
    }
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
   * `pds-table` after a live `responsive` toggle: the cell stays in light DOM across that
   * change, so it never reconnects on its own and would otherwise keep listening to a container
   * the table already replaced or removed.
   */
  @Method()
  async rebindScrollListener(): Promise<void> {
    this.cleanupScrollListener();
    if (this.hostElement.isConnected && this.tableRef && this.tableRef.responsive && this.tableRef.fixedColumn) {
      this.setupScrollListener();
    }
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

  private toggleSort = () => {
    if (this.sortable) {
      // Guard: return early if tableRef is not available
      if (!this.tableRef) {
        return;
      }

      const column = this.hostElement.innerText.trim();
      
      // Always toggle the direction (preserves original behavior)
      this.sortingDirection = this.sortingDirection === 'asc' ? 'desc' : 'asc';
      
      // Reset all OTHER head cells to inactive state (skip the current one)
      this.tableRef.querySelectorAll('pds-table-head-cell').forEach(async (headCell) => {
        // Skip clearing the current cell
        if (headCell !== this.hostElement) {
          const headCellComponent = headCell as HTMLPdsTableHeadCellElement;
          await headCellComponent.clearActiveSort();
        }
      });
      
      // Mark this column as active
      this.isActive = true;
      this.hostElement.classList.add('is-active');

      // Emit the sort event with the current direction
      this.pdsTableSort.emit({ column, direction: this.sortingDirection });
    }
  }

  private classNames() {
    const classNames = [];

    if (this.tableRef && this.tableRef.compact) {
      classNames.push('is-compact');
    }

    if (this.cellAlign) {
      classNames.push(`pds-table-head-cell--align-${this.cellAlign}`);
    }

    if (this.sortable) {
      classNames.push('is-sortable');
    }

    if (this.sortable && this.sortingDirection !== null) {
      classNames.push('sort-' + this.sortingDirection);
    }

    if (this.tableRef && this.tableRef.fixedColumn && this.tableScrolling) {
      classNames.push('has-scrolled');
    }

    if (this.hasHeadBackground) {
      classNames.push('has-head-background');
    }

    if (this.hasHeadBorder) {
      classNames.push('has-head-border');
    }

    if (this.width) {
      classNames.push('has-width');
    } else if (this.tableRef && this.tableRef.tableLayout === 'fixed') {
      classNames.push('has-auto-width');
    }

    return classNames.join(' ');
  }

  private hostStyles(): Record<string, string> {
    const styles: Record<string, string> = {};

    if (this.tableRef && this.tableRef.fixedColumn && this.tableRef.selectable) {
      styles['--fixed-cell-position'] = '40px';
    }

    // Hand the width to the stylesheet as a custom property rather than an inline width.
    if (this.width) {
      styles['--pds-table-head-cell-width'] = this.width;
    }

    return styles;
  }

  render() {
    return (
      <Host
        class={this.classNames()}
        role="columnheader"
        onClick={this.toggleSort}
        part="head-cell"
        style={this.hostStyles()}
      >
        <slot></slot>
        {this.sortable && this.isActive && (
          <pds-icon icon={this.sortingDirection === 'asc' ? upSmall : downSmall} part="sort-icon" aria-hidden="true" />
        )}
      </Host>
    );
  }
}
