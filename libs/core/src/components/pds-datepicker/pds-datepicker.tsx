import { Component, Element, Event, EventEmitter, h, Host, Method, Prop, State, Watch } from '@stencil/core';
import { autoUpdate, computePosition, flip, hide, offset, shift, size } from '@floating-ui/dom';
import { calendarSimple, caretDown, caretLeft, caretRight, check, remove } from '@pine-ds/icons/icons';
import { emitNativeChange, isSpecTest } from '../../utils/form';
import { formatMessage, resolveLocale } from '../../i18n';
import type { PlacementType } from '@utils/types';
import type { DatepickerChangeEventDetail, DatepickerPreset } from './datepicker-interface';
import type { InputInputEventDetail } from '../pds-input/input-interface';
import {
  addDays,
  addMonths,
  clampDate,
  dateFormatter,
  daysInMonth,
  formatDate,
  isOutOfRange,
  isSameDay,
  localeFirstDayOfWeek,
  inMonthDayYear,
  monthDayRows,
  monthWeeks,
  parseIsoDate,
  parseMonthDay,
  supportedLocale,
  toIsoDate,
  toMonthDay,
  today,
  weekdayColumn,
  weekdayNames,
} from './date-utils';
import { CalendarPortal } from './calendar-portal';
import { matchPreset, presetInRange, resolvePresets } from './presets';
import type { ResolvedPreset } from './presets';
import {
  RANGE_SEPARATOR,
  clockFor,
  compareDateTime,
  fieldFormat,
  joinTime,
  monthDayFormat,
  parseDateTime,
  parseFieldText,
  parseMonthDayText,
  parseRangeText,
  splitTime,
  formatWith,
  toFieldText,
  toValueString,
} from './value';
import type { DateTimeValue } from './value';

const FULL_DATE: Intl.DateTimeFormatOptions = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
/** A day in month-day mode, which has no year and so no weekday. */
const MONTH_AND_DAY: Intl.DateTimeFormatOptions = { month: 'long', day: 'numeric' };
const DEFAULT_START_TIME = '00:00';
const DEFAULT_END_TIME = '23:59';
const DEFAULT_INVALID_DATE_MESSAGE = 'Enter a valid date.';
const DEFAULT_MAX_DATE_MESSAGE = 'Choose {date} or earlier.';
const DEFAULT_MIN_DATE_MESSAGE = 'Choose {date} or later.';
// setValidity() throws on an empty message and turns null into "null".
const messageOr = (message: string | null | undefined, fallback: string) =>
  typeof message === 'string' && message.trim() !== '' ? message : fallback;
// Safari sends the Enter that confirms a composition with isComposing false, keyCode 229.
const isImeKey = (key: KeyboardEvent) => key.isComposing || key.keyCode === 229;
/** Ids for datepickers without a `component-id`, so their calendars' ids stay unique. */
let fallbackIds = 0;

/** Below this window width, range mode shows one month rather than two side by side. */
const TWO_MONTHS_MIN_WIDTH = 640;
/** As above, with the presets column beside the months. */
const TWO_MONTHS_WITH_PRESETS_MIN_WIDTH = 840;
/** The least height the calendar keeps when there's little room beside its field; it may cover the field then. */
const CALENDAR_MIN_HEIGHT = 480;
/** The calendar's gap to the window's edges. */
const VIEWPORT_PADDING = 8;

/** How many years either side of today the year dropdown offers without `min` or `max`. */
const DROPDOWN_YEARS = 100;

type DateError = '' | 'format' | 'min' | 'max';

/** Swallows the next click anywhere, or none if it doesn't come soon, as after a drag. */
function swallowNextClick() {
  const swallow = (event: Event) => {
    event.stopPropagation();
    event.preventDefault();
  };
  document.addEventListener('click', swallow, { capture: true, once: true });
  window.setTimeout(() => document.removeEventListener('click', swallow, { capture: true }), 500);
}

const firstOfMonth = (date: Date) => new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), 1));

/** Just the day's number, in the locale's digits: Japanese and Chinese add 日 to a formatted day. */
const dayNumberText = (formatter: Intl.DateTimeFormat, date: Date) =>
  formatter.formatToParts(date).find((part) => part.type === 'day')?.value ?? formatter.format(date);

/**
 * A field for one date, or in range mode a start and end date, with a calendar to pick from.
 * The value is `YYYY-MM-DD`, or `YYYY-MM-DD/YYYY-MM-DD` for a range; with the time picker, each
 * date carries a time, as `YYYY-MM-DDTHH:mm`. In month-day mode, for a date that comes round every
 * year such as a birthday, it's a month and day with no year, as `--MM-DD`.
 *
 * @part calendar - The open calendar. It's portaled out of the datepicker, so style it with `.pds-datepicker-calendar-portal::part(calendar)`.
 * @part presets - The list of preset ranges in the calendar, styled with `.pds-datepicker-calendar-portal::part(presets)`.
 */
@Component({
  tag: 'pds-datepicker',
  styleUrl: 'pds-datepicker.scss',
  shadow: true,
  formAssociated: true,
})
export class PdsDatepicker {
  private inputEl?: HTMLPdsInputElement;
  private triggerEl?: HTMLButtonElement;
  private clearEl?: HTMLButtonElement;
  private dialogEl?: HTMLElement;
  /** Where the open calendar lives, outside the datepicker so no ancestor clips or misplaces it. */
  private portal?: CalendarPortal;
  private internals?: ElementInternals;
  private cleanupAutoUpdate?: () => void;
  /** Set when the active day should take focus on the next render. */
  private focusActiveDay = false;
  private readonly fallbackId = `pds-datepicker-${++fallbackIds}`;
  /** Set by a click on the label, whose forwarded click on the input shouldn't open the calendar. */
  private skipForwardedClick = false;
  /** Set while an arrow key selects a preset, which auto-apply doesn't apply. */
  private presetByArrow = false;
  /** The value when the calendar opened, or as last set from outside, which Cancel (without `clearable`) and Escape go back to. */
  private valueAtOpen = '';
  /**
   * The key of the preset the user last applied. It takes over from `preset`, which is the
   * consumer's alone, until that prop changes or the value is set from outside.
   */
  private pickedPreset?: string;
  /** `pickedPreset` from when the calendar opened, which goes back with `valueAtOpen`. */
  private pickedAtOpen?: string;
  /** The draft's start and end times from before text typed in the field changed them. */
  private timesBeforeTyping?: [string, string];
  /** Set while the datepicker commits a value itself, as opposed to one set from outside. */
  private committing = false;
  /** Set while a close that script caused commits pending text: a native control fires no `change` for it. */
  private commitFromScript = false;
  /** Whether focus is in the datepicker or its calendar, for pdsFocus and pdsBlur. */
  private hasFocus = false;
  /** Set when the field becomes editable: its inner input only does on the next render, and until then gives no `required` message. */
  private recheckValidity = false;

  @Element() el!: HTMLPdsDatepickerElement;

  /**
   * Accessible label for the button that applies the chosen dates.
   */
  @Prop() applyLabel = 'Apply';

  /**
   * In range mode, applies the range as soon as its end or a preset is picked, without the Apply and
   * Cancel buttons. Has no effect with the time picker, whose times still need Apply.
   */
  @Prop() autoApply = false;

  /**
   * Accessible label for the button that closes the calendar without changing the dates.
   */
  @Prop() cancelLabel = 'Cancel';

  /**
   * Adds a button in the field that empties it, shown while there's a value. Where Apply and Cancel
   * buttons show, Clear also takes the place of Cancel.
   */
  @Prop() clearable = false;

  /**
   * Accessible label for the button that empties the field, when `clearable` is set.
   */
  @Prop() clearLabel = 'Clear';

  /**
   * A unique identifier used for the underlying component `id` attribute.
   */
  @Prop() componentId!: string;

  /**
   * The label of the presets entry that stands for a range of your own. Range mode with presets only.
   */
  @Prop() customRangeLabel = 'Custom range';

  /**
   * Determines whether or not the datepicker is disabled.
   */
  @Prop() disabled?: boolean;

  /**
   * Accessible label for the end date's button in the footer, in range mode. It shows in place of
   * the date until the end is picked.
   */
  @Prop() endDateLabel = 'End date';

  /**
   * Accessible label for the end time, in range mode with the time picker.
   */
  @Prop() endTimeLabel = 'End time';

  /**
   * Displays an error message below the field and gives the field error styling. It becomes the field's accessible
   * description only while the datepicker is invalid: with `invalid` set, or while its date can't be picked.
   */
  @Prop() errorMessage?: string;

  /**
   * The first day of the week in the calendar, from `0` (Sunday) to `6` (Saturday). Defaults to the
   * locale's first day where the browser reports it, otherwise Sunday.
   */
  @Prop() firstDayOfWeek?: number;

  /**
   * How the field shows dates and reads typed ones, as tokens: `YYYY`, `MMMM` or `MMM` (month name,
   * in the locale), `MM` or `M` (month), `DD` or `D` (day), and with the time picker `HH` or `H`
   * (24-hour), `hh` or `h` (12-hour), `mm` and `A` (AM/PM, in the locale), as `MM/DD/YYYY`,
   * `MMM D, YYYY` or `D.M.YYYY h:mm A`. Put literal text in brackets, as `[Due] D/M/YYYY`. The value
   * and the change event stay ISO (`YYYY-MM-DD`; `--MM-DD` with `month-day`), whatever the format.
   * Typed ISO dates are always accepted too. With `month-day`, a format without `YYYY` is taken as a
   * month-and-day format and used as given, rather than reordered for the locale; leave it unset to
   * follow the locale instead.
   */
  @Prop() format = 'YYYY-MM-DD';

  /**
   * Determines whether or not the datepicker takes full width of its container.
   */
  @Prop() fullWidth?: boolean;

  /**
   * Displays a message or hint below the field.
   */
  @Prop() helperMessage?: string;

  /**
   * Visually hides the label text for instances where only the field should be displayed. Label remains accessible to assistive technology such as screen readers.
   */
  @Prop() hideLabel: boolean;

  /**
   * Accessible label for the hour in the time picker.
   */
  @Prop() hourLabel = 'Hour';

  /**
   * Determines whether or not the datepicker is invalid.
   */
  @Prop() invalid?: boolean;

  /**
   * The validation message the form reports when the text in the field isn't a date that can be
   * picked, also displayed below the field unless `error-message` is set. Pass a translated string
   * to localize it; defaults to English. An empty or whitespace-only value falls back to the default.
   */
  @Prop() invalidDateMessage = 'Enter a valid date.';

  /**
   * The validation message the form reports for a date after `max`, also displayed below the field
   * unless `error-message` is set, with `{date}` replaced by the latest date in the field's format.
   * Pass a translated string to localize it; defaults to English. An empty or whitespace-only value
   * falls back to the default.
   */
  @Prop() maxDateMessage = 'Choose {date} or earlier.';

  /**
   * The validation message the form reports for a date before `min`, also displayed below the field
   * unless `error-message` is set, with `{date}` replaced by the earliest date in the field's format.
   * Pass a translated string to localize it; defaults to English. An empty or whitespace-only value
   * falls back to the default.
   */
  @Prop() minDateMessage = 'Choose {date} or later.';

  /**
   * Text to be displayed as the datepicker label.
   */
  @Prop() label?: string;

  /**
   * The locale used for month and weekday names, as a BCP 47 language tag such as `en-US` or `fr`.
   * Defaults to the nearest `lang` attribute, then the page's `<html lang>`, then `en`.
   */
  @Prop() locale?: string;

  /**
   * The latest date that can be picked, as `YYYY-MM-DD`.
   */
  @Prop() max?: string;

  /**
   * The earliest date that can be picked, as `YYYY-MM-DD`.
   */
  @Prop() min?: string;

  /**
   * The minutes the time picker steps by, such as `15` or `30`.
   */
  @Prop() minuteIncrement = 1;

  /**
   * Accessible label for the minute in the time picker.
   */
  @Prop() minuteLabel = 'Minute';

  /**
   * Accessible label for the month dropdown, when `show-dropdowns` is set.
   */
  @Prop() monthLabel = 'Month';

  /**
   * Picks a month and day with no year, for a date that comes round every year, such as a birthday.
   * The value is `--MM-DD` (ISO 8601 without a year), the field shows the date as the locale writes
   * a month and day, and the calendar shows each month without a year or weekdays, with February
   * always having its 29th. Turns off `range`, `time-picker`, `show-dropdowns`, `min` and `max`, and
   * has no effect with `auto-apply`, `presets`, `first-day-of-week`, `min-date-message` or
   * `max-date-message`, which all depend on them.
   */
  @Prop() monthDay = false;

  /**
   * Specifies the name. Submitted with the form name/value pair.
   */
  @Prop() name?: string;

  /**
   * Accessible label for the button that shows the next month.
   */
  @Prop() nextMonthLabel = 'Next month';

  /**
   * Accessible label for the AM or PM choice in the time picker, in locales with a 12-hour clock.
   */
  @Prop() periodLabel = 'AM or PM';

  /**
   * Specifies a short hint that describes the expected value of the field. Defaults to the format
   * the field takes, such as `YYYY-MM-DD`; with `month-day`, to an example date instead, such as
   * `December 31`.
   */
  @Prop() placeholder?: string;

  /**
   * The placement of the calendar relative to the field.
   */
  @Prop() placement: PlacementType = 'bottom-start';

  /**
   * The key of the preset the value was picked as, such as `this-month`. When more than one preset
   * covers the value's days, it is the one the list marks and the change event reports, until the
   * user picks another; without it, the first that does. A key that isn't in `presets`, or whose
   * days aren't the value's, has no effect. The datepicker doesn't change it: take the picked
   * preset from the change event, and set it along with `value`. Range mode with presets only.
   */
  @Prop() preset?: string;

  /**
   * Ranges listed beside the calendar in range mode. A comma-separated list of built-in keys
   * (`today`, `yesterday`, `last-7-days`, `last-30-days`, `last-90-days`, `this-month`,
   * `last-month`, `this-quarter`, `last-quarter`, `this-year`, `last-year`, `year-to-date`,
   * `last-12-months`), or an array of `{ key, label?, startOffset?, endOffset?, start?, end? }` to
   * relabel built-ins or add your own: `startOffset` and `endOffset` follow today, `start` and `end`
   * are fixed days.
   */
  @Prop() presets?: string | DatepickerPreset[];

  /**
   * Accessible label for the list of presets, in range mode.
   */
  @Prop() presetsLabel = 'Presets';

  /**
   * Accessible label for the button that shows the previous month.
   */
  @Prop() previousMonthLabel = 'Previous month';

  /**
   * Picks a range: a start and an end date, from two months side by side, applied with the Apply
   * button. The value is `YYYY-MM-DD/YYYY-MM-DD`.
   */
  @Prop() range = false;

  /**
   * Determines whether or not the datepicker is readonly.
   */
  @Prop() readonly?: boolean;

  /**
   * Determines whether or not the datepicker is required.
   */
  @Prop() required?: boolean;

  /**
   * Shows month and year dropdowns in place of the month heading, for jumping far, as to a birth year.
   */
  @Prop() showDropdowns = false;

  /**
   * Accessible label for the start date's button in the footer, in range mode. It shows in place of
   * the date until the start is picked.
   */
  @Prop() startDateLabel = 'Start date';

  /**
   * Accessible label for the start time, in range mode with the time picker.
   */
  @Prop() startTimeLabel = 'Start time';

  /**
   * Adds hour and minute pickers below the calendar, and the value carries the time as
   * `YYYY-MM-DDTHH:mm`. The dates are applied with the Apply button.
   */
  @Prop() timePicker = false;

  /**
   * Accessible label for the time, with the time picker and a single date.
   */
  @Prop() timeLabel = 'Time';

  /**
   * Accessible label for the button that opens the calendar. The selected date is added to it.
   */
  @Prop() triggerLabel = 'Choose date';

  /**
   * The selected date as `YYYY-MM-DD`, or in range mode the range as `YYYY-MM-DD/YYYY-MM-DD`; with
   * the time picker, each date as `YYYY-MM-DDTHH:mm`; with `month-day`, the month and day with no
   * year, as `--MM-DD` (a full date is read too, as that month and day, and rewritten to it). An
   * empty string when nothing is selected.
   */
  @Prop({ mutable: true }) value?: string = '';

  /**
   * Accessible label for the year dropdown, when `show-dropdowns` is set.
   */
  @Prop() yearLabel = 'Year';

  /**
   * Emitted when the user picks, types or clears a date; `detail` has `value`, as the form submits it or an empty
   * string when cleared, and for a picked or typed range also `start`, `end` and `preset`, the key of the preset the
   * range matches, if any.
   *
   * A native `change` event also fires from the component right after this one, so a `change` listener on the
   * component, its form or the document hears it as it would a native `<input type="date">`.
   *
   * This event will not emit when programmatically setting the `value` or `preset` property.
   */
  @Event() pdsDatepickerChange!: EventEmitter<DatepickerChangeEventDetail>;

  /**
   * Emitted when the datepicker loses focus: when focus leaves the field and the calendar.
   * Moving between the field and the calendar doesn't emit it.
   */
  @Event() pdsBlur!: EventEmitter<FocusEvent>;

  /**
   * Emitted when the datepicker gains focus: when focus moves into the field or the calendar from outside.
   * Moving between the field and the calendar doesn't emit it.
   */
  @Event() pdsFocus!: EventEmitter<FocusEvent>;

  @State() isOpen = false;

  /** The text in the field, which may not be a valid date yet. */
  @State() text = '';

  /** Why the typed text wasn't committed: it isn't a date, or it's before `min` or after `max`. */
  @State() textError: DateError = '';

  /** The day the keyboard is on in the calendar, as `YYYY-MM-DD`. */
  @State() activeDate = '';

  /** The first month on view, as the first of the month, `YYYY-MM-DD`. */
  @State() viewMonth = '';

  /**
   * The dates being chosen, before Apply: range mode's start and end, or the time picker's date.
   * The end is empty while it's being picked.
   */
  @State() draftStart = '';
  @State() draftEnd = '';

  /**
   * Range mode: the end of the range the next picked day sets, marked in the footer. `null` once
   * the range is complete, when the next day starts a new one.
   */
  @State() nextPick: 'start' | 'end' | null = 'start';

  /**
   * Range mode: the key of the preset the draft was last picked as, or the applied one. It counts
   * only while its days are the draft's, so picking other days needs no reset.
   */
  @State() draftPreset = '';

  /** The time picker's times, as `HH:mm`. */
  @State() startTime = DEFAULT_START_TIME;
  @State() endTime = DEFAULT_END_TIME;

  /** Range mode: the day under the pointer or keyboard, previewing the end of the range. */
  @State() previewDate = '';

  /**
   * Opens the calendar and moves focus to the selected day, or today.
   */
  @Method()
  async open() {
    this.openCalendar(true);
  }

  /**
   * Closes the calendar.
   */
  @Method()
  async close() {
    this.closeCalendar(false, { fromScript: true });
  }

  /**
   * Sets focus on the datepicker's text field.
   */
  @Method()
  async setFocus() {
    await this.inputEl?.setFocus();
  }

  @Watch('value')
  protected valueChanged() {
    if (!this.committing) {
      // A value set from outside while the calendar is open is what Cancel keeps.
      this.valueAtOpen = this.value ?? '';
      // The picked preset went with the value the user picked.
      this.pickedPreset = this.pickedAtOpen = undefined;
    }
    this.refreshFromValue();
  }

  @Watch('preset')
  protected presetChanged() {
    // Set from outside, it takes over from the preset the user picked, for Cancel too.
    this.pickedPreset = this.pickedAtOpen = undefined;
    if (this.isOpen) this.draftPreset = this.preset ?? '';
  }

  @Watch('presets')
  protected presetsChanged() {
    // Presets change how many months fit, so keep the active day, the grid's tab stop, on view.
    const active = parseIsoDate(this.activeDate);
    if (this.isOpen && active) this.showDate(active);
  }

  /**
   * Props that change how the value reads or what can be picked: refresh the field, and an open
   * calendar, as when a framework sets them after the datepicker loads.
   */
  @Watch('format')
  @Watch('locale')
  @Watch('timePicker')
  @Watch('range')
  @Watch('monthDay')
  @Watch('min')
  @Watch('max')
  protected contextChanged() {
    this.refreshFromValue();
  }

  @Watch('placement')
  protected placementChanged() {
    // Restarted on the next render, from the new placement.
    this.stopPositioning();
  }

  private refreshFromValue() {
    this.text = this.fieldText();
    this.textError = '';

    const parts = this.parsedValue();
    // A full date reads as its month and day; keep what's submitted in step with what's shown,
    // rather than passing through whichever spelling was set until the next pick rewrites it.
    if (this.monthDay && parts) {
      const normalized = this.dayValue(parts[0].date);
      if (this.value !== normalized) this.value = normalized;
    }

    this.updateFormValue();
    if (!this.isOpen) return;

    this.loadDraft(parts);
    const day = (parts && parts[parts.length - 1].date) ?? this.now;
    this.showDate(clampDate(day, this.minDate, this.maxDate), true);
  }

  @Watch('required')
  @Watch('invalidDateMessage')
  @Watch('minDateMessage')
  @Watch('maxDateMessage')
  protected requiredChanged() {
    this.updateFormValue();
  }

  componentWillLoad() {
    // Through the same path a later value/context change takes, so an initial full date in
    // month-day mode submits normalized too, not only after the first pick rewrites it.
    this.refreshFromValue();
  }

  connectedCallback() {
    if (this.el.attachInternals && !this.internals) {
      this.internals = this.el.attachInternals();
    }
  }

  componentDidLoad() {
    this.updateFormValue();
  }

  disconnectedCallback() {
    this.closeCalendar(false, { fromScript: true });
    this.portal?.remove();
  }

  componentDidRender() {
    if (this.recheckValidity) {
      this.recheckValidity = false;
      this.updateFormValue();
    }

    if (!this.isOpen || !this.dialogEl) {
      this.portal?.remove();
      return;
    }

    // Rendered here, then moved to the portal. Stencil keeps patching it by reference.
    this.portal ??= new CalendarPortal(this.el);
    this.portal.mount(this.dialogEl, this.resolvedLocale);

    if (!this.cleanupAutoUpdate) this.startPositioning();
    this.flushActiveDayFocus();
  }

  /** Focuses the active day once the calendar is placed: a hidden calendar can't take focus. */
  private flushActiveDayFocus() {
    if (!this.focusActiveDay || this.dialogEl?.style.visibility !== 'visible') return;

    this.focusActiveDay = false;
    this.dialogEl.querySelector<HTMLElement>(`[data-date="${this.activeDate}"]`)?.focus();
  }

  /** The id the datepicker's parts are named from: `component-id`, or a generated one. */
  private get baseId(): string {
    return this.componentId || this.fallbackId;
  }

  private get resolvedLocale(): string {
    return supportedLocale(this.locale || resolveLocale(this.el));
  }

  private get weekStart(): number {
    const day = this.firstDayOfWeek;
    if (typeof day === 'number' && Number.isInteger(day) && day >= 0 && day <= 6) return day;
    return localeFirstDayOfWeek(this.resolvedLocale);
  }

  private get minDate(): Date | null {
    return this.monthDay ? null : parseIsoDate(this.min);
  }

  private get maxDate(): Date | null {
    return this.monthDay ? null : parseIsoDate(this.max);
  }

  /** Range mode, which month-day mode turns off. */
  private get isRange(): boolean {
    return this.range && !this.monthDay;
  }

  /** The time picker, which month-day mode turns off. */
  private get hasTime(): boolean {
    return this.timePicker && !this.monthDay;
  }

  /** Today, or in month-day mode today's month and day. */
  private get now(): Date {
    return this.monthDay ? inMonthDayYear(today()) : today();
  }

  /** In month-day mode, a date moved to the mode's year, as when the calendar wraps past December. */
  private inView(date: Date): Date {
    return this.monthDay ? inMonthDayYear(date) : date;
  }

  /** One day as the value holds it: `YYYY-MM-DD`, or `--MM-DD` in month-day mode. */
  private dayValue(date: Date): string {
    return this.monthDay ? toMonthDay(date) : toIsoDate(date);
  }

  private get isInteractive(): boolean {
    return !this.disabled && !this.readonly;
  }

  /** How many months the calendar shows side by side. */
  private get monthCount(): number {
    const minWidth = this.resolvedPresets.length > 0 ? TWO_MONTHS_WITH_PRESETS_MIN_WIDTH : TWO_MONTHS_MIN_WIDTH;
    const narrow = typeof window !== 'undefined' && window.innerWidth < minWidth;
    return this.isRange && !narrow ? 2 : 1;
  }

  /** Whether picks apply at once, without the footer: `auto-apply` in range mode, without times. */
  private get appliesOnPick(): boolean {
    return this.isRange && this.autoApply && !this.hasTime;
  }

  /** Whether picks wait for Apply: for a range, unless it auto-applies, and for a date with a time. */
  private get hasFooter(): boolean {
    return (this.isRange || this.hasTime) && !this.appliesOnPick;
  }

  private get resolvedPresets(): ResolvedPreset[] {
    return this.isRange ? resolvePresets(this.presets, today()) : [];
  }

  /** The committed value, parsed: one date, or a range's start and end. */
  private parsedValue(value = this.value): DateTimeValue[] | null {
    if (this.isRange) {
      const [start, end, extra] = (value ?? '').split('/');
      const startValue = parseDateTime(start);
      const endValue = parseDateTime(end);
      return extra === undefined && startValue && endValue && compareDateTime(startValue, endValue) <= 0
        ? [startValue, endValue]
        : null;
    }
    if (this.monthDay) {
      const date = parseMonthDay(value);
      return date ? [{ date, time: null }] : null;
    }
    const single = parseDateTime(value);
    return single ? [single] : null;
  }

  /** The format the field shows and reads, with a time when the time picker is on. */
  private get resolvedFormat(): string {
    if (this.monthDay) {
      // A format with a year is the default, or one for full dates: use the locale's month and day.
      const format = this.format?.trim() ?? '';
      return format !== '' && !/YYYY/.test(format.replace(/\[[^\]]*\]/g, '')) ? format : monthDayFormat(this.resolvedLocale);
    }
    return fieldFormat(this.format, this.hasTime, this.hasTime && clockFor(this.resolvedLocale).hour12);
  }

  /** What the field shows for the committed value. */
  private fieldText(): string {
    const parsed = this.parsedValue();
    // A value that isn't a date (or range) shows as it is, and is invalid while the field can be edited.
    if (!parsed) return this.value ?? '';
    return parsed
      .map((part) => toFieldText(this.withTimePicker(part), this.resolvedFormat, this.resolvedLocale))
      .join(RANGE_SEPARATOR);
  }

  /** Drops a time the time picker doesn't show, or adds the default one it does. */
  private withTimePicker(value: DateTimeValue, fallback = DEFAULT_START_TIME): DateTimeValue {
    return { date: value.date, time: this.hasTime ? (value.time ?? fallback) : null };
  }

  private get fieldPlaceholder(): string {
    if (this.placeholder) return this.placeholder;
    // Month-day tokens, as `MMMM D`, don't read as a hint; an example date does.
    if (this.monthDay) {
      return formatWith({ date: parseMonthDay('--12-31')!, time: null }, this.resolvedFormat, this.resolvedLocale);
    }
    const one = this.resolvedFormat;
    return this.isRange ? `${one}${RANGE_SEPARATOR}${one}` : one;
  }

  /** Loads the committed value into the draft the calendar edits. */
  private loadDraft(parts: DateTimeValue[] | null) {
    const [start, end] = parts ?? [];
    this.setDraft(start ? toIsoDate(start.date) : '', this.isRange && end ? toIsoDate(end.date) : '');
    this.draftPreset = this.pickedPreset ?? this.preset ?? '';
    this.startTime = start?.time ?? DEFAULT_START_TIME;
    this.endTime = end?.time ?? DEFAULT_END_TIME;
  }

  /**
   * Sets the dates the calendar edits. The next picked day sets the start of an empty range and the
   * end of one with only a start; with both set, it starts a new range.
   */
  private setDraft(start: string, end: string) {
    this.draftStart = start;
    this.draftEnd = end;
    this.nextPick = !start ? 'start' : end ? null : 'end';
    this.previewDate = '';
  }

  /**
   * Opens the calendar. From the button or the keyboard, focus moves to the active day; from a
   * click in the field, it stays there so typing keeps working.
   */
  private openCalendar(focusDay: boolean) {
    if (!this.isInteractive || this.isOpen) return;

    const parts = this.parsedValue();
    this.loadDraft(parts);
    this.valueAtOpen = this.value ?? '';
    this.pickedAtOpen = this.pickedPreset;
    const start = (parts && parts[parts.length - 1].date) ?? this.now;

    this.showDate(clampDate(start, this.minDate, this.maxDate), true);
    this.focusActiveDay = focusDay;
    this.isOpen = true;
    document.addEventListener('pointerdown', this.onDocumentPointerDown, true);
  }

  /** `fromScript`, for a close the user didn't cause: pending text commits without a native `change`. */
  private closeCalendar(returnFocus: boolean, { fromScript = false } = {}) {
    if (!this.isOpen) return;
    this.commitFromScript = fromScript;
    try {
      this.commitPendingText();
    } finally {
      this.commitFromScript = false;
    }
    this.timesBeforeTyping = undefined;

    this.isOpen = false;
    this.stopPositioning();
    document.removeEventListener('pointerdown', this.onDocumentPointerDown, true);
    if (returnFocus) this.triggerEl?.focus();
  }

  /**
   * Makes a day the active one and brings it into view. With two months, a day already on view
   * doesn't move the view; `reset` lines the view up so the day is in the last month shown.
   */
  private showDate(day: Date, reset = false) {
    const date = this.inView(day);
    const first = firstOfMonth(date);
    const view = parseIsoDate(this.viewMonth);
    const lastView = view && addMonths(view, this.monthCount - 1);

    if (reset || !view || first < view) {
      this.viewMonth = toIsoDate(reset ? addMonths(first, 1 - this.monthCount) : first);
    } else if (lastView && first > lastView) {
      this.viewMonth = toIsoDate(addMonths(first, 1 - this.monthCount));
    }
    this.activeDate = toIsoDate(date);
  }

  private pickDate(date: Date) {
    if (isOutOfRange(date, this.minDate, this.maxDate)) return;
    // A pick in the calendar takes over from typed text, so dismissing afterwards commits nothing,
    // as when nothing was typed.
    this.dropTypedText();

    if (this.isRange) {
      this.pickRangeDay(date);
    } else if (this.hasTime) {
      this.draftStart = toIsoDate(date);
      this.activeDate = this.draftStart;
    } else {
      this.commitValue(this.dayValue(date));
      this.closeCalendar(true);
    }
  }

  /**
   * Sets the end `nextPick` names and keeps the other. Otherwise the day starts a range and its end
   * is next: with nothing next, or when the day would put the end before the start.
   */
  private pickRangeDay(date: Date) {
    const start = parseIsoDate(this.draftStart);
    const end = parseIsoDate(this.draftEnd);
    const iso = toIsoDate(date);

    if (this.nextPick === 'end' && start && date >= start) {
      this.setDraft(this.draftStart, iso);
    } else if (this.nextPick === 'start' && end && date <= end) {
      this.setDraft(iso, this.draftEnd);
    } else {
      this.setDraft(iso, '');
    }
    this.activeDate = iso;
    if (!this.nextPick && this.appliesOnPick) this.onApply();
  }

  /**
   * A date in the footer: its end is the one the next pick sets, and its month comes into view. On a
   * complete range, clicking the marked one again unmarks it, so the next pick starts a new range.
   */
  private onRangeEndClick = (event: MouseEvent) => {
    const button = event.currentTarget as HTMLElement;
    const which = button.dataset.end === 'end' ? 'end' : 'start';
    const complete = !!this.draftStart && !!this.draftEnd;
    this.nextPick = this.nextPick === which && complete ? null : which;
    this.previewDate = '';
    const day = this.nextPick && parseIsoDate(which === 'end' ? this.draftEnd : this.draftStart);
    if (day) this.showDate(clampDate(day, this.minDate, this.maxDate));
    // Safari doesn't focus a clicked button; keep focus in the dialog for Escape and the Tab trap.
    button.focus();
  };

  /** Sets the value from the user, emitting the change event when it differs. */
  private commitValue(next: string, detail: Omit<DatepickerChangeEventDetail, 'value'> = {}) {
    // A preset picked over another that covers the same days leaves the value as it was.
    const changed = next !== (this.value ?? '') || (detail.preset ?? '') !== this.appliedPreset();
    this.timesBeforeTyping = undefined;
    this.committing = true;
    // Before the value, whose watcher reloads an open calendar's draft from both. A commit that
    // changes nothing leaves it, so the consumer's `preset` isn't taken over by a key equal to it.
    if (changed) this.pickedPreset = detail.preset;
    this.value = next;
    this.committing = false;
    this.text = this.fieldText();
    this.textError = '';
    // Always, not only when the value changes: fixing a typo back to the same value has to clear
    // the invalid state the form holds, and the value watcher won't fire for an unchanged value.
    this.updateFormValue();
    if (!changed) return;

    this.pdsDatepickerChange.emit({ value: next, ...detail });
    if (!this.commitFromScript) emitNativeChange(this.el);
  }

  /** The key a range reports: `preferred` when it covers the range, or the first preset that does. */
  private appliedPreset(value = this.value, preferred = this.pickedPreset ?? this.preset): string {
    if (!this.isRange) return '';
    const [start, end] = this.parsedValue(value) ?? [];
    return matchPreset(this.resolvedPresets, start?.date ?? null, end?.date ?? null, preferred)?.key ?? '';
  }

  /**
   * Commits one date, or a range with its start, end and matching preset. Of presets covering the
   * same days, `preferred` is the one to report: by default the one picked in the open calendar,
   * or the applied one.
   */
  private commitParts(
    parts: DateTimeValue[],
    preferred = this.isOpen ? this.draftPreset : (this.pickedPreset ?? this.preset),
  ) {
    if (this.monthDay) {
      this.commitValue(toMonthDay(parts[0].date));
      return;
    }
    if (!this.isRange) {
      this.commitValue(toValueString(parts[0]));
      return;
    }

    const [start, end] = parts;
    const preset = matchPreset(this.resolvedPresets, start.date, end.date, preferred);
    this.commitValue(`${toValueString(start)}/${toValueString(end)}`, {
      start: toValueString(start),
      end: toValueString(end),
      ...(preset ? { preset: preset.key } : {}),
    });
  }

  /** The draft as values, or `null` before a start is picked. A lone start is a one-day range. */
  private draftParts(): DateTimeValue[] | null {
    const startDate = parseIsoDate(this.draftStart);
    if (!startDate) return null;

    const start = this.withTimePicker({ date: startDate, time: this.startTime });
    if (!this.isRange) return [start];

    const end = this.withTimePicker({ date: parseIsoDate(this.draftEnd) ?? startDate, time: this.endTime });
    // An end time before the start time on the same day ends at the start.
    return [start, compareDateTime(end, start) < 0 ? { ...end, time: start.time } : end];
  }

  private onApply = () => {
    const parts = this.draftParts();
    if (!parts) return;

    this.commitParts(parts);
    this.closeCalendar(true);
  };

  /** Cancel empties the field with `clearable`, and otherwise leaves the dates as they were. */
  private onCancel = () => {
    if (this.clearable) {
      this.commitValue('');
    } else {
      this.restoreValueAtOpen();
    }
    this.closeCalendar(true);
  };

  /**
   * Goes back to the value from when the calendar opened, as Cancel and Escape do, and drops any
   * typed text still pending. With Apply showing, typed text isn't committed while focus stays in
   * the datepicker, so usually there's only text to drop; without a footer, text typed in the
   * field is committed when it loses focus, so that commit is undone here.
   */
  private restoreValueAtOpen() {
    const preferred = this.pickedAtOpen ?? this.preset;
    if (
      this.valueAtOpen === (this.value ?? '') &&
      this.appliedPreset(this.valueAtOpen, preferred) === this.appliedPreset()
    ) {
      // Nothing was committed, so nothing to emit.
      this.dropTypedText();
      return;
    }
    const parts = this.parsedValue(this.valueAtOpen);
    if (parts) this.commitParts(parts, preferred);
    else this.commitValue(this.valueAtOpen);
    this.pickedPreset = this.pickedAtOpen;
  }

  private onPresetClick = (event: MouseEvent, preset: ResolvedPreset) => {
    this.setDraft(toIsoDate(preset.start), toIsoDate(preset.end));
    this.draftPreset = preset.key;
    if (this.appliesOnPick && !this.presetByArrow) {
      this.onApply();
      return;
    }
    this.showDate(preset.end, true);
    // Safari doesn't focus a clicked button; keep focus in the dialog for Escape and the Tab trap.
    (event.currentTarget as HTMLElement).focus();
  };

  /** Arrow keys move between the presets, picking each, as in a radio group. Custom range only takes focus. */
  private onPresetsKeyDown = (event: KeyboardEvent) => {
    const step = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[event.key];
    const toEdge = { Home: 'first', End: 'last' }[event.key];
    if (!step && !toEdge) return;

    const radios = Array.from(
      (event.currentTarget as HTMLElement).querySelectorAll<HTMLButtonElement>('[role="radio"]:not([disabled])'),
    );
    const at = radios.indexOf(event.target as HTMLButtonElement);
    const next = toEdge === 'first' ? radios[0] : toEdge === 'last' ? radios[radios.length - 1] : radios[(at + step + radios.length) % radios.length];
    if (!next) return;

    event.preventDefault();
    next.focus();
    if (next.classList.contains('pds-datepicker__preset') && next !== radios[radios.length - 1]) {
      // Arrows select a preset without applying it, even with auto-apply, so every preset and
      // Custom range stay reachable; Enter or Space applies it.
      this.presetByArrow = true;
      next.click();
      this.presetByArrow = false;
    }
  };

  /**
   * Keeps a press on the clear button, by mouse or touch, from blurring the field, so the text
   * typed in it isn't committed before the click empties it.
   */
  private onClearMouseDown = (event: MouseEvent) => {
    event.preventDefault();
  };

  /** The field's clear button: empties the field and returns focus to it. */
  private onClearClick = () => {
    this.commitValue('');
    this.closeCalendar(false);
    void this.inputEl?.setFocus();
  };

  /** "Custom range" points to the calendar, where a range of your own is picked. */
  private onCustomRangeClick = () => {
    this.dialogEl?.querySelector<HTMLElement>('[data-date][tabindex="0"]')?.focus();
  };

  private onDocumentPointerDown = (event: PointerEvent) => {
    const path = event.composedPath();
    if (path.includes(this.el) || (this.portal && path.includes(this.portal.host))) return;

    this.closeCalendar(false);
    // A press on a modal's backdrop lands on its <dialog>. That press dismisses the calendar, the
    // top layer; swallow the click it makes, so the modal under it stays open.
    if ((path[0] as Element | undefined)?.localName === 'dialog') swallowNextClick();
  };

  /** Whether a node is the datepicker, inside it, or in its portaled calendar. */
  private isInside(node: Node | null): boolean {
    if (!node) return false;
    return (
      node === this.el || this.el.contains(node) || !!this.el.shadowRoot?.contains(node) || !!this.portal?.contains(node)
    );
  }

  /**
   * Reports focus arriving from outside. Focus moving within the datepicker never reaches the host:
   * once retargeted, its target and related target are both the host, so the browser skips it.
   */
  private onHostFocusIn = (event: FocusEvent) => {
    this.focusEntered(event);
  };

  /**
   * Focus arriving in the datepicker or its portaled calendar from outside emits pdsFocus, once.
   * Tracked with a flag rather than `relatedTarget`, which is null or retargeted once the calendar
   * is portaled out of the datepicker.
   */
  private focusEntered(event: FocusEvent) {
    if (this.hasFocus) return;
    this.hasFocus = true;
    this.pdsFocus.emit(event);
  }

  /**
   * Once focus settles, whether it left both the datepicker and its calendar: then pdsBlur, once,
   * and the calendar closes if focus went to another control. Focus that fell to the page, as on a
   * click on a blank area or when a focused control is disabled, leaves the calendar open.
   */
  private checkFocusLeft(event: FocusEvent, toControl: boolean) {
    window.setTimeout(() => {
      if (this.el.matches(':focus-within') || this.portal?.host.matches(':focus-within')) return;
      if (toControl) this.closeCalendar(false);
      if (!this.hasFocus) return;
      this.hasFocus = false;
      this.pdsBlur.emit(event);
    });
  }

  /**
   * The calendar is a modal dialog while focus is in it. Opened by a click in the field, focus stays
   * in the field and the calendar is a plain popup beside it. Set on the element rather than through
   * state: focus often moves in from `componentDidRender`, where a state change doesn't re-render.
   */
  private onCalendarFocusIn = (event: FocusEvent) => {
    this.focusEntered(event);
    this.dialogEl?.setAttribute('aria-modal', 'true');
    // The dialog itself takes focus only from a click on a part that can't, as the month heading.
    // Pass it to the active day, so Tab, Shift+Tab and the arrow keys keep working.
    if (event.target === this.dialogEl) {
      this.dialogEl.querySelector<HTMLElement>(`[data-date="${this.activeDate}"]`)?.focus({ preventScroll: true });
    }
  };

  /**
   * The portaled calendar is outside the datepicker, so the host never hears focus leave it: close
   * and report blur from here when focus goes from the calendar to the rest of the page. Checked
   * once focus has settled, with `:focus-within`, rather than from `relatedTarget`, which is
   * retargeted past the datepicker when it sits in another component's shadow root.
   */
  private onCalendarFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;
    if (!next || !this.dialogEl?.contains(next)) this.dialogEl?.removeAttribute('aria-modal');
    // Not gated on the calendar still being open: a press outside closes it on pointerdown, before
    // this focusout, and focus has still left the datepicker.
    this.checkFocusLeft(event, next !== null);
  };

  /** Closes the calendar and reports blur when focus leaves the datepicker, as when tabbing out. */
  private onHostFocusOut = (event: FocusEvent) => {
    const next = event.relatedTarget as Node | null;
    if (next && this.isInside(next)) return;
    this.checkFocusLeft(event, next !== null);
  };

  private startPositioning() {
    const reference = this.fieldReference();
    const floating = this.dialogEl;
    if (!reference || !floating) return;

    this.cleanupAutoUpdate = autoUpdate(reference, floating, () => {
      computePosition(reference, floating, {
        placement: this.placement,
        strategy: 'fixed',
        middleware: [
          offset(4),
          flip({ padding: VIEWPORT_PADDING }),
          // Before size, so size offers the whole window's width: the calendar slides rather than shrinks.
          shift({ padding: VIEWPORT_PADDING }),
          // Never larger than the window: the calendar scrolls instead, with its footer pinned. With
          // little room on either side it keeps a usable height and may cover its own field.
          size({
            padding: VIEWPORT_PADDING,
            apply({ availableWidth, availableHeight, elements }) {
              const windowHeight = window.innerHeight - VIEWPORT_PADDING * 2;
              const height = Math.max(availableHeight, Math.min(windowHeight, CALENDAR_MIN_HEIGHT));
              Object.assign(elements.floating.style, {
                maxHeight: `${Math.max(0, height)}px`,
                maxWidth: `${Math.max(0, availableWidth)}px`,
              });
            },
          }),
          // Again after size, on both axes: a calendar kept at its least height slides to fit, over its field.
          shift({ padding: VIEWPORT_PADDING, crossAxis: true }),
          hide(),
        ],
      }).then(({ x, y, middlewareData }) => {
        // Hidden once the field scrolls out of view, as behind a modal's header, rather than floating free.
        const hidden = !!middlewareData.hide?.referenceHidden;
        Object.assign(floating.style, { left: `${x}px`, top: `${y}px`, visibility: hidden ? 'hidden' : 'visible' });
        this.flushActiveDayFocus();
      });
    });
  }

  private stopPositioning() {
    this.cleanupAutoUpdate?.();
    this.cleanupAutoUpdate = undefined;
  }

  /** The field's box, so the calendar lines up with it rather than with the label or messages. */
  private fieldReference(): Element | undefined {
    return this.inputEl?.shadowRoot?.querySelector('.pds-input__field-wrapper') ?? this.inputEl;
  }

  // Inner pds-input events stay inside: the datepicker reports its own change, as a date.
  private stopInnerEvent = (event: Event) => event.stopPropagation();

  /** A click in the field opens the calendar beside it; the button inside toggles it on its own. */
  private onFieldClick = (event: MouseEvent) => {
    // The calendar and clear buttons sit in the field but act on their own.
    const path = event.composedPath();
    if ((this.triggerEl && path.includes(this.triggerEl)) || (this.clearEl && path.includes(this.clearEl))) return;

    // A click on the label is forwarded to the input as a second click; skip that one too.
    const label = this.inputEl?.shadowRoot?.querySelector('label');
    if (label && path.includes(label)) {
      this.skipForwardedClick = true;
      window.setTimeout(() => (this.skipForwardedClick = false));
      return;
    }
    if (this.skipForwardedClick) {
      this.skipForwardedClick = false;
      return;
    }

    // Only the field's box: not its helper or error message.
    const field = this.fieldReference();
    if (field && field !== this.inputEl && !path.includes(field)) return;
    this.openCalendar(false);
  };

  /** Typing a date or range the calendar can show moves the open calendar to it. */
  private onTextInput = (event: CustomEvent<InputInputEventDetail>) => {
    event.stopPropagation();
    this.text = String(event.detail.value ?? '');
    if (!this.isOpen) return;

    const parts = this.parseText(this.text);
    if (!parts) return;
    const [startTime, endTime] = [this.startTime, this.endTime];
    // The times before the typed text changed them, for a pick in the calendar to go back to.
    this.timesBeforeTyping ??= [startTime, endTime];
    this.loadDraft(parts);
    if (this.hasTime) {
      // A time picked in the calendar survives typing that doesn't change the time: text with no
      // time, as a date part-way typed, or with the time as committed.
      const format = this.resolvedFormat;
      const locale = this.resolvedLocale;
      const typed = this.isRange ? parseRangeText(this.text, format, locale) : [parseFieldText(this.text, format, locale)];
      const committed = this.parsedValue();
      const keeps = (i: number) => !typed?.[i]?.time || typed[i]?.time === committed?.[i]?.time;
      if (keeps(0)) this.startTime = startTime;
      if (this.isRange && keeps(1)) this.endTime = endTime;
    }
    this.showDate(parts[parts.length - 1].date);
  };

  private onTextChange = (event: Event) => {
    event.stopPropagation();
    if (!this.isOpen || !this.hasFooter) {
      this.commitText();
      return;
    }
    // With Apply showing, typed text is pending in the draft while focus stays in the datepicker
    // (the calendar button, or the calendar): Apply commits it, Cancel or Escape drops it, and
    // closing any other way commits it. Checked once focus settles.
    window.setTimeout(() => {
      if (this.isOpen && (this.el.matches(':focus-within') || this.portal?.host.matches(':focus-within'))) return;
      this.commitPendingText();
    });
  };

  /**
   * Commits text typed while the calendar was open, when it closes without Apply or Cancel. A
   * valid date or range commits the draft, which also holds a time picked in the calendar; text
   * that isn't one is read as typed, so the field shows its error.
   */
  private commitPendingText() {
    if (this.text === this.fieldText()) return;
    const parts = this.parseText(this.text) ? this.draftParts() : null;
    if (parts) this.commitParts(parts);
    else this.commitText();
  }

  /** The typed text as a date or range, or `null` if it isn't one; it may be outside `min` and `max`. */
  private readText(text: string): DateTimeValue[] | null {
    const format = this.resolvedFormat;
    const locale = this.resolvedLocale;
    const parts = this.monthDay
      ? [parseMonthDayText(text, format, locale)]
      : this.isRange
        ? parseRangeText(text, format, locale)
        : [parseFieldText(text, format, locale)];
    if (!parts || parts.some((part) => !part)) return null;
    return parts.map((part, i) => this.withTimePicker(part, i === 1 ? DEFAULT_END_TIME : DEFAULT_START_TIME));
  }

  /** The typed text as a date or range that can be picked, or `null`. */
  private parseText(text: string): DateTimeValue[] | null {
    const parts = this.readText(text);
    return parts && !this.rangeError(parts) ? parts : null;
  }

  /** Whether any of these dates is before `min` or after `max`. */
  private rangeError(parts: DateTimeValue[]): DateError {
    if (this.minDate && parts.some((part) => part.date < this.minDate)) return 'min';
    if (this.maxDate && parts.some((part) => part.date > this.maxDate)) return 'max';
    return '';
  }

  /** What's wrong with the committed value, as one set in code: not a date, or out of range. */
  private valueError(): DateError {
    if (!this.value) return '';
    const parts = this.parsedValue();
    return parts ? this.rangeError(parts) : 'format';
  }

  private commitText() {
    const text = this.text.trim();
    if (text === '') {
      this.commitValue('');
      return;
    }

    const parts = this.readText(text);
    const error = parts ? this.rangeError(parts) : 'format';
    if (parts && !error) {
      this.commitParts(parts);
    } else {
      this.textError = error;
      this.updateFormValue();
    }
  }

  private onTextKeyDown = (event: CustomEvent<KeyboardEvent>) => {
    event.stopPropagation();
    const key = event.detail;
    if (isImeKey(key)) {
      // The IME's Escape only cancels its composition, but a modal or popover around the open
      // calendar would close on it, so it's prevented and stopped as the calendar's own Escape is.
      if (key.key === 'Escape' && this.isOpen) {
        key.preventDefault();
        key.stopPropagation();
      }
      return;
    }
    if (key.altKey && key.key === 'ArrowDown') {
      key.preventDefault();
      if (this.isOpen) {
        this.focusActiveDay = true;
        this.flushActiveDayFocus();
      } else {
        this.openCalendar(true);
      }
    } else if (key.key === 'Enter' && this.isOpen) {
      // Enter commits and closes. With Apply showing it does what Apply does, committing the
      // pending selection, typed or picked in the calendar. Typed text that isn't a date stays,
      // marked invalid.
      if (!this.hasFooter || (this.text !== this.fieldText() && !this.parseText(this.text))) {
        this.commitText();
      } else {
        const parts = this.draftParts();
        if (parts) this.commitParts(parts);
      }
      this.closeCalendar(false);
    } else if (key.key === 'Escape' && this.isOpen) {
      // Stop the field's own keydown, or a modal, popover or filter around the datepicker closes
      // too. pdsKeyDown is emitted during that keydown, so it can still be stopped here.
      key.preventDefault();
      key.stopPropagation();
      // Escape dismisses what was typed too, so the next blur doesn't commit it.
      this.restoreValueAtOpen();
      this.closeCalendar(false);
    }
  };

  /**
   * The calendar button's keys. Escape closes an open calendar, as in the field and the calendar,
   * and is stopped there, so a modal or popover around the datepicker stays open. Tab goes into a
   * calendar a click in the field opened: it's portaled to the end of the page, so Tab would
   * otherwise skip past it.
   */
  private onTriggerKeyDown = (event: KeyboardEvent) => {
    if (!this.isOpen) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      this.restoreValueAtOpen();
      this.closeCalendar(false);
      return;
    }
    // A calendar that isn't placed and shown, as when the field is scrolled out of view, can't take
    // focus; let Tab move on from the trigger as usual.
    if (event.key !== 'Tab' || event.shiftKey || this.dialogEl?.style.visibility !== 'visible') return;
    event.preventDefault();
    this.focusActiveDay = true;
    this.flushActiveDayFocus();
  };

  private onTriggerClick = () => {
    if (this.isOpen) {
      this.closeCalendar(true);
    } else {
      this.openCalendar(true);
    }
  };

  /** Whether the month before (`-1`) or after (`1`) the ones on view has a day in range. */
  private canShowMonth(direction: -1 | 1): boolean {
    const view = parseIsoDate(this.viewMonth) ?? this.now;
    if (direction < 0) return !this.minDate || addDays(view, -1) >= this.minDate;
    return !this.maxDate || addMonths(view, this.monthCount) <= this.maxDate;
  }

  private showMonth(event: MouseEvent, direction: -1 | 1) {
    const view = parseIsoDate(this.viewMonth) ?? this.now;
    const active = parseIsoDate(this.activeDate) ?? this.now;
    this.viewMonth = toIsoDate(this.inView(addMonths(view, direction)));
    this.activeDate = toIsoDate(clampDate(this.inView(addMonths(active, direction)), this.minDate, this.maxDate));

    if (this.canShowMonth(direction)) {
      // Safari doesn't focus a clicked button; without this, focus falls to the page and Escape and
      // the Tab trap stop working.
      (event.currentTarget as HTMLElement).focus();
    } else {
      // The button is about to be disabled, which would drop focus.
      this.focusActiveDay = true;
    }
  }

  /** Shows the chosen month in the calendar at `index`, from the month or year dropdown. */
  private jumpTo(index: number, year: number, month: number) {
    const target = clampDate(new Date(Date.UTC(year, month, 1)), this.minDate, this.maxDate);
    this.viewMonth = toIsoDate(addMonths(firstOfMonth(target), -index));

    const active = parseIsoDate(this.activeDate) ?? target;
    const day = Math.min(active.getUTCDate(), new Date(Date.UTC(year, month + 1, 0)).getUTCDate());
    this.activeDate = toIsoDate(clampDate(new Date(Date.UTC(year, month, day)), this.minDate, this.maxDate));
  }

  /**
   * Drops text typed in the field and not committed, showing the committed value again. pds-input
   * is set directly: when typing and this land in one frame, the rendered text never changed.
   */
  private dropTypedText() {
    // Typed text may have set the times too; they go back with it.
    if (this.timesBeforeTyping) [this.startTime, this.endTime] = this.timesBeforeTyping;
    this.timesBeforeTyping = undefined;
    if (this.text === this.fieldText() && !this.textError) return;
    this.text = this.fieldText();
    if (this.inputEl) this.inputEl.value = this.text;
    this.textError = '';
    this.updateFormValue();
  }

  private onDialogKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      // As Cancel: the dates go back to how they were when the calendar opened.
      this.restoreValueAtOpen();
      this.closeCalendar(true);
    } else if (event.key === 'Tab') {
      this.trapTab(event);
    }
  };

  /** Keeps Tab within the calendar while it's open, as in a modal dialog. */
  private trapTab(event: KeyboardEvent) {
    const focusable = Array.from(
      this.dialogEl?.querySelectorAll<HTMLElement>(
        'button:not([disabled]):not([tabindex="-1"]), select:not([disabled]), [data-date][tabindex="0"]',
      ) ?? [],
    );
    if (focusable.length === 0) return;

    // The calendar may be in the portal's shadow root, so ask its own root what has focus.
    const current = (this.dialogEl?.getRootNode() as Document | ShadowRoot | undefined)?.activeElement;
    const first = focusable[0];
    const last = focusable[focusable.length - 1];
    if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    }
  }

  private onGridKeyDown = (event: KeyboardEvent) => {
    const active = parseIsoDate(this.activeDate);
    if (!active) return;

    const rtl = getComputedStyle(this.el).direction === 'rtl';
    // Month-day mode's rows start on the 1st, not on a weekday.
    const column = this.monthDay ? (active.getUTCDate() - 1) % 7 : weekdayColumn(active, this.weekStart);
    let next: Date | null = null;

    switch (event.key) {
      case 'ArrowLeft':
        next = addDays(active, rtl ? 1 : -1);
        break;
      case 'ArrowRight':
        next = addDays(active, rtl ? -1 : 1);
        break;
      case 'ArrowUp':
        next = addDays(active, -7);
        break;
      case 'ArrowDown':
        next = addDays(active, 7);
        break;
      case 'Home':
        next = addDays(active, -column);
        break;
      case 'End': {
        // Month-day mode's rows don't carry into the next month, so End stops at the month's last day.
        const lastColumn = this.monthDay
          ? Math.min(6, daysInMonth(active.getUTCFullYear(), active.getUTCMonth()) - active.getUTCDate() + column)
          : 6;
        next = addDays(active, lastColumn - column);
        break;
      }
      case 'PageUp':
        // Month-day mode has no year to jump by, so Shift+PageUp stays put rather than passing
        // through a real, possibly non-leap year and clamping Feb 29 to the 28th.
        next = event.shiftKey && this.monthDay ? active : addMonths(active, event.shiftKey ? -12 : -1);
        break;
      case 'PageDown':
        next = event.shiftKey && this.monthDay ? active : addMonths(active, event.shiftKey ? 12 : 1);
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        this.pickDate(active);
        if (this.hasFooter) this.focusActiveDay = true;
        return;
      default:
        return;
    }

    event.preventDefault();
    const target = clampDate(this.inView(next), this.minDate, this.maxDate);
    this.showDate(target);
    if (this.isRange) this.previewDate = toIsoDate(target);
    this.focusActiveDay = true;
  };

  /** The day under an event in a grid, from its cell. */
  private dayFromEvent(event: Event): Date | null {
    const cell = (event.target as HTMLElement | null)?.closest?.('[data-date]') as HTMLElement | null;
    return parseIsoDate(cell?.dataset.date);
  }

  // One handler per grid rather than per day, so hovering doesn't rebuild 84 closures each render.
  private onGridClick = (event: MouseEvent) => {
    const date = this.dayFromEvent(event);
    if (date) this.pickDate(date);
  };

  private onGridPointerOver = (event: PointerEvent) => {
    if (!this.isRange || !this.keptEnd()) return;
    const date = this.dayFromEvent(event);
    const iso = date && toIsoDate(date);
    if (iso && iso !== this.previewDate) this.previewDate = iso;
  };

  /**
   * The preview follows the pointer and the keyboard in the months. Leaving them shows the draft
   * again, unless the pointer leaves with focus still on a day: the preview goes back to that day.
   */
  private onGridLeave = (event: PointerEvent | FocusEvent) => {
    const next = event.relatedTarget as Element | null;
    if (next?.closest?.('.pds-datepicker__grid')) return;
    const root = (event.currentTarget as HTMLElement).getRootNode() as ShadowRoot | Document;
    const focusOnDay = event.type === 'pointerleave' && !!root.activeElement?.closest('.pds-datepicker__grid');
    this.previewDate = focusOnDay ? this.activeDate : '';
  };

  /**
   * Submits the value and reports validity to the form, as pds-input does: `required` with no
   * value, or typed text that isn't a date, blocks submission.
   */
  private updateFormValue() {
    if (isSpecTest() || !this.internals?.setFormValue) return;
    this.internals.setFormValue(this.value || null);
    if (!this.internals.setValidity) return;
    if (!this.isInteractive) {
      this.internals.setValidity({});
      return;
    }

    const anchor = this.inputEl?.shadowRoot?.querySelector('input') ?? undefined;
    const error = this.textError || this.valueError();
    if (error === 'format') {
      this.internals.setValidity({ badInput: true }, this.errorText(error), anchor);
    } else if (error === 'min') {
      this.internals.setValidity({ rangeUnderflow: true }, this.errorText(error), anchor);
    } else if (error === 'max') {
      this.internals.setValidity({ rangeOverflow: true }, this.errorText(error), anchor);
    } else if (this.required && !this.value) {
      this.internals.setValidity({ valueMissing: true }, anchor?.validationMessage || this.errorText('format'), anchor);
    } else {
      this.internals.setValidity({});
    }
  }

  private errorText(error: DateError): string | undefined {
    if (error === 'format') return messageOr(this.invalidDateMessage, DEFAULT_INVALID_DATE_MESSAGE);
    if (error === 'min') return this.boundMessage(messageOr(this.minDateMessage, DEFAULT_MIN_DATE_MESSAGE), this.minDate);
    if (error === 'max') return this.boundMessage(messageOr(this.maxDateMessage, DEFAULT_MAX_DATE_MESSAGE), this.maxDate);
  }

  /** A min or max message with its date, in the field's format. */
  private boundMessage(template: string, bound: Date | null): string {
    const date = bound ? toFieldText({ date: bound, time: null }, this.format || undefined, this.resolvedLocale) : '';
    return formatMessage(template, { date });
  }

  formResetCallback() {
    this.value = '';
    // The value may already be empty, so its watcher wouldn't clear typed text.
    this.text = '';
    this.textError = '';
    this.closeCalendar(false, { fromScript: true });
    this.updateFormValue();
  }

  /** Disabling the datepicker, or making it read-only, while the calendar is open closes it. */
  @Watch('disabled')
  @Watch('readonly')
  protected interactivityChanged() {
    if (!this.isInteractive) this.closeCalendar(false, { fromScript: true });
    this.updateFormValue();
    this.recheckValidity = this.isInteractive;
  }

  formDisabledCallback(disabled: boolean) {
    this.disabled = disabled;
    if (disabled) this.closeCalendar(false, { fromScript: true });
  }

  formStateRestoreCallback(state: string | FormData | null) {
    if (typeof state === 'string') this.value = state;
  }

  private triggerAccessibleName(locale: string): string {
    const parts = this.parsedValue();
    if (!parts) return this.triggerLabel;

    const dates = parts.map((part) => formatDate(part.date, locale, this.monthDay ? MONTH_AND_DAY : FULL_DATE));
    return `${this.triggerLabel}, ${dates.join(RANGE_SEPARATOR)}`;
  }

  /**
   * The range to highlight: the chosen one, or the previewed day against the end the next pick
   * keeps. A day on the wrong side of that end previews no band, as picking it starts a new range.
   */
  private highlightedRange(): [Date | null, Date | null] {
    const start = parseIsoDate(this.draftStart);
    const end = parseIsoDate(this.draftEnd);
    const preview = parseIsoDate(this.previewDate);
    if (preview && start && this.nextPick === 'end') return [start, preview > start ? preview : null];
    if (preview && end && this.nextPick === 'start') return [preview < end ? preview : null, end];
    return [start, end];
  }

  /** Range mode: the end the next pick keeps, which a hovered day is previewed against. */
  private keptEnd(): string {
    if (this.nextPick === 'end') return this.draftStart;
    if (this.nextPick === 'start') return this.draftEnd;
    return '';
  }

  /** The day shown as selected: the draft, which opens as the committed day and follows typing. */
  private selectedDay(): Date | null {
    if (this.isRange) return null;
    return parseIsoDate(this.draftStart);
  }

  private renderMonthHeading(view: Date, index: number, locale: string, headingId: string) {
    const heading = formatDate(view, locale, this.monthDay ? { month: 'long' } : { month: 'long', year: 'numeric' });
    // Only the first month announces itself as it changes; two months move together.
    const live = index === 0 ? 'polite' : null;
    if (!this.showDropdowns || this.monthDay) {
      return (
        <div class="pds-datepicker__heading" id={headingId} aria-live={live}>
          {heading}
        </div>
      );
    }

    const year = view.getUTCFullYear();
    const month = view.getUTCMonth();
    const min = this.minDate;
    const max = this.maxDate;
    const thisYear = today().getUTCFullYear();
    const firstYear = min ? min.getUTCFullYear() : thisYear - DROPDOWN_YEARS;
    const lastYear = max ? max.getUTCFullYear() : thisYear + DROPDOWN_YEARS;
    const monthName = dateFormatter(locale, { month: 'long' });
    const yearName = dateFormatter(locale, { year: 'numeric' });

    return (
      <div class="pds-datepicker__dropdowns">
        <span class="visually-hidden" id={headingId} aria-live={live}>
          {heading}
        </span>
        <span class="pds-datepicker__select-wrap">
          <select
            class="pds-datepicker__heading-select"
            aria-label={this.monthLabel}
            onChange={(event) => this.jumpTo(index, year, Number((event.target as HTMLSelectElement).value))}
          >
            {Array.from({ length: 12 }, (_, m) => {
              const outside =
                (!!min && new Date(Date.UTC(year, m + 1, 0)) < min) || (!!max && new Date(Date.UTC(year, m, 1)) > max);
              return (
                <option value={String(m)} selected={m === month} disabled={outside}>
                  {monthName.format(new Date(Date.UTC(year, m, 1)))}
                </option>
              );
            })}
          </select>
          <pds-icon class="pds-datepicker__select-caret" icon={caretDown} size="small" aria-hidden="true" />
        </span>
        <span class="pds-datepicker__select-wrap">
          <select
            class="pds-datepicker__heading-select"
            aria-label={this.yearLabel}
            onChange={(event) => this.jumpTo(index, Number((event.target as HTMLSelectElement).value), month)}
          >
            {Array.from({ length: Math.max(lastYear, year) - Math.min(firstYear, year) + 1 }, (_, i) => {
              const y = Math.min(firstYear, year) + i;
              return (
                <option value={String(y)} selected={y === year}>
                  {yearName.format(new Date(Date.UTC(y, 0, 1)))}
                </option>
              );
            })}
          </select>
          <pds-icon class="pds-datepicker__select-caret" icon={caretDown} size="small" aria-hidden="true" />
        </span>
      </div>
    );
  }

  private renderMonth(view: Date, index: number, locale: string) {
    const year = view.getUTCFullYear();
    const month = view.getUTCMonth();
    const min = this.minDate;
    const max = this.maxDate;
    const selected = this.selectedDay();
    const [rangeStart, rangeEnd] = this.isRange ? this.highlightedRange() : [null, null];
    const now = this.now;
    const fullDate = dateFormatter(locale, this.monthDay ? MONTH_AND_DAY : FULL_DATE);
    const dayNumber = dateFormatter(locale, { day: 'numeric' });
    const headingId = `${this.baseId}-calendar-heading-${index}`;
    const isFirst = index === 0;
    const isLast = index === this.monthCount - 1;

    return (
      <div class="pds-datepicker__month">
        <div class="pds-datepicker__header">
          {isFirst ? (
            <button
              type="button"
              class="pds-datepicker__nav pds-datepicker__nav--previous"
              aria-label={this.previousMonthLabel}
              disabled={!this.canShowMonth(-1)}
              onClick={(event) => this.showMonth(event, -1)}
            >
              <pds-icon icon={caretLeft} aria-hidden="true" />
            </button>
          ) : (
            <span class="pds-datepicker__nav-spacer" />
          )}
          {this.renderMonthHeading(view, index, locale, headingId)}
          {isLast ? (
            <button
              type="button"
              class="pds-datepicker__nav pds-datepicker__nav--next"
              aria-label={this.nextMonthLabel}
              disabled={!this.canShowMonth(1)}
              onClick={(event) => this.showMonth(event, 1)}
            >
              <pds-icon icon={caretRight} aria-hidden="true" />
            </button>
          ) : (
            <span class="pds-datepicker__nav-spacer" />
          )}
        </div>

        <table
          class="pds-datepicker__grid"
          role="grid"
          aria-labelledby={headingId}
          aria-multiselectable={this.isRange ? 'true' : null}
          onKeyDown={this.onGridKeyDown}
          onClick={this.onGridClick}
          onPointerOver={this.onGridPointerOver}
          onPointerLeave={this.onGridLeave}
          onFocusout={this.onGridLeave}
        >
          {!this.monthDay && (
            <thead>
              <tr>
                {weekdayNames(locale, this.weekStart).map((name) => (
                  <th scope="col" class="pds-datepicker__weekday">
                    <span aria-hidden="true">{name.short}</span>
                    <span class="visually-hidden">{name.long}</span>
                  </th>
                ))}
              </tr>
            </thead>
          )}
          <tbody>
            {(this.monthDay ? monthDayRows(month) : monthWeeks(year, month, this.weekStart)).map((week) => (
              <tr>
                {week.map((date, column) => {
                  if (!date) return <td class="pds-datepicker__day pds-datepicker__day--empty" />;

                  const iso = toIsoDate(date);
                  const unavailable = isOutOfRange(date, min, max);
                  const isEndpoint = isSameDay(date, rangeStart) || isSameDay(date, rangeEnd);
                  // A range's ends are capped on their outer side; a lone day stays round.
                  const spansDays = !!rangeStart && !!rangeEnd && !isSameDay(rangeStart, rangeEnd);
                  const inRange = !!rangeStart && !!rangeEnd && date >= rangeStart && date <= rangeEnd;
                  const isSelected = isSameDay(date, selected) || isEndpoint || inRange;
                  const isToday = isSameDay(date, now);
                  return (
                    <td
                      class={{
                        'pds-datepicker__day': true,
                        'pds-datepicker__day--selected': isSameDay(date, selected) || isEndpoint,
                        'pds-datepicker__day--in-range': inRange && !isEndpoint,
                        'pds-datepicker__day--range-start': spansDays && isSameDay(date, rangeStart),
                        'pds-datepicker__day--range-end': spansDays && isSameDay(date, rangeEnd),
                        'pds-datepicker__day--row-start': inRange && column === 0,
                        'pds-datepicker__day--row-end': inRange && column === 6,
                        'pds-datepicker__day--today': isToday,
                        'pds-datepicker__day--disabled': unavailable,
                      }}
                      data-date={iso}
                      tabindex={iso === this.activeDate ? '0' : '-1'}
                      aria-label={fullDate.format(date)}
                      aria-selected={isSelected ? 'true' : null}
                      aria-current={isToday ? 'date' : null}
                      aria-disabled={unavailable ? 'true' : null}
                    >
                      {dayNumberText(dayNumber, date)}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>

        {this.hasTime && this.timesUnderMonth(index).map((which) => this.renderTime(which, locale))}
      </div>
    );
  }

  /**
   * The time pickers under a month: the start time under the first and the end time under the
   * second, or both under the one month a narrow range shows.
   */
  private timesUnderMonth(index: number): ('start' | 'end')[] {
    if (!this.isRange) return ['start'];
    if (this.monthCount === 1) return ['start', 'end'];
    return [index === 0 ? 'start' : 'end'];
  }

  /** Hour, minute and (on a 12-hour clock) AM/PM pickers for the start or end time. */
  private renderTime(which: 'start' | 'end', locale: string) {
    // The end shows the time Apply saves: on one day, an end before the start ends at the start.
    const time = which === 'start' ? this.startTime : this.draftParts()?.[1]?.time ?? this.endTime;
    const [hours, minutes] = splitTime(time);
    const clock = clockFor(locale);
    const step = Math.max(1, Math.min(60, Math.floor(this.minuteIncrement) || 1));
    // Not `h`: that's the JSX factory.
    const setTime = (hour: number, minute: number) => {
      const time = joinTime(hour, minute);
      if (which === 'start') this.startTime = time;
      else this.endTime = time;
      // A time chosen here after typing stays when a pick later drops the typed text.
      if (this.timesBeforeTyping) this.timesBeforeTyping[which === 'start' ? 0 : 1] = time;
    };
    const groupLabel = !this.isRange ? this.timeLabel : which === 'start' ? this.startTimeLabel : this.endTimeLabel;
    const isPm = hours >= 12;
    const hourOptions = clock.hour12 ? Array.from({ length: 12 }, (_, i) => i + 1) : Array.from({ length: 24 }, (_, i) => i);
    const shownHour = clock.hour12 ? hours % 12 || 12 : hours;
    const minuteOptions = Array.from({ length: Math.ceil(60 / step) }, (_, i) => i * step);
    // A time off the step stays listed, so the select never shows a different minute than the value.
    if (!minuteOptions.includes(minutes)) minuteOptions.push(minutes);
    minuteOptions.sort((a, b) => a - b);

    const labelId = `${this.baseId}-time-${which}`;

    return (
      <div class="pds-datepicker__time" role="group" aria-labelledby={labelId}>
        <span class="pds-datepicker__time-label" id={labelId}>
          {groupLabel}
        </span>
        <span class="pds-datepicker__time-field">
          <select
            class="pds-datepicker__time-select"
            aria-label={this.hourLabel}
            onChange={(event) => {
              const picked = Number((event.target as HTMLSelectElement).value);
              setTime(clock.hour12 ? (picked % 12) + (isPm ? 12 : 0) : picked, minutes);
            }}
          >
            {hourOptions.map((hour) => (
              <option value={String(hour)} selected={hour === shownHour}>
                {clock.hour12 ? String(hour) : String(hour).padStart(2, '0')}
              </option>
            ))}
          </select>
          <span class="pds-datepicker__time-separator" aria-hidden="true">
            :
          </span>
          <select
            class="pds-datepicker__time-select"
            aria-label={this.minuteLabel}
            onChange={(event) => setTime(hours, Number((event.target as HTMLSelectElement).value))}
          >
            {minuteOptions.map((m) => (
              <option value={String(m)} selected={m === minutes}>
                {String(m).padStart(2, '0')}
              </option>
            ))}
          </select>
          {clock.hour12 && (
            <select
              class="pds-datepicker__time-select pds-datepicker__time-select--period"
              aria-label={this.periodLabel}
              onChange={(event) => {
                const pm = (event.target as HTMLSelectElement).value === 'pm';
                setTime((hours % 12) + (pm ? 12 : 0), minutes);
              }}
            >
              <option value="am" selected={!isPm}>
                {clock.am}
              </option>
              <option value="pm" selected={isPm}>
                {clock.pm}
              </option>
            </select>
          )}
        </span>
      </div>
    );
  }

  private renderPresets() {
    const presets = this.resolvedPresets;
    if (presets.length === 0) return null;

    const current = matchPreset(presets, parseIsoDate(this.draftStart), parseIsoDate(this.draftEnd), this.draftPreset);
    const isCustom = !current && !!this.draftStart;
    // One choice of range: a radio group, with one Tab stop on the checked choice and arrows between.
    // A disabled preset can't take focus, so the stop moves to the first one that can, or Custom range.
    const canPick = (preset: ResolvedPreset) => presetInRange(preset, this.minDate, this.maxDate);
    const tabStop = current && canPick(current) ? current : isCustom ? 'custom' : presets.find(canPick) ?? 'custom';
    return (
      <div class="pds-datepicker__presets-column">
        <ul
          class="pds-datepicker__presets"
          part="presets"
          role="radiogroup"
          aria-label={this.presetsLabel}
          onKeyDown={this.onPresetsKeyDown}
        >
          {presets.map((preset) => {
            const isCurrent = preset === current;
            return (
              <li role="none">
                <button
                  type="button"
                  role="radio"
                  class={{ 'pds-datepicker__preset': true, 'pds-datepicker__preset--selected': isCurrent }}
                  aria-checked={isCurrent ? 'true' : 'false'}
                  tabindex={preset === tabStop ? '0' : '-1'}
                  disabled={!presetInRange(preset, this.minDate, this.maxDate)}
                  onClick={(event) => this.onPresetClick(event, preset)}
                >
                  <span>{preset.label}</span>
                  {isCurrent && <pds-icon icon={check} aria-hidden="true" />}
                </button>
              </li>
            );
          })}
          <li role="none">
            <button
              type="button"
              role="radio"
              class={{ 'pds-datepicker__preset': true, 'pds-datepicker__preset--selected': isCustom }}
              aria-checked={isCustom ? 'true' : 'false'}
              tabindex={tabStop === 'custom' ? '0' : '-1'}
              onClick={this.onCustomRangeClick}
            >
              <span>{this.customRangeLabel}</span>
              {isCustom && <pds-icon icon={check} aria-hidden="true" />}
            </button>
          </li>
        </ul>
      </div>
    );
  }

  /** What Apply would set, in the field's format: shown in the footer, and announced as it changes. */
  private selectionText(): string {
    const parts = this.draftParts();
    if (!parts) return '';
    const format = this.resolvedFormat;
    const locale = this.resolvedLocale;
    if (this.isRange && !this.draftEnd) return `${toFieldText(parts[0], format, locale)}${RANGE_SEPARATOR}`;
    return parts.map((part) => toFieldText(part, format, locale)).join(RANGE_SEPARATOR);
  }

  /** One end of the range in the footer: a button that makes it the end the next pick sets. */
  private renderRangeEnd(which: 'start' | 'end', label: string, text: string | undefined) {
    return (
      <button
        type="button"
        class={{ 'pds-datepicker__range-toggle': true, 'pds-datepicker__range-toggle--empty': !text }}
        data-end={which}
        aria-pressed={this.nextPick === which ? 'true' : 'false'}
        aria-label={text ? `${label}, ${text}` : label}
        disabled={which === 'end' && !this.draftStart}
        onClick={this.onRangeEndClick}
      >
        {text || label}
      </button>
    );
  }

  /** The range's start and end in the footer, with the range announced as it changes. */
  private renderRangeEnds(parts: DateTimeValue[] | null) {
    const format = this.resolvedFormat;
    const locale = this.resolvedLocale;
    const start = parts ? toFieldText(parts[0], format, locale) : undefined;
    const end = parts && this.draftEnd ? toFieldText(parts[1], format, locale) : undefined;

    return (
      <div class="pds-datepicker__selection pds-datepicker__selection--range">
        {this.renderRangeEnd('start', this.startDateLabel, start)}
        <span aria-hidden="true">{RANGE_SEPARATOR.trim()}</span>
        {this.renderRangeEnd('end', this.endDateLabel, end)}
        <span class="visually-hidden" aria-live="polite">
          {start ? `${start}${RANGE_SEPARATOR}${end ?? ''}` : ''}
        </span>
      </div>
    );
  }

  private renderFooter() {
    const parts = this.draftParts();

    return (
      <div class="pds-datepicker__footer">
        {this.isRange ? (
          this.renderRangeEnds(parts)
        ) : (
          <span class="pds-datepicker__selection" aria-live="polite">
            {this.selectionText()}
          </span>
        )}
        <div class="pds-datepicker__actions">
          <button type="button" class="pds-datepicker__action" onClick={this.onCancel}>
            {this.clearable ? this.clearLabel : this.cancelLabel}
          </button>
          <button
            type="button"
            class="pds-datepicker__action pds-datepicker__action--primary"
            disabled={!parts}
            onClick={this.onApply}
          >
            {this.applyLabel}
          </button>
        </div>
      </div>
    );
  }

  private renderCalendar(locale: string) {
    const view = parseIsoDate(this.viewMonth) ?? this.now;
    const months = Array.from({ length: this.monthCount }, (_, i) => addMonths(view, i));

    return (
      <div
        class={{ 'pds-datepicker__dialog': true, 'pds-datepicker__dialog--range': this.isRange }}
        id={`${this.baseId}-calendar`}
        role="dialog"
        // A click on a part that can't take focus, as the month heading, focuses the dialog
        // rather than dropping focus to the page, which would report blur mid-selection.
        tabindex="-1"
        aria-labelledby={this.isRange ? null : `${this.baseId}-calendar-heading-0`}
        aria-label={this.isRange ? this.label || this.triggerLabel : null}
        part="calendar"
        ref={(el) => (this.dialogEl = el)}
        onKeyDown={this.onDialogKeyDown}
        onFocusin={this.onCalendarFocusIn}
        onFocusout={this.onCalendarFocusOut}
      >
        {this.isRange && this.renderPresets()}
        <div class="pds-datepicker__panel">
          <div class="pds-datepicker__months">{months.map((month, index) => this.renderMonth(month, index, locale))}</div>
          {this.hasFooter && this.renderFooter()}
          {this.appliesOnPick && (
            // With no footer, still announce the start once it's picked, so it's clear an end comes next.
            <span class="visually-hidden" aria-live="polite">
              {this.selectionText()}
            </span>
          )}
        </div>
      </div>
    );
  }

  render() {
    const locale = this.resolvedLocale;
    // A field that can't be edited shows no date error of its own: the user couldn't fix it.
    const error = this.isInteractive ? this.textError || this.valueError() : '';

    return (
      <Host
        class={{ 'pds-datepicker--range': this.isRange, 'pds-datepicker--time': this.hasTime }}
        full-width={this.fullWidth ? 'true' : null}
        onFocusin={this.onHostFocusIn}
        onFocusout={this.onHostFocusOut}
      >
        <pds-input
          ref={(el) => (this.inputEl = el)}
          componentId={this.baseId}
          label={this.label}
          hideLabel={this.hideLabel}
          helperMessage={this.helperMessage}
          errorMessage={this.errorMessage || this.errorText(error)}
          invalid={this.invalid || !!error}
          disabled={this.disabled}
          readonly={this.readonly}
          required={this.required}
          placeholder={this.fieldPlaceholder}
          fullWidth={this.fullWidth}
          autocomplete="off"
          value={this.text}
          onClick={this.onFieldClick}
          onPdsInput={this.onTextInput}
          onPdsChange={this.onTextChange}
          onPdsKeyDown={this.onTextKeyDown}
          onPdsFocus={this.stopInnerEvent}
          onPdsBlur={this.stopInnerEvent}
        >
          {this.clearable && !!this.value && this.isInteractive && (
            <button
              // Keyed, as is the calendar button: when Clear appears after a pick, the focused
              // calendar button must stay that button rather than be reused as Clear.
              key="clear"
              slot="suffix"
              type="button"
              class="pds-datepicker__clear"
              ref={(el) => (this.clearEl = el)}
              // Names the field, so several datepickers don't all list as "Clear".
              aria-label={this.label ? `${this.clearLabel} ${this.label}` : this.clearLabel}
              // Out of the tab order, as a native search field's clear button is: Tab from a field
              // just emptied would land on it as the change removes it, dropping focus to the page.
              tabindex="-1"
              onMouseDown={this.onClearMouseDown}
              onClick={this.onClearClick}
            >
              <pds-icon icon={remove} aria-hidden="true" />
            </button>
          )}
          <button
            key="trigger"
            slot="suffix"
            type="button"
            class="pds-datepicker__trigger"
            ref={(el) => (this.triggerEl = el)}
            aria-label={this.triggerAccessibleName(locale)}
            // No aria-controls: the calendar is portaled to another root, where an id can't reach.
            // A button with aria-haspopup="dialog" and aria-expanded is complete without it (APG).
            aria-haspopup="dialog"
            aria-expanded={this.isOpen ? 'true' : 'false'}
            disabled={!this.isInteractive}
            onClick={this.onTriggerClick}
            onKeyDown={this.onTriggerKeyDown}
          >
            <pds-icon icon={calendarSimple} aria-hidden="true" />
          </button>
        </pds-input>

        {this.isOpen && this.renderCalendar(locale)}
      </Host>
    );
  }
}
