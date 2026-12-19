import { Component, Element, Event, EventEmitter, Host, h, Prop } from '@stencil/core';
import { closest } from '@utils/closest';
import { ExpandedControlWatcher } from '../expanded-control';

const DEFAULT_SELECT_ALL_LABEL = 'Select All Rows';

/**
 * @part head - Set on the `pds-table-head` element itself, so `::part(head)` matches it only from a shadow root that contains it. Style `pds-table-head` directly instead.
 * @part select-all-checkbox - Exposes the select-all checkbox for styling. Appears only when the table is `selectable` and `disableSelectAll` isn't set.
 * @slot (default) - The column headers: `pds-table-head-cell` elements.
 */
@Component({
  tag: 'pds-table-head',
  styleUrls: ['pds-table-head.scss'],
  shadow: true,
})
export class PdsTableHead {
  @Element() hostElement: HTMLPdsTableHeadElement;
  private tableRef: HTMLPdsTableElement
  private checkboxId: string;
  private selectAllCheckbox: HTMLPdsCheckboxElement | null = null;
  private fixedCellWatcher = new ExpandedControlWatcher();

   /**
    * Determines if the select all checkbox is in an indeterminate state.
    */
   @Prop({ mutable: true }) indeterminate?: boolean;

   /**
   * Determines if the select all checkbox is checked.
   * @defaultValue false
   */
   @Prop({mutable: true}) isSelected: boolean;

  /**
   * Adds top and bottom borders to the table head.
   * @defaultValue false
   */
  @Prop({ reflect: true }) border = false;

  /**
   * Adds a subtle background color to the table head.
   * @defaultValue false
   */
  @Prop({ reflect: true }) background = false;

  /**
   * Accessible label for the select-all checkbox. Pass a translated string to localize it;
   * defaults to English. An empty or whitespace-only value falls back to the default. Has no
   * effect when the table sets `disableSelectAll`, which removes the select-all checkbox.
   * @defaultValue 'Select All Rows'
   */
  @Prop() selectAllLabel = 'Select All Rows';

  /**
   * Emitted when the user checks or unchecks the select-all checkbox, carrying the new state as `isSelected`.
   * `pds-table` then sets `isSelected` on every row, and the rows don't emit `pdsTableRowSelected`.
   * A head that starts with `isSelected` also emits it on load.
   */
  @Event() pdsTableSelectAll: EventEmitter<{ isSelected: boolean }>;

  private generateUniqueId = () => {
    const randomString = Math.random().toString(36).substring(2, 8);
    const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
    const uniqueId = `${randomString}-${timestamp}`;

    return uniqueId;
  }

  private checkboxLabel(): string {
    const label = this.selectAllLabel;
    return typeof label === 'string' && label.trim() !== '' ? label : DEFAULT_SELECT_ALL_LABEL;
  }

  private handleInput = (ev: Event) => {
    this.isSelected = !(ev.target as HTMLInputElement).checked
    this.handleSelect(this.isSelected)
  };

  private handleSelect = (isSelected: boolean) => {
    this.indeterminate = false

    if ( closest('pds-table-head', this.hostElement) ) {
      this.pdsTableSelectAll.emit({ isSelected });
    }
  }

  componentWillLoad() {
    this.checkboxId = this.generateUniqueId();

    if (this.isSelected) {
      this.handleSelect(this.isSelected)
    }
  }

  componentWillRender() {
    this.tableRef = this.hostElement.closest('pds-table') as HTMLPdsTableElement;

    this.hostElement.querySelector('pds-table-head-cell:first-child')?.classList.toggle('is-fixed', !!this.tableRef?.fixedColumn);
    this.watchFixedCell();
  }

  connectedCallback() {
    this.tableRef = this.hostElement.closest('pds-table') as HTMLPdsTableElement;
    this.watchFixedCell();
  }

  disconnectedCallback() {
    this.fixedCellWatcher.disconnect();
  }

  private watchFixedCell() {
    this.fixedCellWatcher.watch(this.tableRef?.fixedColumn ? this.hostElement.querySelector('pds-table-head-cell:first-child') : null);
  }

  componentDidLoad() {
    this.selectAllCheckbox = this.findSelectAllCheckbox();
  }

  // The table writes the select-all state onto the checkbox element itself, so a checkbox this
  // re-render created (selectable back on, or disableSelectAll back off, at runtime) starts blank.
  componentDidUpdate() {
    const checkbox = this.findSelectAllCheckbox();
    if (checkbox && checkbox !== this.selectAllCheckbox) {
      const rows = Array.from(this.tableRef.querySelectorAll<HTMLPdsTableRowElement>('pds-table-body pds-table-row'));
      const selected = rows.filter((row) => row.isSelected).length;
      checkbox.checked = rows.length > 0 && selected === rows.length;
      checkbox.indeterminate = selected > 0 && selected < rows.length;
    }
    this.selectAllCheckbox = checkbox;
  }

  private findSelectAllCheckbox(): HTMLPdsCheckboxElement | null {
    return this.hostElement.shadowRoot?.querySelector('pds-checkbox') ?? null;
  }

  render() {
    return (
      <Host role="row" part="head">
        {this.tableRef && this.tableRef.selectable && (
          <pds-table-head-cell
            part={this.tableRef.selectable ? 'checkbox-cell' : ''}
            width={this.tableRef.tableLayout === 'fixed' ? 'var(--pine-dimension-2xl)' : undefined}
          >
            {!this.tableRef.disableSelectAll && (
              <pds-checkbox
                componentId={this.checkboxId}
                indeterminate={this.indeterminate}
                onInput={this.handleInput}
                label={this.checkboxLabel()}
                hideLabel={true}
                checked={this.isSelected}
                part="select-all-checkbox"
              />
            )}
          </pds-table-head-cell>
        )}
        <slot></slot>
      </Host>
    );
  }
}
