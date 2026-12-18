import { newSpecPage } from '@stencil/core/testing';
import { PdsDatepicker } from '../pds-datepicker';
import { PdsInput } from '../../pds-input/pds-input';

const trigger = (root: HTMLElement) => root.shadowRoot?.querySelector('.pds-datepicker__trigger') as HTMLButtonElement;
/** The open calendar's root: it's portaled out of the datepicker, into a shadow root of its own. */
const cal = (page: { doc: Document }) =>
  page.doc.querySelector('.pds-datepicker-calendar-portal')?.shadowRoot as ShadowRoot | undefined;

describe('pds-datepicker', () => {
  it('passes its field props to the inner pds-input', async () => {
    const { root } = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" label="Due date" helper-message="Pick a day" value="2026-10-13" required></pds-datepicker>`,
    });

    const input = root?.shadowRoot?.querySelector('pds-input') as HTMLPdsInputElement;
    expect(input.componentId).toBe('due');
    expect(input.label).toBe('Due date');
    expect(input.helperMessage).toBe('Pick a day');
    expect(input.placeholder).toBe('YYYY-MM-DD');
    expect(input.value).toBe('2026-10-13');
    expect(input.required).toBe(true);
  });

  it('labels the trigger with the selected date', async () => {
    const { root } = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" locale="en-US" value="2026-10-13"></pds-datepicker>`,
    });

    const button = trigger(root as HTMLElement);
    expect(button.getAttribute('aria-label')).toBe('Choose date, Tuesday, October 13, 2026');
    expect(button.getAttribute('aria-haspopup')).toBe('dialog');
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('uses the trigger label alone when no date is selected', async () => {
    const { root } = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" trigger-label="Pick a due date"></pds-datepicker>`,
    });

    expect(trigger(root as HTMLElement).getAttribute('aria-label')).toBe('Pick a due date');
  });

  it.each(['disabled', 'readonly'])('disables the trigger when %s', async (attr) => {
    const { root } = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" ${attr}></pds-datepicker>`,
    });

    expect(trigger(root as HTMLElement).hasAttribute('disabled')).toBe(true);
  });

  it('renders the calendar for the selected month when opened', async () => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" locale="en-US" value="2026-10-13" min="2026-10-05"></pds-datepicker>`,
    });

    await (page.root as HTMLPdsDatepickerElement).open();
    await page.waitForChanges();

    const shadow = cal(page) as ShadowRoot;
    expect(shadow.querySelector('[role="dialog"]')).not.toBeNull();
    expect(shadow.querySelector('.pds-datepicker__heading')?.textContent).toBe('October 2026');
    expect(trigger(page.root as HTMLElement).getAttribute('aria-expanded')).toBe('true');
    // No aria-controls: the calendar is portaled to another root, where an id reference can't reach.
    expect(trigger(page.root as HTMLElement).hasAttribute('aria-controls')).toBe(false);
    expect(page.doc.querySelector('.pds-datepicker-calendar-portal')?.parentElement).toBe(page.doc.body);

    const selected = shadow.querySelector('[data-date="2026-10-13"]');
    expect(selected?.getAttribute('aria-selected')).toBe('true');
    expect(selected?.getAttribute('tabindex')).toBe('0');
    expect(selected?.getAttribute('aria-label')).toBe('Tuesday, October 13, 2026');

    expect(shadow.querySelector('[data-date="2026-10-04"]')?.getAttribute('aria-disabled')).toBe('true');
    expect(shadow.querySelectorAll('[data-date][tabindex="0"]')).toHaveLength(1);
    // The month before the minimum can't be shown.
    expect(shadow.querySelector('.pds-datepicker__nav')?.hasAttribute('disabled')).toBe(true);
  });

  it('starts the week on the first-day-of-week prop', async () => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" locale="en-US" first-day-of-week="1" value="2026-10-13"></pds-datepicker>`,
    });

    await (page.root as HTMLPdsDatepickerElement).open();
    await page.waitForChanges();

    const weekdays = Array.from(cal(page)?.querySelectorAll('.pds-datepicker__weekday .visually-hidden') ?? []);
    expect(weekdays.map((el) => el.textContent)).toEqual([
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ]);
  });

  it('names the month and days in the locale', async () => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" locale="fr" first-day-of-week="1" value="2026-10-13"></pds-datepicker>`,
    });

    await (page.root as HTMLPdsDatepickerElement).open();
    await page.waitForChanges();

    expect(cal(page)?.querySelector('.pds-datepicker__heading')?.textContent).toBe('octobre 2026');
  });

  it.each([
    ['fa', '۱', /۲۰۲۶/],
    ['th', '1', /2026/],
    ['ja-JP-u-ca-japanese', '1', /2026/],
  ])('lays out %s on the Gregorian calendar, in its own digits', async (locale, firstDay, year) => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" locale="${locale}" value="2026-10-13"></pds-datepicker>`,
    });

    await (page.root as HTMLPdsDatepickerElement).open();
    await page.waitForChanges();

    const shadow = cal(page) as ShadowRoot;
    // Some of these locales default to another calendar (Persian, Buddhist, Japanese era).
    expect(shadow.querySelector('[data-date="2026-10-01"]')?.textContent).toBe(firstDay);
    expect(shadow.querySelector('.pds-datepicker__heading')?.textContent).toMatch(year);
  });

  it('writes the day numbers in the locale digits', async () => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" locale="ar-EG" value="2026-10-13"></pds-datepicker>`,
    });

    await (page.root as HTMLPdsDatepickerElement).open();
    await page.waitForChanges();

    expect(cal(page)?.querySelector('[data-date="2026-10-13"]')?.textContent).toBe('١٣');
  });

  it('opens on today, clamped into range, when there is no value', async () => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" min="2999-01-10"></pds-datepicker>`,
    });

    await (page.root as HTMLPdsDatepickerElement).open();
    await page.waitForChanges();

    expect(cal(page)?.querySelector('[tabindex="0"]')?.getAttribute('data-date')).toBe('2999-01-10');
  });

  it('does not open when disabled', async () => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" disabled></pds-datepicker>`,
    });

    await (page.root as HTMLPdsDatepickerElement).open();
    await page.waitForChanges();

    expect(cal(page)?.querySelector('[role="dialog"]') ?? null).toBeNull();
  });

  it('closes the calendar', async () => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due"></pds-datepicker>`,
    });
    const root = page.root as HTMLPdsDatepickerElement;

    await root.open();
    await page.waitForChanges();
    await root.close();
    await page.waitForChanges();

    expect(cal(page)?.querySelector('[role="dialog"]') ?? null).toBeNull();
  });

  it('shows a programmatic value in the field without emitting a change', async () => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due"></pds-datepicker>`,
    });
    const changes = jest.fn();
    page.root?.addEventListener('pdsDatepickerChange', changes);

    (page.root as HTMLPdsDatepickerElement).value = '2026-12-25';
    await page.waitForChanges();

    expect((page.root?.shadowRoot?.querySelector('pds-input') as HTMLPdsInputElement).value).toBe('2026-12-25');
    expect(changes).not.toHaveBeenCalled();
  });

  describe('range mode', () => {
    const field = (root: HTMLElement) => root.shadowRoot?.querySelector('pds-input') as HTMLPdsInputElement;

    it('shows the range in the same field as a single date', async () => {
      const { root } = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="period" range label="Period" locale="en-US" value="2026-09-13/2026-10-13"></pds-datepicker>`,
      });

      expect(field(root as HTMLElement).value).toBe('2026-09-13 – 2026-10-13');
      expect(field(root as HTMLElement).label).toBe('Period');
      expect(field(root as HTMLElement).placeholder).toBe('YYYY-MM-DD – YYYY-MM-DD');
      expect(trigger(root as HTMLElement).getAttribute('aria-label')).toBe(
        'Choose date, Sunday, September 13, 2026 – Tuesday, October 13, 2026',
      );
    });

    it('shows a value that is not a range as it is', async () => {
      const { root } = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="period" range value="2026-10-13/2026-09-13"></pds-datepicker>`,
      });

      // As in single mode: the field shows it, and the form reports it invalid.
      expect(field(root as HTMLElement).value).toBe('2026-10-13/2026-09-13');
    });

    it('opens two months ending on the range end, with the range marked', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="period" range label="Period" locale="en-US" value="2026-09-13/2026-10-13"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const shadow = cal(page) as ShadowRoot;
      expect(shadow.querySelector('[role="dialog"]')?.getAttribute('aria-label')).toBe('Period');
      expect(Array.from(shadow.querySelectorAll('.pds-datepicker__heading')).map((h) => h.textContent)).toEqual([
        'September 2026',
        'October 2026',
      ]);
      expect(shadow.querySelectorAll('[role="grid"][aria-multiselectable="true"]')).toHaveLength(2);
      // Previous on the first month, next on the last.
      expect(shadow.querySelectorAll('.pds-datepicker__nav')).toHaveLength(2);
      expect(shadow.querySelector('.pds-datepicker__selection [aria-live]')?.textContent).toBe('2026-09-13 – 2026-10-13');

      const cell = (iso: string) => shadow.querySelector(`[data-date="${iso}"]`) as HTMLElement;
      expect(cell('2026-09-13').classList.contains('pds-datepicker__day--selected')).toBe(true);
      expect(cell('2026-09-20').classList.contains('pds-datepicker__day--in-range')).toBe(true);
      expect(cell('2026-09-20').classList.contains('pds-datepicker__day--row-start')).toBe(true);
      expect(cell('2026-09-26').classList.contains('pds-datepicker__day--row-end')).toBe(true);
      expect(cell('2026-10-13').getAttribute('aria-selected')).toBe('true');
      expect(cell('2026-10-14').getAttribute('aria-selected')).toBeNull();
      expect(cell('2026-10-13').getAttribute('tabindex')).toBe('0');
    });

    it('shows the start and end as buttons in the footer, neither marked once both are picked', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="period" range label="Period" locale="en-US" value="2026-09-13/2026-10-13"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const ends = Array.from((cal(page) as ShadowRoot).querySelectorAll('.pds-datepicker__range-toggle'));
      expect(ends.map((end) => [end.textContent, end.getAttribute('aria-label'), end.getAttribute('aria-pressed')])).toEqual([
        ['2026-09-13', 'Start date, 2026-09-13', 'false'],
        ['2026-10-13', 'End date, 2026-10-13', 'false'],
      ]);
      expect(ends.some((end) => end.classList.contains('pds-datepicker__range-toggle--empty'))).toBe(false);
    });

    it('marks the start of an empty range, showing each end by its label until it is picked', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="period" range label="Period" locale="en-US" start-date-label="Fecha de inicio" end-date-label="Fecha de fin"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const [start, end] = Array.from((cal(page) as ShadowRoot).querySelectorAll('.pds-datepicker__range-toggle'));
      expect([start.textContent, start.getAttribute('aria-label'), start.getAttribute('aria-pressed')]).toEqual([
        'Fecha de inicio',
        'Fecha de inicio',
        'true',
      ]);
      expect([end.textContent, end.getAttribute('aria-pressed'), end.hasAttribute('disabled')]).toEqual(['Fecha de fin', 'false', true]);
      expect([start, end].every((button) => button.classList.contains('pds-datepicker__range-toggle--empty'))).toBe(true);
    });

    it('lists the presets and Custom range, marking the one the range matches', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="period" range></pds-datepicker>`,
      });
      const root = page.root as HTMLPdsDatepickerElement;
      root.presets = [
        { key: 'launch', label: 'Launch week', start: '2026-03-02', end: '2026-03-08' },
        { key: 'old', label: 'Old', start: '2020-01-01', end: '2020-01-02' },
      ];
      root.value = '2026-03-02/2026-03-08';
      root.min = '2021-01-01';
      await page.waitForChanges();
      await root.open();
      await page.waitForChanges();

      const buttons = Array.from(cal(page)?.querySelectorAll('.pds-datepicker__preset') ?? []);
      expect(buttons.map((b) => b.textContent)).toEqual(['Launch week', 'Old', 'Custom range']);
      // One choice of range: a radio group, with the matching preset checked and the only Tab stop.
      expect(cal(page)?.querySelector('.pds-datepicker__presets')?.getAttribute('role')).toBe('radiogroup');
      expect(buttons.map((b) => b.getAttribute('role'))).toEqual(['radio', 'radio', 'radio']);
      expect(buttons.map((b) => b.getAttribute('aria-checked'))).toEqual(['true', 'false', 'false']);
      expect(buttons.map((b) => b.getAttribute('tabindex'))).toEqual(['0', '-1', '-1']);
      expect(buttons[1].hasAttribute('disabled')).toBe(true);
    });

    it('marks Custom range when the range matches no preset', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="period" range presets="today" custom-range-label="Autre" value="2020-01-01/2020-01-05"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const custom = cal(page)?.querySelector('.pds-datepicker__preset--selected');
      expect(custom?.textContent).toBe('Autre');
    });

    it('labels the footer buttons and disables Apply until a start is picked', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="period" range apply-label="Appliquer" cancel-label="Annuler"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const [cancel, apply] = Array.from(cal(page)?.querySelectorAll('.pds-datepicker__action') ?? []);
      expect(cancel.textContent).toBe('Annuler');
      expect(apply.textContent).toBe('Appliquer');
      expect(apply.hasAttribute('disabled')).toBe(true);
    });

    it('has no footer with auto-apply', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="period" range auto-apply value="2026-09-13/2026-10-13"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      expect(cal(page)?.querySelector('.pds-datepicker__footer') ?? null).toBeNull();
    });

    it('shows Clear in place of Cancel when clearable', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="period" range clearable></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      expect(cal(page)?.querySelector('.pds-datepicker__action')?.textContent).toBe('Clear');
    });

    describe('presets covering the same days', () => {
      const DAYS = '2026-03-02/2026-03-08';
      const RANGE_DETAIL = { value: DAYS, start: '2026-03-02', end: '2026-03-08' };

      async function setup(attrs = '') {
        const page = await newSpecPage({
          components: [PdsDatepicker, PdsInput],
          html: `<pds-datepicker component-id="period" range ${attrs}></pds-datepicker>`,
        });
        const root = page.root as HTMLPdsDatepickerElement;
        root.presets = [
          { key: 'sprint', label: 'Sprint', start: '2026-03-02', end: '2026-03-08' },
          { key: 'launch', label: 'Launch week', start: '2026-03-02', end: '2026-03-08' },
        ];
        const changes: unknown[] = [];
        root.addEventListener('pdsDatepickerChange', (event) => changes.push((event as CustomEvent).detail));
        await page.waitForChanges();
        await root.open();
        await page.waitForChanges();
        return { page, root, changes };
      }

      type Page = Awaited<ReturnType<typeof setup>>['page'];
      const presets = (page: Page) =>
        Array.from(cal(page)?.querySelectorAll<HTMLButtonElement>('.pds-datepicker__preset') ?? []);
      const checked = (page: Page) => presets(page).map((button) => button.getAttribute('aria-checked'));
      const click = async (page: Page, el: Element | null | undefined) => {
        (el as HTMLElement).click();
        await page.waitForChanges();
      };

      it('reports the preset that was picked, not the first with its days', async () => {
        const { page, root, changes } = await setup('auto-apply');

        await click(page, presets(page)[1]);

        expect(changes).toEqual([{ ...RANGE_DETAIL, preset: 'launch' }]);
        // The prop is the consumer's: the picked key comes in the event, and is remembered.
        expect(root.preset).toBeUndefined();
        await root.open();
        await page.waitForChanges();
        expect(checked(page)).toEqual(['false', 'true', 'false']);
      });

      it('marks the picked preset and reports it on Apply', async () => {
        const { page, changes } = await setup();

        await click(page, presets(page)[1]);
        expect(checked(page)).toEqual(['false', 'true', 'false']);
        // The one Tab stop follows the checked preset.
        expect(presets(page).map((button) => button.getAttribute('tabindex'))).toEqual(['-1', '0', '-1']);

        await click(page, cal(page)?.querySelector('.pds-datepicker__action--primary'));
        expect(changes).toEqual([{ ...RANGE_DETAIL, preset: 'launch' }]);
      });

      it('emits when another preset covering the value is picked', async () => {
        const { page, root, changes } = await setup(`auto-apply value="${DAYS}"`);

        await click(page, presets(page)[1]);

        expect(changes).toEqual([{ ...RANGE_DETAIL, preset: 'launch' }]);
        expect(root.value).toBe(DAYS);
      });

      it.each([
        ['the first, with no preset set', '', 0],
        ['the one set', 'preset="launch"', 1],
      ])('does not emit when the applied preset is picked again: %s', async (_name, attrs, index) => {
        const { page, changes } = await setup(`auto-apply value="${DAYS}" ${attrs}`);

        await click(page, presets(page)[index]);

        expect(changes).toEqual([]);
      });

      it('marks the preset set, and the first when the one set does not cover the value', async () => {
        const { page, root, changes } = await setup(`value="${DAYS}" preset="launch"`);
        expect(checked(page)).toEqual(['false', 'true', 'false']);

        root.preset = 'missing';
        await page.waitForChanges();
        expect(checked(page)).toEqual(['true', 'false', 'false']);

        root.preset = 'launch';
        await page.waitForChanges();
        expect(checked(page)).toEqual(['false', 'true', 'false']);
        // Setting the prop is not the user changing the value.
        expect(changes).toEqual([]);
      });

      it('lets the picked preset take over from the one set, until the prop changes', async () => {
        const { page, root, changes } = await setup(`auto-apply value="${DAYS}" preset="launch"`);

        await click(page, presets(page)[0]);
        expect(changes).toEqual([{ ...RANGE_DETAIL, preset: 'sprint' }]);
        expect(root.preset).toBe('launch');
        await root.open();
        await page.waitForChanges();
        expect(checked(page)).toEqual(['true', 'false', 'false']);

        root.preset = undefined;
        await page.waitForChanges();
        root.preset = 'launch';
        await page.waitForChanges();
        expect(checked(page)).toEqual(['false', 'true', 'false']);
      });

      it('leaves a preset set from outside alone when a pick changes nothing', async () => {
        const { page, root, changes } = await setup(`auto-apply value="${DAYS}" preset="missing"`);

        await click(page, presets(page)[0]);

        expect(changes).toEqual([]);
        expect(root.preset).toBe('missing');
      });

      it('keeps the applied preset when its days are picked again in the calendar', async () => {
        const { page, root, changes } = await setup(`auto-apply value="${DAYS}" preset="launch"`);

        await click(page, cal(page)?.querySelector('[data-date="2026-03-02"]'));
        await click(page, cal(page)?.querySelector('[data-date="2026-03-08"]'));

        expect(changes).toEqual([]);
        expect(root.preset).toBe('launch');
      });

      it('reports no preset when a range that matches none is applied', async () => {
        const { page, changes } = await setup(`auto-apply value="${DAYS}" preset="launch"`);

        await click(page, cal(page)?.querySelector('[data-date="2026-03-03"]'));
        await click(page, cal(page)?.querySelector('[data-date="2026-03-05"]'));

        expect(changes).toEqual([{ value: '2026-03-03/2026-03-05', start: '2026-03-03', end: '2026-03-05' }]);
      });

      it('keeps the applied preset when another is picked and then cancelled', async () => {
        const { page, root, changes } = await setup(`value="${DAYS}" preset="launch"`);

        await click(page, presets(page)[0]);
        expect(checked(page)).toEqual(['true', 'false', 'false']);
        await click(page, cal(page)?.querySelector('.pds-datepicker__action'));

        expect(changes).toEqual([]);
        expect(root.preset).toBe('launch');
      });

      it('forgets the picked preset once the value is set from outside', async () => {
        const { page, root, changes } = await setup('auto-apply');
        await click(page, presets(page)[1]);

        root.value = '2026-03-03/2026-03-05';
        await page.waitForChanges();

        // Back on the shared days, they match the first preset again.
        root.value = DAYS;
        await page.waitForChanges();
        await root.open();
        await page.waitForChanges();
        expect(checked(page)).toEqual(['true', 'false', 'false']);
        expect(changes).toHaveLength(1);
      });

      it('keeps a preset set from outside while the value is set to other days and back', async () => {
        const { page, root } = await setup(`value="${DAYS}" preset="launch"`);

        root.value = '2026-03-03/2026-03-05';
        await page.waitForChanges();
        expect(checked(page)).toEqual(['false', 'false', 'true']);

        root.value = DAYS;
        await page.waitForChanges();
        expect(checked(page)).toEqual(['false', 'true', 'false']);
      });

      it('keeps a preset the consumer sets again after the user picked it, with the value and presets set after it', async () => {
        const { page, root } = await setup('auto-apply');
        await click(page, presets(page)[1]);

        root.preset = 'launch';
        root.value = '2026-03-09/2026-03-15';
        root.presets = [
          { key: 'sprint', label: 'Sprint', start: '2026-03-09', end: '2026-03-15' },
          { key: 'launch', label: 'Launch week', start: '2026-03-09', end: '2026-03-15' },
        ];
        await page.waitForChanges();
        await root.open();
        await page.waitForChanges();

        expect(root.preset).toBe('launch');
        expect(checked(page)).toEqual(['false', 'true', 'false']);
      });
    });
  });

  describe('time picker', () => {
    it('shows the date and time in the field on the locale clock', async () => {
      const { root } = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="when" time-picker locale="fr" value="2026-10-13T14:30"></pds-datepicker>
               <pds-datepicker component-id="when-us" time-picker locale="en-US" value="2026-10-13T14:30"></pds-datepicker>`,
      });

      const [fr, us] = Array.from(root?.ownerDocument.querySelectorAll('pds-datepicker') ?? []).map(
        (el) => el.shadowRoot?.querySelector('pds-input') as HTMLPdsInputElement,
      );
      expect(fr.value).toBe('2026-10-13 14:30');
      expect(fr.placeholder).toBe('YYYY-MM-DD HH:mm');
      expect(us.value).toBe('2026-10-13 2:30 PM');
      expect(us.placeholder).toBe('YYYY-MM-DD h:mm A');
    });

    it('drops a time from the field without the time picker', async () => {
      const { root } = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="when" value="2026-10-13T14:30"></pds-datepicker>`,
      });

      expect((root?.shadowRoot?.querySelector('pds-input') as HTMLPdsInputElement).value).toBe('2026-10-13');
    });

    it('shows hour, minute and AM/PM pickers on a 12-hour clock', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="when" time-picker minute-increment="15" locale="en-US" value="2026-10-13T14:30"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const group = cal(page)?.querySelector('.pds-datepicker__time') as HTMLElement;
      expect(group.getAttribute('role')).toBe('group');
      // Labelled by its visible label.
      const label = cal(page)?.getElementById(group.getAttribute('aria-labelledby') ?? '');
      expect(label?.textContent).toBe('Time');
      const selects = Array.from(group.querySelectorAll('select'));
      expect(selects.map((select) => select.getAttribute('aria-label'))).toEqual(['Hour', 'Minute', 'AM or PM']);

      const selectedText = (select: Element) => select.querySelector('option[selected]')?.textContent;
      expect(selects.map(selectedText)).toEqual(['2', '30', 'PM']);
      expect(Array.from(selects[1].querySelectorAll('option')).map((o) => o.textContent)).toEqual(['00', '15', '30', '45']);
      // A date with a time waits for Apply.
      expect(cal(page)?.querySelector('.pds-datepicker__footer')).not.toBeNull();
    });

    it('uses a 24-hour clock where the locale does', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="when" time-picker locale="fr" value="2026-10-13T14:30"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const selects = cal(page)?.querySelectorAll('.pds-datepicker__time select');
      expect(selects).toHaveLength(2);
      expect(selects?.[0].querySelector('option[selected]')?.textContent).toBe('14');
    });

    it('labels the start and end times in range mode', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="when" range time-picker value="2026-10-13T09:00/2026-10-14T17:00"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const labels = Array.from(cal(page)?.querySelectorAll('.pds-datepicker__time') ?? []).map(
        (g) => cal(page)?.getElementById(g.getAttribute('aria-labelledby') ?? '')?.textContent,
      );
      expect(labels).toEqual(['Start time', 'End time']);
    });
  });

  describe('month and year dropdowns', () => {
    it('replaces the heading with month and year dropdowns, bounded by min and max', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="born" show-dropdowns locale="en-US" min="1990-03-10" max="2026-10-13" value="1990-06-15"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const shadow = cal(page) as ShadowRoot;
      const [month, year] = Array.from(shadow.querySelectorAll('.pds-datepicker__dropdowns select'));
      expect(month.getAttribute('aria-label')).toBe('Month');
      expect(year.getAttribute('aria-label')).toBe('Year');
      expect(month.querySelector('option[selected]')?.textContent).toBe('June');
      // January and February 1990 are before the minimum.
      expect(month.querySelector('option[value="1"]')?.hasAttribute('disabled')).toBe(true);
      expect(month.querySelector('option[value="2"]')?.hasAttribute('disabled')).toBe(false);
      const years = Array.from(year.querySelectorAll('option')).map((o) => o.textContent);
      expect(years[0]).toBe('1990');
      expect(years[years.length - 1]).toBe('2026');
      // The grid stays labelled by the month, now visually hidden.
      expect(shadow.querySelector('[role="grid"]')?.getAttribute('aria-labelledby')).toBe('born-calendar-heading-0');
      expect(shadow.querySelector('#born-calendar-heading-0')?.textContent).toBe('June 1990');
    });
  });

  describe('review fixes', () => {
    it('names its parts from a generated id without component-id', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker label="Due" value="2026-10-13"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const id = cal(page)?.querySelector('[role="dialog"]')?.id ?? '';
      expect(id).toMatch(/^pds-datepicker-\d+-calendar$/);
      expect(id).not.toContain('undefined');
    });

    it('announces only the first month as it changes', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="r" range value="2026-09-13/2026-10-13"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const live = Array.from(cal(page)?.querySelectorAll('.pds-datepicker__heading') ?? []).map((h) =>
        h.getAttribute('aria-live'),
      );
      expect(live).toEqual(['polite', null]);
    });

    it('refreshes the field when the format or locale changes after load', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="d" time-picker locale="en-US" value="2026-10-13T13:05"></pds-datepicker>`,
      });
      const root = page.root as HTMLPdsDatepickerElement;
      const field = () => (root.shadowRoot?.querySelector('pds-input') as HTMLPdsInputElement).value;
      expect(field()).toBe('2026-10-13 1:05 PM');

      root.locale = 'fr';
      await page.waitForChanges();
      expect(field()).toBe('2026-10-13 13:05');

      root.format = 'DD.MM.YYYY';
      await page.waitForChanges();
      expect(field()).toBe('13.10.2026 13:05');
    });

    it('writes the year dropdown in the locale digits', async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="d" show-dropdowns locale="ar-EG" min="2026-01-01" max="2026-12-31" value="2026-10-13"></pds-datepicker>`,
      });

      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const year = cal(page)?.querySelectorAll('.pds-datepicker__dropdowns select')[1];
      expect(year?.querySelector('option[selected]')?.textContent).toBe('٢٠٢٦');
    });
  });

  describe('month-day mode', () => {
    const monthDay = (attrs = '') =>
      newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="birthday" locale="en-US" month-day ${attrs}></pds-datepicker>`,
      });

    it('shows a --MM-DD value as the locale writes a month and day, with an example placeholder', async () => {
      const { root } = await monthDay('value="--11-07"');

      const input = root?.shadowRoot?.querySelector('pds-input') as HTMLPdsInputElement;
      expect(input.value).toBe('November 7');
      expect(input.placeholder).toBe('December 31');
      expect(trigger(root as HTMLElement).getAttribute('aria-label')).toBe('Choose date, November 7');
    });

    it('normalizes a full date to --MM-DD, so an untouched value still submits without a year', async () => {
      const { root } = await monthDay('value="1990-11-07"');

      expect((root as HTMLPdsDatepickerElement).value).toBe('--11-07');
      expect((root?.shadowRoot?.querySelector('pds-input') as HTMLPdsInputElement).value).toBe('November 7');
    });

    it('opens on a month without a year or weekdays, with February 29', async () => {
      const page = await monthDay('value="--02-29"');
      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const shadow = cal(page) as ShadowRoot;
      expect(shadow.querySelector('.pds-datepicker__heading')?.textContent).toBe('February');
      expect(shadow.querySelector('.pds-datepicker__weekday')).toBeNull();
      expect(shadow.querySelector('tbody tr td')?.getAttribute('data-date')).toBe('2000-02-01');
      const leapDay = shadow.querySelector('[data-date="2000-02-29"]');
      expect(leapDay?.getAttribute('aria-selected')).toBe('true');
      expect(leapDay?.getAttribute('aria-label')).toBe('February 29');
    });

    it('emits the picked day as --MM-DD', async () => {
      const page = await monthDay('value="--11-07"');
      const change = jest.fn();
      page.root?.addEventListener('pdsDatepickerChange', (event) => change((event as CustomEvent).detail));
      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      (cal(page)?.querySelector('[data-date="2000-11-20"]') as HTMLElement).click();
      await page.waitForChanges();

      expect(change).toHaveBeenCalledWith({ value: '--11-20' });
      expect((page.root as HTMLPdsDatepickerElement).value).toBe('--11-20');
    });

    it('wraps from December to January, staying without a year', async () => {
      const page = await monthDay('value="--12-15"');
      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      (cal(page)?.querySelector('.pds-datepicker__nav--next') as HTMLButtonElement).click();
      await page.waitForChanges();

      const shadow = cal(page) as ShadowRoot;
      expect(shadow.querySelector('.pds-datepicker__heading')?.textContent).toBe('January');
      expect(shadow.querySelector('[data-date="2000-01-15"]')?.getAttribute('tabindex')).toBe('0');
      expect(shadow.querySelector('.pds-datepicker__nav--next')?.hasAttribute('disabled')).toBe(false);
    });

    it('turns off range, the time picker, the dropdowns and min and max', async () => {
      const page = await monthDay('value="--11-07" range time-picker show-dropdowns min="2026-12-01" max="2026-12-31"');
      await (page.root as HTMLPdsDatepickerElement).open();
      await page.waitForChanges();

      const shadow = cal(page) as ShadowRoot;
      expect(page.root?.shadowRoot?.querySelector('.pds-datepicker--range, .pds-datepicker--time')).toBeNull();
      expect(shadow.querySelector('.pds-datepicker__heading-select, .pds-datepicker__presets')).toBeNull();
      expect(shadow.querySelector('[data-date="2000-11-07"]')?.hasAttribute('aria-disabled')).toBe(false);
    });

    it('shows a value that is not a month and day as it is', async () => {
      const { root } = await monthDay('value="someday"');

      expect((root?.shadowRoot?.querySelector('pds-input') as HTMLPdsInputElement).value).toBe('someday');
    });
  });

  describe('its own validation message', () => {
    const setup = (attrs: string, locale = 'en-US') =>
      newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<pds-datepicker component-id="due" label="Due date" locale="${locale}" min="2026-10-05" max="2026-11-20" ${attrs}></pds-datepicker>`,
      });
    const field = (page: { root?: HTMLElement }) =>
      page.root?.shadowRoot?.querySelector('pds-input') as HTMLPdsInputElement;
    const messages = (page: { root?: HTMLElement }) => {
      const root = field(page).shadowRoot as ShadowRoot;
      const id = root.querySelector('input')?.getAttribute('aria-describedby');
      return {
        shown: root.querySelector('.pds-input__error-message')?.textContent?.trim() ?? null,
        description: id ? (root.getElementById(id)?.textContent?.trim() ?? null) : null,
      };
    };

    it.each([
      ['before min', '2026-10-01', 'Choose 2026-10-05 or later.'],
      ['after max', '2026-12-01', 'Choose 2026-11-20 or earlier.'],
      ['that is not a date', 'someday', 'Enter a valid date.'],
    ])('shows its message under the field, as its description, for a value %s', async (_, value, message) => {
      const page = await setup(`value="${value}"`);

      expect(field(page).invalid).toBe(true);
      expect(messages(page)).toEqual({ shown: message, description: message });
    });

    it('shows the message props, with {date} in the field format and locale', async () => {
      const page = await setup(
        'value="2026-10-01" format="D [de] MMMM [de] YYYY" min-date-message="Elige el {date} o después."',
        'es-ES',
      );
      const datepicker = page.root as HTMLPdsDatepickerElement;
      expect(messages(page).shown).toBe('Elige el 5 de octubre de 2026 o después.');

      datepicker.maxDateMessage = 'Elige el {date} o antes.';
      datepicker.value = '2026-12-01';
      await page.waitForChanges();
      expect(messages(page).shown).toBe('Elige el 20 de noviembre de 2026 o antes.');

      datepicker.invalidDateMessage = 'Escribe una fecha como la del ejemplo.';
      datepicker.value = 'pronto';
      await page.waitForChanges();
      expect(messages(page).shown).toBe('Escribe una fecha como la del ejemplo.');
    });

    it('shows error-message in place of its own', async () => {
      const page = await setup('value="2026-12-01" error-message="Pick a weekday."');

      expect(messages(page)).toEqual({ shown: 'Pick a weekday.', description: 'Pick a weekday.' });
    });

    it('removes the message once the value is a date in range, or empty', async () => {
      const page = await setup('value="2026-12-01" helper-message="Pick a day in October or November."');
      const datepicker = page.root as HTMLPdsDatepickerElement;

      datepicker.value = '2026-10-20';
      await page.waitForChanges();
      expect(field(page).invalid).toBe(false);
      expect(messages(page)).toEqual({ shown: null, description: 'Pick a day in October or November.' });

      datepicker.value = 'someday';
      await page.waitForChanges();
      expect(messages(page).shown).toBe('Enter a valid date.');

      datepicker.value = '';
      await page.waitForChanges();
      expect(messages(page).shown).toBeNull();
    });

    it('shows no message for a required datepicker with no date', async () => {
      const page = await setup('required');

      expect(field(page).invalid).toBeFalsy();
      expect(messages(page).shown).toBeNull();
    });

    it.each([
      ['starts before min', '2026-10-01/2026-10-20', 'Choose 2026-10-05 or later.'],
      ['ends after max', '2026-10-20/2026-12-01', 'Choose 2026-11-20 or earlier.'],
    ])('shows its message for a range that %s', async (_, value, message) => {
      const page = await setup(`range value="${value}"`);

      expect(messages(page)).toEqual({ shown: message, description: message });
    });

    describe('on a field that can\'t be edited', () => {
      const ariaInvalid = (page: { root?: HTMLElement }) =>
        field(page).shadowRoot?.querySelector('input')?.getAttribute('aria-invalid') ?? null;

      it.each([
        ['readonly', 'before min', '2026-10-01'],
        ['readonly', 'after max', '2026-12-01'],
        ['readonly', 'that is not a date', 'someday'],
        ['disabled', 'before min', '2026-10-01'],
        ['disabled', 'after max', '2026-12-01'],
        ['disabled', 'that is not a date', 'someday'],
      ])('shows no message or invalid state when %s, for a value %s', async (attr, _, value) => {
        const page = await setup(`${attr} value="${value}"`);

        expect(field(page).invalid).toBe(false);
        expect(ariaInvalid(page)).toBeNull();
        expect(messages(page)).toEqual({ shown: null, description: null });
      });

      it('keeps invalid and error-message', async () => {
        const page = await setup('readonly value="2026-12-01" invalid error-message="Pick a weekday."');

        expect(field(page).invalid).toBe(true);
        expect(ariaInvalid(page)).toBe('true');
        expect(messages(page)).toEqual({ shown: 'Pick a weekday.', description: 'Pick a weekday.' });
      });

      it('keeps invalid without showing its own message in place of error-message', async () => {
        const page = await setup('readonly value="2026-12-01" invalid');

        expect(field(page).invalid).toBe(true);
        expect(ariaInvalid(page)).toBe('true');
        expect(messages(page).shown).toBeNull();
      });

      it.each(['readonly', 'disabled'] as const)('shows its message again once %s is removed, and hides it when set again', async (prop) => {
        const page = await setup(`${prop} value="2026-12-01"`);
        const datepicker = page.root as HTMLPdsDatepickerElement;

        datepicker[prop] = false;
        await page.waitForChanges();
        expect(field(page).invalid).toBe(true);
        expect(messages(page).shown).toBe('Choose 2026-11-20 or earlier.');

        datepicker[prop] = true;
        await page.waitForChanges();
        expect(field(page).invalid).toBe(false);
        expect(messages(page).shown).toBeNull();
      });
    });
  });
});

describe('native change event', () => {
  it('fires a bubbling change from the host after pdsDatepickerChange, with the picked value', async () => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due" value="2026-12-10"></pds-datepicker>`,
    });
    const events: string[] = [];
    page.root?.addEventListener('pdsDatepickerChange', () => events.push('pdsDatepickerChange'));
    page.doc.addEventListener('change', (event) => {
      if (event.target !== page.root) return;
      events.push(`change:${(event.target as HTMLPdsDatepickerElement).value}`);
    });

    await (page.root as HTMLPdsDatepickerElement).open();
    await page.waitForChanges();
    (cal(page)?.querySelector('[data-date="2026-12-20"]') as HTMLElement).click();
    await page.waitForChanges();

    expect(events).toEqual(['pdsDatepickerChange', 'change:2026-12-20']);
  });

  it('does not fire change when the value is set from script', async () => {
    const page = await newSpecPage({
      components: [PdsDatepicker, PdsInput],
      html: `<pds-datepicker component-id="due"></pds-datepicker>`,
    });
    const change = jest.fn();
    page.doc.addEventListener('change', change);

    (page.root as HTMLPdsDatepickerElement).value = '2026-12-25';
    await page.waitForChanges();

    expect(change).not.toHaveBeenCalled();
  });

  // Text typed with the calendar open is pending until it closes. A close the user didn't cause
  // still commits it, with pdsDatepickerChange, but a native control would fire no change for it.
  describe('when a close from script commits a typed date', () => {
    const typeWithCalendarOpen = async () => {
      const page = await newSpecPage({
        components: [PdsDatepicker, PdsInput],
        html: `<form><pds-datepicker component-id="due" value="2026-12-10"></pds-datepicker></form>`,
      });
      const root = page.body.querySelector('pds-datepicker') as HTMLPdsDatepickerElement;
      const events: string[] = [];
      root.addEventListener('pdsDatepickerChange', (event: CustomEvent) => events.push(`pdsDatepickerChange:${event.detail.value}`));
      // On the host, not the document: a removed datepicker is no longer in the document.
      root.addEventListener('change', () => events.push('change'));

      await root.open();
      await page.waitForChanges();
      root.shadowRoot
        ?.querySelector('pds-input')
        ?.dispatchEvent(new CustomEvent('pdsInput', { detail: { value: '2026-12-20' } }));
      await page.waitForChanges();
      return { page, root, events };
    };

    it('fires no change on close()', async () => {
      const { page, root, events } = await typeWithCalendarOpen();

      await root.close();
      await page.waitForChanges();

      expect(events).toEqual(['pdsDatepickerChange:2026-12-20']);
    });

    it('fires no change when disabled', async () => {
      const { page, root, events } = await typeWithCalendarOpen();

      root.disabled = true;
      await page.waitForChanges();

      expect(events).toEqual(['pdsDatepickerChange:2026-12-20']);
    });

    it('fires no change when removed', async () => {
      const { page, root, events } = await typeWithCalendarOpen();

      root.remove();
      await page.waitForChanges();

      expect(events).toEqual(['pdsDatepickerChange:2026-12-20']);
    });
  });
});
