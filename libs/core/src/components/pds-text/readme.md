# pds-text



<!-- Auto Generated Below -->


## Properties

| Property     | Attribute    | Description                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | Type                                                                                                     | Default     |
| ------------ | ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------- | ----------- |
| `align`      | `align`      | Sets the text alignment.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `"center" \| "end" \| "justify" \| "start"`                                                              | `undefined` |
| `color`      | `color`      | Sets the text color. Accepts a preset (`primary`, `secondary`, `neutral`, `accent`, `danger`, `info`, `success` or `warning`), a color token, or a [valid color value](https://developer.mozilla.org/en-US/docs/Web/CSS/color_value). Without it, the text takes any inherited `--color` custom property, such as the one an enclosing `pds-text` or `pds-link` with `color` sets, and otherwise uses the body text color. `primary` is for text on a `--pine-color-primary` fill: it's white in the light theme and black in the dark theme.                                                    | `string`                                                                                                 | `undefined` |
| `decoration` | `decoration` | Sets the text decoration.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | `"strikethrough" \| "underline-dotted"`                                                                  | `undefined` |
| `gutter`     | `gutter`     | Set the bottom margin for the text.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `"2xl" \| "2xs" \| "lg" \| "md" \| "sm" \| "xl" \| "xs"`                                                 | `undefined` |
| `italic`     | `italic`     | If set or `true`, the text will be italic.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | `boolean`                                                                                                | `undefined` |
| `numeric`    | `numeric`    | Sets how digits are spaced. `tabular` gives every digit the same width, so numbers stacked in a column line up.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `"tabular"`                                                                                              | `undefined` |
| `size`       | `size`       | Sets the font size.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `"2xl" \| "2xs" \| "h1" \| "h2" \| "h3" \| "h4" \| "h5" \| "h6" \| "lg" \| "md" \| "sm" \| "xl" \| "xs"` | `undefined` |
| `tag`        | `tag`        | Determines what semantic text tag to render.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | `"code" \| "em" \| "h1" \| "h2" \| "h3" \| "h4" \| "h5" \| "h6" \| "p" \| "pre" \| "span" \| "strong"`   | `'p'`       |
| `truncate`   | `truncate`   | If set or `true`, the text will be truncated. Must add a `width` to the element. When text overflows, a tooltip showing the full text will appear on hover/focus. Note: While the text is overflowing, the element receives tabindex="0" so the tooltip can be reached by keyboard. Text that fits is left out of the tab order. Inside a link or button (including `pds-button`, `pds-link`, `pds-tab`, and `pds-dropdown-menu-item`) that holds no other truncated text or `pds-chip` with a `max-width`, no tab stop is added; the tooltip appears when that control receives keyboard focus. | `boolean`                                                                                                | `undefined` |
| `weight`     | `weight`     | Sets the font weight.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `"bold" \| "extra-light" \| "light" \| "medium" \| "regular" \| "semibold"`                              | `undefined` |


## Slots

| Slot          | Description          |
| ------------- | -------------------- |
| `"(default)"` | The text to display. |


## Shadow Parts

| Part        | Description                |
| ----------- | -------------------------- |
| `"content"` | The text content container |


## Dependencies

### Used by

 - [pds-alert](../pds-alert)
 - [pds-multiselect](../pds-multiselect)

### Graph
```mermaid
graph TD;
  pds-alert --> pds-text
  pds-multiselect --> pds-text
  style pds-text fill:#f9f,stroke:#333,stroke-width:4px
```

----------------------------------------------


