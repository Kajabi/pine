import { html } from 'lit';
import { unsafeHTML } from 'lit/directives/unsafe-html.js';
import { useArgs } from 'storybook/preview-api';

export default {
  title: 'components/Multiselect',
  component: 'pds-multiselect',
  parameters: {
    docs: {
      description: {
        component: 'A multiselect component with a filter-style dropdown. Displays the name of a single selected item, or the selected count, in the trigger, with search and selected items shown in the dropdown panel. Use triggerWidth, panelWidth, and minWidth to control sizing.',
      },
    },
  },
  argTypes: {
    componentId: {
      control: 'text',
      description: 'A unique identifier for the component',
    },
    label: {
      control: 'text',
      description: 'Label text above the input',
    },
    placeholder: {
      control: 'text',
      description: 'Placeholder text shown in the trigger when no items are selected. When one item is selected, shows its name instead; when more are selected, shows "N items".',
    },
    searchPlaceholder: {
      control: 'text',
      description: 'Placeholder text for the search input inside the dropdown panel.',
    },
    closePanelOnSelect: {
      control: 'boolean',
      description: 'Whether to close the panel after an option is selected.',
    },
    disabled: {
      control: 'boolean',
      description: 'Whether the component is disabled',
    },
    maxSelections: {
      control: 'number',
      description: 'Maximum number of selections allowed',
    },
    maxHeight: {
      control: 'text',
      description: 'Maximum height of the dropdown',
    },
    minWidth: {
      control: 'text',
      description: 'Minimum width of the dropdown panel',
    },
    triggerWidth: {
      control: 'text',
      description: 'Width of the trigger button (and reference for dropdown positioning)',
    },
    panelWidth: {
      control: 'text',
      description: 'Width of the dropdown panel (defaults to trigger width)',
    },
    hideLabel: {
      control: 'boolean',
      description: 'Visually hide the label (keeps it accessible)',
    },
    hideSelectedItems: {
      control: 'boolean',
      description: 'Hides the selected items summary section in the dropdown panel',
    },
    errorMessage: {
      control: 'text',
      description: 'Error message to display',
    },
    helperMessage: {
      control: 'text',
      description: 'Helper message below the input',
    },
    value: {
      control: 'object',
      description: 'Array of selected option values',
    },
    selectedDisplay: {
      control: 'select',
      options: ['count', 'pill'],
      description: 'Controls how selected items are displayed outside the dropdown panel.',
    },
    pillPosition: {
      control: 'select',
      options: ['inline', 'below'],
      description: 'Controls where pill chips render when selectedDisplay is pill.',
    },
    maxInlinePills: {
      control: 'number',
      description: 'Maximum chips shown inline before collapsing to a "+N more" badge.',
    },
    optionDisplay: {
      control: 'select',
      options: ['text', 'chip'],
      description: 'Controls how options are displayed in the dropdown panel.',
    },
    optionDescriptionDisplay: {
      control: 'select',
      options: ['text', 'code'],
      description: "Controls how each option's description is displayed in the dropdown panel.",
    },
    optionActions: {
      control: 'boolean',
      description: 'Shows an action icon on each option that has an actionIcon.',
    },
    optionActionLabel: {
      control: 'text',
      description: 'Tooltip for an option action icon when the option has no actionLabel; {text} is interpolated.',
    },
    optionActionDescription: {
      control: 'text',
      description: 'Screen-reader hint on each option that has an action; {action} is interpolated.',
    },
  },
};

const defaultOptions = `
  <option value="1">Marketing</option>
  <option value="2">Sales</option>
  <option value="3">Support</option>
  <option value="4">Engineering</option>
  <option value="5">Design</option>
  <option value="6">Product</option>
  <option value="7">Finance</option>
  <option value="8">Human Resources</option>
`;

export const Default = {
  args: {
    componentId: 'multiselect-default',
    label: 'Select Tags',
    placeholder: 'Select...',
    value: [],
    optionDisplay: 'text',
    optionActions: false,
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      option-display="${args.optionDisplay}"
      ?option-actions=${args.optionActions}
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const WithPreselectedValues = {
  args: {
    componentId: 'multiselect-preselected',
    label: 'Departments',
    placeholder: 'Select...',
    value: ['1', '3'],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const MaxSelections = {
  args: {
    componentId: 'multiselect-max',
    label: 'Select Up to 3 Tags',
    placeholder: 'Select...',
    maxSelections: 3,
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      max-selections="${args.maxSelections}"
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
    <p style="margin-top: var(--pine-dimension-sm); color: var(--pine-color-text-secondary);">
      Maximum ${args.maxSelections} selections allowed
    </p>
  `,
};

export const WithMessage = {
  args: {
    componentId: 'multiselect-helper',
    label: 'Categories',
    placeholder: 'Select...',
    helperMessage: 'Select one or more categories to organize your content.',
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      helper-message="${args.helperMessage}"
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const Invalid = {
  args: {
    componentId: 'multiselect-error',
    label: 'Required Tags',
    placeholder: 'Select...',
    errorMessage: 'Please select at least one tag.',
    invalid: true,
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      error-message="${args.errorMessage}"
      ?invalid=${args.invalid}
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const Required = {
  args: {
    componentId: 'multiselect-required',
    label: 'Departments',
    helperMessage: 'Choose at least one department.',
    required: true,
    value: ['1'],
  },
  render: (args) => {
    const [, updateArgs] = useArgs();
    return html`
      <pds-multiselect
        component-id="${args.componentId}"
        label="${args.label}"
        helper-message="${args.helperMessage}"
        ?required=${args.required}
        .value=${args.value}
        @pdsMultiselectChange=${(e) => updateArgs({ value: e.detail.values })}
      >
        ${unsafeHTML(defaultOptions)}
      </pds-multiselect>
    `;
  },
};

export const Disabled = {
  args: {
    componentId: 'multiselect-disabled',
    label: 'Disabled Multiselect',
    placeholder: 'Cannot select...',
    disabled: true,
    value: ['1', '2'],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      ?disabled=${args.disabled}
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const DisabledOptions = {
  args: {
    componentId: 'multiselect-disabled-options',
    label: 'Products',
    placeholder: 'Select products...',
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      <option value="ec-1">Classical Guitar Learning Path</option>
      <option value="ec-2" disabled>Piano Lessons (unavailable)</option>
      <option value="ec-3">Music Theory 101</option>
      <option value="cc-1" disabled>Spring Bootcamp 2025 (sold out)</option>
      <option value="cc-2">Fall Workshop Series</option>
    </pds-multiselect>
  `,
  parameters: {
    docs: {
      description: {
        story: 'Individual options can be disabled using the `disabled` attribute on `<option>` elements, or by setting `disabled: true` on items in the `options` prop. Disabled options are non-interactive and visually muted.',
      },
    },
  },
};

export const HiddenLabel = {
  args: {
    componentId: 'multiselect-hidden-label',
    label: 'Tags (visually hidden)',
    placeholder: 'Select...',
    hideLabel: true,
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      ?hide-label=${args.hideLabel}
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const HiddenSelectedItems = {
  args: {
    componentId: 'multiselect-hidden-selected',
    label: 'Departments',
    placeholder: 'Select...',
    hideSelectedItems: true,
    value: ['1', '2', '3'],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const CustomSearchPlaceholder = {
  args: {
    componentId: 'multiselect-search-placeholder',
    label: 'Filter Offers',
    placeholder: 'Select...',
    searchPlaceholder: 'Search offers...',
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      search-placeholder="${args.searchPlaceholder}"
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const ClosePanelOnSelect = {
  args: {
    componentId: 'multiselect-close-on-select',
    label: 'Quick Tags (closes on each pick)',
    placeholder: 'Select...',
    closePanelOnSelect: true,
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      .closePanelOnSelect=${args.closePanelOnSelect}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
    <p style="margin-top: var(--pine-dimension-sm); color: var(--pine-color-text-secondary);">
      Multi-select mode but the panel closes after each selection. Re-open to select more.
    </p>
  `,
};

export const LongList = {
  args: {
    componentId: 'multiselect-long',
    label: 'Select Countries',
    placeholder: 'Select...',
    maxHeight: '200px',
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      max-height="${args.maxHeight}"
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      <option value="us">United States</option>
      <option value="ca">Canada</option>
      <option value="mx">Mexico</option>
      <option value="uk">United Kingdom</option>
      <option value="de">Germany</option>
      <option value="fr">France</option>
      <option value="es">Spain</option>
      <option value="it">Italy</option>
      <option value="jp">Japan</option>
      <option value="cn">China</option>
      <option value="kr">South Korea</option>
      <option value="au">Australia</option>
      <option value="br">Brazil</option>
      <option value="ar">Argentina</option>
      <option value="in">India</option>
      <option value="ru">Russia</option>
      <option value="za">South Africa</option>
      <option value="ng">Nigeria</option>
      <option value="eg">Egypt</option>
      <option value="se">Sweden</option>
    </pds-multiselect>
  `,
};

export const CustomWidths = {
  args: {
    componentId: 'multiselect-widths',
    label: 'Narrow Trigger, Wide Panel',
    placeholder: 'Select...',
    triggerWidth: '200px',
    panelWidth: '320px',
    minWidth: '250px',
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      trigger-width="${args.triggerWidth}"
      panel-width="${args.panelWidth}"
      min-width="${args.minWidth}"
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const ConsumerManagedAsync = {
  args: {
    componentId: 'multiselect-async-consumer',
    label: 'Search Contacts',
    placeholder: 'Select...',
    value: [],
  },
  render: (args, { updateArgs } = {}) => {
    // Simulated contact data
    const allContacts = [
      { id: '1', text: 'Alice Johnson' },
      { id: '2', text: 'Bob Smith' },
      { id: '3', text: 'Charlie Brown' },
      { id: '4', text: 'Diana Prince' },
      { id: '5', text: 'Edward Norton' },
      { id: '6', text: 'Fiona Apple' },
    ];

    return html`
      <pds-multiselect
        id="consumer-async-example"
        component-id="${args.componentId}"
        label="${args.label}"
        placeholder="${args.placeholder}"
        .options=${allContacts}
        ?hide-selected-items=${args.hideSelectedItems}
        .value=${args.value}
        @pdsMultiselectSearch=${(e) => {
          console.log('Search query:', e.detail.query);
          // In a real app, you would filter/fetch data here
        }}
        @pdsMultiselectChange=${(e) => {
          console.log('Selected values:', e.detail.values);
          console.log('Selected items:', e.detail.items);
          updateArgs?.({ value: e.detail.values });
        }}
      >
      </pds-multiselect>
      <p style="margin-top: var(--pine-dimension-sm); color: var(--pine-color-text-secondary);">
        Open console to see search and change events.
      </p>
    `;
  },
};

export const CustomEmptyState = {
  args: {
    componentId: 'multiselect-custom-empty',
    label: 'Search Products',
    placeholder: 'Select...',
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      .options=${[]}
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      <div slot="empty" style="text-align: center; padding: var(--pine-dimension-md);">
        <pds-icon icon="search" size="large" style="color: var(--pine-color-text-tertiary);"></pds-icon>
        <p style="margin-top: var(--pine-dimension-xs); color: var(--pine-color-text-secondary);">
          No products found. Try a different search term.
        </p>
      </div>
    </pds-multiselect>
  `,
};

export const GroupedOptions = {
  args: {
    componentId: 'multiselect-grouped',
    label: 'Products',
    placeholder: 'Select products...',
    value: [],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      ?hide-selected-items=${args.hideSelectedItems}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      <optgroup label="Evergreen Courses">
        <option value="ec-1">Classical Guitar Learning Path</option>
        <option value="ec-2">Piano Lessons</option>
        <option value="ec-3">Music Theory 101</option>
      </optgroup>
      <optgroup label="Cohort Courses">
        <option value="cc-1">Spring Bootcamp 2025</option>
        <option value="cc-2">Fall Workshop Series</option>
      </optgroup>
      <optgroup label="Newsletters">
        <option value="nl-1">Weekly Digest</option>
        <option value="nl-2">Product Updates</option>
      </optgroup>
      <optgroup label="Communities">
        <option value="cm-1">Guitar Players Community</option>
        <option value="cm-2">Producers Hub</option>
      </optgroup>
    </pds-multiselect>
  `,
};

export const GroupedOptionsViaOptions = {
  args: {
    componentId: 'multiselect-grouped-options',
    label: 'Products',
    placeholder: 'Select products...',
    value: [],
  },
  render: (args, { updateArgs } = {}) => {
    const groupedProducts = [
      { id: 'ec-1', text: 'Classical Guitar Learning Path', group: 'Evergreen Courses' },
      { id: 'ec-2', text: 'Piano Lessons', group: 'Evergreen Courses' },
      { id: 'ec-3', text: 'Music Theory 101', group: 'Evergreen Courses' },
      { id: 'cc-1', text: 'Spring Bootcamp 2025', group: 'Cohort Courses' },
      { id: 'cc-2', text: 'Fall Workshop Series', group: 'Cohort Courses' },
      { id: 'nl-1', text: 'Weekly Digest', group: 'Newsletters' },
      { id: 'nl-2', text: 'Product Updates', group: 'Newsletters' },
      { id: 'cm-1', text: 'Guitar Players Community', group: 'Communities' },
      { id: 'cm-2', text: 'Producers Hub', group: 'Communities' },
    ];

    return html`
      <pds-multiselect
        component-id="${args.componentId}"
        label="${args.label}"
        placeholder="${args.placeholder}"
        ?hide-selected-items=${args.hideSelectedItems}
        .options=${groupedProducts}
        .value=${args.value}
        @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
      >
      </pds-multiselect>
      <p style="margin-top: var(--pine-dimension-sm); color: var(--pine-color-text-muted);">
        Uses the <code>options</code> prop with a <code>group</code> field on each item — useful for dynamic/async data.
      </p>
    `;
  },
};

export const WithCreateOption = {
  args: {
    componentId: 'multiselect-create',
    label: 'Manage Tags',
    placeholder: 'Select or create tags...',
    value: [],
  },
  render: (args, { updateArgs } = {}) => {
    return html`
      <pds-multiselect
        id="create-example"
        component-id="${args.componentId}"
        label="${args.label}"
        placeholder="${args.placeholder}"
        create-url="/api/tags"
        ?hide-selected-items=${args.hideSelectedItems}
        .value=${args.value}
        @pdsMultiselectCreate=${async (e) => {
          console.log('Creating new tag:', e.detail.query);
          // In a real app, the component handles the POST request
          // This event is just for notification/logging
        }}
        @pdsMultiselectChange=${(e) => {
          console.log('Selected values:', e.detail.values);
          console.log('Selected items:', e.detail.items);
          updateArgs?.({ value: e.detail.values });
        }}
      >
        ${unsafeHTML(defaultOptions)}
      </pds-multiselect>
      <p style="margin-top: var(--pine-dimension-sm); color: var(--pine-color-text-secondary);">
        Type a search query that doesn't match any options to see the "Add" option appear.
        Note: In Storybook, the POST request will fail and create events will not be emitted.
      </p>
      <p style="margin-top: var(--pine-dimension-xs); color: var(--pine-color-text-muted); font-size: 0.875rem;">
        In production with a real API endpoint, clicking "Add" creates the new tag, emits the create event,
        and automatically selects the newly created option.
      </p>
    `;
  },
};

export const PillInline = {
  args: {
    componentId: 'multiselect-pill-inline',
    label: 'Departments',
    placeholder: 'Select...',
    selectedDisplay: 'pill',
    pillPosition: 'inline',
    value: ['1', '2', '3'],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      selected-display="${args.selectedDisplay}"
      pill-position="${args.pillPosition}"
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const PillBelow = {
  args: {
    componentId: 'multiselect-pill-below',
    label: 'Departments',
    placeholder: 'Select...',
    selectedDisplay: 'pill',
    pillPosition: 'below',
    value: ['1', '2', '3', '4'],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      selected-display="${args.selectedDisplay}"
      pill-position="${args.pillPosition}"
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
  `,
};

export const PillInlineOverflow = {
  args: {
    componentId: 'multiselect-pill-overflow',
    label: 'Departments (max 2 inline)',
    placeholder: 'Select...',
    selectedDisplay: 'pill',
    pillPosition: 'inline',
    maxInlinePills: 2,
    value: ['1', '2', '3', '4', '5'],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      selected-display="${args.selectedDisplay}"
      pill-position="${args.pillPosition}"
      max-inline-pills="${args.maxInlinePills}"
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
    <p style="margin-top: var(--pine-dimension-sm); color: var(--pine-color-text-secondary);">
      Shows 2 chips inline, "+3 more" badge for the rest.
    </p>
  `,
};

export const PillDisabled = {
  args: {
    componentId: 'multiselect-pill-disabled',
    label: 'Disabled Pill Multiselect',
    placeholder: 'Cannot select...',
    selectedDisplay: 'pill',
    pillPosition: 'inline',
    disabled: true,
    value: ['1', '2'],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      placeholder="${args.placeholder}"
      selected-display="${args.selectedDisplay}"
      pill-position="${args.pillPosition}"
      ?disabled=${args.disabled}
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(defaultOptions)}
    </pds-multiselect>
    <p style="margin-top: var(--pine-dimension-sm); color: var(--pine-color-text-secondary);">
      Disabled state: chips show as text variant without close buttons.
    </p>
  `,
};

const labelOptions = `
  <option value="1">Featured</option>
  <option value="2">On sale</option>
  <option value="3">Archived</option>
`;

export const OptionDisplay = {
  args: {
    componentId: 'multiselect-option-display',
    label: 'Labels',
    optionDisplay: 'chip',
    value: ['1'],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      option-display="${args.optionDisplay}"
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      <option value="1" data-dot-color="--pine-color-purple-600">Featured</option>
      <option value="2" data-dot-color="--pine-color-green-600">On sale</option>
      <option value="3" data-dot-color="--pine-color-grey-600">Archived</option>
    </pds-multiselect>
  `,
};

export const OptionDescriptions = {
  args: {
    componentId: 'multiselect-option-descriptions',
    label: 'Pages',
    optionDescriptionDisplay: 'code',
    optionDisplay: 'text',
    value: ['2'],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      option-description-display="${args.optionDescriptionDisplay}"
      option-display="${args.optionDisplay}"
      selected-display="pill"
      pill-position="below"
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      <option value="1" data-description="/projects">Projects</option>
      <option value="2" data-description="/projects/:id">Project</option>
      <option value="3" data-description="/projects/:id/settings">Project Settings</option>
      <option value="4" data-description="/projects/:id/integrations/:integration_id/webhooks/:webhook_id/deliveries">Webhook Deliveries</option>
      <option value="5" data-description="/projects/:id/archive" disabled>Archive</option>
    </pds-multiselect>
  `,
};

const customTriggerLabels = [
  { value: '1', text: 'Featured' },
  { value: '2', text: 'On sale' },
  { value: '3', text: 'Archived' },
];

export const CustomTrigger = {
  args: {
    componentId: 'multiselect-custom-trigger',
    value: ['1'],
  },
  render: (args, { updateArgs } = {}) => {
    const selected = customTriggerLabels.filter((label) => args.value.includes(label.value));
    const triggerName = selected.length ? `Labels: ${selected.map((label) => label.text).join(', ')}` : 'Add label';

    return html`
      <pds-multiselect
        component-id="${args.componentId}"
        label="Labels"
        hide-label
        .value=${args.value}
        @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
      >
        ${unsafeHTML(labelOptions)}
        <button
          slot="trigger"
          type="button"
          aria-label=${triggerName}
          style="align-items: center; background: none; border: 0; cursor: pointer; display: inline-flex; flex-wrap: wrap; gap: var(--pine-dimension-2xs); padding: var(--pine-dimension-2xs);"
        >
          ${selected.length
            ? selected.map((label) => html`<pds-chip sentiment="subtle">${label.text}</pds-chip>`)
            : html`<pds-icon name="add" size="small"></pds-icon> Add label`}
        </button>
      </pds-multiselect>
    `;
  },
};

export const OptionActions = {
  args: {
    componentId: 'multiselect-option-actions',
    label: 'Labels',
    value: ['1'],
    lastAction: '',
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      option-actions
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
      @pdsMultiselectOptionAction=${(e) => updateArgs?.({ lastAction: e.detail.option.text })}
    >
      <option value="1" data-action-icon="pen">Featured</option>
      <option value="2" data-action-icon="pen">On sale</option>
      <option value="3" data-action-icon="info-circle" data-action-label="View {text}">Archived</option>
    </pds-multiselect>
    <p style="margin-top: var(--pine-dimension-sm); color: var(--pine-color-text-secondary);">
      ${args.lastAction
        ? `Action ran for ${args.lastAction}.`
        : 'Hover an option and click its icon, or highlight it and press Right Arrow.'}
    </p>
  `,
};

export const WithFooter = {
  args: {
    componentId: 'multiselect-with-footer',
    label: 'Labels',
    value: ['1'],
  },
  render: (args, { updateArgs } = {}) => html`
    <pds-multiselect
      component-id="${args.componentId}"
      label="${args.label}"
      .value=${args.value}
      @pdsMultiselectChange=${(e) => updateArgs?.({ value: e.detail.values })}
    >
      ${unsafeHTML(labelOptions)}
      <pds-link slot="footer" href="#manage-labels" variant="plain" font-size="md">Manage labels</pds-link>
    </pds-multiselect>
  `,
};
