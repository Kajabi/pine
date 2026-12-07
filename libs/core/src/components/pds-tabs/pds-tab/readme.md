# pds-tab

A tab inside `pds-tabs`. In panel mode, its `name` matches the `pds-tabpanel` it shows. In navigation mode (`nav` set on `pds-tabs`), it renders a link to its `href` instead.


<!-- Auto Generated Below -->


## Properties

| Property            | Attribute      | Description                                                                                                                                                                                                                                                                                                                                                                                                                                            | Type                                         | Default     |
| ------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------- | ----------- |
| `active`            | `active`       | Marks this tab as the current one in navigation mode (`href` set). Applies the active treatment and `aria-current="page"`. Ignored in panel mode, where the active tab is derived from the parent's `activeTabName`.                                                                                                                                                                                                                                   | `boolean`                                    | `false`     |
| `disabled`          | `disabled`     | Determines the tab's disabled state.                                                                                                                                                                                                                                                                                                                                                                                                                   | `boolean`                                    | `false`     |
| `href`              | `href`         | Turns the tab into a navigation link to this URL. When set, the tab renders an `<a href>` (marked `aria-current="page"` when `active`) instead of a `role="tab"` button, so each tab is its own page/URL — for tab strips that navigate rather than switch in-page panels. Pairs with `pds-tabs` navigation mode; no `pds-tabpanel`s are needed. Apply `href` to all tabs in a `pds-tabs` or none — mixing navigation and panel tabs is not supported. | `string`                                     | `undefined` |
| `name` _(required)_ | `name`         | Sets the related tab name, this name must match a `pds-tabpanel`'s tab name property                                                                                                                                                                                                                                                                                                                                                                   | `string`                                     | `undefined` |
| `target`            | `target`       | Where to open the linked URL, in navigation mode. Maps to the anchor's `target` attribute.                                                                                                                                                                                                                                                                                                                                                             | `"_blank" \| "_parent" \| "_self" \| "_top"` | `undefined` |
| `turboAction`       | `turbo-action` | Navigation mode: the Turbo visit action. Maps to `data-turbo-action` on the anchor (`advance` gives each tab its own history entry).                                                                                                                                                                                                                                                                                                                   | `"advance" \| "replace"`                     | `undefined` |
| `turboFrame`        | `turbo-frame`  | Navigation mode: the Turbo Frame to target. Maps to `data-turbo-frame` on the anchor, so a tab can swap a single frame (e.g. a page body) while leaving the rest of the page in place.                                                                                                                                                                                                                                                                 | `string`                                     | `undefined` |


## Slots

| Slot          | Description      |
| ------------- | ---------------- |
| `"(default)"` | The tab's label. |


## CSS Custom Properties

| Name                            | Description                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `--pds-tab-padding-block-end`   | The padding below the tab's label and active indicator. Set it on `pds-tabs` for every tab in that strip, or on one `pds-tab`. A tab strip nested in a `pds-tabpanel` doesn't inherit it. Defaults to `--pine-dimension-150` in the availability variant, `--pine-dimension-xs` in the filter variant and `0` in the primary variant. Pill tabs, which have a fixed height, ignore it. |
| `--pds-tab-padding-block-start` | The padding above the tab's label. Set it on `pds-tabs` for every tab in that strip, or on one `pds-tab`. A tab strip nested in a `pds-tabpanel` doesn't inherit it. Defaults to `--pine-dimension-xs` in the availability and filter variants and `0` in the primary variant. Pill tabs, which have a fixed height, ignore it.                                                        |
| `--pds-tab-padding-inline`      | The padding on each side of the tab's label. Set it on `pds-tabs` for every tab in that strip, or on one `pds-tab`. A tab strip nested in a `pds-tabpanel` doesn't inherit it. Defaults to `--pine-dimension-sm` in the availability and filter variants and `0` in the others.                                                                                                        |


----------------------------------------------


