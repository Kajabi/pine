import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../../utils/test/axe';

const LONG_CONTENT = 'Very long content that cannot possibly fit in this narrow column';

const CLIPPED_CELL_TABLE = `
  <div style="width: 240px;">
    <pds-table>
      <pds-table-body>
        <pds-table-row>
          <pds-table-cell>Short</pds-table-cell>
          <pds-table-cell truncate>${LONG_CONTENT}</pds-table-cell>
          <pds-table-cell>${LONG_CONTENT}</pds-table-cell>
        </pds-table-row>
      </pds-table-body>
    </pds-table>
  </div>
`;

const truncationTooltipText = (page: E2EPage) =>
  page.evaluate(() => document.querySelector('.pds-truncation-tooltip')?.textContent.trim() ?? null);

// The hide is delayed 100ms.
const waitOutHideDelay = () => new Promise((resolve) => setTimeout(resolve, 300));

const clippedCellHasFocus = (page: E2EPage) =>
  page.evaluate(() => document.activeElement === document.querySelector('pds-table-cell[truncate]'));

describe('pds-table-cell', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-table-cell></pds-table-cell>');

    const element = await page.find('pds-table-cell');
    expect(element).toHaveClass('hydrated');
  });

  it('renders with compact styles', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-table compact>
        <pds-table-body>
          <pds-table-row>
            <pds-table-cell>Row 1, Column 1</pds-table-cell>
            <pds-table-cell>Row 1, Column 2</pds-table-cell>
          </pds-table-row>
        </pds-table-body>
      </pds-table>
    `);

    const tableCell = await page.find('pds-table-cell');
    expect(tableCell).toHaveClass('is-compact');
  });

  it('renders with truncated content', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-table>
        <pds-table-body>
          <pds-table-row>
            <pds-table-cell truncate>Very long content that should be truncated</pds-table-cell>
          </pds-table-row>
        </pds-table-body>
      </pds-table>
    `);

    const tableCell = await page.find('pds-table-cell');
    expect(tableCell).toHaveClass('is-truncated');
  });

  // The tab stop is there to reach the tooltip, and the tooltip only appears
  // when there is hidden content — so a cell whose content fits stays out of
  // the tab order even though it opted into truncate. In a wide table that is
  // the difference between one dead stop per cell and none.
  it('is focusable only while the content is actually clipped', async () => {
    const page = await newE2EPage();
    // The width has to come from something the table honours. A `width` (or
    // `max-width`) on the cell itself is discarded by table layout: the host
    // measured 784px wide under that markup, the content therefore fit, and
    // the tab stop was correctly absent. The assertion only ever passed when
    // it ran before the post-layout re-measure removed it, which is why it
    // failed intermittently and more often under parallel load.
    await page.setContent(`
      <div style="width: 240px;">
        <pds-table>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell truncate>Very long content that cannot possibly fit in this narrow column</pds-table-cell>
              <pds-table-cell truncate>Hi</pds-table-cell>
              <pds-table-cell>Very long content that cannot possibly fit in this narrow column</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);

    // Read after layout, so this asserts the settled state rather than racing
    // the initial measurement.
    await page.waitForChanges();

    const [clipped, fits, plain] = await page.$$eval('pds-table-cell', (els) =>
      els.map((el) => el.getAttribute('tabindex')),
    );

    expect(clipped).toBe('0');
    expect(fits).toBeNull();
    expect(plain).toBeNull();
  });

  // Sorting re-appends every row, which disconnects and reconnects each cell in
  // it without a re-render.
  it('keeps the tooltip and tab stop on a clipped cell after the table sorts', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 240px;">
        <pds-table>
          <pds-table-head>
            <pds-table-head-cell sortable>Name</pds-table-head-cell>
            <pds-table-head-cell>Notes</pds-table-head-cell>
            <pds-table-head-cell>Details</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Aardvark</pds-table-cell>
              <pds-table-cell>Short</pds-table-cell>
              <pds-table-cell>Short</pds-table-cell>
            </pds-table-row>
            <pds-table-row>
              <pds-table-cell>Zebra</pds-table-cell>
              <pds-table-cell truncate>Very long content that cannot possibly fit in this narrow column</pds-table-cell>
              <pds-table-cell>Very long content that cannot possibly fit in this narrow column</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);

    // The first click sorts descending.
    const nameHeader = await page.find('pds-table-head-cell');
    await nameHeader.click();
    await page.waitForChanges();

    const firstName = await page.$eval('pds-table-row pds-table-cell', (el) => el.textContent.trim());
    expect(firstName).toBe('Zebra');

    const tabindex = await page.$eval('pds-table-cell[truncate]', (el) => el.getAttribute('tabindex'));
    expect(tabindex).toBe('0');

    await page.hover('pds-table-cell[truncate]');
    await page.waitForChanges();

    const tooltips = await page.$$eval('.pds-truncation-tooltip', (els) => els.map((el) => el.textContent.trim()));
    expect(tooltips).toEqual(['Very long content that cannot possibly fit in this narrow column']);
  });

  it('shows the tooltip when Tab reaches a clipped cell', async () => {
    const page = await newE2EPage();
    await page.setContent(CLIPPED_CELL_TABLE);
    await page.waitForChanges();

    for (let stop = 0; stop < 5 && !(await clippedCellHasFocus(page)); stop++) {
      await page.keyboard.press('Tab');
    }
    await page.waitForChanges();

    expect(await clippedCellHasFocus(page)).toBe(true);
    expect(await truncationTooltipText(page)).toBe(LONG_CONTENT);
  });

  describe('with content passed in through a slot', () => {
    const setUp = async () => {
      const page = await newE2EPage();
      await page.setContent(`<slotted-table>${LONG_CONTENT}</slotted-table>`);
      await page.evaluate(() => {
        customElements.define(
          'slotted-table',
          class extends HTMLElement {
            constructor() {
              super();
              this.attachShadow({ mode: 'open' }).innerHTML = `
                <div style="width: 240px;">
                  <pds-table>
                    <pds-table-body>
                      <pds-table-row>
                        <pds-table-cell>Short</pds-table-cell>
                        <pds-table-cell truncate><slot></slot></pds-table-cell>
                      </pds-table-row>
                    </pds-table-body>
                  </pds-table>
                </div>
              `;
            }
          },
        );
      });
      await page.waitForFunction(
        () => document.querySelector('slotted-table')!.shadowRoot!.querySelector('pds-table-cell[truncate]')!.classList.contains('hydrated'),
      );
      await page.waitForChanges();
      return page;
    };

    const slottedCellHasFocus = (page: E2EPage) =>
      page.evaluate(() => {
        const root = document.querySelector('slotted-table')!.shadowRoot!;
        return root.activeElement === root.querySelector('pds-table-cell[truncate]');
      });

    it('shows the content in the tooltip on hover', async () => {
      const page = await setUp();

      await page.hover('slotted-table >>> pds-table-cell[truncate]');
      await page.waitForChanges();

      expect(await truncationTooltipText(page)).toBe(LONG_CONTENT);

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });

    it('shows the content in the tooltip when Tab reaches the cell', async () => {
      const page = await setUp();

      for (let stop = 0; stop < 5 && !(await slottedCellHasFocus(page)); stop++) {
        await page.keyboard.press('Tab');
      }
      await page.waitForChanges();

      expect(await slottedCellHasFocus(page)).toBe(true);
      expect(await truncationTooltipText(page)).toBe(LONG_CONTENT);

      const violations = await runAxe(page);
      expect(formatViolations(violations)).toBe('');
    });
  });

  // Clicking focuses the cell too, but only keyboard focus holds the tooltip open.
  it('hides the tooltip once the pointer leaves after a click, though the cell keeps focus', async () => {
    const page = await newE2EPage();
    await page.setContent(CLIPPED_CELL_TABLE);
    await page.waitForChanges();

    await page.click('pds-table-cell[truncate]');
    await page.waitForChanges();
    expect(await truncationTooltipText(page)).toBe(LONG_CONTENT);

    await page.mouse.move(0, 0);
    await waitOutHideDelay();

    expect(await clippedCellHasFocus(page)).toBe(true);
    expect(await truncationTooltipText(page)).toBeNull();
  });

  it('hides the tooltip once the pointer leaves after a hover', async () => {
    const page = await newE2EPage();
    await page.setContent(CLIPPED_CELL_TABLE);
    await page.waitForChanges();

    await page.hover('pds-table-cell[truncate]');
    await page.waitForChanges();
    expect(await truncationTooltipText(page)).toBe(LONG_CONTENT);

    await page.mouse.move(0, 0);
    await waitOutHideDelay();

    expect(await truncationTooltipText(page)).toBeNull();
  });

  it('shows the fixed column shadow on scroll after the table sorts', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 240px;">
        <pds-table responsive fixed-column>
          <pds-table-head>
            <pds-table-head-cell sortable>Name</pds-table-head-cell>
            <pds-table-head-cell>Email</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Aardvark</pds-table-cell>
              <pds-table-cell>aardvark.with.a.long.address@example.com</pds-table-cell>
            </pds-table-row>
            <pds-table-row>
              <pds-table-cell>Zebra</pds-table-cell>
              <pds-table-cell>zebra.with.a.long.address@example.com</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);

    // The first click sorts descending.
    const nameHeader = await page.find('pds-table-head-cell');
    await nameHeader.click();
    await page.waitForChanges();

    const names = await page.$$eval('pds-table-row', (rows) =>
      rows.map((row) => row.querySelector('pds-table-cell').textContent.trim()),
    );
    expect(names).toEqual(['Zebra', 'Aardvark']);

    await page.$eval('pds-table', (table) => new Promise<void>((resolve) => {
      const container = table.shadowRoot.querySelector('.pds-table-responsive-container') as HTMLElement;
      container.addEventListener('scroll', () => resolve(), { once: true });
      container.scrollLeft = 80;
    }));
    await page.waitForChanges();

    const shadowed = await page.$$eval('pds-table-row', (rows) =>
      rows.map((row) => row.querySelector('pds-table-cell').classList.contains('has-scrolled')),
    );
    expect(shadowed).toEqual([true, true]);

    // The unfocusable scroll container belongs to pds-table, not the cell, so that rule is off here.
    const violations = await runAxe(page, {
      rules: {
        'scrollable-region-focusable': { enabled: false },
      },
    });
    expect(formatViolations(violations)).toBe('');
  });

  it('shows the fixed column shadow on scroll after a default sort on load', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 240px;">
        <pds-table responsive fixed-column default-sort-column="Name">
          <pds-table-head>
            <pds-table-head-cell sortable>Name</pds-table-head-cell>
            <pds-table-head-cell>Email</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Zebra</pds-table-cell>
              <pds-table-cell>zebra.with.a.long.address@example.com</pds-table-cell>
            </pds-table-row>
            <pds-table-row>
              <pds-table-cell>Aardvark</pds-table-cell>
              <pds-table-cell>aardvark.with.a.long.address@example.com</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);

    // The default sort runs in a frame after the table loads.
    await page.waitForFunction(
      () => document.querySelector('pds-table-row pds-table-cell')?.textContent.trim() === 'Aardvark',
    );

    await page.$eval('pds-table', (table) => new Promise<void>((resolve) => {
      const container = table.shadowRoot.querySelector('.pds-table-responsive-container') as HTMLElement;
      container.addEventListener('scroll', () => resolve(), { once: true });
      container.scrollLeft = 80;
    }));
    await page.waitForChanges();

    const shadowed = await page.$$eval('pds-table-row', (rows) =>
      rows.map((row) => row.querySelector('pds-table-cell').classList.contains('has-scrolled')),
    );
    expect(shadowed).toEqual([true, true]);
  });
});
