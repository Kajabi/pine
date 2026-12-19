const EXPANDED_CLASS = 'has-expanded-control';
const EXPANDED_POPUP_TRIGGER = '[aria-expanded="true"][aria-haspopup]:not([aria-haspopup="false"])';

/**
 * While the given cell is fixed, keeps `has-expanded-control` on it whenever a popup trigger inside it is expanded,
 * so the cell stays above the rows below while the menu it opened is showing, focused or not.
 */
export class ExpandedControlWatcher {
  private cell: Element | null = null;
  private observer: MutationObserver | null = null;

  watch(cell: Element | null) {
    const fixedCell = cell?.classList.contains('is-fixed') ? cell : null;
    if (fixedCell === this.cell) return;
    this.disconnect();
    if (fixedCell === null || typeof MutationObserver === 'undefined') return;

    this.cell = fixedCell;
    this.observer = new MutationObserver(this.update);
    // childList too: a control removed while expanded never reports `aria-expanded="false"`.
    this.observer.observe(fixedCell, { attributeFilter: ['aria-expanded'], childList: true, subtree: true });
    this.update();
  }

  disconnect() {
    this.observer?.disconnect();
    this.observer = null;
    this.cell?.classList.remove(EXPANDED_CLASS);
    this.cell = null;
  }

  private update = () => {
    this.cell?.classList.toggle(EXPANDED_CLASS, this.cell.querySelector(EXPANDED_POPUP_TRIGGER) !== null);
  };
}
