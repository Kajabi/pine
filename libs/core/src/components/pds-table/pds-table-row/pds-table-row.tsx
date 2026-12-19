import { Component, Element, Host, h, Event, EventEmitter, Prop, State } from '@stencil/core';

import { CheckboxChangeEventDetail } from '../../pds-checkbox/checkbox-interface';
import { closest } from '../../../utils/closest';
import { ExpandedControlWatcher } from '../expanded-control';

const DEFAULT_SELECT_LABEL = 'Select Row';

/**
 * @part row - Set on the `pds-table-row` element itself, so `::part(row)` matches it only from a shadow root that contains it. Style `pds-table-row` directly instead.
 * @part row-checkbox - Exposes the row's selection checkbox for styling. Appears only when the table is `selectable`.
 * @slot (default) - The row's cells: `pds-table-cell` elements.
 */
@Component({
  tag: 'pds-table-row',
  styleUrls: ['pds-table-row.scss'],
  shadow: true,
})
export class PdsTableRow {
  @Element() hostElement: HTMLPdsTableRowElement;
  private tableRef: HTMLPdsTableElement;
  private observer: MutationObserver | null = null;
  private bodyObserver: MutationObserver | null = null;
  private fixedCellWatcher = new ExpandedControlWatcher();
  private checkboxId: string;

  /**
    * Determines if the row selected is in an indeterminate state.
    */
  @Prop({ mutable: true }) indeterminate?: boolean;

  /**
   * Determines if the table row is currently selected.
   */
  @Prop({ mutable: true }) isSelected?: boolean;

  /**
   * Accessible label for the row's selection checkbox. Pass a translated string to localize it;
   * defaults to English. Name the row in it, such as `Select Jane Doe`, so each checkbox says
   * which row it selects. An empty or whitespace-only value falls back to the default.
   * @defaultValue 'Select Row'
   */
  @Prop() selectLabel = 'Select Row';

  /**
   * Determines if the row should have a divider border.
   * @defaultValue false
   */
  @State() private hasDivider: boolean = false;

  /**
   * Determines if this is the last row in the table body.
   * @defaultValue false
   */
  @State() private isLastRow: boolean = false;

  /**
   * Emitted when the user checks or unchecks the row's checkbox, carrying the new state as `isSelected` and the row's
   * current position in `pds-table-body` as `rowIndex`, which changes when the table is sorted. A row that starts with
   * `isSelected` also emits it on load.
   *
   * This event will not emit when programmatically setting the `isSelected` property, or when select all changes the row.
   */
  @Event() pdsTableRowSelected: EventEmitter<{ rowIndex: number; isSelected: boolean; }>;

  private handleCheckboxChange = (event: CustomEvent<CheckboxChangeEventDetail>) => {
    this.isSelected = event.detail.checked;
    this.handleSelect(this.isSelected);
  }

  private handleSelect = (isSelected: boolean) => {
    this.indeterminate = false;

    if (!closest('pds-table-head', this.hostElement)) {
      const rowIndex = Array.from(this.hostElement.parentNode.children).indexOf(this.hostElement)
      this.pdsTableRowSelected.emit({
        rowIndex,
        isSelected,
      })
    }
  }

  private classNames() {
    const classNames = [];

    if (this.isSelected) {
      classNames.push("is-selected");
    }

    if (this.hasDivider) {
      classNames.push("has-divider");
    }

    if (this.isLastRow) {
      classNames.push("is-last-row");
    }

    return classNames.join(' ');
  }

  componentWillRender() {
    // Always refresh tableRef to get latest prop values
    // This ensures we pick up changes to parent table props
    this.tableRef = this.hostElement.closest('pds-table') as HTMLPdsTableElement;

    this.hostElement.querySelector('pds-table-cell')?.classList.toggle('is-fixed', !!this.tableRef?.fixedColumn);
    this.watchFixedCell();
  }

  private watchFixedCell() {
    this.fixedCellWatcher.watch(this.tableRef?.fixedColumn ? this.hostElement.querySelector('pds-table-cell') : null);
  }

  componentWillLoad() {
    this.checkboxId = this.generateUniqueId();

    // Handle initial selection state
    if (this.isSelected) {
      this.handleSelect(this.isSelected);
    }
    // Note: tableRef, observers, and divider state are set up in connectedCallback
    // which runs before componentWillLoad and also handles row re-attachment after sorting
  }

  connectedCallback() {
    // When a row is re-attached to the DOM (e.g., after sorting),
    // we need to re-setup the observers since disconnectedCallback cleared them
    // Note: componentDidLoad only fires once, but connectedCallback fires every time
    // the element is attached to the DOM (including after being moved)
    this.tableRef = this.hostElement.closest('pds-table') as HTMLPdsTableElement;
    this.setupObservers();
    this.updateDividerState();
    this.watchFixedCell();
  }

  disconnectedCallback() {
    this.cleanupObservers();
    this.fixedCellWatcher.disconnect();
  }

  private cleanupObservers() {
    if (this.observer) {
      this.observer.disconnect();
      this.observer = null;
    }
    if (this.bodyObserver) {
      this.bodyObserver.disconnect();
      this.bodyObserver = null;
    }
  }

  private setupObservers() {
    // Clean up any existing observers first
    this.cleanupObservers();

    // Watch for changes to the parent table's row-dividers attribute
    if (this.tableRef && typeof MutationObserver !== 'undefined') {
      this.observer = new MutationObserver(() => {
        this.updateDividerState();
      });

      this.observer.observe(this.tableRef, {
        attributes: true,
        attributeFilter: ['row-dividers']
      });
    }

    // Watch for child list changes in table body (e.g., when rows are reordered during sorting)
    const tableBody = this.hostElement.closest('pds-table-body');
    if (tableBody && typeof MutationObserver !== 'undefined') {
      this.bodyObserver = new MutationObserver(() => {
        this.updateLastRowState();
      });

      this.bodyObserver.observe(tableBody, {
        childList: true
      });
    }
  }

  private shouldHaveDivider(): boolean {
    if (!this.tableRef) {
      this.tableRef = this.hostElement.closest('pds-table') as HTMLPdsTableElement;
    }
    // Reads the parent pds-table component's rowDividers property value directly
    return !!(this.tableRef && this.tableRef.rowDividers);
  }

  private updateDividerState() {
    this.hasDivider = this.shouldHaveDivider();
    this.updateLastRowState();
  }

  private updateLastRowState() {
    if (!this.hasDivider) {
      this.isLastRow = false;
      return;
    }

    const tableBody = this.hostElement.closest('pds-table-body');
    if (tableBody) {
      const rows = Array.from(tableBody.querySelectorAll('pds-table-row'));
      this.isLastRow = rows[rows.length - 1] === this.hostElement;
    } else {
      this.isLastRow = false;
    }
  }

  private generateUniqueId = () => {
    const randomString = Math.random().toString(36).substring(2, 8);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const uniqueId = `${randomString}-${timestamp}`;

    return uniqueId;
  }

  private checkboxLabel(): string {
    const label = this.selectLabel;
    return typeof label === 'string' && label.trim() !== '' ? label : DEFAULT_SELECT_LABEL;
  }

  render() {
    return (
      <Host
        class={this.classNames()}
        role="row"
        part="row"
      >
        {this.tableRef && this.tableRef.selectable && (
          <pds-table-cell part={this.tableRef.fixedColumn ? 'checkbox-cell' : 'checkbox-cell'} class={this.tableRef.selectable ? 'has-checkbox' : ''} >
            <pds-checkbox
              componentId={this.checkboxId}
              onPdsCheckboxChange={this.handleCheckboxChange}
              indeterminate={this.indeterminate}
              label={this.checkboxLabel()}
              hideLabel={true}
              checked={this.isSelected}
              part="row-checkbox"
            />
          </pds-table-cell>
        )}
        <slot></slot>
      </Host>
    );
  }
}
