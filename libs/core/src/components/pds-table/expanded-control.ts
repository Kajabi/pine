const EXPANDED_CLASS = 'has-expanded-control';

/**
 * Keeps `has-expanded-control` on the watched cell while a control inside it has `aria-expanded="true"`,
 * so a fixed cell stays above the rows below while a menu it opened is showing, focused or not.
 */
export class ExpandedControlWatcher {
  private cell: Element | null = null;
  private observer: MutationObserver | null = null;

  watch(cell: Element | null) {
    if (cell === this.cell) return;
    this.disconnect();
    if (!cell || typeof MutationObserver === 'undefined') return;

    this.cell = cell;
    this.observer = new MutationObserver(this.update);
    // childList too: a control removed while expanded never reports `aria-expanded="false"`.
    this.observer.observe(cell, { attributeFilter: ['aria-expanded'], childList: true, subtree: true });
    this.update();
  }

  disconnect() {
    this.observer?.disconnect();
    this.observer = null;
    this.cell?.classList.remove(EXPANDED_CLASS);
    this.cell = null;
  }

  private update = () => {
    this.cell?.classList.toggle(EXPANDED_CLASS, this.cell.querySelector('[aria-expanded="true"]') !== null);
  };
}
