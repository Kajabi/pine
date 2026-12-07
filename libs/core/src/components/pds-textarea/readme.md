# pds-textarea



<!-- Auto Generated Below -->


## Properties

| Property                   | Attribute               | Description                                                                                                                                                                                                                                 | Type      | Default                           |
| -------------------------- | ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- | --------------------------------- |
| `autocomplete`             | `autocomplete`          | Specifies if and how the browser provides `autocomplete` assistance for the field.                                                                                                                                                          | `string`  | `undefined`                       |
| `characterCountLabel`      | `character-count-label` | Template for the character-counter's accessible label. Pass a translated string to localize it; `{current}` and `{max}` are interpolated.                                                                                                   | `string`  | `'{current} of {max} characters'` |
| `componentId` _(required)_ | `component-id`          | A unique identifier used for the underlying component `id` attribute.                                                                                                                                                                       | `string`  | `undefined`                       |
| `debounce`                 | `debounce`              | Sets the number of milliseconds to wait after each input event before emitting `pdsInput`.                                                                                                                                                  | `number`  | `undefined`                       |
| `disabled`                 | `disabled`              | Determines whether or not the textarea is disabled.                                                                                                                                                                                         | `boolean` | `false`                           |
| `errorMessage`             | `error-message`         | Displays an error message below the textarea while `invalid` is set.                                                                                                                                                                        | `string`  | `undefined`                       |
| `helperMessage`            | `helper-message`        | Displays a message or hint below the textarea field.                                                                                                                                                                                        | `string`  | `undefined`                       |
| `hideLabel`                | `hide-label`            | Visually hides the label text for instances where only the textarea should be displayed. Label remains accessible to assistive technology such as screen readers. Note: When true, the action slot is also hidden to maintain a minimal UI. | `boolean` | `undefined`                       |
| `highlight`                | `highlight`             | Applies highlight styling to the textarea field.                                                                                                                                                                                            | `boolean` | `undefined`                       |
| `invalid`                  | `invalid`               | Determines whether or not the textarea is invalid. When `required` is set, the textarea sets it itself each time `pdsTextareaChange` fires, replacing a value you set.                                                                      | `boolean` | `false`                           |
| `label`                    | `label`                 | Text to be displayed as the textarea label.                                                                                                                                                                                                 | `string`  | `undefined`                       |
| `maxLength`                | `max-length`            | Specifies the maximum number of characters allowed in the textarea. When set, displays a character counter.                                                                                                                                 | `number`  | `undefined`                       |
| `name`                     | `name`                  | Specifies the name. Submitted with the form name/value pair.                                                                                                                                                                                | `string`  | `this.componentId`                |
| `placeholder`              | `placeholder`           | Specifies a short hint that describes the expected value of the textarea.                                                                                                                                                                   | `string`  | `undefined`                       |
| `readonly`                 | `readonly`              | Determines whether or not the textarea is readonly.                                                                                                                                                                                         | `boolean` | `false`                           |
| `required`                 | `required`              | Determines whether or not the textarea is required.                                                                                                                                                                                         | `boolean` | `false`                           |
| `rows`                     | `rows`                  | Sets number of rows of text visible without needing to scroll in the textarea.                                                                                                                                                              | `number`  | `undefined`                       |
| `value`                    | `value`                 | The value of the textarea.                                                                                                                                                                                                                  | `string`  | `''`                              |


## Events

| Event               | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Type                                     |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------- |
| `pdsBlur`           | Emitted when the textarea loses focus.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | `CustomEvent<FocusEvent>`                |
| `pdsFocus`          | Emitted when the textarea has focus.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | `CustomEvent<FocusEvent>`                |
| `pdsInput`          | Emitted after each `input` event, such as typing or pasting. With `debounce`, it waits until that many milliseconds have passed since the last one. `detail` has `value`, the current text, and `event`, the native `input` event.  This event will not emit when programmatically setting the `value` property.                                                                                                                                                                                                                                                                                                                                                                 | `CustomEvent<TextareaInputEventDetail>`  |
| `pdsKeyDown`        | Emitted when a key is pressed down in the textarea.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `CustomEvent<KeyboardEvent>`             |
| `pdsTextareaChange` | Emitted when the user changes the value and then leaves the textarea. `Enter` adds a new line, so it doesn't emit this event. `detail` has `value`, the text, and `event`, the native event behind it, usually `change`.  A native `change` event also fires from the component right after this one, so a `change` listener on the component, its form or the document hears it as it would a native `<textarea>`. It doesn't fire for a value set from script, even when this event does on leaving the field.  This event will not emit when programmatically setting the `value` property, unless the field has focus at the time; then it emits when the field loses focus. | `CustomEvent<TextareaChangeEventDetail>` |


## Methods

### `setFocus() => Promise<void>`

Sets focus on the native `textarea` in the `pds-textarea`. Use this method instead of the global
`textarea.focus()`.

#### Returns

Type: `Promise<void>`




## Slots

| Slot       | Description                                                                  |
| ---------- | ---------------------------------------------------------------------------- |
| `"action"` | Content to be displayed in the label area, typically for help icons or links |


## Shadow Parts

| Part       | Description                                                                                                |
| ---------- | ---------------------------------------------------------------------------------------------------------- |
| `"action"` | Exposes the wrapper around the `action` slot for styling. Appears only when the `action` slot has content. |


## Dependencies

### Depends on

- pds-icon

### Graph
```mermaid
graph TD;
  pds-textarea --> pds-icon
  style pds-textarea fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------


