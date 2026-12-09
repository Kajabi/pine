# pds-combobox



<!-- Auto Generated Below -->


## Properties

| Property                   | Attribute                | Description                                                                                                                                                                                                                                                                                                                                                                                                            | Type                                                                                                      | Default                      |
| -------------------------- | ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `asyncMethod`              | `async-method`           | HTTP method for async requests.                                                                                                                                                                                                                                                                                                                                                                                        | `"GET" \| "POST"`                                                                                         | `'GET'`                      |
| `asyncUrl`                 | `async-url`              | URL endpoint for async data fetching.                                                                                                                                                                                                                                                                                                                                                                                  | `string`                                                                                                  | `undefined`                  |
| `chipDot`                  | `chip-dot`               | Whether a dot should be displayed on the chip trigger. Used only while the selected option has no `chip-*` attributes, which replace all four `chip-*` props.                                                                                                                                                                                                                                                          | `boolean`                                                                                                 | `false`                      |
| `chipIcon`                 | `chip-icon`              | The name of the icon to display in the chip trigger. Used only while the selected option has no `chip-*` attributes, which replace all four `chip-*` props.                                                                                                                                                                                                                                                            | `string`                                                                                                  | `undefined`                  |
| `chipLarge`                | `chip-large`             | Whether the chip trigger should be displayed in a larger size. Used only while the selected option has no `chip-*` attributes, which replace all four `chip-*` props.                                                                                                                                                                                                                                                  | `boolean`                                                                                                 | `false`                      |
| `chipSentiment`            | `chip-sentiment`         | The sentiment for the chip trigger. Matches Pine chip sentiments. Used only while the selected option has no `chip-*` attributes, which replace all four `chip-*` props.                                                                                                                                                                                                                                               | `"accent" \| "brand" \| "danger" \| "info" \| "neutral" \| "solid" \| "subtle" \| "success" \| "warning"` | `'neutral'`                  |
| `componentId` _(required)_ | `component-id`           | A unique identifier used for the underlying component `id` attribute.                                                                                                                                                                                                                                                                                                                                                  | `string`                                                                                                  | `undefined`                  |
| `customOptionLayouts`      | `custom-option-layouts`  | Enable custom layout content for options. Options with data-layout attribute will render their HTML content. ⚠️ Security Warning: Only use with trusted content. Basic XSS protection is applied, but avoid user-generated content.                                                                                                                                                                                    | `boolean`                                                                                                 | `false`                      |
| `customTriggerContent`     | `custom-trigger-content` | Enable custom layout content for the button trigger via the trigger-content slot. When true, uses slot content for initial state but updates dynamically with selected option layout. ⚠️ Security Warning: Only use with trusted content. Basic XSS protection is applied, but avoid user-generated content.                                                                                                           | `boolean`                                                                                                 | `false`                      |
| `debounce`                 | `debounce`               | Debounce delay in milliseconds for search/fetch.                                                                                                                                                                                                                                                                                                                                                                       | `number`                                                                                                  | `300`                        |
| `disabled`                 | `disabled`               | If true, the combobox is disabled.                                                                                                                                                                                                                                                                                                                                                                                     | `boolean`                                                                                                 | `false`                      |
| `drillInBackLabel`         | `drill-in-back-label`    | Accessible prefix for the row that returns to the group list when `group-display` is `drill-in`, read before the open group's label. Pass a translated string to localize it; defaults to English.                                                                                                                                                                                                                     | `string`                                                                                                  | `'Back'`                     |
| `dropdownMount`            | `dropdown-mount`         | Where to mount the dropdown: `host` keeps it in the combobox, and `body` (“append to body”) mounts it in the nearest `<dialog>` or on `document.body`. Use `body` inside a `pds-modal` or another `overflow: hidden` container so the list isn't clipped. Page CSS can't reach a `body` dropdown, so style it with custom properties on `pds-combobox`; it shows the default empty and loading content, not the slots. | `"body" \| "host"`                                                                                        | `'host'`                     |
| `dropdownPlacement`        | `dropdown-placement`     | Placement of the dropdown relative to the trigger.                                                                                                                                                                                                                                                                                                                                                                     | `"bottom-end" \| "bottom-start" \| "top-end" \| "top-start"`                                              | `'bottom-start'`             |
| `dropdownWidth`            | `dropdown-width`         | Width of the dropdown, including its padding. Any valid CSS width value. Without it, the dropdown is 252px wide, 244px with grouped options and 236px with a panel search.                                                                                                                                                                                                                                             | `string`                                                                                                  | `undefined`                  |
| `errorMessage`             | `error-message`          | Displays an error message below the combobox and marks the combobox as invalid, with or without `invalid`.                                                                                                                                                                                                                                                                                                             | `string`                                                                                                  | `undefined`                  |
| `fetchTimeout`             | `fetch-timeout`          | Timeout in milliseconds for async fetch requests.                                                                                                                                                                                                                                                                                                                                                                      | `number`                                                                                                  | `30000`                      |
| `flyoutMaxWidth`           | `flyout-max-width`       | Maximum width of a group's flyout when `group-display` is `flyout`. Any valid CSS width value, including its padding.                                                                                                                                                                                                                                                                                                  | `string`                                                                                                  | `'388px'`                    |
| `flyoutMinWidth`           | `flyout-min-width`       | Minimum width of a group's flyout when `group-display` is `flyout`. Any valid CSS width value, including its padding. The flyout is as wide as its options, between this and `flyout-max-width`.                                                                                                                                                                                                                       | `string`                                                                                                  | `'288px'`                    |
| `formatResult`             | --                       | Function to format async results. Receives raw API response item.                                                                                                                                                                                                                                                                                                                                                      | `(item: unknown) => ComboboxOption`                                                                       | `undefined`                  |
| `groupDisplay`             | `group-display`          | How option groups are shown: `inline` lists each group's label above its options, for a few groups; `flyout` lists the groups and opens one beside the dropdown, for many groups. `drill-in` replaces the list with a group's options, for narrow spaces such as a side panel, and `flyout` drills in when there's no room beside the dropdown.                                                                        | `"drill-in" \| "flyout" \| "inline"`                                                                      | `'inline'`                   |
| `helperMessage`            | `helper-message`         | Displays a message or hint below the combobox. It's hidden while `error-message` is set.                                                                                                                                                                                                                                                                                                                               | `string`                                                                                                  | `undefined`                  |
| `hideLabel`                | `hide-label`             | Visually hides the label text for instances where only the combobox should be displayed. The visible `<label>` is omitted (same pattern as `pds-select`) so label spacing does not reserve layout; the trigger uses `aria-label` so the name stays available to assistive technology.                                                                                                                                  | `boolean`                                                                                                 | `false`                      |
| `invalid`                  | `invalid`                | Determines whether or not the combobox is invalid.                                                                                                                                                                                                                                                                                                                                                                     | `boolean`                                                                                                 | `undefined`                  |
| `label`                    | `label`                  | Text to be displayed as the combobox label.                                                                                                                                                                                                                                                                                                                                                                            | `string`                                                                                                  | `undefined`                  |
| `loading`                  | `loading`                | Whether the component is currently loading async options. While the list has no options to show, a loading indicator fills it. With the `input` trigger or `panel-search`, options already listed stay in place and a small indicator appears beside the search field; otherwise the indicator shows above them.                                                                                                       | `boolean`                                                                                                 | `false`                      |
| `maxHeight`                | `max-height`             | Maximum height of the dropdown. Can be any valid CSS height value (e.g., '200px', '10rem'). When content exceeds this height, the dropdown will scroll.                                                                                                                                                                                                                                                                | `string`                                                                                                  | `undefined`                  |
| `mode`                     | `mode`                   | Determines the combobox mode: 'filter' (filter options as you type) or 'select-only' (show all options; the `panel-search` field still filters them). In filter mode, reopening the menu while the input still shows the label of the selected option temporarily lists all options until you type (so you can switch to a different choice without clearing the field first).                                         | `"filter" \| "select-only"`                                                                               | `'filter'`                   |
| `name`                     | `name`                   | The name of the form control. Submitted with the form as part of a name/value pair.                                                                                                                                                                                                                                                                                                                                    | `string`                                                                                                  | `undefined`                  |
| `noOptionsFoundLabel`      | `no-options-found-label` | Text shown when no options match the search. Pass a translated string to localize it; defaults to English.                                                                                                                                                                                                                                                                                                             | `string`                                                                                                  | `'No options found'`         |
| `options`                  | --                       | The options to list, as an alternative to slotted `<option>` elements, such as results you load yourself. Each is `{ id, text }`, with optional `group`, `groupIcon`, `groupBadge`, `icon`, `badge` and `disabled`. While it's set, slotted options are ignored. It's a property only, so set it from JavaScript or a framework.                                                                                       | `ComboboxOption[]`                                                                                        | `undefined`                  |
| `panelSearch`              | `panel-search`           | Shows a search field at the top of the dropdown for the `button` and `chip` triggers, which can't be typed into. Search filters the options the same way typing in the `input` trigger does; in a grouped display it also matches group labels.                                                                                                                                                                        | `boolean`                                                                                                 | `false`                      |
| `placeholder`              | `placeholder`            | Placeholder text for the input field.                                                                                                                                                                                                                                                                                                                                                                                  | `string`                                                                                                  | `undefined`                  |
| `required`                 | `required`               | If true, the combobox is required.                                                                                                                                                                                                                                                                                                                                                                                     | `boolean`                                                                                                 | `false`                      |
| `requiredMessage`          | `required-message`       | The validation message the form reports when the combobox is `required` and nothing is selected. Pass a translated string to localize it; defaults to English. An empty or whitespace-only value falls back to the default.                                                                                                                                                                                            | `string`                                                                                                  | `'Please select an option.'` |
| `searchOptionsLabel`       | `search-options-label`   | Accessible label for the search input inside the dropdown panel (`panel-search`). Pass a translated string to localize it; defaults to English.                                                                                                                                                                                                                                                                        | `string`                                                                                                  | `'Search options'`           |
| `searchPlaceholder`        | `search-placeholder`     | Placeholder text for the search input inside the dropdown panel (`panel-search`). Pass a translated string to localize it; defaults to English.                                                                                                                                                                                                                                                                        | `string`                                                                                                  | `'Find...'`                  |
| `trigger`                  | `trigger`                | Determines the combobox trigger: 'input' (editable input), 'button' (button-like, non-editable), or 'chip' (chip-like, non-editable).                                                                                                                                                                                                                                                                                  | `"button" \| "chip" \| "input"`                                                                           | `'input'`                    |
| `triggerShape`             | `trigger-shape`          | The shape of the button trigger. Use 'input' to render the trigger with input-like styling (subtle border radius, input height) for use in form or filter rows alongside PdsSelect and PdsMultiselect.                                                                                                                                                                                                                 | `"input" \| "pill"`                                                                                       | `'pill'`                     |
| `triggerVariant`           | `trigger-variant`        | The visual variant for the button trigger. Matches Pine button variants.                                                                                                                                                                                                                                                                                                                                               | `"accent" \| "destructive" \| "primary" \| "secondary"`                                                   | `'secondary'`                |
| `triggerWidth`             | `trigger-width`          | Width of the trigger (button or input). Any valid CSS width value. Changing it after load from one length or percentage to another eases to the new width, unless reduced motion is on.                                                                                                                                                                                                                                | `string`                                                                                                  | `'fit-content'`              |
| `truncate`                 | `truncate`               | Determines whether the button trigger's label and the option labels should truncate and display with an ellipsis. When a label overflows, a tooltip showing the full label will appear on hover, and from the keyboard: on the trigger when it takes focus, on a text option when the arrow keys highlight it, and on a chip option when they move focus onto it. Custom layouts and group rows aren't affected.       | `boolean`                                                                                                 | `false`                      |
| `value`                    | `value`                  | The `value` of the selected option.                                                                                                                                                                                                                                                                                                                                                                                    | `string`                                                                                                  | `''`                         |


## Events

| Event                    | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | Type                                          |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `pdsComboboxChange`      | Emitted when the user picks an option, even the one already selected, or when `clear()` empties it. `detail` has `value`, the option's `value` as a string, or an empty string after `clear()`.  A native `change` event also fires from the component right after this one, so a `change` listener on the component, its form or the document hears it as it would a native `<select>`. It doesn't fire for `clear()` or a pick of the option already selected.  This event will not emit when programmatically setting the `value` property. | `CustomEvent<{ value: string; }>`             |
| `pdsComboboxLoadOptions` | Emitted with `async-url` when the list is scrolled near its end, or the keyboard reaches the last loaded option, and the response's `totalCount` says more options remain, as the combobox fetches the next page itself. `detail` has `query`, the search the loaded options came from, and `page`, the page being fetched. It's emitted once per page while that page loads, not again for a page that just failed until a new search loads, and never without `async-url`.                                                                   | `CustomEvent<ComboboxLoadOptionsEventDetail>` |
| `pdsComboboxSearch`      | Emitted when the search text changes, in the `input` trigger or in the `panel-search` field, once `debounce` milliseconds (300 by default) have passed since the last change. `detail` has `query`, the text as typed. With `panel-search`, it's also emitted with an empty `query` when the dropdown closes with text in the search field, which is cleared. A form reset also emits it with an empty `query` when the last search had text. Use it to load `options` yourself; with `async-url`, the combobox fetches on its own.            | `CustomEvent<ComboboxSearchEventDetail>`      |


## Methods

### `clear() => Promise<void>`

Clears the selected value and resets the component. Works while disabled too, as setting a
native control's value from script does. Emits `pdsComboboxChange` with an empty `value` when
something was selected or typed.

#### Returns

Type: `Promise<void>`



### `close() => Promise<void>`

Closes the dropdown without picking an option, the same as it closing when focus leaves the
combobox: a typed filter that was never committed reverts to the selected option's label, and
focus returns to the trigger when it was inside the dropdown. Does nothing while already
closed.

#### Returns

Type: `Promise<void>`



### `getSelectedValue() => Promise<string | null>`

Returns the `value` of the selected option, or `null` when none is selected.

#### Returns

Type: `Promise<string>`



### `open() => Promise<void>`

Opens the dropdown the same way a click on the trigger would: focuses the trigger, lists the
options, fetches the first page with `async-url` if nothing has loaded, and highlights the
selected option or the first enabled one once there's something to highlight it (nothing is
highlighted yet if `async-url` options haven't loaded). Unlike an opening arrow key, it doesn't
turn on the keyboard highlight ring or move focus into the list for `button`/`chip` triggers.
Does nothing while already open, disabled, or while the trigger can't take focus (a hidden,
`inert` or `visibility: hidden` host) -- nothing would be able to focus out of it again to
close it.

#### Returns

Type: `Promise<void>`



### `setFocus() => Promise<void>`

Sets focus on the trigger: the native `input`, or the `button` or `chip` trigger.

#### Returns

Type: `Promise<void>`




## Slots

| Slot                | Description                                                                                                                                                                   |
| ------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `"(default)"`       | The options: `<option>` and `<optgroup>` elements, and `<pds-text>` group headings. Other elements are ignored, and so are all of them while `options` or `async-url` is set. |
| `"empty"`           | Custom empty state message when no options match                                                                                                                              |
| `"loading"`         | Custom loading indicator, shown while options load and the list has none to show yet, or above the listed options when there's no search field                                |
| `"trigger-content"` | Custom content for the button trigger when customTriggerContent is true                                                                                                       |


## Shadow Parts

| Part               | Description                                                                                          |
| ------------------ | ---------------------------------------------------------------------------------------------------- |
| `"button-trigger"` | Exposes the button trigger for styling. Appears only when `trigger` is `button`.                     |
| `"chip-trigger"`   | Exposes the chip trigger for styling. Appears only when `trigger` is `chip`.                         |
| `"combobox"`       | Exposes the outer container around the label, trigger and messages for styling.                      |
| `"input"`          | Exposes the native `input` element for styling. Appears only when `trigger` is `input`, the default. |


## Dependencies

### Depends on

- [pds-loader](../pds-loader)
- pds-icon
- [pds-box](../pds-box)
- [pds-chip](../pds-chip)

### Graph
```mermaid
graph TD;
  pds-combobox --> pds-loader
  pds-combobox --> pds-icon
  pds-combobox --> pds-box
  pds-combobox --> pds-chip
  pds-chip --> pds-icon
  style pds-combobox fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------


