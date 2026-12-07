# pds-checkbox



<!-- Auto Generated Below -->


## Properties

| Property                   | Attribute         | Description                                                                                                                                                                                                                                   | Type                  | Default     |
| -------------------------- | ----------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------- | ----------- |
| `checked`                  | `checked`         | It determines whether or not the checkbox is checked.                                                                                                                                                                                         | `boolean`             | `false`     |
| `componentId` _(required)_ | `component-id`    | A unique identifier used for the underlying component `id` attribute and the label `for` attribute.                                                                                                                                           | `string`              | `undefined` |
| `disabled`                 | `disabled`        | It determines whether or not the checkbox is disabled.                                                                                                                                                                                        | `boolean`             | `undefined` |
| `errorMessage`             | `error-message`   | Displays an error message below the checkbox. It becomes the checkbox's accessible description only while `invalid` is set.                                                                                                                   | `string`              | `undefined` |
| `helperMessage`            | `helper-message`  | Displays a message or hint below the checkbox.                                                                                                                                                                                                | `string`              | `undefined` |
| `hideLabel`                | `hide-label`      | Visually hides the label text for instances where only the checkbox should be displayed. Label remains accessible to assistive technology such as screen readers. Ignored when `variant` is `pill`.                                           | `boolean`             | `undefined` |
| `indeterminate`            | `indeterminate`   | Shows the checkbox as indeterminate, for a checkbox whose group is only partly selected. It's exposed to screen readers as mixed. Changing `checked` clears it. Has no visual style when `variant` is `pill`.                                 | `boolean`             | `undefined` |
| `invalid`                  | `invalid`         | Determines whether or not the checkbox is invalid. Independent of the native/ElementInternals constraint validation `required` drives (which blocks form submission on its own) — set this to also show the error styling and `aria-invalid`. | `boolean`             | `undefined` |
| `label`                    | `label`           | Text to be displayed as the checkbox label.                                                                                                                                                                                                   | `string`              | `undefined` |
| `name`                     | `name`            | Specifies the name. Submitted with the form name/value pair when checked, or with `unchecked-value` while unchecked.                                                                                                                          | `string`              | `undefined` |
| `required`                 | `required`        | It determines whether or not the checkbox is required.                                                                                                                                                                                        | `boolean`             | `undefined` |
| `uncheckedValue`           | `unchecked-value` | Provides a string submitted in form data under `name` while the checkbox is unchecked. When unset, an unchecked checkbox submits nothing, like a native checkbox.                                                                             | `string`              | `undefined` |
| `value`                    | `value`           | The value of the checkbox that is submitted with a form.                                                                                                                                                                                      | `string`              | `undefined` |
| `variant`                  | `variant`         | Sets the style variant of the checkbox. `pill` renders the label as a pill-shaped choice; the native input still handles keyboard, form, and screen reader behavior.                                                                          | `"default" \| "pill"` | `'default'` |


## Events

| Event               | Description                                                                                                                                                                                                                                                                                                                                                                                 | Type                                          |
| ------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------- |
| `pdsCheckboxChange` | Emitted when the user toggles the checkbox, by a click or `Space`, carrying the `value` and the new `checked` state.  A native `change` event also fires from the component right after this one, so a `change` listener on the component, its form or the document hears it as it would a native checkbox.  This event will not emit when programmatically setting the `checked` property. | `CustomEvent<CheckboxChangeEventDetail<any>>` |
| `pdsCheckboxInput`  | Emitted when the user toggles the checkbox, just before `pdsCheckboxChange`, carrying the `value` and `checked`. `checked` is still the state from before the toggle, so read the new state from `pdsCheckboxChange`.  This event will not emit when programmatically setting the `checked` property.                                                                                       | `CustomEvent<CheckboxChangeEventDetail<any>>` |


## Slots

| Slot      | Description                                                                                             |
| --------- | ------------------------------------------------------------------------------------------------------- |
| `"label"` | Content displayed as the checkbox label in place of the `label` text. Clicking it toggles the checkbox. |


## Dependencies

### Used by

 - [pds-multiselect](../pds-multiselect)
 - [pds-table-head](../pds-table/pds-table-head)
 - [pds-table-row](../pds-table/pds-table-row)

### Depends on

- pds-icon

### Graph
```mermaid
graph TD;
  pds-checkbox --> pds-icon
  pds-multiselect --> pds-checkbox
  pds-table-head --> pds-checkbox
  pds-table-row --> pds-checkbox
  style pds-checkbox fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------


