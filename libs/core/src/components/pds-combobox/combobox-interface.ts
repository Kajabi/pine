export interface ComboboxOption {
  id: string | number;
  text: string;
  /**
   * Label of the group this option belongs to. Options sharing a group are rendered together
   * under one group label, where the group first appears, the same as slotted `<optgroup>`
   * markup. With `group-display="inline"`, options without a group are listed before every group;
   * with `flyout` and `drill-in`, options without a group and groups keep the array's order.
   */
  group?: string;
  /**
   * Pine icon name shown beside the group's label (letters, digits and hyphens, for example
   * `hashtag`); URLs and file paths are not accepted. The first option in the group that sets
   * one wins, the same as `data-icon` on a slotted `<optgroup>`.
   */
  groupIcon?: string;
  /**
   * A small chip after the group's label, such as "Premium". `label` is its text; `sentiment` is a
   * `pds-chip` sentiment (`neutral` when unset or unknown); `icon` is a Pine icon name (letters,
   * digits and hyphens, for example `premium`); URLs and file paths are not accepted. The first
   * option in the group that sets one wins, the same as `data-badge`, `data-badge-sentiment` and
   * `data-badge-icon` on a slotted `<optgroup>`. It isn't matched by search, and screen readers
   * read it as part of the group's name. It isn't shown on a drilled-in group's row back.
   */
  groupBadge?: { label: string; sentiment?: string; icon?: string };
  /**
   * Pine icon name shown before the option's text (letters, digits and hyphens, for example
   * `hashtag`); URLs and file paths are not accepted. The same as `data-icon` on a slotted `<option>`.
   * Once the option is chosen, the `button` trigger shows it too.
   */
  icon?: string;
  /**
   * A small chip after the option's text, such as "New". `label` is its text; `sentiment` is a
   * `pds-chip` sentiment (`neutral` when unset or unknown); `icon` is a Pine icon name (letters,
   * digits and hyphens, for example `star`); URLs and file paths are not accepted. The same as
   * `data-badge`, `data-badge-sentiment` and `data-badge-icon` on a slotted `<option>`. It isn't
   * shown in the trigger or matched by search, and screen readers read it as part of the option's
   * name. Options that are chips or custom layouts don't show it.
   */
  badge?: { label: string; sentiment?: string; icon?: string };
  /**
   * When `true`, the option stays reachable by the arrow keys and the pointer, so assistive tech
   * announces it as unavailable, but it cannot be selected.
   */
  disabled?: boolean;
  [key: string]: unknown;
}

export interface ComboboxChangeEventDetail {
  value: string;
  /**
   * The picked option, or `null` after `clear()`. Always set on emitted events; optional so a detail built with only
   * `value` still type-checks.
   */
  item?: ComboboxOption | null;
}

export interface ComboboxSearchEventDetail {
  query: string;
}

export interface ComboboxLoadOptionsEventDetail {
  query: string;
  page: number;
}

export interface AsyncResponse {
  results: Array<{ id: string | number; text: string; [key: string]: unknown }>;
  totalCount?: number;
}
