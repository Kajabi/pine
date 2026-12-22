import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../utils/test/axe';

describe('pds-table', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-table></pds-table>');

    const element = await page.find('pds-table');
    expect(element).toHaveClass('hydrated');
  });

  it('renders with compact and responsive configurations', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-table compact responsive component-id="test-table"></pds-table>
    `);
    const table = await page.find('pds-table');
    expect(table).toHaveClass('pds-table-responsive-host');
    // For responsive tables, the inner div has the table classes
    const tableDiv = await page.find('pds-table >>> .pds-table');
    expect(tableDiv).toHaveClass('is-compact');
    expect(tableDiv).toHaveClass('is-responsive');
  });

  it('sorts the table when pdsTableSort event is triggered', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-table>
        <pds-table-head>
          <pds-table-head-cell sortable>Column 1</pds-table-head-cell>
          <pds-table-head-cell sortable>Column 2</pds-table-head-cell>
        </pds-table-head>
        <pds-table-body>
          <pds-table-row>
            <pds-table-cell>Row 1, Column 1</pds-table-cell>
            <pds-table-cell>Row 1, Column 2</pds-table-cell>
          </pds-table-row>
          <pds-table-row>
            <pds-table-cell>Row 2, Column 1</pds-table-cell>
            <pds-table-cell>Row 2, Column 2</pds-table-cell>
          </pds-table-row>
        </pds-table-body>
      </pds-table>
    `);

    const columnHeader1 = await page.find('pds-table-head-cell:nth-child(1)');

    await columnHeader1.click(); // Simulate clicking on the sortable column
    await page.waitForChanges();

    // Check if the values are rearranged after sorting
    const rows = await page.findAll('pds-table-row');
    const values = await Promise.all(rows.map(async (row) => (await row.find('pds-table-cell')).textContent.trim()));

    // Assert that the values are different after sorting
    expect(values).not.toEqual(['Row 1, Column 1', 'Row 2, Column 1']);
  });
});

describe('pds-table column widths', () => {
  const LONG = 'Averyveryverylongunbreakablevaluethatwouldwidenanautocolumn';

  const table = (attrs: string, rows: [string, string, string][]) => `
    <div style="width: 600px">
      <pds-table component-id="widths" ${attrs}>
        <pds-table-head>
          <pds-table-head-cell width="100px" sortable>Name</pds-table-head-cell>
          <pds-table-head-cell width="150px">Status</pds-table-head-cell>
          <pds-table-head-cell>Notes</pds-table-head-cell>
        </pds-table-head>
        <pds-table-body>
          ${rows
            .map(
              (row) => `
            <pds-table-row>
              ${row.map((value) => `<pds-table-cell>${value}</pds-table-cell>`).join('')}
            </pds-table-row>`,
            )
            .join('')}
        </pds-table-body>
      </pds-table>
    </div>
  `;

  const headWidths = (page) =>
    page.$$eval('pds-table-head-cell', (cells) =>
      cells.map((cell) => Math.round(cell.getBoundingClientRect().width)),
    );

  it('gives fixed-layout columns their head cell widths whatever the content', async () => {
    const page = await newE2EPage();
    await page.setContent(table('table-layout="fixed"', [[LONG, 'Active', 'Short']]));
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([100, 150, 350]);
  });

  it('keeps fixed-layout column widths when the rows change', async () => {
    const page = await newE2EPage();
    await page.setContent(
      table('table-layout="fixed"', [
        ['Zed', 'Active', 'Short'],
        [LONG, 'Unsubscribed manually', 'A longer note'],
      ]),
    );
    await page.waitForChanges();
    const before = await headWidths(page);

    await page.click('pds-table-head-cell');
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual(before);
    expect(before).toEqual([100, 150, 350]);
  });

  it('gives responsive fixed-layout columns their head cell widths', async () => {
    const page = await newE2EPage();
    await page.setContent(table('table-layout="fixed" responsive', [[LONG, 'Active', 'Short']]));
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([100, 150, 350]);
  });

  it('scrolls a responsive fixed-layout table whose widths exceed its container', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 300px">
        <pds-table component-id="wide" table-layout="fixed" responsive>
          <pds-table-head>
            <pds-table-head-cell width="200px">Name</pds-table-head-cell>
            <pds-table-head-cell width="200px">Email</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Jane Doe</pds-table-cell>
              <pds-table-cell>jane@example.com</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([200, 200]);
    const container = await page.evaluate(() => {
      const el = document.querySelector('pds-table').shadowRoot.querySelector('.pds-table-responsive-container');
      return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
    });
    expect(container.clientWidth).toBe(300);
    expect(container.scrollWidth).toBe(400);
  });

  it('floors an auto column instead of squeezing it when the explicit-width columns already fill a narrow container', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 343px">
        <pds-table component-id="floor" table-layout="fixed" responsive>
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell width="134px">Added</pds-table-head-cell>
            <pds-table-head-cell width="216px">Email marketing</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell>Mar 4, 2024</pds-table-cell>
              <pds-table-cell>Unsubscribed manually</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([148, 134, 216, 120]);
    const container = await page.evaluate(() => {
      const el = document.querySelector('pds-table').shadowRoot.querySelector('.pds-table-responsive-container');
      return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
    });
    expect(container.clientWidth).toBe(343);
    expect(container.scrollWidth).toBe(618);
  });

  it('counts the select-all column when flooring an auto column in a selectable table', async () => {
    const page = await newE2EPage();
    // 440px leaves the auto column 140px if the select-all column is ignored, but only 92px once
    // its 48px is taken out -- below the 120px floor.
    await page.setContent(`
      <div style="width: 440px">
        <pds-table component-id="selectable-floor" table-layout="fixed" responsive selectable>
          <pds-table-head>
            <pds-table-head-cell width="300px">Email marketing</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Unsubscribed manually</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([300, 120]);
    const container = await page.evaluate(() => {
      const el = document.querySelector('pds-table').shadowRoot.querySelector('.pds-table-responsive-container');
      return { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth };
    });
    expect(container.clientWidth).toBe(440);
    expect(container.scrollWidth).toBe(468);
  });

  it('floors an auto column against a non-px explicit width, measured from layout', async () => {
    const page = await newE2EPage();
    // 20rem is 320px of a 400px container, leaving the auto column only 80px -- below the floor.
    // If the explicit column's width went unmeasured (treated as 0 instead of being read from
    // layout), the auto column would wrongly see the full 400px and never floor, so this actually
    // distinguishes the fix from the bug, unlike a wide-open percentage width would.
    await page.setContent(`
      <div style="width: 400px">
        <pds-table component-id="rem-width" table-layout="fixed" responsive>
          <pds-table-head>
            <pds-table-head-cell width="20rem">Status</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Active</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([320, 120]);
  });

  it('clears a floor and reapplies it as table-layout switches away from and back to fixed', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 343px">
        <pds-table component-id="layout-switch" table-layout="fixed" responsive>
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell width="134px">Added</pds-table-head-cell>
            <pds-table-head-cell width="216px">Email marketing</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell>Mar 4, 2024</pds-table-cell>
              <pds-table-cell>Unsubscribed manually</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();
    expect(await headWidths(page)).toEqual([148, 134, 216, 120]);

    await page.evaluate(() => {
      document.querySelector('pds-table').setAttribute('table-layout', 'auto');
    });
    await page.waitForChanges();

    const nameWidthAuto = await page.evaluate(() => {
      const el = document.querySelectorAll('pds-table-head-cell')[3];
      return el.style.getPropertyValue('--pds-table-head-cell-auto-floor-width');
    });
    expect(nameWidthAuto).toBe('');

    await page.evaluate(() => {
      document.querySelector('pds-table').setAttribute('table-layout', 'fixed');
    });
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([148, 134, 216, 120]);
  });

  it('clears a floor and reapplies it as responsive toggles off and back on, table-layout unchanged', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 343px">
        <pds-table component-id="responsive-switch" table-layout="fixed" responsive>
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell width="134px">Added</pds-table-head-cell>
            <pds-table-head-cell width="216px">Email marketing</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell>Mar 4, 2024</pds-table-cell>
              <pds-table-cell>Unsubscribed manually</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();
    expect(await headWidths(page)).toEqual([148, 134, 216, 120]);

    await page.evaluate(() => {
      document.querySelector('pds-table').removeAttribute('responsive');
    });
    await page.waitForChanges();

    const nameWidthNonResponsive = await page.evaluate(() => {
      const el = document.querySelectorAll('pds-table-head-cell')[3];
      return el.style.getPropertyValue('--pds-table-head-cell-auto-floor-width');
    });
    expect(nameWidthNonResponsive).toBe('');

    await page.evaluate(() => {
      document.querySelector('pds-table').setAttribute('responsive', '');
    });
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([148, 134, 216, 120]);
  });

  it('measures the real container when responsive turns on, not the pre-render tree', async () => {
    const page = await newE2EPage();
    // Plenty of room (700 - 148 - 134 - 216 = 202px for the auto column) -- the opposite of the
    // other toggle tests, which all start already needing the floor. A `@Watch` that measured
    // before this component's own re-render created `.pds-table-responsive-container` would read
    // an empty/zero width there and wrongly floor the auto column anyway.
    await page.setContent(`
      <div style="width: 700px">
        <pds-table component-id="responsive-on-measures-live" table-layout="fixed">
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell width="134px">Added</pds-table-head-cell>
            <pds-table-head-cell width="216px">Email marketing</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell>Mar 4, 2024</pds-table-cell>
              <pds-table-cell>Unsubscribed manually</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    await page.evaluate(() => {
      document.querySelector('pds-table').setAttribute('responsive', '');
    });
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([148, 134, 216, 202]);
  });

  it('wires up responsive scrolling when responsive turns on at runtime, and tears it down when it turns off', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 300px">
        <pds-table component-id="responsive-scroll-toggle" table-layout="fixed">
          <pds-table-head>
            <pds-table-head-cell width="200px">Name</pds-table-head-cell>
            <pds-table-head-cell width="200px">Email</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Jane Doe</pds-table-cell>
              <pds-table-cell>jane@example.com</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    const scrollContainer = () =>
      page.evaluate(() => {
        const el = document.querySelector('pds-table').shadowRoot.querySelector('.pds-table-responsive-container');
        return el ? { scrollWidth: el.scrollWidth, clientWidth: el.clientWidth } : null;
      });

    // Without responsive, there's no scroll container at all yet.
    expect(await scrollContainer()).toBeNull();

    await page.evaluate(() => {
      document.querySelector('pds-table').setAttribute('responsive', '');
    });
    await page.waitForChanges();

    const afterOn = await scrollContainer();
    expect(afterOn.clientWidth).toBe(300);
    expect(afterOn.scrollWidth).toBe(400);

    // Scrolling it proves the listener actually got attached, not just that the markup exists.
    const rightShadowOpacity = await page.evaluate(async () => {
      const table = document.querySelector('pds-table');
      const container = table.shadowRoot.querySelector('.pds-table-responsive-container');
      container.scrollLeft = 50;
      container.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => setTimeout(resolve, 50));
      return getComputedStyle(table.shadowRoot.querySelector('.scroll-shadow-right')).opacity;
    });
    expect(rightShadowOpacity).toBe('1');

    await page.evaluate(() => {
      document.querySelector('pds-table').removeAttribute('responsive');
    });
    await page.waitForChanges();

    expect(await scrollContainer()).toBeNull();
  });

  it('rebinds a fixed-column cell\'s own scroll shadow when responsive turns on at runtime', async () => {
    const page = await newE2EPage();
    // The cell caches its scroll container at load and stays in light DOM across the toggle, so
    // it never reconnects on its own -- without an explicit rebind it would keep listening to
    // nothing (there was no container yet) instead of the one the table just created.
    await page.setContent(`
      <div style="width: 150px">
        <pds-table component-id="fixed-column-rebind" fixed-column>
          <pds-table-head>
            <pds-table-head-cell>Name</pds-table-head-cell>
            <pds-table-head-cell>Email</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Jane Doe</pds-table-cell>
              <pds-table-cell>jane@example.com</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    await page.evaluate(() => {
      document.querySelector('pds-table').setAttribute('responsive', '');
    });
    await page.waitForChanges();

    await page.evaluate(async () => {
      const table = document.querySelector('pds-table');
      const container = table.shadowRoot.querySelector('.pds-table-responsive-container');
      container.scrollLeft = 20;
      container.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    const firstCellScrolled = await page.evaluate(() =>
      document.querySelectorAll('pds-table-cell')[0].classList.contains('has-scrolled'),
    );
    expect(firstCellScrolled).toBe(true);
  });

  it('drops a fixed-column scroll shadow once responsive turns off, not just its listener', async () => {
    // Turning `responsive` off tears the scroll listener down without setting it back up, which
    // must not leave the shadow it was driving stuck on with nothing left to ever clear it.
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 150px">
        <pds-table component-id="fixed-column-unbind" fixed-column responsive>
          <pds-table-head>
            <pds-table-head-cell>Name</pds-table-head-cell>
            <pds-table-head-cell>Email</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Jane Doe</pds-table-cell>
              <pds-table-cell>jane@example.com</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    await page.evaluate(async () => {
      const table = document.querySelector('pds-table');
      const container = table.shadowRoot.querySelector('.pds-table-responsive-container');
      container.scrollLeft = 20;
      container.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(
      await page.evaluate(() => document.querySelectorAll('pds-table-cell')[0].classList.contains('has-scrolled')),
    ).toBe(true);
    expect(
      await page.evaluate(() => document.querySelectorAll('pds-table-head-cell')[0].classList.contains('has-scrolled')),
    ).toBe(true);

    await page.evaluate(() => {
      document.querySelector('pds-table').removeAttribute('responsive');
    });
    await page.waitForChanges();

    expect(
      await page.evaluate(() => document.querySelectorAll('pds-table-cell')[0].classList.contains('has-scrolled')),
    ).toBe(false);
    expect(
      await page.evaluate(() => document.querySelectorAll('pds-table-head-cell')[0].classList.contains('has-scrolled')),
    ).toBe(false);
  });

  // The select-all and row-checkbox cells sit in pds-table-head's and pds-table-row's own
  // shadow roots rather than coming through a `<slot>`, so a sync that only walks light DOM
  // never reaches them -- they'd keep listening on the container the toggle just replaced.
  it('rebinds the select-all and row-checkbox cells once responsive toggles back on', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 150px">
        <pds-table component-id="checkbox-cell-rebind" fixed-column responsive selectable>
          <pds-table-head>
            <pds-table-head-cell>Name</pds-table-head-cell>
            <pds-table-head-cell>Email</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Jane Doe</pds-table-cell>
              <pds-table-cell>jane@example.com</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    // Turning `responsive` off and back on tears the old `.pds-table-responsive-container` down
    // and renders a new one -- the case the cached-container bug actually needs.
    await page.evaluate(() => document.querySelector('pds-table').removeAttribute('responsive'));
    await page.waitForChanges();
    await page.evaluate(() => document.querySelector('pds-table').setAttribute('responsive', ''));
    await page.waitForChanges();

    await page.evaluate(async () => {
      const table = document.querySelector('pds-table');
      const container = table.shadowRoot.querySelector('.pds-table-responsive-container');
      container.scrollLeft = 20;
      container.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    const selectAllScrolled = await page.evaluate(() =>
      document.querySelector('pds-table-head').shadowRoot.querySelector('pds-table-head-cell').classList.contains('has-scrolled'),
    );
    const checkboxCellScrolled = await page.evaluate(() =>
      document.querySelector('pds-table-row').shadowRoot.querySelector('pds-table-cell').classList.contains('has-scrolled'),
    );
    expect(selectAllScrolled).toBe(true);
    expect(checkboxCellScrolled).toBe(true);
  });

  it('does not leak a window resize listener when the table unmounts right after a layout change', async () => {
    const page = await newE2EPage();
    // Starts with neither responsive nor fixed layout, so no listener exists yet -- the spy
    // installed after mount only has to explain any listener that shows up from here on, with
    // nothing from initial load to account for.
    await page.setContent(`
      <div style="width: 343px">
        <pds-table component-id="unmount-during-sync">
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    const leakedResizeListeners = await page.evaluate(async () => {
      let active = 0;
      const originalAdd = window.addEventListener.bind(window);
      const originalRemove = window.removeEventListener.bind(window);
      window.addEventListener = ((type: string, ...rest: unknown[]) => {
        if (type === 'resize') active++;
        return (originalAdd as any)(type, ...rest);
      }) as typeof window.addEventListener;
      window.removeEventListener = ((type: string, ...rest: unknown[]) => {
        if (type === 'resize') active--;
        return (originalRemove as any)(type, ...rest);
      }) as typeof window.removeEventListener;

      const table = document.querySelector('pds-table');
      // Turning both on starts the fixed-layout and responsive-scroll setup (deferred to
      // componentDidRender), then removing the table before that render flushes is what the fix
      // has to see coming: without it, the deferred sync still runs, re-adding the listener this
      // same disconnect already should have ruled out.
      table.setAttribute('table-layout', 'fixed');
      table.setAttribute('responsive', '');
      table.remove();

      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

      window.addEventListener = originalAdd;
      window.removeEventListener = originalRemove;
      return active;
    });

    expect(leakedResizeListeners).toBe(0);
  });

  it('grows the auto column back once resizing gives it room again', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div id="resizable" style="width: 343px">
        <pds-table component-id="grows-back" table-layout="fixed" responsive>
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell width="134px">Added</pds-table-head-cell>
            <pds-table-head-cell width="216px">Email marketing</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell>Mar 4, 2024</pds-table-cell>
              <pds-table-cell>Unsubscribed manually</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();
    expect(await headWidths(page)).toEqual([148, 134, 216, 120]);

    await page.evaluate(() => {
      document.getElementById('resizable').style.width = '700px';
    });
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([148, 134, 216, 202]);
  });

  // The floor can widen the table past its container on its own, with no scroll or
  // container-resize event of its own -- the shadow that signals more columns exist has to
  // notice this the same way it notices any other new overflow. Triggered here by adding a
  // head cell (a DOM mutation), not by resizing the container: resizing the container would
  // also fire its own ResizeObserver and mask the gap this is testing for.
  it('shows the end scroll shadow once the floor alone creates overflow', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 343px">
        <pds-table component-id="floor-overflow-shadow" table-layout="fixed" responsive>
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();
    // 343 - 148 = 195px for the one auto column -- fits, no floor, nothing to scroll.
    expect(await headWidths(page)).toEqual([148, 195]);

    const rightShadowOpacity = () =>
      page.evaluate(() =>
        getComputedStyle(document.querySelector('pds-table').shadowRoot.querySelector('.scroll-shadow-right')).opacity,
      );
    expect(await rightShadowOpacity()).toBe('0');

    await page.evaluate(() => {
      const head = document.querySelector('pds-table-head');
      const cell = document.createElement('pds-table-head-cell');
      cell.setAttribute('width', '134px');
      cell.textContent = 'Added';
      head.appendChild(cell);
    });
    await page.waitForChanges();

    // 343 - 148 - 134 = 61px left for the auto column, below the floor -- the floor takes over,
    // widening the table past its unchanged 343px container (148 + 134 + 120 = 402px) with no
    // scroll or resize of the container itself.
    expect(await headWidths(page)).toEqual([148, 120, 134]);
    expect(await rightShadowOpacity()).toBe('1');
  });

  it('never floors an auto column without responsive, since the table itself would be what grows', async () => {
    const page = await newE2EPage();
    // Without responsive there's no container the floor's own growth leaves unaffected to
    // measure against -- applying it here would have the table measure its own effect on itself.
    await page.setContent(`
      <div style="width: 343px">
        <pds-table component-id="no-responsive-floor" table-layout="fixed">
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell width="134px">Added</pds-table-head-cell>
            <pds-table-head-cell width="216px">Email marketing</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell>Mar 4, 2024</pds-table-cell>
              <pds-table-cell>Unsubscribed manually</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    const nameFloorVar = await page.evaluate(() =>
      (document.querySelectorAll('pds-table-head-cell')[3] as HTMLElement).style.getPropertyValue(
        '--pds-table-head-cell-auto-floor-width',
      ),
    );
    expect(nameFloorVar).toBe('');
  });

  it('re-floors an auto column once a new column is added, and once an existing one changes width', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 343px">
        <pds-table component-id="mutation-floor" table-layout="fixed" responsive>
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();
    // 343 - 148 = 195px for the one auto column -- plenty of room, no floor yet.
    expect(await headWidths(page)).toEqual([148, 195]);

    await page.evaluate(() => {
      const head = document.querySelector('pds-table-head');
      const cell = document.createElement('pds-table-head-cell');
      cell.setAttribute('width', '134px');
      cell.textContent = 'Added';
      head.appendChild(cell);
    });
    await page.waitForChanges();
    // 343 - 148 - 134 = 61px left for the auto column, now below the floor.
    expect(await headWidths(page)).toEqual([148, 120, 134]);

    await page.evaluate(() => {
      document.querySelectorAll('pds-table-head-cell')[0].setAttribute('width', '80px');
    });
    await page.waitForChanges();
    // 343 - 80 - 134 = 129px, above the floor again.
    expect(await headWidths(page)).toEqual([80, 129, 134]);
  });

  it('keeps the floor working after the table is removed and reconnected to the DOM', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 343px">
        <pds-table component-id="reconnect-floor" table-layout="fixed" responsive>
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell width="134px">Added</pds-table-head-cell>
            <pds-table-head-cell width="216px">Email marketing</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell>Mar 4, 2024</pds-table-cell>
              <pds-table-cell>Unsubscribed manually</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();
    expect(await headWidths(page)).toEqual([148, 134, 216, 120]);

    await page.evaluate(() => {
      const table = document.querySelector('pds-table');
      const parent = table.parentElement;
      parent.removeChild(table);
      parent.appendChild(table);
    });
    await page.waitForChanges();

    // If reconnecting hadn't re-attached the resize observer, this would leave the floor frozen
    // at its stale 120px instead of growing back to its fair share.
    await page.evaluate(() => {
      (document.querySelector('div') as HTMLElement).style.width = '700px';
    });
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([148, 134, 216, 202]);
  });

  it('still applies a pending layout change after the table is moved in the same turn', async () => {
    const page = await newE2EPage();
    // Starts as a plain auto-layout table (no pending sync, nothing to lose by moving it) so the
    // only thing under test is the responsive+fixed change made right before the synchronous
    // move, not the plain reconnect case the previous test already covers.
    await page.setContent(`
      <div style="width: 343px">
        <pds-table component-id="moved-during-pending-sync">
          <pds-table-head>
            <pds-table-head-cell width="148px">Lifetime value</pds-table-head-cell>
            <pds-table-head-cell width="134px">Added</pds-table-head-cell>
            <pds-table-head-cell width="216px">Email marketing</pds-table-head-cell>
            <pds-table-head-cell>Name</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>$12,480.00</pds-table-cell>
              <pds-table-cell>Mar 4, 2024</pds-table-cell>
              <pds-table-cell>Unsubscribed manually</pds-table-cell>
              <pds-table-cell truncate>Alexandra Christina Rodriguez-Fitzgerald</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    await page.evaluate(() => {
      const table = document.querySelector('pds-table');
      // Turning both on queues the pending sync (deferred to componentDidRender); moving the
      // table in the same turn, before that render flushes, is the race the fix has to survive.
      table.setAttribute('table-layout', 'fixed');
      table.setAttribute('responsive', '');
      const parent = table.parentElement;
      parent.removeChild(table);
      parent.appendChild(table);
    });
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([148, 134, 216, 120]);
  });

  it('updates the select-all column too when table-layout switches at runtime', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-table component-id="selectable-layout-switch" selectable>
        <pds-table-head>
          <pds-table-head-cell>Name</pds-table-head-cell>
        </pds-table-head>
        <pds-table-body>
          <pds-table-row>
            <pds-table-cell>Zed</pds-table-cell>
          </pds-table-row>
        </pds-table-body>
      </pds-table>
    `);
    await page.waitForChanges();

    // The checkbox's own natural size already happens to match the fixed-layout width token, so
    // width alone can't tell the two layouts apart here -- the `has-width` class can.
    const selectAllHasWidthClass = () =>
      page.evaluate(() =>
        document
          .querySelector('pds-table-head')
          .shadowRoot.querySelector('pds-table-head-cell')
          .classList.contains('has-width'),
      );

    expect(await selectAllHasWidthClass()).toBe(false);

    await page.evaluate(() => document.querySelector('pds-table').setAttribute('table-layout', 'fixed'));
    await page.waitForChanges();

    expect(await selectAllHasWidthClass()).toBe(true);

    await page.evaluate(() => document.querySelector('pds-table').setAttribute('table-layout', 'auto'));
    await page.waitForChanges();

    expect(await selectAllHasWidthClass()).toBe(false);
  });

  it('gives fixed-layout columns their widths in a right-to-left table', async () => {
    const page = await newE2EPage();
    await page.setContent(`<div dir="rtl">${table('table-layout="fixed"', [[LONG, 'Active', 'Short']])}</div>`);
    await page.waitForChanges();

    expect(await headWidths(page)).toEqual([100, 150, 350]);
    // The first column starts at the inline-start (right) edge.
    const [first, last] = await page.$$eval('pds-table-head-cell', (cells) =>
      [cells[0], cells[cells.length - 1]].map((cell) => cell.getBoundingClientRect().left),
    );
    expect(first).toBeGreaterThan(last);
  });

  it('treats the width as a minimum in the default auto layout', async () => {
    const page = await newE2EPage();
    await page.setContent(table('', [['Zed', 'Active', 'Short']]));
    await page.waitForChanges();

    const [name, status] = await headWidths(page);
    expect(name).toBeGreaterThanOrEqual(100);
    expect(status).toBeGreaterThanOrEqual(150);
  });

  it('gives the select-all column of a selectable fixed-layout table a width', async () => {
    const page = await newE2EPage();
    await page.setContent(table('table-layout="fixed" selectable', [['Zed', 'Active', 'Short']]));
    await page.waitForChanges();

    const checkboxWidth = await page.evaluate(() =>
      Math.round(
        document
          .querySelector('pds-table-head')
          .shadowRoot.querySelector('pds-table-head-cell')
          .getBoundingClientRect().width,
      ),
    );
    expect(checkboxWidth).toBe(48);
    expect(await headWidths(page)).toEqual([100, 150, 302]);
  });

  it('truncates a cell to its fixed-layout column', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="width: 600px">
        <pds-table component-id="truncate" table-layout="fixed">
          <pds-table-head>
            <pds-table-head-cell width="200px">Name</pds-table-head-cell>
            <pds-table-head-cell>Notes</pds-table-head-cell>
          </pds-table-head>
          <pds-table-body>
            <pds-table-row>
              <pds-table-cell>Jane Doe</pds-table-cell>
              <pds-table-cell truncate>${LONG} ${LONG}</pds-table-cell>
            </pds-table-row>
          </pds-table-body>
        </pds-table>
      </div>
    `);
    await page.waitForChanges();

    const cell = await page.evaluate(() => {
      const el = document.querySelectorAll('pds-table-cell')[1] as HTMLElement;
      return {
        width: Math.round(el.getBoundingClientRect().width),
        overflowing: el.scrollWidth > el.clientWidth,
      };
    });
    expect(cell.width).toBe(400);
    expect(cell.overflowing).toBe(true);
  });
});

describe('pds-table runtime prop changes', () => {
  const peopleTable = (attrs: string) => `
    <div style="width: 200px">
      <pds-table component-id="runtime" ${attrs}>
        <pds-table-head>
          <pds-table-head-cell>Name</pds-table-head-cell>
          <pds-table-head-cell>Email</pds-table-head-cell>
        </pds-table-head>
        <pds-table-body>
          <pds-table-row>
            <pds-table-cell>Jane Doe</pds-table-cell>
            <pds-table-cell>jane@example.com</pds-table-cell>
          </pds-table-row>
          <pds-table-row>
            <pds-table-cell>John Roe</pds-table-cell>
            <pds-table-cell>john@example.com</pds-table-cell>
          </pds-table-row>
        </pds-table-body>
      </pds-table>
    </div>
  `;

  const load = async (attrs: string) => {
    const page = await newE2EPage();
    await page.setContent(peopleTable(attrs));
    await page.waitForChanges();

    const table = await page.find('pds-table');
    const toggle = async (name: string, on: boolean) => {
      table.toggleAttribute(name, on);
      await page.waitForChanges();
    };

    return { page, toggle };
  };

  const selectionCells = (page) =>
    page.evaluate(() => ({
      selectAll: document.querySelector('pds-table-head').shadowRoot.querySelectorAll('pds-table-head-cell').length,
      selectAllCheckbox: document.querySelector('pds-table-head').shadowRoot.querySelectorAll('pds-checkbox').length,
      rowCheckboxes: Array.from(document.querySelectorAll('pds-table-row')).map(
        (row) => row.shadowRoot.querySelectorAll('pds-table-cell pds-checkbox').length,
      ),
    }));

  it('pads every cell for compact once it turns on after the cells have rendered, and back once it turns off', async () => {
    const { page, toggle } = await load('selectable');

    // Every head and body cell, including the select-all and row-checkbox cells that sit in
    // pds-table-head's and pds-table-row's own shadow roots.
    const cellStates = () =>
      page.evaluate(() => {
        const head = document.querySelector('pds-table-head');
        const rows = Array.from(document.querySelectorAll('pds-table-row'));
        const cells = [
          ...Array.from(document.querySelectorAll('pds-table-head-cell, pds-table-cell')),
          head.shadowRoot.querySelector('pds-table-head-cell'),
          ...rows.map((row) => row.shadowRoot.querySelector('pds-table-cell')),
        ];
        return cells.map((cell) => ({
          hydrated: cell.classList.contains('hydrated'),
          compact: cell.classList.contains('is-compact'),
          paddingTop: getComputedStyle(cell).paddingTop,
        }));
      });

    const roomy = { hydrated: true, compact: false, paddingTop: '16px' };
    const compact = { hydrated: true, compact: true, paddingTop: '4px' };

    expect(await cellStates()).toEqual(Array(9).fill(roomy));

    await toggle('compact', true);
    expect(await cellStates()).toEqual(Array(9).fill(compact));

    await toggle('compact', false);
    expect(await cellStates()).toEqual(Array(9).fill(roomy));
  });

  it('adds and removes the selection column when selectable changes at runtime', async () => {
    const { page, toggle } = await load('');

    expect(await selectionCells(page)).toEqual({ selectAll: 0, selectAllCheckbox: 0, rowCheckboxes: [0, 0] });

    await toggle('selectable', true);
    expect(await selectionCells(page)).toEqual({ selectAll: 1, selectAllCheckbox: 1, rowCheckboxes: [1, 1] });
    expect(formatViolations(await runAxe(page))).toBe('');

    await toggle('selectable', false);
    expect(await selectionCells(page)).toEqual({ selectAll: 0, selectAllCheckbox: 0, rowCheckboxes: [0, 0] });
  });

  it('hides and restores the select-all checkbox when disable-select-all changes at runtime', async () => {
    const { page, toggle } = await load('selectable');

    expect(await selectionCells(page)).toEqual({ selectAll: 1, selectAllCheckbox: 1, rowCheckboxes: [1, 1] });

    await toggle('disable-select-all', true);
    expect(await selectionCells(page)).toEqual({ selectAll: 1, selectAllCheckbox: 0, rowCheckboxes: [1, 1] });

    await toggle('disable-select-all', false);
    expect(await selectionCells(page)).toEqual({ selectAll: 1, selectAllCheckbox: 1, rowCheckboxes: [1, 1] });
  });

  it('pins and unpins the first column when fixed-column changes at runtime', async () => {
    const { page, toggle } = await load('');

    const firstColumn = () =>
      page.evaluate(() =>
        [
          document.querySelector('pds-table-head-cell'),
          ...Array.from(document.querySelectorAll('pds-table-row')).map((row) => row.querySelector('pds-table-cell')),
        ].map((cell) => ({ fixed: cell.classList.contains('is-fixed'), position: getComputedStyle(cell).position })),
      );

    const scrolling = { fixed: false, position: 'static' };
    const scrollingHead = { ...scrolling, position: 'relative' };
    const pinned = { fixed: true, position: 'sticky' };

    expect(await firstColumn()).toEqual([scrollingHead, scrolling, scrolling]);

    await toggle('fixed-column', true);
    expect(await firstColumn()).toEqual([pinned, pinned, pinned]);

    await toggle('fixed-column', false);
    expect(await firstColumn()).toEqual([scrollingHead, scrolling, scrolling]);
  });

  it('shows a fixed-column scroll shadow once fixed-column turns on in a responsive table at runtime', async () => {
    const { page, toggle } = await load('responsive');

    await toggle('fixed-column', true);

    await page.evaluate(async () => {
      const container = document.querySelector('pds-table').shadowRoot.querySelector('.pds-table-responsive-container');
      container.scrollLeft = 20;
      container.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(
      await page.evaluate(() => [
        document.querySelector('pds-table-head-cell').classList.contains('has-scrolled'),
        document.querySelector('pds-table-cell').classList.contains('has-scrolled'),
      ]),
    ).toEqual([true, true]);
  });

  describe('select-all checkbox state', () => {
    const selectRow = (page, index: number) =>
      page.evaluate((i) => {
        const checkbox = document.querySelectorAll('pds-table-row')[i].shadowRoot.querySelector('pds-checkbox');
        checkbox.dispatchEvent(new CustomEvent('pdsCheckboxChange', { detail: { checked: true, value: '' }, bubbles: true, composed: true }));
      }, index);

    const header = (page) =>
      page.evaluate(() => {
        const input = document.querySelector('pds-table-head').shadowRoot.querySelector('pds-checkbox').shadowRoot.querySelector('input');
        return { checked: input.checked, indeterminate: input.indeterminate };
      });

    it('restores it from the rows once the checkbox comes back at runtime', async () => {
      const { page, toggle } = await load('selectable');

      await selectRow(page, 0);
      await page.waitForChanges();
      expect(await header(page)).toEqual({ checked: false, indeterminate: true });

      await toggle('disable-select-all', true);
      await toggle('disable-select-all', false);
      expect(await header(page)).toEqual({ checked: false, indeterminate: true });

      await selectRow(page, 1);
      await page.waitForChanges();
      expect(await header(page)).toEqual({ checked: true, indeterminate: false });

      await toggle('selectable', false);
      await toggle('selectable', true);
      expect(await header(page)).toEqual({ checked: true, indeterminate: false });
    });

    it('keeps a state set on the checkbox from outside when a runtime change re-renders the head', async () => {
      const { page, toggle } = await load('selectable');

      await page.evaluate(() => {
        document.querySelector('pds-table-head').shadowRoot.querySelector('pds-checkbox').indeterminate = true;
      });
      await page.waitForChanges();

      await toggle('compact', true);
      expect(await header(page)).toEqual({ checked: false, indeterminate: true });
    });
  });

  it('leaves the select-all cell it removes when selectable turns off no longer following the scroll', async () => {
    const { page, toggle } = await load('responsive fixed-column selectable');
    await page.evaluate(() => {
      (window as any).removedCell = document.querySelector('pds-table-head').shadowRoot.querySelector('pds-table-head-cell');
    });

    await toggle('selectable', false);

    await page.evaluate(async () => {
      const container = document.querySelector('pds-table').shadowRoot.querySelector('.pds-table-responsive-container');
      container.scrollLeft = 20;
      container.dispatchEvent(new Event('scroll'));
      await new Promise((resolve) => setTimeout(resolve, 50));
    });

    expect(
      await page.evaluate(() => ({
        liveCellScrolled: document.querySelector('pds-table-head-cell').classList.contains('has-scrolled'),
        removedCellConnected: (window as any).removedCell.isConnected,
        removedCellScrolled: (window as any).removedCell.classList.contains('has-scrolled'),
      })),
    ).toEqual({ liveCellScrolled: true, removedCellConnected: false, removedCellScrolled: false });
  });

  it('lets go of the scroll listener of every cell it removes when selectable turns off', async () => {
    const { page, toggle } = await load('responsive fixed-column selectable');
    await page.evaluate(() => {
      const container = document.querySelector('pds-table').shadowRoot.querySelector('.pds-table-responsive-container');
      const calls = { added: 0, removed: 0 };
      (window as any).scrollListenerCalls = calls;
      const { addEventListener, removeEventListener } = container;
      container.addEventListener = function (type, ...rest) {
        if (type === 'scroll') calls.added++;
        return addEventListener.call(this, type, ...rest);
      };
      container.removeEventListener = function (type, ...rest) {
        if (type === 'scroll') calls.removed++;
        return removeEventListener.call(this, type, ...rest);
      };
    });

    await toggle('selectable', false);

    // A cell still in the table removes its listener and adds it back, so only the removed cells --
    // the select-all cell and both rows' checkbox cells -- leave the count changed.
    const { added, removed } = await page.evaluate(() => (window as any).scrollListenerCalls);
    expect(removed - added).toBe(3);
  });

  it('sets up its responsive scrolling once when a prop it watches changes before it has loaded', async () => {
    const page = await newE2EPage();
    await page.setContent('<div id="host"></div>');

    await page.evaluate((markup) => {
      const host = document.getElementById('host');
      host.innerHTML = markup;
      const table = host.querySelector('pds-table');
      const handlers = new Set();
      (window as any).tableScrollHandlers = handlers;

      // Fires once the table's first render has filled its shadow root, while it still waits on the
      // head, rows and cells to load.
      const observer = new MutationObserver(() => {
        observer.disconnect();
        const container = table.shadowRoot.querySelector('.pds-table-responsive-container');
        const { addEventListener, removeEventListener } = container;
        container.addEventListener = function (type, handler, ...rest) {
          if (type === 'scroll') handlers.add(handler);
          return addEventListener.call(this, type, handler, ...rest);
        };
        container.removeEventListener = function (type, handler, ...rest) {
          if (type === 'scroll') handlers.delete(handler);
          return removeEventListener.call(this, type, handler, ...rest);
        };
        table.compact = true;
      });
      observer.observe(table.shadowRoot, { childList: true });
    }, peopleTable('responsive'));

    await page.waitForChanges();
    await page.waitForFunction(() => document.querySelector('pds-table').classList.contains('hydrated'));

    expect(await page.evaluate(() => (window as any).tableScrollHandlers.size)).toBe(1);
  });

  it('sets up no listeners while it is detached when a prop it watches changes', async () => {
    const { page } = await load('responsive');

    const resizeListenersAdded = await page.evaluate(async () => {
      const table = document.querySelector('pds-table');
      let added = 0;
      const { addEventListener } = window;
      window.addEventListener = function (type, ...rest) {
        if (type === 'resize') added++;
        return addEventListener.call(this, type, ...rest);
      };

      table.remove();
      table.compact = true;
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 100)));
      return added;
    });

    expect(resizeListenersAdded).toBe(0);
  });

  it('adds and removes row dividers when row-dividers changes at runtime', async () => {
    const { page, toggle } = await load('');

    const dividers = () =>
      page.evaluate(() =>
        Array.from(document.querySelectorAll('pds-table-row')).map((row) => ({
          divider: row.classList.contains('has-divider'),
          last: row.classList.contains('is-last-row'),
        })),
      );

    const none = { divider: false, last: false };
    expect(await dividers()).toEqual([none, none]);

    await toggle('row-dividers', true);
    expect(await dividers()).toEqual([
      { divider: true, last: false },
      { divider: true, last: true },
    ]);

    await toggle('row-dividers', false);
    expect(await dividers()).toEqual([none, none]);
  });
});

describe('pds-table accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-table component-id="people">
        <pds-table-head>
          <pds-table-head-cell>Name</pds-table-head-cell>
          <pds-table-head-cell>Email</pds-table-head-cell>
        </pds-table-head>
        <pds-table-body>
          <pds-table-row>
            <pds-table-cell>Jane Doe</pds-table-cell>
            <pds-table-cell>jane@example.com</pds-table-cell>
          </pds-table-row>
        </pds-table-body>
      </pds-table>
    `);
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  describe('selection checkbox names', () => {
    const selectableTable = (headAttributes: string, rowAttributes: [string, string]) => `
      <pds-table selectable component-id="people" aria-label="People">
        <pds-table-head ${headAttributes}>
          <pds-table-head-cell>Name</pds-table-head-cell>
          <pds-table-head-cell>Email</pds-table-head-cell>
        </pds-table-head>
        <pds-table-body>
          <pds-table-row ${rowAttributes[0]}>
            <pds-table-cell>Jane Doe</pds-table-cell>
            <pds-table-cell>jane@example.com</pds-table-cell>
          </pds-table-row>
          <pds-table-row ${rowAttributes[1]}>
            <pds-table-cell>John Roe</pds-table-cell>
            <pds-table-cell>john@example.com</pds-table-cell>
          </pds-table-row>
        </pds-table-body>
      </pds-table>
    `;

    const checkboxNames = async (page) => {
      const tree = await page.accessibility.snapshot();
      const find = (node) => [node.role === 'checkbox' ? node.name : null, ...(node.children ?? []).flatMap(find)].filter(Boolean);
      return find(tree);
    };

    it('names the select-all and row checkboxes "Select All Rows" and "Select Row" by default', async () => {
      const page = await newE2EPage();
      await page.setContent(selectableTable('', ['', '']));

      expect(await checkboxNames(page)).toEqual(['Select All Rows', 'Select Row', 'Select Row']);
      expect(formatViolations(await runAxe(page))).toBe('');
    });

    it('names them from select-all-label and each row\'s select-label', async () => {
      const page = await newE2EPage();
      await page.setContent(
        selectableTable('select-all-label="Seleccionar todas las filas"', [
          'select-label="Seleccionar Jane Doe"',
          'select-label="Seleccionar John Roe"',
        ]),
      );

      expect(await checkboxNames(page)).toEqual(['Seleccionar todas las filas', 'Seleccionar Jane Doe', 'Seleccionar John Roe']);
      expect(formatViolations(await runAxe(page))).toBe('');
    });
  });
});

describe('pds-table fixed column stacking', () => {
  const LONG_EMAIL = 'someone.with.a.long.address@example.com';

  const fixedColumnTable = ({ head = 'Name', body = 'Row 1', truncate = false, fixed = true } = {}) => `
    <div style="width: 360px;">
      <pds-table responsive ${fixed ? 'fixed-column' : ''} component-id="people">
        <pds-table-head>
          <pds-table-head-cell>${head}</pds-table-head-cell>
          <pds-table-head-cell>Email</pds-table-head-cell>
        </pds-table-head>
        <pds-table-body>
          ${[body, 'Row 2', 'Row 3', 'Row 4', 'Row 5', 'Row 6'].map((first, row) => `
            <pds-table-row>
              <pds-table-cell ${truncate && row === 0 ? 'truncate' : ''}>${first}</pds-table-cell>
              <pds-table-cell>${LONG_EMAIL}</pds-table-cell>
            </pds-table-row>
          `).join('')}
        </pds-table-body>
      </pds-table>
    </div>
  `;

  const OPTIONS = ['Marketing', 'Sales', 'Support', 'Engineering', 'VIP', 'Archived']
    .map((label, index) => `<option value="${index + 1}">${label}</option>`)
    .join('');

  const panels = [
    {
      host: 'pds-multiselect',
      markup: `<pds-multiselect component-id="tags" label="Tags" hide-label>${OPTIONS}</pds-multiselect>`,
      trigger: 'pds-multiselect >>> .pds-multiselect__trigger',
      panel: '.pds-multiselect__panel',
    },
    {
      host: 'pds-dropdown-menu',
      markup: `
        <pds-dropdown-menu component-id="actions">
          <pds-button slot="trigger" size="small" variant="secondary">Actions</pds-button>
          <pds-text slot="header" size="sm">Row actions</pds-text>
          <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
          <pds-dropdown-menu-item>Duplicate</pds-dropdown-menu-item>
          <pds-dropdown-menu-separator></pds-dropdown-menu-separator>
          <pds-dropdown-menu-item>Delete</pds-dropdown-menu-item>
        </pds-dropdown-menu>
      `,
      trigger: 'pds-dropdown-menu pds-button',
      panel: '.pds-dropdown-menu--panel',
    },
    {
      host: 'pds-combobox',
      markup: `<pds-combobox component-id="team" label="Team" hide-label>${OPTIONS}</pds-combobox>`,
      trigger: 'pds-combobox >>> .pds-combobox__input',
      panel: '.pds-combobox__listbox',
    },
  ];

  const panelIsOpen = ([hostSelector, panelSelector]: string[]) => {
    const hostEl = document.querySelector(hostSelector);
    const box = hostEl?.shadowRoot?.querySelector(panelSelector)?.getBoundingClientRect();
    return !!box && box.height > 0 && box.top >= hostEl.getBoundingClientRect().bottom - 1;
  };

  const waitForPanel = (page: E2EPage, { host, panel }: (typeof panels)[number]) =>
    page.waitForFunction(panelIsOpen, {}, [host, panel]);

  const openPanel = async (page: E2EPage, floating: (typeof panels)[number]) => {
    await (await page.find(floating.trigger)).click();
    await waitForPanel(page, floating);
  };

  const scrollTable = async (page: E2EPage) => {
    await page.$eval('pds-table', (table) => {
      (table.shadowRoot.querySelector('.pds-table-responsive-container') as HTMLElement).scrollLeft = 120;
    });
    await page.waitForFunction(() => {
      const fixedCells = [...document.querySelectorAll('.is-fixed')];
      return fixedCells.length === document.querySelectorAll('pds-table-head, pds-table-row').length
        && fixedCells.every((cell) => cell.classList.contains('has-scrolled'));
    }, { timeout: 5000 });
  };

  // What paints at the middle of each part of the panel that lies over another fixed cell. A hit in
  // the panel retargets to its component's host, or to a slotted item of it.
  const whatPaintsOverOtherFixedCells = (page: E2EPage, { host, panel }: (typeof panels)[number]) =>
    page.evaluate(([hostSelector, panelSelector]) => {
      const hostEl = document.querySelector(hostSelector);
      const panelBox = hostEl.shadowRoot.querySelector(panelSelector).getBoundingClientRect();
      const otherFixedCells = [...document.querySelectorAll('pds-table-head-cell.is-fixed, pds-table-cell.is-fixed')]
        .filter((cell) => !cell.contains(hostEl));

      return otherFixedCells.flatMap((cell) => {
        const box = cell.getBoundingClientRect();
        const left = Math.max(box.left, panelBox.left);
        const right = Math.min(box.right, panelBox.right);
        const top = Math.max(box.top, panelBox.top);
        const bottom = Math.min(box.bottom, panelBox.bottom);
        if (right - left < 2 || bottom - top < 2) return [];

        const hit = document.elementFromPoint((left + right) / 2, (top + bottom) / 2);
        return [hostEl.contains(hit) ? 'panel' : hit?.localName ?? 'nothing'];
      });
    }, [host, panel]);

  const expectPanelOverOtherFixedCells = async (page: E2EPage, floating: (typeof panels)[number]) => {
    const painted = await whatPaintsOverOtherFixedCells(page, floating);
    expect(painted.length).toBeGreaterThan(1);
    expect([...new Set(painted)]).toEqual(['panel']);
  };

  // A host-mounted combobox list is absolutely positioned, so a truncated cell's overflow clips it.
  const escapesTruncation = panels.filter(({ host }) => host !== 'pds-combobox');

  const menu = panels.find(({ host }) => host === 'pds-dropdown-menu');

  const clickInOpenMenu = (selector: string) => async (page: E2EPage) => {
    await openPanel(page, menu);
    await (await page.find(selector)).click();
  };

  const menuLeftOpenWithoutFocus = [
    {
      how: 'a script clicks its trigger',
      open: async (page: E2EPage) => {
        await page.$eval(menu.trigger, (trigger: HTMLElement) => trigger.click());
        await waitForPanel(page, menu);
      },
    },
    { how: 'its header is clicked', open: clickInOpenMenu('pds-dropdown-menu [slot="header"]') },
    { how: 'a separator in it is clicked', open: clickInOpenMenu('pds-dropdown-menu-separator') },
  ];

  describe.each([
    { where: 'fixed body cell', cell: (markup: string) => ({ body: markup }), floating: panels },
    { where: 'truncated fixed body cell', cell: (markup: string) => ({ body: markup, truncate: true }), floating: escapesTruncation },
    { where: 'truncated fixed body cell of a scrolled table', cell: (markup: string) => ({ body: markup, truncate: true }), floating: escapesTruncation, scrolled: true },
    { where: 'fixed head cell', cell: (markup: string) => ({ head: markup }), floating: panels },
  ])('with a floating panel in the $where', ({ cell, floating, scrolled }) => {
    const loadTable = async (markup: string) => {
      const page = await newE2EPage();
      await page.setContent(fixedColumnTable(cell(markup)));
      await page.waitForChanges();
      if (scrolled) await scrollTable(page);
      return page;
    };

    it.each(floating)('draws an open $host over the fixed cells of the rows below', async (panel) => {
      const page = await loadTable(panel.markup);

      await openPanel(page, panel);

      await expectPanelOverOtherFixedCells(page, panel);
    });

    it.each(menuLeftOpenWithoutFocus)('draws a dropdown menu over the fixed cells of the rows below after $how', async ({ open }) => {
      const page = await loadTable(menu.markup);

      await open(page);
      await page.waitForChanges();

      expect(await page.evaluate(panelIsOpen, [menu.host, menu.panel])).toBe(true);
      expect(await page.$eval('pds-dropdown-menu', (dropdown) => dropdown.closest('.is-fixed').matches(':focus-within'))).toBe(false);
      await expectPanelOverOtherFixedCells(page, menu);
    });
  });

  it('keeps a dropdown menu in a truncated fixed body cell over the fixed cells below when the table scrolls while it is open', async () => {
    const page = await newE2EPage();
    await page.setContent(fixedColumnTable({ body: menu.markup, truncate: true }));
    await page.waitForChanges();

    await openPanel(page, menu);
    await scrollTable(page);
    await page.waitForChanges();

    expect(await page.evaluate(panelIsOpen, [menu.host, menu.panel])).toBe(true);
    await expectPanelOverOtherFixedCells(page, menu);
  });

  const popupTrigger = (expanded = false) =>
    `<button type="button" aria-haspopup="menu" aria-expanded="${expanded}">Actions</button>`;

  const fixedCellIsRaised = (page: E2EPage, selector = 'pds-table-cell.is-fixed') =>
    page.$eval(selector, (element) => {
      const style = getComputedStyle(element.closest('.is-fixed'));
      return style.zIndex === style.getPropertyValue('--pine-z-index-alert').trim();
    });

  const setExpanded = (page: E2EPage, expanded: boolean, control = 'pds-table-cell.is-fixed button') =>
    page.$eval(control, (button, value) => button.setAttribute('aria-expanded', String(value)), expanded);

  it('raises a fixed cell whose control is already expanded when the table loads', async () => {
    const page = await newE2EPage();
    await page.setContent(fixedColumnTable({ body: popupTrigger(true) }));
    await page.waitForChanges();

    expect(await fixedCellIsRaised(page)).toBe(true);
  });

  it.each([
    { control: 'a disclosure without a popup', markup: '<button type="button" aria-expanded="true">Details</button>' },
    { control: 'a trigger whose popup is turned off', markup: '<button type="button" aria-haspopup="false" aria-expanded="true">Details</button>' },
  ])('leaves the fixed cell in place while $control is expanded', async ({ markup }) => {
    const page = await newE2EPage();
    await page.setContent(fixedColumnTable({ body: markup }));
    await page.waitForChanges();

    expect(await fixedCellIsRaised(page)).toBe(false);
  });

  it('lowers the fixed cell again when its expanded control collapses or is removed', async () => {
    const page = await newE2EPage();
    await page.setContent(fixedColumnTable({ body: popupTrigger() }));
    await page.waitForChanges();
    expect(await fixedCellIsRaised(page)).toBe(false);

    await setExpanded(page, true);
    await page.waitForChanges();
    expect(await fixedCellIsRaised(page)).toBe(true);

    await setExpanded(page, false);
    await page.waitForChanges();
    expect(await fixedCellIsRaised(page)).toBe(false);

    await setExpanded(page, true);
    await page.$eval('pds-table-cell.is-fixed button', (button) => button.remove());
    await page.waitForChanges();
    expect(await fixedCellIsRaised(page)).toBe(false);
  });

  it.each([
    {
      what: 'its row moves',
      table: { body: popupTrigger() },
      control: 'pds-table-cell.is-fixed button',
      move: (page: E2EPage) => page.$eval('pds-table-body', (body) => body.append(body.querySelector('pds-table-row'))),
    },
    {
      what: 'the table head is re-attached',
      table: { head: popupTrigger() },
      control: 'pds-table-head-cell.is-fixed button',
      move: (page: E2EPage) => page.$eval('pds-table-head', (head) => head.parentElement.prepend(head)),
    },
  ])('keeps watching the fixed cell after $what', async ({ table, control, move }) => {
    const page = await newE2EPage();
    await page.setContent(fixedColumnTable(table));
    await page.waitForChanges();

    await move(page);
    await page.waitForChanges();
    await setExpanded(page, true, control);
    await page.waitForChanges();

    expect(await fixedCellIsRaised(page, control)).toBe(true);
  });

  it('watches the first cell only while fixed-column is on', async () => {
    const page = await newE2EPage();
    await page.setContent(fixedColumnTable({ body: popupTrigger(true), fixed: false }));
    await page.waitForChanges();
    const isMarked = () => page.$eval('pds-table-cell', (cell) => cell.classList.contains('has-expanded-control'));
    const setFixedColumn = async (fixed: boolean) => {
      await page.$eval('pds-table', (table: HTMLPdsTableElement, value) => { table.fixedColumn = value; }, fixed);
      await page.waitForChanges();
    };
    expect(await isMarked()).toBe(false);

    await setFixedColumn(true);
    expect(await fixedCellIsRaised(page)).toBe(true);

    await setFixedColumn(false);
    expect(await isMarked()).toBe(false);
    await setExpanded(page, false, 'pds-table-cell button');
    await setExpanded(page, true, 'pds-table-cell button');
    await page.waitForChanges();
    expect(await isMarked()).toBe(false);
  });

  it('keeps every fixed cell over the column scrolled under it when nothing is open', async () => {
    const page = await newE2EPage();
    await page.setContent(fixedColumnTable());
    await page.waitForChanges();

    await scrollTable(page);

    const fixedCellsOnTop = await page.evaluate(() =>
      [...document.querySelectorAll('pds-table-head-cell.is-fixed, pds-table-cell.is-fixed')].map((cell) => {
        const box = cell.getBoundingClientRect();
        const x = box.right - 4;
        const y = box.top + box.height / 2;
        const scrolledUnder = cell.nextElementSibling.getBoundingClientRect().left < x;
        return scrolledUnder && document.elementFromPoint(x, y) === cell;
      }),
    );
    expect(fixedCellsOnTop.length).toBeGreaterThan(1);
    expect(fixedCellsOnTop).not.toContain(false);
  });

  const SHADOW_REACH = 7;

  // Screenshots of where the shadow of the fixed cell holding `selector` falls: beside it and on the fixed cell below.
  const shadowShots = async (page: E2EPage, selector: string) => {
    const areas = await page.evaluate(async ({ selector, reach }) => {
      // Chrome on Linux redraws scrolled text with subpixel antialiasing a moment after a scroll, which would change the shots.
      for (const cell of document.querySelectorAll<HTMLElement>('pds-table-head-cell:not(.is-fixed), pds-table-cell:not(.is-fixed)')) {
        cell.style.color = 'transparent';
      }
      // A web font arriving late narrows the fixed column, which would move the shadow between shots.
      await document.fonts.ready;
      const cells = [...document.querySelectorAll('pds-table-head-cell.is-fixed, pds-table-cell.is-fixed')];
      const index = cells.findIndex((cell) => cell.contains(document.querySelector(selector)));
      const cell = cells[index].getBoundingClientRect();
      const below = cells[index + 1].getBoundingClientRect();
      return {
        beside: { x: Math.ceil(cell.right), y: Math.round(cell.top), width: reach, height: Math.round(cell.height) },
        below: { x: Math.ceil(below.left), y: Math.round(below.top), width: Math.floor(below.right) - Math.ceil(below.left), height: reach },
      };
    }, { selector, reach: SHADOW_REACH });
    return (only: (keyof typeof areas)[] = ['beside', 'below']) =>
      Promise.all(only.map((area) => page.screenshot({ clip: areas[area], encoding: 'base64' })));
  };

  const BUTTON = '<pds-button size="small" variant="secondary">Edit</pds-button>';

  const focus = async (page: E2EPage, target: string) => {
    await page.$eval(target, (element: HTMLElement) => element.focus());
    await page.waitForChanges();
    return page.$eval(target, (element) => document.activeElement === element);
  };

  const expand = async (page: E2EPage, target: string) => {
    await setExpanded(page, true, target);
    await page.waitForChanges();
    return fixedCellIsRaised(page, target);
  };

  it.each([
    { when: 'a button in the fixed head cell takes focus', table: { head: BUTTON }, target: 'pds-table-head-cell pds-button', raise: focus },
    { when: 'a button in a fixed body cell takes focus', table: { body: BUTTON }, target: 'pds-table-row pds-button', raise: focus },
    { when: 'a popup trigger in the fixed head cell is expanded', table: { head: popupTrigger() }, target: 'pds-table-head-cell button', raise: expand },
    { when: 'a popup trigger in a fixed body cell is expanded', table: { body: popupTrigger() }, target: 'pds-table-row button', raise: expand },
  ])('keeps the scroll shadow off the fixed cell below when $when', async ({ table, target, raise }) => {
    const page = await newE2EPage();
    await page.setContent(fixedColumnTable(table));
    await page.waitForChanges();
    await scrollTable(page);

    const shots = await shadowShots(page, target);
    const before = await shots();

    expect(await raise(page, target)).toBe(true);
    expect(await shots()).toEqual(before);
  });

  it.each([
    { when: 'a link in it takes focus', body: `<a href="#">${LONG_EMAIL}</a>`, target: 'pds-table-cell[truncate] a', raise: focus },
    { when: 'a popup trigger in it is expanded', body: popupTrigger(), target: 'pds-table-cell[truncate] button', raise: expand },
  ])('raises a scrolled truncated fixed body cell when $when, with no shadow on the fixed cell below', async ({ body, target, raise }) => {
    const page = await newE2EPage();
    await page.setContent(fixedColumnTable({ body, truncate: true }));
    await page.waitForChanges();
    await scrollTable(page);

    const shots = await shadowShots(page, target);
    const before = await shots(['below']);

    expect(await raise(page, target)).toBe(true);
    expect(await fixedCellIsRaised(page, target)).toBe(true);
    expect(await shots(['below'])).toEqual(before);
  });

  it('keeps a scrolled truncated fixed body cell that takes focus itself in place, scroll shadow and all, until a popup trigger in it is expanded', async () => {
    const page = await newE2EPage();
    await page.setContent(fixedColumnTable({ body: `${popupTrigger()} ${LONG_EMAIL}`, truncate: true }));
    await page.waitForChanges();
    await scrollTable(page);

    const target = 'pds-table-cell[truncate]';
    await page.waitForSelector(`${target}[tabindex="0"]`);
    const shadow = () => page.$eval(target, (cell) => getComputedStyle(cell).boxShadow);
    const before = await shadow();
    expect(before).not.toBe('none');

    expect(await focus(page, target)).toBe(true);
    expect(await fixedCellIsRaised(page, target)).toBe(false);
    expect(await shadow()).toBe(before);

    expect(await expand(page, `${target} button`)).toBe(true);
    expect(await page.$eval(target, (cell) => document.activeElement === cell)).toBe(true);
  });
});
