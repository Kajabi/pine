import { newSpecPage, SpecPage } from '@stencil/core/testing';
import { PdsChip } from '../../pds-chip/pds-chip';
import { PdsModal } from '../../pds-modal/pds-modal';
import { ComboboxChangeEventDetail, ComboboxOption } from '../combobox-interface';
import { PdsCombobox } from '../pds-combobox';

// Spied on through the required module, the object the component reads `autoUpdate` from at call time.
// eslint-disable-next-line @typescript-eslint/no-var-requires
const floatingUI = require('@floating-ui/dom');

// The floating-ui positioning loops still running once trackPositioning() is on; teardown has to stop them all.
const positioning = new Set<() => void>();
const trackPositioning = () => {
  const realAutoUpdate = floatingUI.autoUpdate;
  jest.spyOn(floatingUI, 'autoUpdate').mockImplementation((...args: unknown[]) => {
    const cleanup = realAutoUpdate(...args);
    const stop = () => {
      positioning.delete(stop);
      cleanup();
    };
    positioning.add(stop);
    return stop;
  });
};

const originalFetch = global.fetch;
const hangingFetch = () => {
  const fetchMock = jest.fn(() => new Promise(() => undefined));
  global.fetch = fetchMock as unknown as typeof fetch;
  return fetchMock;
};

const listedValues = (component: { filteredItems: Element[] }) =>
  component.filteredItems.filter(item => item.tagName === 'OPTION').map(item => (item as HTMLOptionElement).value);

afterEach(() => {
  positioning.forEach(stop => stop());
  floatingUI.autoUpdate.mockRestore?.();
  document.querySelectorAll('.pds-combobox-dropdown-portal').forEach(el => el.remove());
  global.fetch = originalFetch;
});

// Helper function to create mock options
const createMockOption = (value: string, label: string, selected: boolean = false) => ({
  value,
  label,
  tagName: 'OPTION',
  textContent: label,
  hasAttribute: jest.fn((attr: string) => attr === 'selected' && selected),
  setAttribute: jest.fn(),
  removeAttribute: jest.fn(),
  getAttribute: jest.fn(),
} as unknown as HTMLOptionElement);

const createMockChipOption = (value: string, label: string, attrs: Record<string, string>) => ({
  value,
  label,
  tagName: 'OPTION',
  textContent: label,
  hasAttribute: jest.fn((attr: string) => attr in attrs),
  getAttribute: jest.fn((attr: string) => attrs[attr] ?? null),
  setAttribute: jest.fn(),
  removeAttribute: jest.fn(),
} as unknown as HTMLOptionElement);

// updateFormValue() no-ops while isSpecTest() is true, so form association has to be
// re-enabled for a test to observe what reaches ElementInternals.setFormValue().
const withFormAssociationEnabled = async (run: () => void | Promise<void>) => {
  const previous = process.env.__STENCIL_SPEC_TESTS__;
  process.env.__STENCIL_SPEC_TESTS__ = 'false';
  try {
    await run();
  } finally {
    if (previous === undefined) {
      delete process.env.__STENCIL_SPEC_TESTS__;
    } else {
      process.env.__STENCIL_SPEC_TESTS__ = previous;
    }
  }
};

describe('pds-combobox', () => {
  it('renders default combobox with input trigger', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });
    expect(root).toEqualHtml(`
      <pds-combobox component-id="test-combobox">
        <mock:shadow-root>
          <div class="pds-combobox" tabindex="-1" part="combobox">
            <div class="pds-combobox__input-wrapper" style="width: fit-content;">
              <input aria-autocomplete="list" aria-controls="test-combobox-listbox" aria-disabled="false" aria-expanded="false" autocomplete="off" class="pds-combobox__input" id="test-combobox" part="input" role="combobox" type="text" value="" />
              <pds-icon aria-hidden="true" class="pds-combobox__input-icon" icon="enlarge"></pds-icon>
            </div>
            <div style="display: none;">
              <slot></slot>
            </div>
          </div>
        </mock:shadow-root>
      </pds-combobox>
    `);
  });

  it('renders with label', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" label="Choose Option"></pds-combobox>`,
    });

    const label = root?.shadowRoot?.querySelector('.pds-combobox__label');
    expect(label).not.toBeNull();
    expect(label?.textContent).toBe('Choose Option');
  });

  it('renders with hidden label - omits label element and uses aria-label on trigger', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" label="Choose Option" hide-label></pds-combobox>`,
    });

    expect(root?.shadowRoot?.querySelector('.pds-combobox__label')).toBeNull();
    const input = root?.shadowRoot?.querySelector('input');
    expect(input?.getAttribute('aria-label')).toBe('Choose Option');
  });

  it('renders label when hideLabel is false', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" label="Choose Option" hide-label="false"></pds-combobox>`,
    });

    const label = root?.shadowRoot?.querySelector('.pds-combobox__label');
    expect(label).not.toBeNull();
    expect(label?.textContent).toBe('Choose Option');
  });

  it('renders input trigger with aria-label when hideLabel is true', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" label="Choose Option" hide-label trigger="input"></pds-combobox>`,
    });

    const input = root?.shadowRoot?.querySelector('input');
    expect(input?.getAttribute('aria-label')).toBe('Choose Option');
  });

  it('renders input trigger without aria-label when hideLabel is false', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" label="Choose Option" trigger="input"></pds-combobox>`,
    });

    const input = root?.shadowRoot?.querySelector('input');
    expect(input?.getAttribute('aria-label')).toBeNull();
  });

  it('renders button trigger with aria-label when hideLabel is true', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" label="Choose Option" hide-label trigger="button"></pds-combobox>`,
    });

    const button = root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');
    expect(button?.getAttribute('aria-label')).toBe('Choose Option');
  });

  it('renders button trigger without aria-label when hideLabel is false', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" label="Choose Option" trigger="button"></pds-combobox>`,
    });

    const button = root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');
    expect(button?.getAttribute('aria-label')).toBeNull();
  });

  it('renders with placeholder', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" placeholder="Type to search..."></pds-combobox>`,
    });

    const input = root?.shadowRoot?.querySelector('input');
    expect(input?.getAttribute('placeholder')).toBe('Type to search...');
  });

  it('renders with value', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" value="cat"></pds-combobox>`,
    });

    const component = page.rootInstance;

    // Mock the options since slots don't work in testing environment
    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
    ];
    component.optionEls = mockOptions;
    component.allItems = mockOptions;

    // Manually trigger updateOptions to process the value
    (component as any).updateOptions();
    await page.waitForChanges();

    // In testing environment, the @Watch methods don't fire, so manually simulate the logic
    expect(component.value).toBe('cat'); // Should preserve actual value

    // Manually set the selected option and displayText to simulate what would happen in real browser
    (component as any).setSelectedOption(mockOptions[0]);
    component.displayText = 'Cat';
    await page.waitForChanges();

    // Test the rendered input (should use displayText)
    const input = page.root?.shadowRoot?.querySelector('input');
    expect(input?.value).toBe('Cat'); // Should show display text
  });

  it('renders disabled combobox', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" disabled></pds-combobox>`,
    });

    const input = root?.shadowRoot?.querySelector('input');
    expect(input?.disabled).toBe(true);
    expect(input?.getAttribute('aria-disabled')).toBe('true');
    expect(root?.getAttribute('aria-disabled')).toBe('true');
  });

  it('renders with button trigger', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
    });

    const button = root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');
    expect(button).not.toBeNull();
    expect(button?.getAttribute('role')).toBe('combobox');
    expect(button?.getAttribute('aria-haspopup')).toBe('listbox');
  });

  it('renders button trigger with secondary variant by default', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
    });

    const button = root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');
    expect(button?.classList.contains('pds-combobox__button-trigger--secondary')).toBe(true);
  });

  it('renders button trigger with primary variant', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button" trigger-variant="primary"></pds-combobox>`,
    });

    const button = root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');
    expect(button?.classList.contains('pds-combobox__button-trigger--primary')).toBe(true);
  });

  it('renders button trigger with accent variant', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button" trigger-variant="accent"></pds-combobox>`,
    });

    const button = root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');
    expect(button?.classList.contains('pds-combobox__button-trigger--accent')).toBe(true);
  });

  it('renders chip trigger with default props', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="chip"></pds-combobox>`,
    });

    const chipTrigger = root?.shadowRoot?.querySelector('.pds-combobox__chip-trigger');
    expect(chipTrigger).not.toBeNull();
    expect(chipTrigger?.getAttribute('role')).toBe('combobox');
    expect(chipTrigger?.getAttribute('aria-haspopup')).toBe('listbox');
    expect(chipTrigger?.classList.contains('pds-combobox__chip-trigger--neutral')).toBe(true);
    expect(chipTrigger?.classList.contains('pds-combobox__chip-trigger--dropdown')).toBe(true);
  });

  it('renders chip trigger with custom sentiment', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="chip" chip-sentiment="accent"></pds-combobox>`,
    });

    const chipTrigger = root?.shadowRoot?.querySelector('.pds-combobox__chip-trigger');
    expect(chipTrigger?.classList.contains('pds-combobox__chip-trigger--accent')).toBe(true);
    expect(chipTrigger?.classList.contains('pds-combobox__chip-trigger--dropdown')).toBe(true);
  });

  it('renders chip trigger with icon and dot', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="chip" chip-icon="star" chip-dot="true"></pds-combobox>`,
    });

    const chipTrigger = root?.shadowRoot?.querySelector('.pds-combobox__chip-trigger');
    expect(chipTrigger?.classList.contains('pds-combobox__chip-trigger--dot')).toBe(true);
    const icon = chipTrigger?.querySelector('pds-icon');
    expect(icon?.getAttribute('icon')).toBe('star');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(icon?.getAttribute('size')).toBe('12px');
    const label = chipTrigger?.querySelector('.pds-combobox__chip-trigger-label');
    expect(Array.from(label?.children ?? [], (child) => child.getAttribute('class'))).toEqual([
      'pds-combobox__chip-trigger-icon',
      'pds-combobox__chip-trigger-dot',
    ]);
  });

  it('keeps the dot before the icon and the regular icon size on a brand chip trigger', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="chip" chip-sentiment="brand" chip-icon="star" chip-dot="true"></pds-combobox>`,
    });

    const label = root?.shadowRoot?.querySelector('.pds-combobox__chip-trigger-label');
    expect(Array.from(label?.children ?? [], (child) => child.getAttribute('class'))).toEqual([
      'pds-combobox__chip-trigger-dot',
      'pds-combobox__chip-trigger-icon',
    ]);
    expect(label?.querySelector('pds-icon')?.getAttribute('size')).toBe('regular');
  });

  it('renders chip trigger with large size', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="chip" chip-large="true"></pds-combobox>`,
    });

    const chipTrigger = root?.shadowRoot?.querySelector('.pds-combobox__chip-trigger');
    expect(chipTrigger?.classList.contains('pds-combobox__chip-trigger--large')).toBe(true);
  });

  it('renders the selected chip option at size lg when the option has chip-large', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="chip"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const option = createMockChipOption('cat', 'Cat', { 'chip-sentiment': 'accent', 'chip-large': '' });
    component.optionEls = [option];
    component.allItems = [option];
    (component as any).setSelectedOption(option);
    await page.waitForChanges();

    const chip = page.root?.shadowRoot?.querySelector('.pds-combobox__chip-trigger-auto');
    expect(chip?.getAttribute('size')).toBe('lg');
  });

  it('renders the selected chip option without a size when the option lacks chip-large', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="chip"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const option = createMockChipOption('cat', 'Cat', { 'chip-sentiment': 'accent' });
    component.optionEls = [option];
    component.allItems = [option];
    (component as any).setSelectedOption(option);
    await page.waitForChanges();

    const chip = page.root?.shadowRoot?.querySelector('.pds-combobox__chip-trigger-auto');
    expect(chip).not.toBeNull();
    expect(chip?.hasAttribute('size')).toBe(false);
  });

  it('renders dropdown chip options at size lg when the option has chip-large', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="chip"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const option = createMockChipOption('cat', 'Cat', { 'chip-sentiment': 'accent', 'chip-large': '' });
    component.optionEls = [option];
    component.allItems = [option];
    component.filteredItems = [option];
    component.isOpen = true;
    await page.waitForChanges();

    const chip = page.root?.shadowRoot?.querySelector('.pds-combobox__option-chip');
    expect(chip?.getAttribute('size')).toBe('lg');
  });

  it.each([
    ['with truncate', ' truncate', '100%'],
    ['without truncate', '', null],
  ])('gives chip options a max-width %s', async (_case, attribute, maxWidth) => {
    const page = await newSpecPage({
      components: [PdsCombobox, PdsChip],
      html: `<pds-combobox component-id="test-combobox" trigger="chip"${attribute}></pds-combobox>`,
    });

    const component = page.rootInstance;
    const option = createMockChipOption('cat', 'Cat', { 'chip-sentiment': 'accent' });
    component.optionEls = [option];
    component.allItems = [option];
    component.filteredItems = [option];
    component.isOpen = true;
    await page.waitForChanges();

    const chip = page.root?.shadowRoot?.querySelector('.pds-combobox__option-chip');
    expect(chip?.getAttribute('max-width')).toBe(maxWidth);
  });

  it('sizes the chip trigger large when slotted trigger content is a size lg chip', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="chip" custom-trigger-content><pds-chip slot="trigger-content" size="lg">Status</pds-chip></pds-combobox>`,
    });

    expect((page.rootInstance as any).selectedChipLarge).toBe(true);
  });

  it('sizes the chip trigger large when the selected layout option contains a size lg chip', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="chip" custom-option-layouts></pds-combobox>`,
    });

    const layoutChip = { getAttribute: jest.fn((attr: string) => (attr === 'size' ? 'lg' : null)) };
    const option = {
      value: 'paid',
      label: 'Paid',
      tagName: 'OPTION',
      textContent: 'Paid',
      hasAttribute: jest.fn((attr: string) => attr === 'data-layout'),
      getAttribute: jest.fn(() => null),
      querySelector: jest.fn((selector: string) => (selector === 'pds-chip' ? layoutChip : null)),
      setAttribute: jest.fn(),
      removeAttribute: jest.fn(),
    } as unknown as HTMLOptionElement;
    page.rootInstance.selectedOption = option;

    expect((page.rootInstance as any).selectedChipLarge).toBe(true);
  });

  it('renders with select-only mode', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" mode="select-only"></pds-combobox>`,
    });

    const component = page.rootInstance;
    expect(component.mode).toBe('select-only');
  });

  it('renders with filter mode by default', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    expect(component.mode).toBe('filter');
  });

    it('renders with slotted options', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox">
        <option value="cat">Cat</option>
        <option value="dog">Dog</option>
        <option value="bird">Bird</option>
      </pds-combobox>`,
    });

    const component = page.rootInstance;

        const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
      createMockOption('bird', 'Bird'),
    ];

    component.optionEls = mockOptions;
    // The slotted options are read before the first render; the mocks replace them.
    component.allItems = mockOptions;
    component.filterOptions();

    expect(component.filteredItems.length).toBe(3);
  });

    it('filters options in filter mode', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" mode="filter"></pds-combobox>`,
    });

    const component = page.rootInstance;

        const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
      createMockOption('bird', 'Bird'),
    ];

    component.optionEls = mockOptions;
    component.displayText = 'ca'; // Set displayText for filtering
    component.filterOptions();

    const filteredOptions = component.filteredItems.filter(item => item.tagName === 'OPTION');
    expect(filteredOptions.length).toBe(1);
    expect(filteredOptions[0].value).toBe('cat');
  });

  it('shows all options when reopening in filter mode with a committed selection', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" mode="filter"></pds-combobox>`,
    });

    const component = page.rootInstance as any;
    const react = createMockOption('react', 'React');
    const svelte = createMockOption('svelte', 'Svelte');
    const mockOptions = [react, svelte];
    component.optionEls = mockOptions;
    component.allItems = mockOptions;
    component.setSelectedOption(react);
    component.displayText = 'React';
    component.isOpen = false;
    await page.waitForChanges();

    component.prepareExpandFilterListOnOpen();
    component.filterOptions();
    const optionsShown = component.filteredItems.filter((item: Element) => item.tagName === 'OPTION');
    expect(optionsShown.length).toBe(2);
    expect(optionsShown.map((o: HTMLOptionElement) => o.value).sort()).toEqual(['react', 'svelte']);
  });

  it('resumes filtering after input changes following an expanded reopen', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" mode="filter"></pds-combobox>`,
    });

    const component = page.rootInstance as any;
    const react = createMockOption('react', 'React');
    const svelte = createMockOption('svelte', 'Svelte');
    component.optionEls = [react, svelte];
    component.allItems = [react, svelte];
    component.setSelectedOption(react);
    component.displayText = 'React';
    await page.waitForChanges();

    component.prepareExpandFilterListOnOpen();
    component.filterOptions();
    expect(component.filteredItems.filter((item: Element) => item.tagName === 'OPTION').length).toBe(2);

    const inputEvent = new Event('input');
    Object.defineProperty(inputEvent, 'target', {
      value: { value: 'S' },
      enumerable: true,
    });
    component.handleInput(inputEvent);
    await page.waitForChanges();

    expect(component.expandFilterListWhileOpen).toBe(false);
    const filtered = component.filteredItems.filter((item: Element) => item.tagName === 'OPTION');
    expect(filtered.length).toBe(1);
    expect(filtered[0].value).toBe('svelte');
  });

    it('does not filter options in select-only mode', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" mode="select-only"></pds-combobox>`,
    });

    const component = page.rootInstance;

    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
      createMockOption('bird', 'Bird'),
    ];

    component.optionEls = mockOptions;
    component.value = 'ca';
    component.filterOptions();

    expect(component.filteredItems.length).toBe(3);
  });

  it('does not open dropdown when input is focused (consistent with button trigger)', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    // Focus alone should not open the dropdown
    input?.dispatchEvent(new Event('focus'));
    await page.waitForChanges();

    expect(component.isOpen).toBe(false);

    // But typing should open the dropdown
    const inputEvent = new Event('input');
    Object.defineProperty(inputEvent, 'target', {
      value: { value: 'test' },
      enumerable: true,
    });
    input?.dispatchEvent(inputEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(true);
  });

  it('opens dropdown when input is clicked', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    // Click should open the dropdown
    input?.dispatchEvent(new Event('click'));
    await page.waitForChanges();

    expect(component.isOpen).toBe(true);

    // Clicking again when already open should not close it (different from button behavior)
    input?.dispatchEvent(new Event('click'));
    await page.waitForChanges();

    expect(component.isOpen).toBe(true);
  });

  it('opens dropdown when button trigger is clicked', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const button = page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');

    button?.dispatchEvent(new Event('click'));
    await page.waitForChanges();

    expect(component.isOpen).toBe(true);
  });

  it('closes dropdown when focus leaves combobox', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const combobox = page.root?.shadowRoot?.querySelector('.pds-combobox');

    // Open dropdown first
    component.isOpen = true;
    await page.waitForChanges();

    // Create a focusout event with relatedTarget outside the combobox
    const focusoutEvent = new FocusEvent('focusout', {
      relatedTarget: document.createElement('div'),
    });

    combobox?.dispatchEvent(focusoutEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(false);
  });

    it('handles keyboard navigation with arrow keys', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
    ];

    component.optionEls = mockOptions;
    component.filteredItems = mockOptions;
    component.isOpen = true;

    // Test arrow down
    const arrowDownEvent = new KeyboardEvent('keydown', { key: 'ArrowDown' });
    input?.dispatchEvent(arrowDownEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(0);

    // Test arrow down again
    input?.dispatchEvent(arrowDownEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(1);

    // Test arrow up
    const arrowUpEvent = new KeyboardEvent('keydown', { key: 'ArrowUp' });
    input?.dispatchEvent(arrowUpEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(0);
  });

  it('keeps a second ArrowDown that lands before the keyboard open finishes', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="pets"><option value="cat">Cat</option><option value="dog">Dog</option></pds-combobox>`,
    });
    const component = page.rootInstance;
    const input = page.root!.shadowRoot!.querySelector('input')!;

    // A busy page can handle the next key before the open's deferred step runs.
    jest.useFakeTimers();
    try {
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      jest.advanceTimersByTime(0);
    } finally {
      jest.useRealTimers();
    }
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(1);
    expect(input.getAttribute('aria-activedescendant')).toBe('pets-option-1');
  });

    it('handles Enter key to select option', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');
    const pdsComboboxChangeSpy = jest.spyOn(component.pdsComboboxChange, 'emit');

    const mockOption = createMockOption('cat', 'Cat');

    component.optionEls = [mockOption];
    component.filteredItems = [mockOption];
    component.isOpen = true;
    component.highlightedIndex = 0;

    // Test Enter key
    const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' });
    input?.dispatchEvent(enterEvent);
    await page.waitForChanges();

    expect(component.value).toBe('cat'); // Should be actual option value
    expect(component.displayText).toBe('Cat'); // Should be display text
    expect(component.isOpen).toBe(false);
    expect(pdsComboboxChangeSpy).toHaveBeenCalledWith({ value: 'cat', item: { id: 'cat', text: 'Cat' } });
  });

  it.each(['filter', 'select-only'])('types a space in the input trigger instead of choosing the highlighted option (mode="%s")', async mode => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" mode="${mode}"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');
    const pdsComboboxChangeSpy = jest.spyOn(component.pdsComboboxChange, 'emit');

    const mockOption = createMockOption('dog', 'Dog');

    component.optionEls = [mockOption];
    component.filteredItems = [mockOption];
    component.isOpen = true;
    component.highlightedIndex = 0;

    const spaceEvent = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    input?.dispatchEvent(spaceEvent);
    await page.waitForChanges();

    // Left to the text field, so the browser inserts the space.
    expect(spaceEvent.defaultPrevented).toBe(false);
    expect(component.value).toBeFalsy();
    expect(component.isOpen).toBe(true);
    expect(pdsComboboxChangeSpy).not.toHaveBeenCalled();
  });

  it.each(['button', 'chip'])('chooses the highlighted option with Space on the %s trigger', async trigger => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="${trigger}"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const triggerEl = page.root?.shadowRoot?.querySelector('[role="combobox"]');
    const pdsComboboxChangeSpy = jest.spyOn(component.pdsComboboxChange, 'emit');

    const mockOption = createMockOption('dog', 'Dog');

    component.optionEls = [mockOption];
    component.filteredItems = [mockOption];
    component.isOpen = true;
    component.highlightedIndex = 0;
    await page.waitForChanges();

    const spaceEvent = new KeyboardEvent('keydown', { key: ' ', cancelable: true });
    triggerEl?.dispatchEvent(spaceEvent);
    await page.waitForChanges();

    expect(spaceEvent.defaultPrevented).toBe(true);
    expect(component.value).toBe('dog');
    expect(component.isOpen).toBe(false);
    expect(pdsComboboxChangeSpy).toHaveBeenCalledWith({ value: 'dog', item: { id: 'dog', text: 'Dog' } });
  });

  it('handles Escape key to close dropdown', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    component.isOpen = true;
    await page.waitForChanges();

    const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape' });
    input?.dispatchEvent(escapeEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(false);
  });

  it('handles Home key to jump to first option', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
      createMockOption('bird', 'Bird'),
    ];

    component.optionEls = mockOptions;
    component.filteredItems = mockOptions;
    component.isOpen = true;
    component.highlightedIndex = 2; // Start at last option

    const homeEvent = new KeyboardEvent('keydown', { key: 'Home' });
    input?.dispatchEvent(homeEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(0);
  });

  it('handles End key to jump to last option', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
      createMockOption('bird', 'Bird'),
    ];

    component.optionEls = mockOptions;
    component.filteredItems = mockOptions;
    component.isOpen = true;
    component.highlightedIndex = 0; // Start at first option

    const endEvent = new KeyboardEvent('keydown', { key: 'End' });
    input?.dispatchEvent(endEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(2);
  });

  it('handles PageDown key to jump forward by 10 options', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    // Create 15 options
    const mockOptions = Array.from({ length: 15 }, (_, i) =>
      createMockOption(`option${i}`, `Option ${i}`)
    );

    component.optionEls = mockOptions;
    component.filteredItems = mockOptions;
    component.isOpen = true;
    component.highlightedIndex = 0;

    const pageDownEvent = new KeyboardEvent('keydown', { key: 'PageDown' });
    input?.dispatchEvent(pageDownEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(10);

    // Test that it doesn't go beyond last option
    input?.dispatchEvent(pageDownEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(14); // Last option
  });

  it('handles PageUp key to jump backward by 10 options', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    // Create 15 options
    const mockOptions = Array.from({ length: 15 }, (_, i) =>
      createMockOption(`option${i}`, `Option ${i}`)
    );

    component.optionEls = mockOptions;
    component.filteredItems = mockOptions;
    component.isOpen = true;
    component.highlightedIndex = 14; // Start at last option

    const pageUpEvent = new KeyboardEvent('keydown', { key: 'PageUp' });
    input?.dispatchEvent(pageUpEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(4);

    // Test that it doesn't go below 0
    input?.dispatchEvent(pageUpEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(0); // First option
  });

  it('updates value when typing in input', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input') as HTMLInputElement;

    input.value = 'test';
    const inputEvent = new Event('input');
    Object.defineProperty(inputEvent, 'target', {
      value: input,
      enumerable: true,
    });

    input.dispatchEvent(inputEvent);
    await page.waitForChanges();

    expect(component.displayText).toBe('test'); // Typing updates displayText
    expect(component.isOpen).toBe(true);
  });

  it('drops a pending search event when it is removed from the DOM', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });
    const search = jest.fn();
    page.root!.addEventListener('pdsComboboxSearch', search);
    const input = page.root!.shadowRoot!.querySelector('input') as HTMLInputElement;
    const type = (text: string) => {
      input.value = text;
      input.dispatchEvent(new Event('input'));
    };

    jest.useFakeTimers();
    try {
      type('tag');
      jest.advanceTimersByTime(300);
      expect(search).toHaveBeenCalledTimes(1);

      type('email');
      page.root!.remove();
      jest.advanceTimersByTime(300);
      expect(search).toHaveBeenCalledTimes(1);
    } finally {
      jest.useRealTimers();
    }
  });

  it('sends a pending search when the debounce changes, then debounces on the new wait', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });
    const search = jest.fn();
    page.root!.addEventListener('pdsComboboxSearch', search);
    const input = page.root!.shadowRoot!.querySelector('input') as HTMLInputElement;

    jest.useFakeTimers();
    try {
      input.value = 'tag';
      input.dispatchEvent(new Event('input'));
      (page.root as HTMLPdsComboboxElement).debounce = 100;
      expect(search).toHaveBeenCalledTimes(1);
      expect(search.mock.calls[0][0].detail.query).toBe('tag');

      (page.root as HTMLPdsComboboxElement).debounce = 50;
      input.value = 'tags';
      input.dispatchEvent(new Event('input'));
      jest.advanceTimersByTime(50);
      expect(search).toHaveBeenCalledTimes(2);
      expect(search.mock.calls[1][0].detail.query).toBe('tags');

      input.dispatchEvent(new Event('input'));
      page.root!.remove();
      jest.advanceTimersByTime(1000);
      expect(search).toHaveBeenCalledTimes(2);
    } finally {
      jest.useRealTimers();
    }
  });

  it('displays selected option label in button trigger', async () => {
        const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button" value="cat">
        <option value="cat">Cat</option>
      </pds-combobox>`,
    });

    const component = page.rootInstance;

    // Mock the options since slots don't work in testing environment
    const mockOptions = [
      createMockOption('cat', 'Cat'),
    ];
    component.optionEls = mockOptions;
    component.allItems = mockOptions;

    // Manually trigger updateOptions since slots might not work in testing environment
    (component as any).updateOptions();
    await page.waitForChanges();

    // In testing environment, manually simulate what would happen in real browser
    expect(component.value).toBe('cat'); // Should preserve actual value

    // Manually set the selected option and displayText to simulate what would happen in real browser
    (component as any).setSelectedOption(mockOptions[0]);
    component.displayText = 'Cat';
    await page.waitForChanges();

    const buttonLabel = page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger-label');
    expect(buttonLabel?.textContent).toBe('Cat');
    expect(component.displayText).toBe('Cat'); // Should have display text
  });

  it('displays placeholder when no option is selected in button trigger', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button" placeholder="Select option"></pds-combobox>`,
    });

    const component = page.rootInstance;
    component.optionEls = [];
    await page.waitForChanges();

    const buttonLabel = page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger-label');
    expect(buttonLabel?.textContent).toBe('Select option');
  });

  it('emits change event when option is selected', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const pdsComboboxChangeSpy = jest.spyOn(component.pdsComboboxChange, 'emit');

    // Mock option
    const mockOption = {
      value: 'cat',
      label: 'Cat',
      setAttribute: jest.fn(),
      removeAttribute: jest.fn(),
      hasAttribute: jest.fn(() => false),
    } as unknown as HTMLOptionElement;

    component.optionEls = [mockOption];
    component.handleOptionClick(mockOption);

    expect(pdsComboboxChangeSpy).toHaveBeenCalledWith({ value: 'cat', item: { id: 'cat', text: 'Cat' } });
  });

  it('sets focus on input when setFocus method is called', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    // Mock the focus method
    const focusSpy = jest.spyOn(input as HTMLInputElement, 'focus');

    await component.setFocus();

    expect(focusSpy).toHaveBeenCalled();
  });

  it('renders dropdown with options when open', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;

    // Mock options
    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
    ];

    component.filteredItems = mockOptions;
    component.isOpen = true;
    await page.waitForChanges();

    const listbox = page.root?.shadowRoot?.querySelector('.pds-combobox__listbox');
    expect(listbox).not.toBeNull();

    const options = page.root?.shadowRoot?.querySelectorAll('.pds-combobox__option');
    expect(options?.length).toBe(2);
  });

  it('highlights option on mouse enter', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;

    // Mock options
    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
    ];

    component.filteredItems = mockOptions;
    component.isOpen = true;
    await page.waitForChanges();

    const secondOption = page.root?.shadowRoot?.querySelector('.pds-combobox__option:nth-child(2)');
    const mouseEnterEvent = new MouseEvent('mouseenter');
    Object.defineProperty(mouseEnterEvent, 'currentTarget', {
      value: { getAttribute: () => '1' },
      enumerable: true,
    });

    secondOption?.dispatchEvent(mouseEnterEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(1);
  });

  it('prevents default on option mousedown', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;

    // Mock options
    const mockOptions = [
      createMockOption('cat', 'Cat'),
    ];

    component.filteredItems = mockOptions;
    component.isOpen = true;
    await page.waitForChanges();

    const option = page.root?.shadowRoot?.querySelector('.pds-combobox__option');
    const mouseDownEvent = new MouseEvent('mousedown');
    const preventDefaultSpy = jest.spyOn(mouseDownEvent, 'preventDefault');

    option?.dispatchEvent(mouseDownEvent);

    expect(preventDefaultSpy).toHaveBeenCalled();
  });

  it('shows checkmark for selected option', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;

    // Mock selected option
    const mockOption = createMockOption('cat', 'Cat');

    // Use centralized state management to set selection
    (component as any).setSelectedOption(mockOption);

    component.filteredItems = [mockOption];
    component.isOpen = true;
    await page.waitForChanges();

    const checkIcon = page.root?.shadowRoot?.querySelector('.pds-combobox__option-check');
    expect(checkIcon).not.toBeNull();
    expect(checkIcon?.getAttribute('aria-hidden')).toBe('true');
  });

  it('handles button trigger keyboard navigation', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const button = page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');

    // Mock options
    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
    ];

    component.optionEls = mockOptions;
    component.filteredItems = mockOptions;

    // Test Enter key
    const enterEvent = new KeyboardEvent('keydown', { key: 'Enter' });
    button?.dispatchEvent(enterEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(true);
    expect(component.highlightedIndex).toBe(0);

    // Test Space key
    component.isOpen = false;
    const spaceEvent = new KeyboardEvent('keydown', { key: ' ' });
    button?.dispatchEvent(spaceEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(true);

    // Test ArrowDown key
    component.isOpen = false;
    const arrowDownEvent = new KeyboardEvent('keydown', { key: 'ArrowDown' });
    button?.dispatchEvent(arrowDownEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(true);

    // Test ArrowUp key
    component.isOpen = false;
    const arrowUpEvent = new KeyboardEvent('keydown', { key: 'ArrowUp' });
    button?.dispatchEvent(arrowUpEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(true);
  });

  it('handles button trigger escape key to close dropdown', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const button = page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');

    component.isOpen = true;
    await page.waitForChanges();

    const escapeEvent = new KeyboardEvent('keydown', { key: 'Escape' });
    button?.dispatchEvent(escapeEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(false);
    expect(component.highlightedIndex).toBe(-1);
  });

  it('delegates keyboard events to main handler when dropdown is open for button trigger', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const button = page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');

    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
    ];

    component.optionEls = mockOptions;
    component.filteredItems = mockOptions;
    component.isOpen = true;
    component.highlightedIndex = 0;

    // Test that Home key works when dropdown is open
    const homeEvent = new KeyboardEvent('keydown', { key: 'Home' });
    button?.dispatchEvent(homeEvent);
    await page.waitForChanges();

    expect(component.highlightedIndex).toBe(0);
  });

  it('highlights selected option when dropdown reopens', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `
        <pds-combobox component-id="test-combobox">
          <option value="dog">Dog</option>
          <option value="cat">Cat</option>
          <option value="bird">Bird</option>
        </pds-combobox>
      `,
    });

    const component = page.rootInstance;
    const mockOptions = [
      createMockOption('dog', 'Dog', false),
      createMockOption('cat', 'Cat', false),
      createMockOption('bird', 'Bird', false),
    ];

    component.optionEls = mockOptions;
    component.allItems = mockOptions;
    component.filteredItems = mockOptions;
    component.value = 'cat'; // Set value to select the second option
    (component as any).setSelectedOption(mockOptions[1]); // Select the 'cat' option

    // Open dropdown
    component.isOpen = true;
    (component as any).setInitialHighlightedIndex();
    await page.waitForChanges();

    // Should highlight the selected option (index 1), not the first option (index 0)
    expect(component.highlightedIndex).toBe(1);
  });

  it('highlights first option when no option is selected', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `
        <pds-combobox component-id="test-combobox">
          <option value="dog">Dog</option>
          <option value="cat">Cat</option>
          <option value="bird">Bird</option>
        </pds-combobox>
      `,
    });

    const component = page.rootInstance;
    const mockOptions = [
      createMockOption('dog', 'Dog', false),
      createMockOption('cat', 'Cat', false),
      createMockOption('bird', 'Bird', false),
    ];

    component.optionEls = mockOptions;
    component.filteredItems = mockOptions;
    // No selected option set

    // Open dropdown
    component.isOpen = true;
    (component as any).setInitialHighlightedIndex();
    await page.waitForChanges();

    // Should highlight the first option (index 0)
    expect(component.highlightedIndex).toBe(0);
  });

  it('highlights first option when selected option is filtered out', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `
        <pds-combobox component-id="test-combobox">
          <option value="dog">Dog</option>
          <option value="cat">Cat</option>
          <option value="bird">Bird</option>
        </pds-combobox>
      `,
    });

    const component = page.rootInstance;
    const allOptions = [
      createMockOption('dog', 'Dog', false),
      createMockOption('cat', 'Cat', true), // Selected
      createMockOption('bird', 'Bird', false),
    ];

    // Only show filtered options (cat is filtered out)
    const filteredOptions = [allOptions[0], allOptions[2]]; // dog and bird only

    component.optionEls = allOptions;
    component.allItems = allOptions;
    component.filteredItems = filteredOptions;
    (component as any).setSelectedOption(allOptions[1]); // cat is selected but filtered out

    // Open dropdown
    component.isOpen = true;
    (component as any).setInitialHighlightedIndex();
    await page.waitForChanges();

    // Should highlight the first visible option (index 0) since selected option is not visible
    expect(component.highlightedIndex).toBe(0);
  });

  it('handles disabled state for button trigger', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button" disabled></pds-combobox>`,
    });

    const button = root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');
    expect(button?.getAttribute('aria-disabled')).toBe('true');
  });

  it('renders with correct aria attributes', async () => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const input = root?.shadowRoot?.querySelector('input');
    expect(input?.getAttribute('role')).toBe('combobox');
    expect(input?.getAttribute('aria-autocomplete')).toBe('list');
    expect(input?.getAttribute('aria-controls')).toBe('test-combobox-listbox');
    expect(input?.getAttribute('aria-expanded')).toBe('false');
    expect(input?.getAttribute('autocomplete')).toBe('off');
  });

  it('updates aria-expanded when dropdown opens', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    component.isOpen = true;
    await page.waitForChanges();

    expect(input?.getAttribute('aria-expanded')).toBe('true');
  });

  it('updates aria-activedescendant when option is highlighted and dropdown is open', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    // Test that aria-activedescendant is not set when dropdown is closed
    component.highlightedIndex = 0;
    component.isOpen = false;
    await page.waitForChanges();

    expect(input?.getAttribute('aria-activedescendant')).toBeNull();

    // Test that aria-activedescendant is set when dropdown is open
    component.isOpen = true;
    await page.waitForChanges();

    expect(input?.getAttribute('aria-activedescendant')).toBe('test-combobox-option-0');
  });

  it('updates aria-activedescendant for button trigger when option is highlighted', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const button = page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');

    component.highlightedIndex = 0;
    component.isOpen = true;
    await page.waitForChanges();

    expect(button?.getAttribute('aria-activedescendant')).toBe('test-combobox-option-0');
  });

  it('renders options with proper ARIA attributes', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;

    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
    ];

    component.filteredItems = mockOptions;
    component.isOpen = true;
    component.highlightedIndex = 0;
    await page.waitForChanges();

    const options = page.root?.shadowRoot?.querySelectorAll('.pds-combobox__option');
    const firstOption = options?.[0];
    const secondOption = options?.[1];

    // Test aria-setsize and aria-posinset
    expect(firstOption?.getAttribute('aria-setsize')).toBe('2');
    expect(firstOption?.getAttribute('aria-posinset')).toBe('1');
    expect(secondOption?.getAttribute('aria-setsize')).toBe('2');
    expect(secondOption?.getAttribute('aria-posinset')).toBe('2');

    expect(firstOption?.getAttribute('tabindex')).toBe('-1');
    expect(secondOption?.getAttribute('tabindex')).toBe('-1');
  });

  it.each(['input', 'button', 'chip'])('keeps the highlighted option out of the tab order with the %s trigger', async trigger => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="${trigger}"></pds-combobox>`,
    });

    const component = page.rootInstance;
    component.filteredItems = [createMockOption('cat', 'Cat'), createMockOption('dog', 'Dog')];
    component.isOpen = true;
    component.highlightedIndex = 1;
    await page.waitForChanges();

    const options = Array.from(page.root!.shadowRoot!.querySelectorAll('[role="option"]'));
    expect(options.map(option => option.getAttribute('tabindex'))).toEqual(['-1', '-1']);
  });

  it.each([
    ['Tab', false, false],
    ['Shift+Tab', true, true],
  ])('focuses the trigger on %s from an option and closes the list', async (_key, shiftKey, prevented) => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
    });

    const component = page.rootInstance;
    component.filteredItems = [createMockOption('cat', 'Cat')];
    component.isOpen = true;
    component.highlightedIndex = 0;
    await page.waitForChanges();

    const root = page.root!.shadowRoot!;
    const list = root.querySelector('[role="listbox"]') as HTMLElement;
    let inertOnFocus: boolean | undefined;
    const focus = jest
      .spyOn(root.querySelector('.pds-combobox__button-trigger') as HTMLElement, 'focus')
      .mockImplementation(() => (inertOnFocus = list.inert));
    const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, cancelable: true });
    root.querySelector('[role="option"]')!.dispatchEvent(event);

    expect(focus).toHaveBeenCalled();
    expect(inertOnFocus).toBeFalsy();
    expect(!!list.inert).toBe(!prevented);
    expect(event.defaultPrevented).toBe(prevented);
    await page.waitForChanges();
    expect(component.isOpen).toBe(false);
  });

  it('leaves a list that reopens in the same frame as a Tab out of it able to take focus', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    component.filteredItems = [createMockOption('cat', 'Cat')];
    component.isOpen = true;
    await page.waitForChanges();

    const root = page.root!.shadowRoot!;
    const list = root.querySelector('[role="listbox"]') as HTMLElement;
    root.querySelector('input')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', cancelable: true }));
    expect(list.inert).toBe(true);

    component.isOpen = true;
    await page.waitForChanges();
    await new Promise(resolve => setTimeout(resolve));

    expect(root.querySelector('[role="listbox"]')).toBe(list);
    expect(list.inert).toBe(false);
  });

  it('renders listbox with proper ARIA attributes', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" label="Choose Pet"></pds-combobox>`,
    });

    const component = page.rootInstance;

    const mockOptions = [
      createMockOption('cat', 'Cat'),
    ];

    component.filteredItems = mockOptions;
    component.isOpen = true;
    await page.waitForChanges();

    const listbox = page.root?.shadowRoot?.querySelector('.pds-combobox__listbox');

    expect(listbox?.getAttribute('role')).toBe('listbox');
    expect(listbox?.getAttribute('aria-label')).toBe('Choose Pet');
    expect(listbox?.getAttribute('aria-multiselectable')).toBe('false');
  });

  it('handles Tab key to close dropdown and allow normal focus flow', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const input = page.root?.shadowRoot?.querySelector('input');

    component.isOpen = true;
    component.highlightedIndex = 0;
    await page.waitForChanges();

    const tabEvent = new KeyboardEvent('keydown', { key: 'Tab' });
    input?.dispatchEvent(tabEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(false);
    expect(component.highlightedIndex).toBe(-1);
  });

  it('handles space key on button trigger without triggering double toggle', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const button = page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');

    const mockOptions = [
      createMockOption('cat', 'Cat'),
      createMockOption('dog', 'Dog'),
    ];

    component.optionEls = mockOptions;
    component.filteredItems = mockOptions;

    // Test space key - should open dropdown and stay open
    const spaceKeyDownEvent = new KeyboardEvent('keydown', { key: ' ' });
    const spaceKeyUpEvent = new KeyboardEvent('keyup', { key: ' ' });

    button?.dispatchEvent(spaceKeyDownEvent);
    button?.dispatchEvent(spaceKeyUpEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(true);
    expect(component.highlightedIndex).toBe(0);

    // Verify that clicking doesn't interfere with keyboard behavior
    component.isOpen = false;
    const clickEvent = new MouseEvent('click');
    button?.dispatchEvent(clickEvent);
    await page.waitForChanges();

    expect(component.isOpen).toBe(true);
  });

  it('restores selected option value when input is cleared and focus is lost', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const combobox = page.root?.shadowRoot?.querySelector('.pds-combobox');

    // Mock options with one selected
    const mockSelectedOption = createMockOption('cat', 'Cat', true);
    const mockUnselectedOption = createMockOption('dog', 'Dog', false);

    component.optionEls = [mockSelectedOption, mockUnselectedOption];
    // Use centralized state management
    (component as any).setSelectedOption(mockSelectedOption);

    // Initially set display text to match selected option
    component.displayText = 'Cat';
    await page.waitForChanges();

    // User clears the input (simulating typing and deleting all text)
    component.displayText = '';
    await page.waitForChanges();

    // User removes focus from combobox
    const focusoutEvent = new FocusEvent('focusout', {
      relatedTarget: document.createElement('div'),
    });
    combobox?.dispatchEvent(focusoutEvent);
    await page.waitForChanges();

    // Display text should be restored to the selected option's label
    expect(component.displayText).toBe('Cat');
    expect(component.value).toBe('cat'); // Value should remain as actual option value
  });

  it('does not restore value when no option is selected and focus is lost', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
    });

    const component = page.rootInstance;
    const combobox = page.root?.shadowRoot?.querySelector('.pds-combobox');

    // Mock options with none selected
    const mockOption1 = createMockOption('cat', 'Cat', false);
    const mockOption2 = createMockOption('dog', 'Dog', false);

    component.optionEls = [mockOption1, mockOption2];

    // User types something that doesn't match any option
    component.value = 'bird';
    await page.waitForChanges();

    // User removes focus from combobox
    const focusoutEvent = new FocusEvent('focusout', {
      relatedTarget: document.createElement('div'),
    });
    combobox?.dispatchEvent(focusoutEvent);
    await page.waitForChanges();

    // Value should remain unchanged since no option is selected
    expect(component.value).toBe('bird');
  });

  // Tests for new custom layout features
  describe('Custom Option Layouts', () => {
    it('renders custom option layouts when enabled', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" custom-option-layouts></pds-combobox>`,
      });

      const component = page.rootInstance;
      expect(component.customOptionLayouts).toBe(true);
    });

    it('detects layout options correctly', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" custom-option-layouts></pds-combobox>`,
      });

      const component = page.rootInstance;

      // Mock option with data-layout attribute
      const mockLayoutOption = {
        ...createMockOption('paypal', 'PayPal'),
        hasAttribute: jest.fn((attr: string) => attr === 'data-layout'),
        innerHTML: '<pds-icon icon="card-paypal"></pds-icon>PayPal',
      } as unknown as HTMLOptionElement;

      const mockRegularOption = {
        ...createMockOption('cash', 'Cash'),
        hasAttribute: jest.fn((attr: string) => attr === 'selected' && false),
      } as unknown as HTMLOptionElement;

      expect(component.isOptionLayout(mockLayoutOption)).toBe(true);
      expect(component.isOptionLayout(mockRegularOption)).toBe(false);
    });

    it('filters layout options by data-search-text', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" custom-option-layouts mode="filter"></pds-combobox>`,
      });

      const component = page.rootInstance;

      // Mock layout option with data-search-text
      const mockLayoutOption = {
        ...createMockOption('paypal', 'PayPal'),
        hasAttribute: jest.fn((attr: string) => attr === 'data-layout'),
        getAttribute: jest.fn((attr: string) => attr === 'data-search-text' ? 'PayPal digital payments' : null),
        textContent: 'PayPal',
      } as unknown as HTMLOptionElement;

      component.optionEls = [mockLayoutOption];
      component.value = 'digital';
      component.filterOptions();

      expect(component.filteredItems).toContain(mockLayoutOption);
    });

    it('renders layout options with innerHTML', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" custom-option-layouts></pds-combobox>`,
      });

      const component = page.rootInstance;

      // Mock layout option
      const mockLayoutOption = {
        ...createMockOption('paypal', 'PayPal'),
        hasAttribute: jest.fn((attr: string) => attr === 'data-layout'),
        innerHTML: '<pds-icon icon="card-paypal"></pds-icon>PayPal',
      } as unknown as HTMLOptionElement;

      component.filteredItems = [mockLayoutOption];
      component.isOpen = true;
      await page.waitForChanges();

      const optionWrapper = page.root?.shadowRoot?.querySelector('.pds-combobox__option-layout-wrapper');
      expect(optionWrapper).not.toBeNull();
    });
  });

  describe('Custom Trigger Content', () => {
    it('renders custom trigger content when enabled', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" trigger="button" custom-trigger-content></pds-combobox>`,
      });

      const component = page.rootInstance;
      expect(component.customTriggerContent).toBe(true);
    });

    it('uses selected option layout for trigger content', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" trigger="button" custom-trigger-content custom-option-layouts></pds-combobox>`,
      });

      const component = page.rootInstance;

      // Mock selected layout option
      const mockLayoutOption = {
        ...createMockOption('paypal', 'PayPal', true),
        hasAttribute: jest.fn((attr: string) => attr === 'data-layout' || (attr === 'selected' && true)),
        innerHTML: '<pds-icon icon="card-paypal"></pds-icon>PayPal',
      } as unknown as HTMLOptionElement;

      component.selectedOption = mockLayoutOption;
      component.optionEls = [mockLayoutOption];
      await page.waitForChanges();

      expect(component.selectedHasLayout).toBe(true);
      expect(component.selectedLayoutContent).toContain('PayPal');
    });

         it('updates trigger content when option selection changes', async () => {
       const page = await newSpecPage({
         components: [PdsCombobox],
         html: `<pds-combobox component-id="test-combobox" trigger="button" custom-trigger-content custom-option-layouts></pds-combobox>`,
       });

       const component = page.rootInstance;

       // Mock layout option
       const mockLayoutOption = {
         ...createMockOption('paypal', 'PayPal'),
         hasAttribute: jest.fn((attr: string) => attr === 'data-layout'),
         getAttribute: jest.fn((attr: string) => attr === 'data-search-text' ? null : null),
         innerHTML: '<pds-icon icon="card-paypal"></pds-icon>PayPal',
         setAttribute: jest.fn(),
         removeAttribute: jest.fn(),
       } as unknown as HTMLOptionElement;

      component.optionEls = [mockLayoutOption];

      // Initially no selection
      expect(component.selectedOption).toBeNull();

      // Select option
      component.handleOptionClick(mockLayoutOption);
      await page.waitForChanges();

             expect(component.selectedOption?.value).toBe(mockLayoutOption.value);
       expect((component as any).selectedOptionLayoutContent).toContain('PayPal');
    });
  });



  describe('Trigger Width', () => {
    it('applies trigger width to input trigger', async () => {
      const { root } = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" trigger="input" trigger-width="300px"></pds-combobox>`,
      });

             const inputWrapper = root?.shadowRoot?.querySelector('.pds-combobox__input-wrapper') as HTMLElement;
      expect(inputWrapper?.style.width).toBe('300px');
   });

    it('applies trigger width to button trigger', async () => {
      const { root } = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" trigger="button" trigger-width="250px"></pds-combobox>`,
      });

             const button = root?.shadowRoot?.querySelector('.pds-combobox__button-trigger') as HTMLElement;
       expect(button?.style.width).toBe('250px');
    });

    it('uses default trigger width when not specified', async () => {
      const { root } = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" trigger="input"></pds-combobox>`,
      });

             const inputWrapper = root?.shadowRoot?.querySelector('.pds-combobox__input-wrapper') as HTMLElement;
      expect(inputWrapper?.style.width).toBe('fit-content');
    });
  });

  describe('Methods', () => {
    it('getSelectedValue returns selected option value', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;

      // Mock selected option
      const mockOption = createMockOption('paypal', 'PayPal', true);
      component.selectedOption = mockOption;

      const selectedValue = await component.getSelectedValue();
      expect(selectedValue).toBe('paypal');
    });

    it('getSelectedValue returns null when no option is selected', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      component.selectedOption = null;

      const selectedValue = await component.getSelectedValue();
      expect(selectedValue).toBeNull();
    });

    it('clear resets the value, display text and selected option', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      const mockOptions = [createMockOption('access_call_limits', 'Access call limits')];
      component.optionEls = mockOptions;
      component.allItems = mockOptions;
      (component as any).setSelectedOption(mockOptions[0]);
      component.displayText = 'Access call limits';
      component.value = 'access_call_limits';
      await page.waitForChanges();

      await component.clear();
      await page.waitForChanges();

      expect(component.value).toBe('');
      expect(component.displayText).toBe('');
      expect(component.selectedOption).toBeNull();
      expect(await component.getSelectedValue()).toBeNull();
    });

    it('clear resets the value submitted with the form', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" name="plan"></pds-combobox>`,
      });

      const component = page.rootInstance;
      const mockOptions = [createMockOption('access_call_limits', 'Access call limits')];
      component.optionEls = mockOptions;
      component.allItems = mockOptions;
      (component as any).setSelectedOption(mockOptions[0]);
      component.displayText = 'Access call limits';
      component.value = 'access_call_limits';
      await page.waitForChanges();

      const setFormValue = jest.fn();
      (component as any).internals = { setFormValue };

      await withFormAssociationEnabled(() => component.clear());

      expect(setFormValue).toHaveBeenCalledWith('');
      expect(setFormValue).not.toHaveBeenCalledWith('access_call_limits');
    });

    it('clear resets the submitted value when no option ever matched', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" name="plan" value="access_call_limits"></pds-combobox>`,
      });

      const component = page.rootInstance;
      await page.waitForChanges();

      expect(component.selectedOption).toBeNull();

      const setFormValue = jest.fn();
      (component as any).internals = { setFormValue };

      await withFormAssociationEnabled(() => component.clear());

      expect(component.value).toBe('');
      expect(setFormValue).toHaveBeenCalledWith('');
    });

    it('keeps the submitted value when only the filter text is emptied', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" name="plan"></pds-combobox>`,
      });

      const component = page.rootInstance;
      const mockOptions = [createMockOption('access_call_limits', 'Access call limits')];
      component.optionEls = mockOptions;
      component.allItems = mockOptions;
      (component as any).setSelectedOption(mockOptions[0]);
      component.displayText = 'Access call limits';
      component.value = 'access_call_limits';
      await page.waitForChanges();

      const setFormValue = jest.fn();
      (component as any).internals = { setFormValue };

      const input = page.root?.shadowRoot?.querySelector('input') as HTMLInputElement;
      input.value = '';
      const inputEvent = new Event('input');
      Object.defineProperty(inputEvent, 'target', { value: input, enumerable: true });

      await withFormAssociationEnabled(async () => {
        input.dispatchEvent(inputEvent);
        await page.waitForChanges();
      });

      expect(component.displayText).toBe('');
      expect(component.value).toBe('access_call_limits');
      expect(setFormValue).not.toHaveBeenCalled();
    });

    it('clear emits pdsComboboxChange once with an empty value', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      const mockOptions = [createMockOption('access_call_limits', 'Access call limits')];
      component.optionEls = mockOptions;
      component.allItems = mockOptions;
      (component as any).setSelectedOption(mockOptions[0]);
      component.displayText = 'Access call limits';
      component.value = 'access_call_limits';
      await page.waitForChanges();

      const changeSpy = jest.spyOn(component.pdsComboboxChange, 'emit');

      await component.clear();
      await page.waitForChanges();

      expect(changeSpy).toHaveBeenCalledTimes(1);
      expect(changeSpy).toHaveBeenCalledWith({ value: '', item: null });
    });

    it('clear does not emit pdsComboboxChange when nothing was selected', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      const changeSpy = jest.spyOn(component.pdsComboboxChange, 'emit');

      await component.clear();
      await page.waitForChanges();

      expect(changeSpy).not.toHaveBeenCalled();
    });

    it('clear emits pdsComboboxChange when only filter text was present', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      component.displayText = 'acc';
      await page.waitForChanges();

      const changeSpy = jest.spyOn(component.pdsComboboxChange, 'emit');

      await component.clear();
      await page.waitForChanges();

      expect(component.displayText).toBe('');
      expect(changeSpy).toHaveBeenCalledTimes(1);
      expect(changeSpy).toHaveBeenCalledWith({ value: '', item: null });
    });

    it('clear restores the placeholder in the button trigger', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" trigger="button" placeholder="Select option"></pds-combobox>`,
      });

      const component = page.rootInstance;
      const mockOptions = [createMockOption('cat', 'Cat')];
      component.optionEls = mockOptions;
      component.allItems = mockOptions;
      (component as any).setSelectedOption(mockOptions[0]);
      component.displayText = 'Cat';
      component.value = 'cat';
      await page.waitForChanges();

      expect(page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger-label')?.textContent).toBe('Cat');

      await component.clear();
      await page.waitForChanges();

      expect(page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger-label')?.textContent).toBe(
        'Select option',
      );
    });

    it('clear restores the placeholder in the chip trigger', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" trigger="chip" placeholder="Select option"></pds-combobox>`,
      });

      const component = page.rootInstance;
      const mockOptions = [createMockOption('cat', 'Cat')];
      component.optionEls = mockOptions;
      component.allItems = mockOptions;
      (component as any).setSelectedOption(mockOptions[0]);
      component.displayText = 'Cat';
      component.value = 'cat';
      await page.waitForChanges();

      expect(page.root?.shadowRoot?.querySelector('.pds-combobox__chip-trigger-label')?.textContent).toBe('Cat');

      await component.clear();
      await page.waitForChanges();

      expect(page.root?.shadowRoot?.querySelector('.pds-combobox__chip-trigger-label')?.textContent).toBe(
        'Select option',
      );
      expect(component.selectedOptionChipProps).toBeNull();
    });

    it('clear restores the unfiltered option list and resets the highlighted index', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      const mockOptions = [
        createMockOption('cat', 'Cat'),
        createMockOption('dog', 'Dog'),
        createMockOption('bird', 'Bird'),
      ];
      component.optionEls = mockOptions;
      component.allItems = mockOptions;
      component.displayText = 'ca';
      (component as any).filterOptions();
      component.highlightedIndex = 0;
      await page.waitForChanges();

      expect(component.filteredItems).toHaveLength(1);

      await component.clear();
      await page.waitForChanges();

      expect(component.filteredItems).toHaveLength(3);
      expect(component.highlightedIndex).toBe(-1);
    });

    it('open opens the dropdown, the same as a click on the trigger', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      expect(component.isOpen).toBe(false);

      await component.open();
      await page.waitForChanges();

      expect(component.isOpen).toBe(true);
    });

    it('open focuses the trigger, since a real click or opening key is already focused there', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      const input = page.root?.shadowRoot?.querySelector('input');
      const focusSpy = jest.spyOn(input as HTMLInputElement, 'focus');

      await component.open();
      await page.waitForChanges();

      expect(focusSpy).toHaveBeenCalled();
    });

    it('open does nothing while already open', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;
      component.highlightedIndex = 2;
      await page.waitForChanges();

      await component.open();
      await page.waitForChanges();

      expect(component.isOpen).toBe(true);
      expect(component.highlightedIndex).toBe(2);
    });

    it('open does nothing while disabled', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" disabled></pds-combobox>`,
      });

      const component = page.rootInstance;

      await component.open();
      await page.waitForChanges();

      expect(component.isOpen).toBe(false);
    });

    it('open sets arrow-key navigation mode for the button trigger', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
      });

      const component = page.rootInstance;

      await component.open();
      await page.waitForChanges();

      expect(component.isOpen).toBe(true);
      expect((component as any).isArrowKeyNavigationMode).toBe(true);
    });

    it('close closes an open dropdown', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      component.isOpen = true;
      await page.waitForChanges();

      await component.close();
      await page.waitForChanges();

      expect(component.isOpen).toBe(false);
    });

    it('close does nothing while already closed', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      component.highlightedIndex = 3;
      await page.waitForChanges();

      await component.close();
      await page.waitForChanges();

      expect(component.highlightedIndex).toBe(3);
    });

    it('close reverts an uncommitted typed filter to the selected option label', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const component = page.rootInstance;
      const mockOptions = [createMockOption('cat', 'Cat')];
      component.optionEls = mockOptions;
      component.allItems = mockOptions;
      (component as any).setSelectedOption(mockOptions[0]);
      component.value = 'cat';
      component.isOpen = true;
      component.displayText = 'ca';
      await page.waitForChanges();

      await component.close();
      await page.waitForChanges();

      expect(component.isOpen).toBe(false);
      expect(component.displayText).toBe('Cat');
      expect(component.value).toBe('cat');
    });
  });

  describe('Combined Features', () => {
         it('handles both custom trigger content and option layouts together', async () => {
       const page = await newSpecPage({
         components: [PdsCombobox],
         html: `<pds-combobox component-id="test-combobox" trigger="button" custom-trigger-content custom-option-layouts></pds-combobox>`,
       });

       const component = page.rootInstance;

       // Mock layout option
       const mockLayoutOption = {
         ...createMockOption('paypal', 'PayPal'),
         hasAttribute: jest.fn((attr: string) => attr === 'data-layout'),
         getAttribute: jest.fn((attr: string) => attr === 'data-search-text' ? null : null),
         innerHTML: '<pds-icon icon="card-paypal"></pds-icon>PayPal',
         setAttribute: jest.fn(),
         removeAttribute: jest.fn(),
       } as unknown as HTMLOptionElement;

      component.optionEls = [mockLayoutOption];
      component.filteredItems = [mockLayoutOption];
      component.isOpen = true;
      await page.waitForChanges();

      // Check that option renders with layout
      const optionWrapper = page.root?.shadowRoot?.querySelector('.pds-combobox__option-layout-wrapper');
      expect(optionWrapper).not.toBeNull();

      // Select the option
      component.handleOptionClick(mockLayoutOption);
      await page.waitForChanges();

      // Check that trigger content is updated
      expect(component.selectedHasLayout).toBe(true);
      expect(component.selectedLayoutContent).toContain('PayPal');
    });

    it('filters layout options correctly with search text', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" custom-option-layouts mode="filter"></pds-combobox>`,
      });

      const component = page.rootInstance;

      // Mock layout options with search text
      const mockPayPalOption = {
        ...createMockOption('paypal', 'PayPal'),
        hasAttribute: jest.fn((attr: string) => attr === 'data-layout'),
        getAttribute: jest.fn((attr: string) => attr === 'data-search-text' ? 'PayPal digital payments' : null),
        textContent: 'PayPal',
      } as unknown as HTMLOptionElement;

      const mockStripeOption = {
        ...createMockOption('stripe', 'Stripe'),
        hasAttribute: jest.fn((attr: string) => attr === 'data-layout'),
        getAttribute: jest.fn((attr: string) => attr === 'data-search-text' ? 'Stripe credit card' : null),
        textContent: 'Stripe',
      } as unknown as HTMLOptionElement;

      component.optionEls = [mockPayPalOption, mockStripeOption];
      component.displayText = 'digital'; // Set displayText for filtering
      component.filterOptions();

      expect(component.filteredItems).toContain(mockPayPalOption);
      expect(component.filteredItems).not.toContain(mockStripeOption);
    });
  });

  describe('Accessibility', () => {
    it('renders combobox wrapper with proper CSS part', async () => {
      const { root } = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox"></pds-combobox>`,
      });

      const comboboxWrapper = root?.shadowRoot?.querySelector('.pds-combobox');
      expect(comboboxWrapper?.getAttribute('part')).toBe('combobox');
    });

    it('renders with proper CSS parts for external styling', async () => {
      const { root } = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" trigger="input"></pds-combobox>`,
      });

      const input = root?.shadowRoot?.querySelector('input');
      expect(input?.getAttribute('part')).toBe('input');
    });

    it('renders button trigger with proper CSS parts', async () => {
      const { root } = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" trigger="button"></pds-combobox>`,
      });

      const button = root?.shadowRoot?.querySelector('.pds-combobox__button-trigger');
      expect(button?.getAttribute('part')).toBe('button-trigger');
    });

    it('maintains proper ARIA attributes with custom layouts', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" custom-option-layouts></pds-combobox>`,
      });

      const component = page.rootInstance;

      // Mock layout option
      const mockLayoutOption = {
        ...createMockOption('paypal', 'PayPal'),
        hasAttribute: jest.fn((attr: string) => attr === 'data-layout'),
      } as unknown as HTMLOptionElement;

      component.filteredItems = [mockLayoutOption];
      component.isOpen = true;
      await page.waitForChanges();

      const option = page.root?.shadowRoot?.querySelector('.pds-combobox__option');
      expect(option?.getAttribute('role')).toBe('option');
      expect(option?.getAttribute('aria-selected')).toBe('false');
    });

    it('comes back closed once opened from the keyboard in the same task it was removed in, and highlights the first option on the next arrow key', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="fruit" label="Fruit" trigger="button" mode="select-only"></pds-combobox>`,
      });
      const host = page.root as HTMLPdsComboboxElement;
      host.options = [
        { id: 'apple', text: 'Apple' },
        { id: 'pear', text: 'Pear' },
      ];
      await page.waitForChanges();
      const trigger = host.shadowRoot!.querySelector('.pds-combobox__button-trigger')!;
      const arrowDown = () => trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));

      arrowDown();
      host.remove();
      // Lets the arrow-key open's deferred move to an option run while the combobox is still removed.
      await new Promise(resolve => setTimeout(resolve));
      await page.waitForChanges();
      page.body.appendChild(host);
      host.label = 'Next fruit';
      await page.waitForChanges();
      const readded = { expanded: trigger.getAttribute('aria-expanded'), options: host.shadowRoot!.querySelectorAll('[role="option"]').length };
      arrowDown();
      await new Promise(resolve => setTimeout(resolve));
      await page.waitForChanges();

      expect({ readded, reopened: trigger.getAttribute('aria-activedescendant') }).toEqual({ readded: { expanded: 'false', options: 0 }, reopened: 'fruit-option-0' });
    });
  });

  describe('async options preselection', () => {
    it('preselects the matching option when options prop is set after value', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" value="2"></pds-combobox>`,
      });

      const component = page.rootInstance;

      // Simulate async options arriving after mount
      (page.root as HTMLPdsComboboxElement).options = [
        { id: '1', text: 'Option One' },
        { id: '2', text: 'Option Two' },
        { id: '3', text: 'Option Three' },
      ];
      await page.waitForChanges();

      expect(component.selectedOption).not.toBeNull();
      expect(component.selectedOption?.value).toBe('2');
      expect(component.displayText).toBe('Option Two');
    });

    it('does not overwrite an already-selected option when options are updated', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="test-combobox" value="1"></pds-combobox>`,
      });

      const component = page.rootInstance;

      (page.root as HTMLPdsComboboxElement).options = [
        { id: '1', text: 'Option One' },
        { id: '2', text: 'Option Two' },
      ];
      await page.waitForChanges();

      // Manually select a different option (user has interacted)
      const newOption = component.optionEls.find((o: HTMLOptionElement) => o.value === '2');
      component.setSelectedOption(newOption);
      await page.waitForChanges();

      // Updating options again should not reset to the original value
      (page.root as HTMLPdsComboboxElement).options = [
        { id: '1', text: 'Option One' },
        { id: '2', text: 'Option Two' },
        { id: '3', text: 'Option Three' },
      ];
      await page.waitForChanges();

      expect(component.selectedOption?.value).toBe('2');
    });
  });

  describe('async-url while a search loads', () => {
    const people = [
      { id: 'ada', text: 'Ada' },
      { id: 'grace', text: 'Grace' },
    ];

    const setUp = async (attrs = '') => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="loading" label="Person" async-url="/api/people" ${attrs}></pds-combobox>`,
      });
      const component = page.rootInstance;
      jest.spyOn(component, 'debouncedFetchAsyncOptions').mockImplementation(() => undefined);
      return { page, component, root: page.root!.shadowRoot! };
    };

    const openWith = async (page: SpecPage, component: any, options: { id: string; text: string }[]) => {
      (page.root as HTMLPdsComboboxElement).options = options;
      await page.waitForChanges();
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();
    };

    it('keeps listed options in place, with no loading row above them', async () => {
      const { page, component, root } = await setUp();
      await openWith(page, component, people);

      component.loading = true;
      await page.waitForChanges();

      const listbox = root.querySelector('[role="listbox"]')!;
      expect(listbox.querySelector('.pds-combobox__loading')).toBeNull();
      expect(listbox.firstElementChild!.getAttribute('role')).toBe('option');
      expect(listbox.querySelectorAll('[role="option"]')).toHaveLength(2);
      // Options stay reachable, so the list isn't marked busy, which some screen readers read as "don't announce".
      expect(listbox.hasAttribute('aria-busy')).toBe(false);
    });

    it('fills an empty list with the loading row and marks it busy', async () => {
      const { page, component, root } = await setUp();
      await openWith(page, component, []);

      component.loading = true;
      await page.waitForChanges();

      const listbox = root.querySelector('[role="listbox"]')!;
      expect(listbox.querySelector('.pds-combobox__loading')).not.toBeNull();
      expect(listbox.getAttribute('aria-busy')).toBe('true');
      expect(root.querySelector('.pds-combobox__search-loader')).toBeNull();
    });

    it('keeps the load-more row, and no search cue, while the next page loads', async () => {
      const { page, component, root } = await setUp();
      await openWith(page, component, people);
      component.hasMore = true;
      component.fetchingPage = 2;
      component.loading = true;
      await page.waitForChanges();

      const listbox = root.querySelector('[role="listbox"]')!;
      expect(listbox.lastElementChild!.classList.contains('pds-combobox__load-more')).toBe(true);
      expect(root.querySelector('.pds-combobox__search-loader')).toBeNull();
    });

    // The last search's "more" belongs to its results: a new search loading its first page isn't loading the next.
    it('drops the load-more row while a search refreshes the first page', async () => {
      const { page, component, root } = await setUp();
      await openWith(page, component, people);
      component.hasMore = true;
      component.fetchingPage = 1;
      component.loading = true;
      await page.waitForChanges();

      expect(root.querySelector('.pds-combobox__load-more')).toBeNull();
      expect(root.querySelector('.pds-combobox__search-loader')).not.toBeNull();
    });

    // With no search field there's nowhere beside it for the cue, and nothing typed to make the list jump.
    it('keeps the loading row above listed options when there is no search field', async () => {
      const { page, component, root } = await setUp('trigger="button" mode="select-only"');
      await openWith(page, component, people);

      component.loading = true;
      await page.waitForChanges();

      const listbox = root.querySelector('[role="listbox"]')!;
      expect(listbox.firstElementChild!.classList.contains('pds-combobox__loading')).toBe(true);
      expect(listbox.hasAttribute('aria-busy')).toBe(false);
      expect(root.querySelector('.pds-combobox__search-loader')).toBeNull();
    });

    // Without a request of its own in flight, `loading` may be the consumer's, still waiting on their fetch.
    it("leaves a consumer's loading alone when it's moved out of the page", async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<div><pds-combobox component-id="own" label="Person"></pds-combobox></div>`,
      });
      const el = page.body.querySelector('pds-combobox') as HTMLPdsComboboxElement;
      el.loading = true;
      await page.waitForChanges();

      el.remove();
      await page.waitForChanges();

      expect(el.loading).toBe(true);
    });

    // A cue beside the search, not in the list, which stays put. Hidden from assistive tech: the loader is a live
    // region and would announce every search.
    it("shows a spinner in place of the input trigger's search icon while listed options reload", async () => {
      const { page, component, root } = await setUp();
      await openWith(page, component, people);
      expect(root.querySelector('.pds-combobox__input-wrapper .pds-combobox__input-icon')!.tagName).toBe('PDS-ICON');

      component.loading = true;
      await page.waitForChanges();

      const loader = root.querySelector('.pds-combobox__input-wrapper .pds-combobox__search-loader')!;
      expect(loader).not.toBeNull();
      expect(loader.classList.contains('pds-combobox__input-icon')).toBe(true);
      expect(loader.getAttribute('aria-hidden')).toBe('true');
      expect(loader.querySelector('pds-loader')!.getAttribute('size')).toBe('var(--pine-dimension-sm)');
      expect(root.querySelector('.pds-combobox__input-wrapper pds-icon')).toBeNull();
    });

    it('shows the spinner beside the panel search field while listed options reload', async () => {
      const { page, component, root } = await setUp('trigger="button" mode="select-only" panel-search');
      await openWith(page, component, people);

      component.loading = true;
      await page.waitForChanges();

      const loader = root.querySelector('.pds-combobox__panel-search .pds-combobox__search-loader')!;
      expect(loader).not.toBeNull();
      expect(loader.getAttribute('aria-hidden')).toBe('true');
      expect(loader.querySelector('pds-loader')!.getAttribute('size')).toBe('var(--pine-dimension-sm)');
    });

    // holdFetch's requests never settle on their own, so later tests get the real fetch back.
    const realFetch = global.fetch;
    afterEach(() => {
      global.fetch = realFetch;
    });

    const holdFetch = () => {
      const answers: (() => void)[] = [];
      global.fetch = jest.fn((_url: string, init: RequestInit) =>
        new Promise((resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
          answers.push(() => resolve({ ok: true, json: () => Promise.resolve({ results: [{ id: 'ada', text: 'Ada' }] }) }));
        }),
      ) as unknown as typeof fetch;
      return answers;
    };

    // A settled request is no longer in flight, so a reset afterwards leaves the consumer's own loading alone.
    it("leaves a consumer's loading alone on a reset after its own request settled", async () => {
      const answers = holdFetch();
      const { page, component } = await setUp();

      const request = component.fetchOptions('', 1);
      answers[0]();
      await request;
      component.loading = true;
      await page.waitForChanges();

      component.formResetCallback();
      await page.waitForChanges();

      expect(component.loading).toBe(true);
    });

    // A search replacing a next-page request keeps loading true, so only the page it loads can move the cue.
    it('moves the cue to the search when a search replaces a next-page request', async () => {
      holdFetch();
      const { page, component, root } = await setUp('trigger="button" mode="select-only" panel-search');
      await openWith(page, component, people);
      component.hasMore = true;
      component.currentPage = 1;

      void component.fetchOptions('', 2);
      await page.waitForChanges();
      expect(root.querySelector('.pds-combobox__search-loader')).toBeNull();

      void component.fetchOptions('a', 1);
      await page.waitForChanges();

      expect(root.querySelector('.pds-combobox__panel-search .pds-combobox__search-loader')).not.toBeNull();
    });

    // A newer search aborts the older one. The older one's cleanup must not end the newer one's loading state.
    it('stays loading until the newest request settles', async () => {
      const answers = holdFetch();
      const { page, component } = await setUp();

      const older = component.fetchOptions('a', 1);
      const newer = component.fetchOptions('ad', 1);
      await older;
      await page.waitForChanges();

      expect(component.loading).toBe(true);

      answers[1]();
      await newer;
      await page.waitForChanges();

      expect(component.loading).toBe(false);
    });

    // A reset aborts the request, so its own cleanup no longer counts as current. Loading has to end with the
    // reset, or the next page never loads.
    it('ends loading when a form reset cancels a page fetch, so the next page can load', async () => {
      holdFetch();
      const { page, component, root } = await setUp();
      await openWith(page, component, people);
      component.hasMore = true;
      component.currentPage = 1;

      const pageTwo = component.fetchOptions('', 2);
      expect(component.loading).toBe(true);

      component.formResetCallback();
      await pageTwo;
      await page.waitForChanges();

      expect(component.loading).toBe(false);

      component.isOpen = true;
      component.hasMore = true;
      await page.waitForChanges();
      const loadSpy = jest.fn();
      page.root!.addEventListener('pdsComboboxLoadOptions', loadSpy);
      const listbox = root.querySelector('[role="listbox"]') as HTMLElement;
      Object.defineProperties(listbox, { scrollHeight: { value: 100 }, scrollTop: { value: 90 }, clientHeight: { value: 10 } });
      listbox.dispatchEvent(new Event('scroll'));

      expect(loadSpy).toHaveBeenCalledWith(expect.objectContaining({ detail: expect.objectContaining({ page: 2 }) }));
    });
  });

  describe('async-url with the input trigger', () => {
    const setUp = async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="remote-input" label="Person" async-url="/api/people"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const fetch = jest.spyOn(component, 'debouncedFetchAsyncOptions').mockImplementation(() => undefined);
      const input = page.root!.shadowRoot!.querySelector('input') as HTMLInputElement;
      return { page, component, fetch, input };
    };

    const opens: [string, (input: HTMLInputElement) => void][] = [
      ['a click', input => input.click()],
      ['ArrowDown', input => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }))],
      ['ArrowUp', input => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true }))],
      ['Alt+ArrowDown', input => input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', altKey: true, cancelable: true }))],
    ];

    it.each(opens)('fetches the first page when %s opens it with nothing loaded', async (_how, open) => {
      const { page, component, fetch, input } = await setUp();

      open(input);
      await page.waitForChanges();

      expect(component.isOpen).toBe(true);
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetch).toHaveBeenCalledWith('', 1);
    });

    it.each(opens)("doesn't fetch again when %s opens it with options loaded", async (_how, open) => {
      const { page, component, fetch, input } = await setUp();
      component.internalOptions = [{ id: 'ada', text: 'Ada Lovelace' }];
      component.updateOptionsFromAsync();

      open(input);
      await page.waitForChanges();

      expect(component.isOpen).toBe(true);
      expect(fetch).not.toHaveBeenCalled();
    });

    it.each(opens)('emits no search when %s opens it', async (_how, open) => {
      const { page, input } = await setUp();
      const searched = jest.fn();
      page.root!.addEventListener('pdsComboboxSearch', searched);

      open(input);
      await page.waitForChanges();

      expect(searched).not.toHaveBeenCalled();
    });
  });

  // The server may match a search on more than an option's label, such as its id, so its results for the current
  // search aren't filtered by the label again.
  describe('async-url results for the current search', () => {
    const setUp = async (attributes = '') => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="remote" label="Offer" async-url="/api/offers" ${attributes}></pds-combobox>`,
      });
      const component = page.rootInstance;
      jest.spyOn(component, 'debouncedFetchAsyncOptions').mockImplementation(() => undefined);
      return { page, component };
    };

    it('lists the results the server returned for the typed search, matched on something other than their label', async () => {
      const { component } = await setUp();
      component.displayText = 'tok-7';
      component.lastFetchedQuery = 'tok-7';
      component.internalOptions = [{ id: '7', text: 'Course' }];
      component.updateOptionsFromAsync();

      expect(listedValues(component)).toEqual(['7']);
    });

    // Narrowing them by label would empty the list of anything the server matched otherwise, flashing "No options
    // found" for a search it's about to answer.
    it('keeps the last results listed while typed ahead of them, until the new results arrive', async () => {
      const { component } = await setUp();
      component.lastFetchedQuery = 'tok-7';
      component.internalOptions = [
        { id: '7', text: 'Course' },
        { id: '8', text: 'Coaching' },
      ];
      component.displayText = 'tok-70';
      component.updateOptionsFromAsync();

      expect(listedValues(component)).toEqual(['7', '8']);
    });

    it('filters options it was given by label, even with async-url set', async () => {
      const { component } = await setUp();
      component.options = [{ id: '7', text: 'Course' }];
      await Promise.resolve();
      component.displayText = 'tok-7';
      component.filterOptions();

      expect(listedValues(component)).toEqual([]);
    });

    // A failed or timed-out search leaves the last search's results listed under it, so they're filtered by label
    // again, as they would be without async-url.
    it("filters the last results by label when the typed search fails", async () => {
      const { page, component } = await setUp();
      jest.spyOn(console, 'error').mockImplementation(() => undefined);
      const originalFetch = global.fetch;
      global.fetch = jest.fn(() => Promise.reject(new Error('offline'))) as unknown as typeof fetch;
      try {
        component.lastFetchedQuery = 'ap';
        component.internalOptions = [
          { id: 'apple', text: 'Apple' },
          { id: 'apricot', text: 'Apricot' },
        ];
        component.isOpen = true;
        component.displayText = 'zeb';
        component.updateOptionsFromAsync();
        expect(listedValues(component)).toEqual(['apple', 'apricot']);

        await component.fetchOptions('zeb', 1);
        await page.waitForChanges();

        expect(listedValues(component)).toEqual([]);
        expect(component.loading).toBe(false);
      } finally {
        global.fetch = originalFetch;
      }
    });

    it('shows the loader beside the search while a typed search waits on its debounce', async () => {
      const { page, component } = await setUp();
      (component.debouncedFetchAsyncOptions as jest.Mock).mockRestore();
      component.lastFetchedQuery = '';
      component.internalOptions = [{ id: '7', text: 'Course' }];
      component.updateOptionsFromAsync();
      component.isOpen = true;
      await page.waitForChanges();
      expect(page.root!.shadowRoot!.querySelector('.pds-combobox__search-loader')).toBeNull();

      component.displayText = 'tok-7';
      component.debouncedFetchAsyncOptions('tok-7', 1);
      await page.waitForChanges();

      expect(component.loading).toBe(false);
      expect(page.root!.shadowRoot!.querySelector('.pds-combobox__search-loader')).not.toBeNull();
      window.clearTimeout(component.fetchDebounceTimer);
    });

    it("lists the server's results for the panel's search too", async () => {
      const { component } = await setUp('trigger="button" panel-search');
      component.panelQuery = 'tok-7';
      component.lastFetchedQuery = 'tok-7';
      component.internalOptions = [{ id: '7', text: 'Course' }];
      component.updateOptionsFromAsync();

      expect(listedValues(component)).toEqual(['7']);
    });

    it('still filters slotted options by label, with no server to search them', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="local" label="Offer"><option value="7">Course</option></pds-combobox>`,
      });
      const component = page.rootInstance;
      component.displayText = 'tok-7';
      component.filterOptions();

      expect(listedValues(component)).toEqual([]);
    });
  });

  describe('trigger accessible name', () => {
    const triggerFor = (page: { root?: HTMLElement }, part: string) =>
      page.root!.shadowRoot!.querySelector(`[part="${part}"]`) as HTMLElement;

    it('names a button trigger by its visible label', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="named" label="Action" trigger="button"><option value="a">A</option></pds-combobox>`,
      });

      const label = page.root!.shadowRoot!.querySelector('label')!;
      const trigger = triggerFor(page, 'button-trigger');
      expect(label.id).toBe('named-label');
      expect(trigger.getAttribute('aria-labelledby')).toBe('named-label');
      expect(trigger.hasAttribute('aria-label')).toBe(false);
    });

    it('names a chip trigger by its visible label', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="named-chip" label="Status" trigger="chip"><option value="a">A</option></pds-combobox>`,
      });

      expect(triggerFor(page, 'chip-trigger').getAttribute('aria-labelledby')).toBe('named-chip-label');
    });

    it('uses aria-label instead when the label is hidden', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="hidden" label="Action" hide-label trigger="button"><option value="a">A</option></pds-combobox>`,
      });

      const trigger = triggerFor(page, 'button-trigger');
      expect(trigger.hasAttribute('aria-labelledby')).toBe(false);
      expect(trigger.getAttribute('aria-label')).toBe('Action');
    });

    it('leaves the input trigger named by <label for>', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="typed" label="Animal"><option value="a">A</option></pds-combobox>`,
      });

      const label = page.root!.shadowRoot!.querySelector('label')!;
      expect(triggerFor(page, 'input').hasAttribute('aria-labelledby')).toBe(false);
      expect(label.getAttribute('for')).toBe('typed');
    });

    it('drops <label for> on a div trigger, which it cannot label, and focuses the trigger on click', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="clicky" label="Action" trigger="button"><option value="a">A</option></pds-combobox>`,
      });

      const label = page.root!.shadowRoot!.querySelector('label')!;
      const trigger = triggerFor(page, 'button-trigger');
      const focus = jest.spyOn(trigger, 'focus');
      expect(label.hasAttribute('for')).toBe(false);

      label.click();

      expect(focus).toHaveBeenCalled();
    });

    it('uses aria-label on a chip trigger when the label is hidden', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="hidden-chip" label="Status" hide-label trigger="chip"><option value="a">A</option></pds-combobox>`,
      });

      const trigger = triggerFor(page, 'chip-trigger');
      expect(trigger.hasAttribute('aria-labelledby')).toBe(false);
      expect(trigger.getAttribute('aria-label')).toBe('Status');
    });
  });

  describe('grouped options', () => {
    const groupedOptions = [
      { id: 'tag-add', text: 'Add a tag', group: 'Tag', groupIcon: 'hashtag' },
      { id: 'email-send', text: 'Send an email', group: 'Email', groupIcon: 'mail' },
      { id: 'tag-remove', text: 'Remove a tag', group: 'Tag' },
    ];

    const openWith = async (html: string, options?: unknown[]) => {
      const page = await newSpecPage({ components: [PdsCombobox], html });
      const component = page.rootInstance;
      if (options) {
        (page.root as HTMLPdsComboboxElement).options = options;
        await page.waitForChanges();
      }
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();
      return { page, component };
    };

    // The spec environment doesn't populate slot assignment, so slotted markup is handed to the
    // component the way updateOptions() would collect it.
    const openWithSlottedGroup = async (componentId: string, label: string, icon?: string) => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="${componentId}" mode="select-only"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const optgroup = page.doc.createElement('optgroup') as HTMLOptGroupElement;
      optgroup.label = label;
      if (icon !== undefined) optgroup.setAttribute('data-icon', icon);
      const option = page.doc.createElement('option') as HTMLOptionElement;
      option.value = 'first';
      option.textContent = 'First';
      optgroup.appendChild(option);
      component.optionEls = [option];
      component.allItems = [optgroup, option];
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();
      return { page, component };
    };

    const groupLabels = (page: { root?: HTMLElement }) =>
      Array.from(page.root!.shadowRoot!.querySelectorAll('.pds-combobox__group-label'));

    it('lists each group where it first appears, with all of its options', async () => {
      const { component } = await openWith(
        `<pds-combobox component-id="grouped" mode="select-only"></pds-combobox>`,
        groupedOptions,
      );

      const items = component.allItems.map((item: HTMLElement) =>
        item.tagName === 'OPTGROUP' ? `group:${(item as HTMLOptGroupElement).label}` : (item as HTMLOptionElement).value,
      );
      // Tag's options stay together even though the data interleaves Email between them.
      expect(items).toEqual(['group:Tag', 'tag-add', 'tag-remove', 'group:Email', 'email-send']);
      expect(component.optionEls.map((o: HTMLOptionElement) => o.value)).toEqual(['tag-add', 'tag-remove', 'email-send']);
      const removeTag = component.optionEls.find((o: HTMLOptionElement) => o.value === 'tag-remove');
      expect((removeTag.parentElement as HTMLOptGroupElement).label).toBe('Tag');
    });

    it('leaves options without a group at the top level', async () => {
      const { component } = await openWith(
        `<pds-combobox component-id="ungrouped" mode="select-only"></pds-combobox>`,
        [
          { id: '1', text: 'One' },
          { id: '2', text: 'Two' },
        ],
      );

      expect(component.allItems.every((item: HTMLElement) => item.tagName === 'OPTION')).toBe(true);
      expect(component.optionEls[0].parentElement).toBeNull();
    });

    it("renders each group's icon from the options prop beside its label", async () => {
      const { page } = await openWith(
        `<pds-combobox component-id="grouped-icons" mode="select-only"></pds-combobox>`,
        groupedOptions,
      );

      const labels = groupLabels(page);
      expect(labels.map(label => label.textContent)).toEqual(['Tag', 'Email']);
      expect(labels.map(label => label.querySelector('pds-icon')?.getAttribute('name'))).toEqual(['hashtag', 'mail']);
      expect(labels[0].classList.contains('pds-combobox__group-label--with-icon')).toBe(true);
      expect(labels[0].querySelector('pds-icon')?.getAttribute('aria-hidden')).toBe('true');
    });

    // `icon` also loads URLs and data: SVGs into pds-icon unsanitized; `name` accepts icon names only.
    it('renders a group icon only for a Pine icon name, never a URL or data: SVG', async () => {
      const { page } = await openWith(
        `<pds-combobox component-id="grouped-icon-name" mode="select-only"></pds-combobox>`,
        [
          { id: 'x', text: 'X', group: 'Data', groupIcon: 'data:image/svg+xml;utf8,<svg></svg>' },
          { id: 'y', text: 'Y', group: 'Path', groupIcon: '/icons/evil.svg' },
          { id: 'z', text: 'Z', group: 'Named', groupIcon: 'hashtag' },
        ],
      );

      const icons = groupLabels(page).map(label => label.querySelector('pds-icon'));
      expect(icons[0]).toBeNull();
      expect(icons[1]).toBeNull();
      expect(icons[2]?.getAttribute('name')).toBe('hashtag');
      expect(icons[2]?.hasAttribute('icon')).toBe(false);
    });

    it('leaves options with a null group from JSON ungrouped, with no icon', async () => {
      const { component } = await openWith(
        `<pds-combobox component-id="grouped-null" mode="select-only"></pds-combobox>`,
        [{ id: 'a', text: 'A', group: null, groupIcon: null }],
      );

      expect(component.optionEls[0].parentElement?.tagName).not.toBe('OPTGROUP');
      expect(component.allItems.some((item: Element) => item.tagName === 'OPTGROUP')).toBe(false);
    });

    it('lists ungrouped options before every group, wherever they appear', async () => {
      const { component } = await openWith(
        `<pds-combobox component-id="grouped-loose" mode="select-only"></pds-combobox>`,
        [
          { id: 'tag-add', text: 'Add a tag', group: 'Tag' },
          { id: 'loose', text: 'Loose' },
          { id: 'tag-remove', text: 'Remove a tag', group: 'Tag' },
        ],
      );

      expect(component.allItems.map((item: HTMLElement) => (item.tagName === 'OPTGROUP' ? 'group:Tag' : (item as HTMLOptionElement).value))).toEqual([
        'loose',
        'group:Tag',
        'tag-add',
        'tag-remove',
      ]);
    });

    it('ignores a group or group icon that is not a string', async () => {
      const { component } = await openWith(
        `<pds-combobox component-id="grouped-types" mode="select-only"></pds-combobox>`,
        [
          { id: 'a', text: 'A', group: { label: 'Tag' } },
          { id: 'b', text: 'B', group: 'Tag', groupIcon: 42 },
        ],
      );

      expect(component.optionEls[0].parentElement?.tagName).not.toBe('OPTGROUP');
      const optgroup = component.optionEls[1].parentElement as HTMLOptGroupElement;
      expect(optgroup.label).toBe('Tag');
      expect(optgroup.hasAttribute('data-icon')).toBe(false);
    });

    it('takes the group icon from a later option when the first sets none', async () => {
      const { page } = await openWith(
        `<pds-combobox component-id="grouped-late-icon" mode="select-only"></pds-combobox>`,
        [
          { id: 'tag-add', text: 'Add a tag', group: 'Tag' },
          { id: 'tag-remove', text: 'Remove a tag', group: 'Tag', groupIcon: 'hashtag' },
        ],
      );

      expect(groupLabels(page)[0].querySelector('pds-icon')?.getAttribute('name')).toBe('hashtag');
    });

    it('renders each group label followed by its own options', async () => {
      const { page } = await openWith(
        `<pds-combobox component-id="grouped-dom" mode="select-only"></pds-combobox>`,
        groupedOptions,
      );

      const rows = Array.from(page.root!.shadowRoot!.querySelectorAll('.pds-combobox__group-label, [role="option"]'))
        .map(row => (row.classList.contains('pds-combobox__group-label') ? `group:${row.textContent}` : row.textContent));
      expect(rows).toEqual(['group:Tag', 'Add a tag', 'Remove a tag', 'group:Email', 'Send an email']);
    });

    it("puts each group's options in a group named for it", async () => {
      const { page } = await openWith(
        `<pds-combobox component-id="grouped-roles" mode="select-only"></pds-combobox>`,
        groupedOptions,
      );

      const groups = Array.from(page.root!.shadowRoot!.querySelectorAll('[role="listbox"] > [role="group"]'));
      expect(groups.map(group => [group.getAttribute('aria-label'), Array.from(group.querySelectorAll('[role="option"]')).map(o => o.textContent)])).toEqual([
        ['Tag', ['Add a tag', 'Remove a tag']],
        ['Email', ['Send an email']],
      ]);
      // The group's name already carries the caption, so the caption itself is hidden from assistive tech.
      expect(groups[0].querySelector('.pds-combobox__group-label')?.getAttribute('aria-hidden')).toBe('true');
    });

    // The label is presentational; an aria-label would override the role and announce it twice.
    it('gives a group label no aria-label', async () => {
      const { page } = await openWith(
        `<pds-combobox component-id="grouped-aria" mode="select-only"></pds-combobox>`,
        groupedOptions,
      );

      expect(groupLabels(page).every(label => !label.hasAttribute('aria-label'))).toBe(true);
    });

    it('renders the icon from data-icon on a slotted optgroup', async () => {
      const { page } = await openWithSlottedGroup('slotted-icons', 'Tag', 'hashtag');

      const [label] = groupLabels(page);
      expect(label.querySelector('pds-icon')?.getAttribute('name')).toBe('hashtag');
    });

    it('renders a slotted optgroup without data-icon exactly as before', async () => {
      const { page } = await openWithSlottedGroup('slotted-plain', 'Fruits');

      const [label] = groupLabels(page);
      expect(label.querySelector('pds-icon')).toBeNull();
      expect(label.classList.contains('pds-combobox__group-label--with-icon')).toBe(false);
      expect(label.textContent).toBe('Fruits');
    });

    it("keeps a matching option's group label when filtering options from the prop", async () => {
      const { page, component } = await openWith(
        `<pds-combobox component-id="grouped-filter"></pds-combobox>`,
        groupedOptions,
      );

      component.displayText = 'remove';
      component.filterOptions();
      await page.waitForChanges();

      const visible = component.filteredItems.map((item: HTMLElement) =>
        item.tagName === 'OPTGROUP' ? `group:${(item as HTMLOptGroupElement).label}` : (item as HTMLOptionElement).value,
      );
      expect(visible).toEqual(['group:Tag', 'tag-remove']);
    });

    it('keeps interleaved options under their own group when several match', async () => {
      const { page, component } = await openWith(
        `<pds-combobox component-id="grouped-filter-many"></pds-combobox>`,
        groupedOptions,
      );

      component.displayText = 'a';
      component.filterOptions();
      await page.waitForChanges();

      const visible = component.filteredItems.map((item: HTMLElement) =>
        item.tagName === 'OPTGROUP' ? `group:${(item as HTMLOptGroupElement).label}` : (item as HTMLOptionElement).value,
      );
      expect(visible).toEqual(['group:Tag', 'tag-add', 'tag-remove', 'group:Email', 'email-send']);
    });
  });

  describe('group-display="flyout"', () => {
    const actions = [
      { id: 'tag-add', text: 'Add a tag', group: 'Tag', groupIcon: 'hashtag' },
      { id: 'tag-remove', text: 'Remove a tag', group: 'Tag' },
      { id: 'email-send', text: 'Send an email', group: 'Email', groupIcon: 'mail' },
    ];

    const openFlyoutPanel = async (attrs = 'mode="select-only"') => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="actions" group-display="flyout" ${attrs}></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = actions;
      await page.waitForChanges();
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();
      return { page, component, root: page.root!.shadowRoot! };
    };

    // Groups are identified by their optgroup element, since two may share a label.
    const groupNamed = (component: { optionEls: HTMLOptionElement[] }, label: string) =>
      component.optionEls.map(o => o.parentElement as HTMLOptGroupElement).find(g => g?.label === label)!;

    it('lists one row per group, with its icon and a caret, and no flyout until one opens', async () => {
      const { root } = await openFlyoutPanel();

      const rows = Array.from(root.querySelectorAll('.pds-combobox__group-row'));
      expect(rows.map(row => row.querySelector('.pds-combobox__group-row-label')?.textContent)).toEqual(['Tag', 'Email']);
      expect(rows[0].querySelector('.pds-combobox__group-icon')?.getAttribute('name')).toBe('hashtag');
      expect(rows[0].querySelector('.pds-combobox__group-row-caret')?.getAttribute('name')).toBe('caret-right');
      expect(root.querySelector('.pds-combobox__flyout')).toBeNull();
      expect(root.querySelectorAll('.pds-combobox__option')).toHaveLength(0);
    });

    it("opens a group's options in a flyout, keeping their indexes", async () => {
      const { page, component, root } = await openFlyoutPanel();

      component.openGroup = groupNamed(component, 'Email');
      await page.waitForChanges();

      const flyout = root.querySelector('.pds-combobox__flyout')!;
      expect(flyout.getAttribute('aria-label')).toBe('Email');
      expect(Array.from(flyout.querySelectorAll('[role="treeitem"]')).map(o => [o.textContent, o.getAttribute('data-option-index')])).toEqual([
        ['Send an email', '2'],
      ]);
      expect(root.querySelector('.pds-combobox__group-row--open .pds-combobox__group-row-label')?.textContent).toBe('Email');
    });

    it('keeps the open flyout open when the options are rebuilt, and closes it if its group is gone', async () => {
      const { page, component, root } = await openFlyoutPanel();
      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      (page.root as HTMLPdsComboboxElement).options = [...actions, { id: 'coupon-send', text: 'Send a coupon', group: 'Coupon' }];
      await page.waitForChanges();
      expect(component.openGroup === groupNamed(component, 'Tag')).toBe(true);
      expect(root.querySelector('.pds-combobox__group-row--open .pds-combobox__group-row-label')?.textContent).toBe('Tag');

      (page.root as HTMLPdsComboboxElement).options = actions.filter(action => action.group !== 'Tag');
      await page.waitForChanges();
      expect(component.openGroup).toBeNull();
    });

    it('keeps the selection checked, and its group marked, when the options are rebuilt', async () => {
      const { page, component, root } = await openFlyoutPanel('mode="select-only" value="tag-remove"');
      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      (page.root as HTMLPdsComboboxElement).options = [...actions];
      await page.waitForChanges();
      expect(component.selectedOption === component.optionEls.find((o: HTMLOptionElement) => o.value === 'tag-remove')).toBe(true);
      expect(root.querySelector('.pds-combobox__group-row--has-selection .pds-combobox__group-row-label')?.textContent).toBe('Tag');
      expect(root.querySelector('[aria-selected="true"]')?.textContent).toBe('Remove a tag');
    });

    it('keeps text being typed when a rebuild relinks the selection', async () => {
      const { page, component } = await openFlyoutPanel('value="tag-remove"');
      component.displayText = 'em';
      await page.waitForChanges();

      (page.root as HTMLPdsComboboxElement).options = [...actions];
      await page.waitForChanges();
      expect(component.displayText).toBe('em');
      expect(component.selectedOption === component.optionEls.find((o: HTMLOptionElement) => o.value === 'tag-remove')).toBe(true);
    });

    it('scrolls only the flyout, not the panel or page, to show a highlighted flyout option', async () => {
      const { page, component, root } = await openFlyoutPanel();
      component.openGroup = groupNamed(component, 'Tag');
      component.highlightedIndex = 1;
      await page.waitForChanges();
      const option = root.querySelector('.pds-combobox__flyout [data-option-index="1"]') as HTMLElement;
      const pageScroll = jest.spyOn(option, 'scrollIntoView');

      component.updateOptionFocus();

      expect(pageScroll).not.toHaveBeenCalled();
    });

    it('selects an option clicked in a flyout', async () => {
      const { page, component, root } = await openFlyoutPanel();

      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();
      (root.querySelector('[data-option-index="1"]') as HTMLElement).click();
      await page.waitForChanges();

      expect(component.value).toBe('tag-remove');
      expect(component.isOpen).toBe(false);
      expect(component.openGroup).toBeNull();
    });

    it('highlights the group holding the selection, and checks the option in its flyout', async () => {
      const { page, component, root } = await openFlyoutPanel('mode="select-only" value="tag-remove"');

      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      const rows = Array.from(root.querySelectorAll('.pds-combobox__group-row'));
      expect(rows.map(row => row.classList.contains('pds-combobox__group-row--has-selection'))).toEqual([true, false]);
      expect(root.querySelector('[data-option-index="1"] .pds-combobox__option-check')).not.toBeNull();
      expect(root.querySelector('[data-option-index="0"] .pds-combobox__option-check')).toBeNull();
    });

    it("opens the highlighted option's group when arrowing", async () => {
      const { page, component, root } = await openFlyoutPanel();

      component.highlightedIndex = 2;
      component.updateOptionFocus();
      await page.waitForChanges();

      expect(component.openGroup?.label).toBe('Email');
      expect(root.querySelector('.pds-combobox__flyout [data-option-index="2"]')).not.toBeNull();
    });

    it('searches group labels too, and lists results under their groups', async () => {
      const { page, component, root } = await openFlyoutPanel('');

      component.displayText = 'tag';
      component.filterOptions();
      await page.waitForChanges();

      expect(component.filteredItems.filter((i: HTMLElement) => i.tagName === 'OPTION').map((o: HTMLOptionElement) => o.value)).toEqual([
        'tag-add',
        'tag-remove',
      ]);
      expect(root.querySelector('.pds-combobox__group-row')).toBeNull();
      expect(Array.from(root.querySelectorAll('.pds-combobox__group-label')).map(l => l.textContent)).toEqual(['Tag']);

      component.displayText = 'email';
      component.filterOptions();
      expect(component.filteredItems.filter((i: HTMLElement) => i.tagName === 'OPTION').map((o: HTMLOptionElement) => o.value)).toEqual([
        'email-send',
      ]);
    });

    it('does not search group labels in inline mode', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="inline-actions"></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = actions;
      await page.waitForChanges();

      component.displayText = 'email';
      component.filterOptions();

      // Only "Send an email" matches on its own text; the Email group label doesn't add anything.
      expect(component.filteredItems.filter((i: HTMLElement) => i.tagName === 'OPTION').map((o: HTMLOptionElement) => o.value)).toEqual([
        'email-send',
      ]);
      component.displayText = 'tag';
      component.filterOptions();
      expect(component.filteredItems.filter((i: HTMLElement) => i.tagName === 'OPTION').map((o: HTMLOptionElement) => o.value)).toEqual([
        'tag-add',
        'tag-remove',
      ]);
      component.displayText = 'mail';
      component.filterOptions();
      expect(component.filteredItems.filter((i: HTMLElement) => i.tagName === 'OPTION').map((o: HTMLOptionElement) => o.value)).toEqual([
        'email-send',
      ]);
      component.displayText = 'Email';
      component.filterOptions();
      expect(component.filteredItems.filter((i: HTMLElement) => i.tagName === 'OPTION')).toHaveLength(1);
    });

    it('closes the open group when the dropdown closes', async () => {
      const { page, component } = await openFlyoutPanel();

      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();
      component.isOpen = false;
      await page.waitForChanges();

      expect(component.openGroup).toBeNull();
    });

    // Inside a modal the listbox is portaled into the dialog; the flyout renders inside the
    // listbox, so it goes with it rather than needing a portal of its own.
    it('renders the flyout inside the portaled listbox when dropdown-mount is body', async () => {
      const { page, component } = await openFlyoutPanel('mode="select-only" dropdown-mount="body"');

      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      const portalFlyout = page.doc.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('.pds-combobox__flyout');
      expect(portalFlyout).not.toBeNull();
      expect(Array.from(portalFlyout!.querySelectorAll('[role="treeitem"]')).map(o => o.textContent)).toEqual([
        'Add a tag',
        'Remove a tag',
      ]);
      page.doc.querySelectorAll('.pds-combobox-dropdown-portal').forEach(el => el.remove());
    });

    it.each(['host', 'body'])('stops positioning the flyout when a render queued before removal runs afterwards, with dropdown-mount="%s"', async mount => {
      trackPositioning();
      const { page, component } = await openFlyoutPanel(`mode="select-only" dropdown-mount="${mount}"`);
      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();
      expect(positioning.size).toBe(mount === 'body' ? 2 : 1);

      component.highlightedIndex = 0;
      page.root!.remove();
      await page.waitForChanges();

      expect({ portals: page.doc.querySelectorAll('.pds-combobox-dropdown-portal').length, positioning: positioning.size }).toEqual({ portals: 0, positioning: 0 });
    });

    it('keeps two groups with the same label apart', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="dup" group-display="flyout" mode="select-only"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const doc = page.doc;
      const makeGroup = (values: string[]) => {
        const group = doc.createElement('optgroup') as HTMLOptGroupElement;
        group.label = 'Other';
        values.forEach(value => {
          const option = doc.createElement('option') as HTMLOptionElement;
          option.value = value;
          option.textContent = value;
          group.appendChild(option);
        });
        return group;
      };
      const first = makeGroup(['a']);
      const second = makeGroup(['b']);
      component.optionEls = [first.children[0], second.children[0]];
      component.allItems = [first, first.children[0], second, second.children[0]];
      component.isOpen = true;
      component.filterOptions();
      component.openGroup = second;
      await page.waitForChanges();

      const root = page.root!.shadowRoot!;
      expect(root.querySelectorAll('.pds-combobox__group-row')).toHaveLength(2);
      expect(root.querySelectorAll('.pds-combobox__group-row--open')).toHaveLength(1);
      expect(Array.from(root.querySelectorAll('.pds-combobox__flyout [role="treeitem"]')).map(o => o.textContent)).toEqual(['b']);
    });

    // aria-activedescendant must not name an option that isn't in the DOM.
    it('points aria-activedescendant only at a rendered option, or the closed group\'s row', async () => {
      const { page, component, root } = await openFlyoutPanel();
      const trigger = root.querySelector('[role="combobox"]')!;

      component.highlightedIndex = 2;
      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();
      expect(trigger.getAttribute('aria-activedescendant')).toBe(root.querySelectorAll('.pds-combobox__group-row')[1].id);

      component.openGroup = groupNamed(component, 'Email');
      await page.waitForChanges();
      expect(trigger.getAttribute('aria-activedescendant')).toBe('actions-option-2');
    });

    it('does not choose an option whose flyout the pointer has closed', async () => {
      const { page, component } = await openFlyoutPanel();

      component.highlightedIndex = 0;
      component.openGroup = groupNamed(component, 'Email');
      await page.waitForChanges();
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
      await page.waitForChanges();

      expect(component.value).toBeFalsy();
      expect(component.isOpen).toBe(true);
    });

    it('keeps a group the keys opened, though the pointer left a close timer running', async () => {
      const { page, component } = await openFlyoutPanel();
      const tag = groupNamed(component, 'Tag');
      jest.useFakeTimers();
      try {
        // The pointer opened Tag, then left its row: Tag closes in 200ms unless something keeps it.
        component.flyout.enter(tag);
        component.flyout.leave(tag);
        component.highlightedGroup = tag;
        component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
        jest.advanceTimersByTime(500);
      } finally {
        jest.useRealTimers();
      }
      await page.waitForChanges();

      expect(component.highlightedIndex).toBe(0);
      expect(component.openGroup?.label).toBe('Tag');
    });

    it('resets the open group when the display mode changes', async () => {
      const { page, component } = await openFlyoutPanel();
      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      (page.root as HTMLPdsComboboxElement).groupDisplay = 'inline';
      await page.waitForChanges();
      expect(component.openGroup).toBeNull();
    });

    describe('as a tree', () => {
      const press = async (page: { waitForChanges: () => Promise<void> }, component: { handleKeyDown: (e: KeyboardEvent) => void }, key: string) => {
        component.handleKeyDown(new KeyboardEvent('keydown', { key, cancelable: true }));
        await page.waitForChanges();
      };

      it('names the closed input\'s popup a tree while it holds the selection\'s label', async () => {
        const page = await newSpecPage({
          components: [PdsCombobox],
          html: `<pds-combobox component-id="actions" group-display="flyout" value="tag-remove"></pds-combobox>`,
        });
        (page.root as HTMLPdsComboboxElement).options = actions;
        await page.waitForChanges();
        const input = page.root!.shadowRoot!.querySelector('[role="combobox"]')!;

        expect(page.rootInstance.displayText).toBe('Remove a tag');
        expect(input.getAttribute('aria-haspopup')).toBe('tree');
      });

      it('scrolls the selection into view when a click opens its group', async () => {
        const { page, component } = await openFlyoutPanel('mode="select-only" trigger="button" value="tag-remove"');
        component.isOpen = false;
        await page.waitForChanges();
        const focus = jest.spyOn(component, 'updateOptionFocus');

        (page.root!.shadowRoot!.querySelector('.pds-combobox__button-trigger') as HTMLElement).click();
        await page.waitForChanges();

        expect(component.openGroup?.label).toBe('Tag');
        expect(focus).toHaveBeenCalled();
      });

      it('makes each group row a treeitem, with its options a level below', async () => {
        const { page, component, root } = await openFlyoutPanel();

        expect(root.querySelector('.pds-combobox__listbox')?.getAttribute('role')).toBe('tree');
        expect(root.querySelector('[role="combobox"]')?.getAttribute('aria-haspopup')).toBe('tree');
        const rows = Array.from(root.querySelectorAll('.pds-combobox__group-row'));
        expect(rows.map(row => ['role', 'aria-level', 'aria-posinset', 'aria-setsize', 'aria-expanded'].map(a => row.getAttribute(a)))).toEqual([
          ['treeitem', '1', '1', '2', 'false'],
          ['treeitem', '1', '2', '2', 'false'],
        ]);
        expect(root.querySelector(`[id="${rows[0].getAttribute('aria-labelledby')}"]`)?.textContent).toBe('Tag');

        component.openGroup = groupNamed(component, 'Tag');
        await page.waitForChanges();
        const open = root.querySelector('.pds-combobox__group-row--open')!;
        expect(open.getAttribute('aria-expanded')).toBe('true');
        expect(Array.from(open.querySelectorAll('[role="group"] [role="treeitem"]')).map(o => ['aria-level', 'aria-posinset', 'aria-setsize'].map(a => o.getAttribute(a)))).toEqual([
          ['2', '1', '2'],
          ['2', '2', '2'],
        ]);
      });

      it('marks only the selected treeitem, as a single-select tree does', async () => {
        const { page, component, root } = await openFlyoutPanel();
        component.value = 'tag-remove';
        component.openGroup = groupNamed(component, 'Tag');
        await page.waitForChanges();

        expect(Array.from(root.querySelectorAll('.pds-combobox__flyout [role="treeitem"]')).map(o => o.getAttribute('aria-selected'))).toEqual([null, 'true']);
      });

      it('leaves Space, Home and End to the input trigger\'s text', async () => {
        const { page, component } = await openFlyoutPanel();
        component.setInitialHighlightedIndex();
        await page.waitForChanges();

        for (const key of [' ', 'Home', 'End']) {
          const event = new KeyboardEvent('keydown', { key, cancelable: true });
          expect(component.handleGroupedPanelKey(event)).toBe(false);
          expect(event.defaultPrevented).toBe(false);
        }
      });

      it('jumps within a level with Home, End, PageUp and PageDown', async () => {
        const { page, component } = await openFlyoutPanel('mode="select-only" trigger="button"');

        await press(page, component, 'PageUp');
        expect(component.highlightedGroup?.label).toBe('Email');
        await press(page, component, 'PageUp');
        expect(component.highlightedGroup?.label).toBe('Tag');
        await press(page, component, 'PageDown');
        expect(component.highlightedGroup?.label).toBe('Email');

        await press(page, component, 'Home');
        await press(page, component, 'ArrowRight');
        await press(page, component, 'End');
        expect(component.highlightedIndex).toBe(1);
        await press(page, component, 'Home');
        expect(component.highlightedIndex).toBe(0);
      });

      it('opens a group with Space on the button trigger', async () => {
        const { page, component, root } = await openFlyoutPanel('mode="select-only" trigger="button"');
        component.setInitialHighlightedIndex();
        await page.waitForChanges();

        root.querySelector('[role="combobox"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true }));
        await page.waitForChanges();
        expect(component.openGroup?.label).toBe('Tag');
        expect(component.highlightedIndex).toBe(0);
      });

      it('leaves Left and Right to the input trigger while it has text', async () => {
        const { page, component } = await openFlyoutPanel();
        component.expandFilterListWhileOpen = true;
        component.displayText = 'Add a tag';
        component.highlightedGroup = groupNamed(component, 'Tag');
        await page.waitForChanges();

        for (const key of ['ArrowLeft', 'ArrowRight']) {
          const event = new KeyboardEvent('keydown', { key, cancelable: true });
          component.handleKeyDown(event);
          expect(event.defaultPrevented).toBe(false);
        }
        expect(component.openGroup).toBeNull();
      });

      it('carries on from the row when the highlighted option\'s flyout has closed', async () => {
        const { page, component } = await openFlyoutPanel('mode="select-only" trigger="button"');
        // The pointer was on "Remove a tag", then left, and the flyout closed behind it.
        component.highlightedIndex = 1;
        await page.waitForChanges();

        await press(page, component, 'ArrowDown');
        expect(component.highlightedGroup?.label).toBe('Email');

        component.highlightedIndex = 1;
        await page.waitForChanges();
        await press(page, component, 'Enter');
        expect(component.value).not.toBe('tag-remove');
        expect(component.openGroup?.label).toBe('Tag');
        expect(component.highlightedIndex).toBe(0);
      });

      it("opens on the selection's group however the dropdown opens", async () => {
        const page = await newSpecPage({
          components: [PdsCombobox],
          html: `<pds-combobox component-id="actions" group-display="flyout" mode="select-only" trigger="button"></pds-combobox>`,
        });
        const component = page.rootInstance;
        (page.root as HTMLPdsComboboxElement).options = actions;
        component.value = 'email-send';
        await page.waitForChanges();
        component.selectedOption = component.optionEls.find((o: HTMLOptionElement) => o.value === 'email-send');
        await page.waitForChanges();

        (page.root!.shadowRoot!.querySelector('[role="combobox"]') as HTMLElement).click();
        await page.waitForChanges();
        expect(component.openGroup?.label).toBe('Email');
        expect(component.highlightedIndex).toBe(2);

        await press(page, component, 'ArrowLeft');
        expect(component.highlightedGroup?.label).toBe('Email');
      });

      it('closes a flyout that hover opened with Escape, before the panel', async () => {
        const { page, component } = await openFlyoutPanel();
        component.openGroup = groupNamed(component, 'Email');
        await page.waitForChanges();

        await press(page, component, 'Escape');
        expect(component.openGroup).toBeNull();
        expect(component.highlightedGroup?.label).toBe('Email');
        expect(component.isOpen).toBe(true);
      });

      it('names the button trigger popup a tree', async () => {
        const { root } = await openFlyoutPanel('mode="select-only" trigger="button"');
        expect(root.querySelector('[role="combobox"]')?.getAttribute('aria-haspopup')).toBe('tree');
      });

      it('starts on the first row without opening it, and moves through the rows', async () => {
        const { page, component, root } = await openFlyoutPanel();
        const trigger = root.querySelector('[role="combobox"]')!;
        const [tagRow, emailRow] = Array.from(root.querySelectorAll('.pds-combobox__group-row'));

        component.setInitialHighlightedIndex();
        await page.waitForChanges();
        expect(component.openGroup).toBeNull();
        expect(trigger.getAttribute('aria-activedescendant')).toBe(tagRow.id);
        expect(tagRow.classList.contains('pds-combobox__group-row--highlighted')).toBe(true);

        await press(page, component, 'ArrowDown');
        expect(trigger.getAttribute('aria-activedescendant')).toBe(emailRow.id);
        await press(page, component, 'ArrowDown');
        expect(trigger.getAttribute('aria-activedescendant')).toBe(emailRow.id);
        await press(page, component, 'ArrowUp');
        expect(trigger.getAttribute('aria-activedescendant')).toBe(tagRow.id);
      });

      it('opens a group at its first option with ArrowRight, stays in it, and closes back to its row with ArrowLeft', async () => {
        const { page, component, root } = await openFlyoutPanel();
        const trigger = root.querySelector('[role="combobox"]')!;
        component.setInitialHighlightedIndex();
        await page.waitForChanges();

        await press(page, component, 'ArrowRight');
        expect(component.openGroup?.label).toBe('Tag');
        expect(trigger.getAttribute('aria-activedescendant')).toBe('actions-option-0');

        // Down stops at the group's last option rather than running into the next group.
        await press(page, component, 'ArrowDown');
        await press(page, component, 'ArrowDown');
        expect(component.highlightedIndex).toBe(1);

        await press(page, component, 'ArrowLeft');
        expect(component.openGroup).toBeNull();
        expect(component.highlightedIndex).toBe(-1);
        expect(trigger.getAttribute('aria-activedescendant')).toBe(root.querySelector('.pds-combobox__group-row')!.id);
      });

      it('keeps ArrowRight that lands before the keyboard open finishes in the group it opened', async () => {
        const page = await newSpecPage({
          components: [PdsCombobox],
          html: `<pds-combobox component-id="actions" group-display="flyout" mode="select-only" trigger="button"></pds-combobox>`,
        });
        const component = page.rootInstance;
        (page.root as HTMLPdsComboboxElement).options = actions;
        await page.waitForChanges();
        const trigger = page.root!.shadowRoot!.querySelector('[role="combobox"]')!;

        // A busy page can handle the next key before the open's deferred step runs.
        jest.useFakeTimers();
        try {
          trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
          trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
          jest.advanceTimersByTime(0);
        } finally {
          jest.useRealTimers();
        }
        await page.waitForChanges();

        expect(component.openGroup?.label).toBe('Tag');
        expect(component.highlightedIndex).toBe(0);
        expect(trigger.getAttribute('aria-activedescendant')).toBe('actions-option-0');
      });

      it('opens a group with Enter, selects with Enter, and closes the group with Escape before the panel', async () => {
        const { page, component } = await openFlyoutPanel();
        component.setInitialHighlightedIndex();
        await page.waitForChanges();

        await press(page, component, 'Enter');
        expect(component.openGroup?.label).toBe('Tag');
        expect(component.isOpen).toBe(true);

        await press(page, component, 'Escape');
        expect(component.openGroup).toBeNull();
        expect(component.highlightedGroup?.label).toBe('Tag');
        expect(component.isOpen).toBe(true);

        await press(page, component, 'Enter');
        await press(page, component, 'Enter');
        expect(component.value).toBe('tag-add');
        expect(component.isOpen).toBe(false);
      });

      it('closes the group before the panel on Escape from the button trigger', async () => {
        const { page, component, root } = await openFlyoutPanel('mode="select-only" trigger="button"');
        component.openGroup = groupNamed(component, 'Tag');
        component.highlightedIndex = 0;
        await page.waitForChanges();

        root.querySelector('[role="combobox"]')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', cancelable: true }));
        await page.waitForChanges();
        expect(component.openGroup).toBeNull();
        expect(component.isOpen).toBe(true);
      });

      it('highlights a row under the pointer, so the keys carry on from it', async () => {
        const { page, component, root } = await openFlyoutPanel();

        root.querySelectorAll('.pds-combobox__group-row-trigger')[1].dispatchEvent(new Event('mouseenter'));
        await page.waitForChanges();
        expect(component.highlightedGroup?.label).toBe('Email');

        await press(page, component, 'ArrowUp');
        expect(component.highlightedGroup?.label).toBe('Tag');
      });

      it('closes a flyout that hover opened when the keys move to another row', async () => {
        const { page, component } = await openFlyoutPanel();
        const email = groupNamed(component, 'Email');
        component.openGroup = email;
        component.highlightedGroup = email;
        await page.waitForChanges();

        await press(page, component, 'ArrowUp');
        expect(component.openGroup).toBeNull();
        expect(component.highlightedGroup?.label).toBe('Tag');
      });
    });

    it('applies the flyout width props', async () => {
      const { page, component, root } = await openFlyoutPanel(
        'mode="select-only" flyout-min-width="200px" flyout-max-width="320px"',
      );

      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      const flyout = root.querySelector('.pds-combobox__flyout') as HTMLElement;
      expect(flyout.style.minWidth).toBe('200px');
      expect(flyout.style.maxWidth).toBe('320px');
    });
  });

  describe('group-display="drill-in"', () => {
    const actions = [
      { id: 'tag-add', text: 'Add a tag', group: 'Tag', groupIcon: 'hashtag' },
      { id: 'tag-remove', text: 'Remove a tag', group: 'Tag' },
      { id: 'email-send', text: 'Send an email', group: 'Email', groupIcon: 'mail' },
    ];

    const openDrillIn = async (attrs = 'group-display="drill-in" mode="select-only"') => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="drill" ${attrs}></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = actions;
      await page.waitForChanges();
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();
      return { page, component, root: page.root!.shadowRoot! };
    };

    const groupNamed = (component: { optionEls: HTMLOptionElement[] }, label: string) =>
      component.optionEls.map(o => o.parentElement as HTMLOptGroupElement).find(g => g?.label === label)!;

    // Drilled in, the panel search is hidden, and its reload cue with it, so the list keeps its loading row.
    it('keeps the loading row in a drilled-in group while its options reload', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button" panel-search');
      (root.querySelectorAll('.pds-combobox__group-row-trigger')[1] as HTMLElement).click();
      await page.waitForChanges();
      expect(root.querySelector('.pds-combobox__panel-search')).toBeNull();

      component.loading = true;
      await page.waitForChanges();

      expect(root.querySelector('.pds-combobox__loading')).not.toBeNull();
    });

    // Drilled in, the group's options scroll under the row back, so they're what loads more.
    it("loads more as a drilled-in group's options scroll near their end", async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button" async-url="/api/actions"');
      const fetchSpy = jest.spyOn(component, 'debouncedFetchAsyncOptions').mockImplementation(() => undefined);
      (root.querySelectorAll('.pds-combobox__group-row-trigger')[1] as HTMLElement).click();
      await page.waitForChanges();
      component.hasMore = true;
      component.currentPage = 1;
      await page.waitForChanges();

      const options = root.querySelector('.pds-combobox__drill-in-options') as HTMLElement;
      Object.defineProperties(options, { scrollHeight: { value: 100 }, scrollTop: { value: 90 }, clientHeight: { value: 10 } });
      options.dispatchEvent(new Event('scroll'));

      expect(fetchSpy).toHaveBeenLastCalledWith(expect.anything(), 2);
    });

    it("keeps a drilled-in group's loading rows in its options, below the row back", async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button" async-url="/api/actions"');
      jest.spyOn(component, 'debouncedFetchAsyncOptions').mockImplementation(() => undefined);
      (root.querySelectorAll('.pds-combobox__group-row-trigger')[1] as HTMLElement).click();
      await page.waitForChanges();

      // More to load: the row comes after the group's last option, where it scrolls into view.
      component.hasMore = true;
      await page.waitForChanges();
      const options = () => root.querySelector('.pds-combobox__drill-in-options')!;
      expect(options().lastElementChild!.classList.contains('pds-combobox__load-more')).toBe(true);
      expect(root.querySelectorAll('.pds-combobox__load-more')).toHaveLength(1);
      // pds-loader reads only xs to xl as names, anything else as a CSS length: an unknown name renders no spinner.
      // Kept small: a taller row leaves keyboard users short of the scroll that loads the next page.
      expect(root.querySelector('.pds-combobox__load-more pds-loader')!.getAttribute('size')).toBe('var(--pine-dimension-sm)');

      // Loading the next page: the group's options stay put, with no row above them, and the row after them stays.
      component.fetchingPage = 2;
      component.loading = true;
      await page.waitForChanges();
      expect(options().firstElementChild!.classList.contains('pds-combobox__loading')).toBe(false);
      expect(root.querySelector('.pds-combobox__loading')).toBeNull();
      expect(options().lastElementChild!.classList.contains('pds-combobox__load-more')).toBe(true);
    });

    it('replaces the group list with the clicked group and a row back', async () => {
      const { page, component, root } = await openDrillIn();

      expect(root.querySelectorAll('.pds-combobox__group-row')).toHaveLength(2);
      (root.querySelectorAll('.pds-combobox__group-row-trigger')[1] as HTMLElement).click();
      await page.waitForChanges();

      expect(component.openGroup?.label).toBe('Email');
      expect(root.querySelector('.pds-combobox__group-row')).toBeNull();
      expect(root.querySelector('.pds-combobox__flyout')).toBeNull();
      expect(root.querySelector('.pds-combobox__group-back-trigger')?.textContent).toBe('Back: Email');
      expect(Array.from(root.querySelectorAll('[role="group"] [role="treeitem"]')).map(o => [o.textContent, o.getAttribute('data-option-index')])).toEqual([
        ['Send an email', '2'],
      ]);

      (root.querySelector('.pds-combobox__group-back-trigger') as HTMLElement).click();
      await page.waitForChanges();
      expect(component.openGroup).toBeNull();
      expect(root.querySelectorAll('.pds-combobox__group-row')).toHaveLength(2);
    });

    it("names the drilled-in options by their group, and announces the group", async () => {
      const { page, component, root } = await openDrillIn();

      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      const group = root.querySelector('ul[role="group"]')!;
      expect(group.getAttribute('aria-label')).toBe('Tag');
      expect(group.querySelectorAll('[role="treeitem"]')).toHaveLength(2);
      expect(root.querySelector('[role="status"]')?.textContent).toBe('Tag');
    });

    const animationEnd = (animationName: string) => {
      const event = new Event('animationend', { bubbles: true });
      Object.defineProperty(event, 'animationName', { value: animationName });
      return event;
    };

    it('slides a group in when drilling in, and the groups back in when leaving it, once each', async () => {
      const { page, component, root } = await openDrillIn();
      const list = () => root.querySelector('#drill-listbox')!;
      expect(list().classList.contains('pds-combobox__listbox--drill-in')).toBe(false);
      expect(list().classList.contains('pds-combobox__listbox--drill-out')).toBe(false);

      (root.querySelectorAll('.pds-combobox__group-row-trigger')[1] as HTMLElement).click();
      await page.waitForChanges();
      expect(list().classList.contains('pds-combobox__listbox--drill-in')).toBe(true);

      // Another animation ending inside the list, as slotted content might, leaves the slide alone.
      list().dispatchEvent(animationEnd('consumer-spin'));
      await page.waitForChanges();
      expect(list().classList.contains('pds-combobox__listbox--drill-in')).toBe(true);

      list().dispatchEvent(animationEnd('pds-combobox-drill'));
      await page.waitForChanges();
      expect(list().classList.contains('pds-combobox__listbox--drill-in')).toBe(false);

      (root.querySelector('.pds-combobox__group-back-trigger') as HTMLElement).click();
      await page.waitForChanges();
      expect(list().classList.contains('pds-combobox__listbox--drill-out')).toBe(true);

      component.isOpen = false;
      await page.waitForChanges();
      expect(component.drillDirection).toBeNull();
    });

    it('stops a slide when a search replaces the rows, and never slides search results', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button" panel-search');
      (root.querySelectorAll('.pds-combobox__group-row-trigger')[1] as HTMLElement).click();
      await page.waitForChanges();
      expect(component.drillDirection).toBe('in');

      // Inside the group the search field is hidden; typing in the list starts the search.
      root.querySelector('.pds-combobox__listbox-options')!.dispatchEvent(new KeyboardEvent('keydown', { key: 's' }));
      await page.waitForChanges();
      expect(component.drillDirection).toBeNull();

      // While searching, a rebuild that drops a group isn't a drill-out.
      (page.root as HTMLPdsComboboxElement).options = actions.filter(action => action.group !== 'Email');
      await page.waitForChanges();
      expect(component.openGroup).toBeNull();
      expect(component.drillDirection).toBeNull();
    });

    // A shaded row reads as picked, so drill-in shades none: not the group holding the selection, and
    // not the row a pointer user comes back to. The keyboard's place still shows.
    const shadedRows = (root: ShadowRoot) =>
      Array.from(root.querySelectorAll('.pds-combobox__group-row'))
        .filter(row => row.classList.contains('pds-combobox__group-row--has-selection') || row.classList.contains('pds-combobox__group-row--highlighted'))
        .map(row => row.querySelector('.pds-combobox__group-row-label')!.textContent);

    it('shades no group row after the pointer goes back, even the one holding the selection', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" value="email-send"');
      component.openGroup = null;
      await page.waitForChanges();
      expect(shadedRows(root)).toEqual([]);

      const emailRow = root.querySelectorAll('.pds-combobox__group-row-trigger')[1] as HTMLElement;
      emailRow.dispatchEvent(new Event('mouseenter'));
      emailRow.click();
      await page.waitForChanges();
      (root.querySelector('.pds-combobox__group-back-trigger') as HTMLElement).click();
      await page.waitForChanges();

      expect(component.openGroup).toBeNull();
      expect(shadedRows(root)).toEqual([]);
      expect(root.querySelector('.pds-combobox__group-row--keyboard')).toBeNull();
    });

    it('still shows the group the keys come back to', async () => {
      const { page, component, root } = await openDrillIn();
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
      await page.waitForChanges();
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true }));
      await page.waitForChanges();

      expect(shadedRows(root)).toEqual(['Tag']);
      expect(root.querySelector('.pds-combobox__group-row--keyboard .pds-combobox__group-row-label')?.textContent).toBe('Tag');
    });

    it('shows the first row on the first arrow after a click opens the panel, rather than skipping it', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="drill" group-display="drill-in" mode="select-only" trigger="button"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const root = page.root!.shadowRoot!;
      (page.root as HTMLPdsComboboxElement).options = actions;
      await page.waitForChanges();
      (root.querySelector('.pds-combobox__button-trigger') as HTMLElement).click();
      await page.waitForChanges();
      expect(shadedRows(root)).toEqual([]);

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      await page.waitForChanges();
      expect(shadedRows(root)).toEqual(['Tag']);

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      await page.waitForChanges();
      expect(shadedRows(root)).toEqual(['Email']);
    });

    it('says the row the first arrow shows, since the active descendant already pointed at it', async () => {
      const { page, component, root } = await openDrillIn();
      const statuses = () => Array.from(root.querySelectorAll('[role="status"]')).map(el => el.textContent);
      const status = () => statuses()[1];
      root.querySelectorAll('.pds-combobox__group-row-trigger')[1].dispatchEvent(new Event('mouseenter'));
      await page.waitForChanges();
      expect(status()).toBe('');

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      await page.waitForChanges();
      expect(status()).toBe('Email');

      // Opening the revealed row is announced in the other region, so the change is heard.
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
      await page.waitForChanges();
      expect(statuses()).toEqual(['Email', '']);
    });

    it("says a badged row's badge with its label, as the row is named", async () => {
      const { page, component, root } = await openDrillIn();
      (page.root as HTMLPdsComboboxElement).options = [actions[0], { ...actions[2], groupBadge: { label: 'Premium' } }];
      await page.waitForChanges();
      component.filterOptions();
      await page.waitForChanges();
      root.querySelectorAll('.pds-combobox__group-row-trigger')[1].dispatchEvent(new Event('mouseenter'));
      await page.waitForChanges();

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      await page.waitForChanges();
      expect(root.querySelectorAll('[role="status"]')[1].textContent).toBe('Email, Premium');
    });

    it('clears the revealed row once the keys move on', async () => {
      const { page, component, root } = await openDrillIn();
      const status = () => root.querySelectorAll('[role="status"]')[1].textContent;
      root.querySelectorAll('.pds-combobox__group-row-trigger')[1].dispatchEvent(new Event('mouseenter'));
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      await page.waitForChanges();
      expect(status()).toBe('Email');

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true }));
      await page.waitForChanges();
      expect(status()).toBe('');
    });

    it('shades group rows on hover for a mouse or pen, not after a touch', async () => {
      const { page, root } = await openDrillIn();
      const list = () => root.querySelector('[role="tree"]')!;
      const pointer = (pointerType: string) => {
        const event = new Event('pointerdown', { bubbles: true });
        Object.defineProperty(event, 'pointerType', { value: pointerType });
        list().dispatchEvent(event);
      };
      expect(list().classList.contains('pds-combobox__listbox--pointer-hover')).toBe(true);

      pointer('touch');
      await page.waitForChanges();
      expect(list().classList.contains('pds-combobox__listbox--pointer-hover')).toBe(false);

      pointer('mouse');
      await page.waitForChanges();
      expect(list().classList.contains('pds-combobox__listbox--pointer-hover')).toBe(true);
    });

    it('shows the row the pointer came back to on the first arrow, so the keys carry on from it', async () => {
      const { page, component, root } = await openDrillIn();
      component.openGroup = groupNamed(component, 'Email');
      await page.waitForChanges();
      (root.querySelector('.pds-combobox__group-back-trigger') as HTMLElement).click();
      await page.waitForChanges();
      expect(shadedRows(root)).toEqual([]);

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true }));
      await page.waitForChanges();
      expect(shadedRows(root)).toEqual(['Email']);
    });

    it("doesn't keep the row back shaded for the pointer", async () => {
      const { page, component, root } = await openDrillIn();
      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      root.querySelector('.pds-combobox__group-back-trigger')!.dispatchEvent(new Event('mouseenter'));
      await page.waitForChanges();
      expect(root.querySelector('.pds-combobox__group-back')!.classList.contains('pds-combobox__group-back--highlighted')).toBe(false);

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true }));
      await page.waitForChanges();
      expect(root.querySelector('.pds-combobox__group-back')!.classList.contains('pds-combobox__group-back--highlighted')).toBe(true);
    });

    it('shades no row for the selection when a flyout drills in for lack of room', async () => {
      const { page, component, root } = await openDrillIn('group-display="flyout" mode="select-only" value="email-send"');
      component.flyoutFallback = true;
      component.openGroup = null;
      await page.waitForChanges();

      expect(shadedRows(root)).toEqual([]);
    });

    it('slides out when the keys leave a group too', async () => {
      const { page, component } = await openDrillIn();
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
      await page.waitForChanges();
      expect(component.drillDirection).toBe('in');

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true }));
      await page.waitForChanges();
      expect(component.drillDirection).toBe('out');
    });

    it('does not slide when it opens on the selection\'s group', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="drill" group-display="drill-in" mode="select-only" trigger="button" value="email-send"></pds-combobox>`,
      });
      (page.root as HTMLPdsComboboxElement).options = actions;
      await page.waitForChanges();

      (page.root!.shadowRoot!.querySelector('.pds-combobox__button-trigger') as HTMLElement).click();
      await page.waitForChanges();

      expect(page.rootInstance.openGroup?.label).toBe('Email');
      expect(page.rootInstance.drillDirection).toBeNull();
    });

    it('never slides in the flyout display', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="fly" group-display="flyout" mode="select-only" trigger="button"></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = actions;
      await page.waitForChanges();
      component.isOpen = true;
      await page.waitForChanges();

      component.openGroup = component.optionEls.map((o: HTMLOptionElement) => o.parentElement).find((g: HTMLElement | null) => (g as HTMLOptGroupElement | null)?.label === 'Tag');
      await page.waitForChanges();
      component.openGroup = null;
      await page.waitForChanges();

      expect(component.drillDirection).toBeNull();
    });

    it('click-opens on the first row, so ArrowRight drills into the first group at its first option', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="drill" group-display="drill-in" mode="select-only" trigger="button"></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = actions;
      await page.waitForChanges();

      (page.root!.shadowRoot!.querySelector('.pds-combobox__button-trigger') as HTMLElement).click();
      await page.waitForChanges();
      expect(component.highlightedIndex).toBe(-1);
      expect(component.highlightedGroup?.label).toBe('Tag');

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true }));
      await page.waitForChanges();
      expect(component.openGroup?.label).toBe('Tag');
      expect(component.highlightedIndex).toBe(0);
    });
    it('stays in the drilled-in group when the options are rebuilt, as when another page loads', async () => {
      const { page, component, root } = await openDrillIn();
      (root.querySelectorAll('.pds-combobox__group-row-trigger')[1] as HTMLElement).click();
      await page.waitForChanges();

      (page.root as HTMLPdsComboboxElement).options = [...actions, { id: 'email-resend', text: 'Resend an email', group: 'Email' }];
      await page.waitForChanges();
      expect(root.querySelector('.pds-combobox__group-back-trigger')?.textContent).toBe('Back: Email');
      expect(Array.from(root.querySelectorAll('[data-option-index]')).map(o => o.textContent)).toEqual(['Send an email', 'Resend an email']);

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowLeft', cancelable: true }));
      await page.waitForChanges();
      expect(component.openGroup).toBeNull();
      expect(root.querySelectorAll('.pds-combobox__group-row')).toHaveLength(2);
    });

    it("highlights the group's row on the way back, so the next arrow carries on from it", async () => {
      const { page, component, root } = await openDrillIn();

      component.openGroup = groupNamed(component, 'Tag');
      component.highlightedIndex = 1;
      await page.waitForChanges();
      (root.querySelector('.pds-combobox__group-back-trigger') as HTMLElement).click();
      await page.waitForChanges();

      expect(component.openGroup).toBeNull();
      expect(component.highlightedIndex).toBe(-1);
      expect(component.highlightedGroup?.label).toBe('Tag');
    });

    it("draws the open group as its own expanded treeitem, holding its options", async () => {
      const { page, component, root } = await openDrillIn();

      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      expect(root.querySelector('.pds-combobox__listbox')?.getAttribute('role')).toBe('tree');
      const back = root.querySelector('.pds-combobox__group-back')!;
      expect(['role', 'aria-expanded', 'aria-level', 'aria-posinset', 'aria-setsize'].map(a => back.getAttribute(a))).toEqual(['treeitem', 'true', '1', '1', '2']);
      expect(root.querySelector(`[id="${back.getAttribute('aria-labelledby')}"]`)?.textContent).toBe('Back: Tag');
      expect(back.querySelector('ul[role="group"]')!.querySelectorAll('[role="treeitem"]')).toHaveLength(2);
    });

    it('drills in with ArrowRight, reaches the row back with ArrowUp, and returns to the same row', async () => {
      const { page, component, root } = await openDrillIn();
      const trigger = root.querySelector('[role="combobox"]')!;
      const press = async (key: string) => {
        component.handleKeyDown(new KeyboardEvent('keydown', { key, cancelable: true }));
        await page.waitForChanges();
      };
      component.setInitialHighlightedIndex();
      // Opened from the keyboard, as ArrowDown on the trigger does, so the first row already shows.
      component.keyboardNavigating = true;
      await page.waitForChanges();

      await press('ArrowDown');
      await press('ArrowRight');
      expect(component.openGroup?.label).toBe('Email');
      expect(trigger.getAttribute('aria-activedescendant')).toBe('drill-option-2');

      await press('ArrowUp');
      expect(trigger.getAttribute('aria-activedescendant')).toBe(root.querySelector('.pds-combobox__group-back')!.id);

      await press('ArrowRight');
      expect(component.highlightedIndex).toBe(2);

      await press('ArrowLeft');
      expect(component.openGroup).toBeNull();
      expect(component.highlightedGroup?.label).toBe('Email');
      expect(trigger.getAttribute('aria-activedescendant')).toBe(root.querySelectorAll('.pds-combobox__group-row')[1].id);
    });

    it('goes back with Enter on the row back', async () => {
      const { page, component } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button"');
      const tag = groupNamed(component, 'Tag');
      component.openGroup = tag;
      await page.waitForChanges();

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'Home', cancelable: true }));
      await page.waitForChanges();
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
      await page.waitForChanges();

      expect(component.openGroup).toBeNull();
      expect(component.highlightedGroup?.label).toBe('Tag');
    });

    it('names a panel-search button trigger by its label and its own text, the selection', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button" panel-search label="Filter"');
      const trigger = root.querySelector('.pds-combobox__button-trigger')!;

      expect(trigger.getAttribute('aria-labelledby')).toBe('drill-label drill');
      expect(trigger.id).toBe('drill');

      (page.root as HTMLPdsComboboxElement).hideLabel = true;
      component.value = 'email-send';
      await page.waitForChanges();
      expect(trigger.hasAttribute('aria-labelledby')).toBe(false);
      expect(trigger.getAttribute('aria-label')).toBe('Filter, Send an email');
    });

    it('rings a group row for the keys only, not under the pointer', async () => {
      const { page, component, root } = await openDrillIn();
      const rows = () => Array.from(root.querySelectorAll('.pds-combobox__group-row'));

      rows()[1].querySelector('.pds-combobox__group-row-trigger')!.dispatchEvent(new Event('mouseenter'));
      await page.waitForChanges();
      // The keys carry on from the row under the pointer, which only `:hover` shades: a class would
      // keep it shaded once the pointer moves on.
      expect(component.highlightedGroup === groupNamed(component, 'Email')).toBe(true);
      expect(rows()[1].classList.contains('pds-combobox__group-row--highlighted')).toBe(false);
      expect(rows()[1].classList.contains('pds-combobox__group-row--keyboard')).toBe(false);

      // The first arrow shows the row under the pointer; the next moves on from it.
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true }));
      await page.waitForChanges();
      expect(rows()[1].classList.contains('pds-combobox__group-row--keyboard')).toBe(true);

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowUp', cancelable: true }));
      await page.waitForChanges();
      expect(rows()[0].classList.contains('pds-combobox__group-row--keyboard')).toBe(true);
      expect(rows()[0].classList.contains('pds-combobox__group-row--highlighted')).toBe(true);
    });

    it('follows the open group to the optgroup an options reload rebuilds, and resets the highlight', async () => {
      const { page, component } = await openDrillIn();
      component.openGroup = groupNamed(component, 'Tag');
      component.highlightedGroup = groupNamed(component, 'Email');
      await page.waitForChanges();

      (page.root as HTMLPdsComboboxElement).options = [...component.options];
      await page.waitForChanges();
      expect(component.openGroup === groupNamed(component, 'Tag')).toBe(true);
      expect(component.highlightedGroup).toBeNull();

      (page.root as HTMLPdsComboboxElement).options = actions.filter(action => action.group !== 'Tag');
      await page.waitForChanges();
      expect(component.openGroup).toBeNull();
    });

    it('names the popup a tree from the search field, and a listbox of grouped results while searching', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button" panel-search');
      const input = root.querySelector('.pds-combobox__panel-search-input')!;
      const popup = () => root.querySelector('#drill-listbox')!;

      expect(root.querySelectorAll('[role="combobox"]')).toHaveLength(1);
      expect(root.querySelector('.pds-combobox__button-trigger')?.getAttribute('role')).toBe('button');
      expect(root.querySelector('.pds-combobox__button-trigger')?.getAttribute('aria-haspopup')).toBe('tree');
      expect(input.getAttribute('aria-haspopup')).toBe('tree');
      expect(popup().getAttribute('role')).toBe('tree');

      component.panelQuery = 'tag';
      component.filterOptions();
      await page.waitForChanges();

      expect(input.getAttribute('aria-haspopup')).toBe('listbox');
      expect(popup().getAttribute('role')).toBe('listbox');
      expect(popup().querySelector('[role="group"]')?.getAttribute('aria-label')).toBe('Tag');
    });

    it('highlights a clicked group\'s first option, so the arrows carry on inside it', async () => {
      const { page, component, root } = await openDrillIn();
      component.highlightedIndex = 0;
      await page.waitForChanges();

      (root.querySelectorAll('.pds-combobox__group-row-trigger')[1] as HTMLElement).click();
      await page.waitForChanges();
      expect(component.openGroup?.label).toBe('Email');
      expect(component.highlightedIndex).toBe(2);

      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
      await page.waitForChanges();
      expect(component.openGroup?.label).toBe('Email');
    });

    it('steps back to the groups with ArrowLeft', async () => {
      const { page, component } = await openDrillIn();

      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();
      component.handleKeyDown(new KeyboardEvent('keydown', { key: 'ArrowLeft' }));
      await page.waitForChanges();

      expect(component.openGroup).toBeNull();
    });

    it('hides the panel search inside a drilled-in group, and the list takes the keys', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button" panel-search');
      expect(root.querySelector('.pds-combobox__panel-search-input')).not.toBeNull();

      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      const list = root.querySelector('.pds-combobox__listbox-options') as HTMLElement;
      expect(root.querySelector('.pds-combobox__panel-search')).toBeNull();
      expect(list.classList.contains('pds-combobox__listbox-options--drilled-in')).toBe(true);
      expect(list.getAttribute('tabindex')).toBe('-1');
      expect(list.firstElementChild?.classList.contains('pds-combobox__group-back')).toBe(true);

      list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }));
      await page.waitForChanges();
      expect(component.openGroup).toBeNull();
      expect(root.querySelector('.pds-combobox__panel-search-input')).not.toBeNull();
      expect(list.classList.contains('pds-combobox__listbox-options--drilled-in')).toBe(false);
    });

    it('searches the whole list when a character is typed in a drilled-in group', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button" panel-search');
      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();
      root.querySelector('.pds-combobox__listbox-options')!.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
      await page.waitForChanges();

      expect(component.openGroup).toBeNull();
      expect(component.panelQuery).toBe('e');
      expect(component.drillDirection).toBeNull();
      expect((root.querySelector('.pds-combobox__panel-search-input') as HTMLInputElement).value).toBe('e');
    });

    it('adds keys typed before the search field takes focus to the query, and Backspace trims it', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button" panel-search');
      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();
      const list = root.querySelector('.pds-combobox__listbox-options')!;

      // No render between the keys: the list still has focus for the second one.
      list.dispatchEvent(new KeyboardEvent('keydown', { key: 's' }));
      list.dispatchEvent(new KeyboardEvent('keydown', { key: 'e' }));
      expect(component.panelQuery).toBe('se');

      list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Backspace' }));
      expect(component.panelQuery).toBe('s');
      expect(component.openGroup).toBeNull();
    });

    it('starts a search with AltGr and Option characters, but not with Ctrl or Meta shortcuts', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button" panel-search');
      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();
      const list = root.querySelector('.pds-combobox__listbox-options')!;

      list.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true }));
      list.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', metaKey: true }));
      expect(component.panelQuery).toBe('');
      expect(component.openGroup?.label).toBe('Tag');

      list.dispatchEvent(new KeyboardEvent('keydown', { key: '@', ctrlKey: true, altKey: true }));
      list.dispatchEvent(new KeyboardEvent('keydown', { key: '€', altKey: true }));
      expect(component.panelQuery).toBe('@€');
      expect(component.openGroup).toBeNull();
    });

    it('does not open a group on hover', async () => {
      const { page, component, root } = await openDrillIn();

      root.querySelector('.pds-combobox__group-row')!.dispatchEvent(new Event('mouseenter'));
      await page.waitForChanges();

      expect(component.openGroup).toBeNull();
    });

    it('uses a translated back label', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" drill-in-back-label="Volver"');

      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      expect(root.querySelector('.pds-combobox__group-back-trigger')?.textContent).toBe('Volver: Tag');
    });

    it('drills in from flyout mode when there is no room for a flyout', async () => {
      const { page, component, root } = await openDrillIn('group-display="flyout" mode="select-only"');

      component.flyoutFallback = true;
      component.openGroup = groupNamed(component, 'Tag');
      await page.waitForChanges();

      expect(root.querySelector('.pds-combobox__flyout')).toBeNull();
      expect(root.querySelector('.pds-combobox__group-back')).not.toBeNull();
    });

    it('reopens at the top level with no drill height once a combobox removed in the same task it drilled in is added back', async () => {
      const { page, component, root } = await openDrillIn('group-display="drill-in" mode="select-only" trigger="button"');
      const host = page.root as HTMLPdsComboboxElement;

      component.openGroup = groupNamed(component, 'Tag');
      host.remove();
      await page.waitForChanges();
      page.body.appendChild(host);
      (root.querySelector('.pds-combobox__button-trigger') as HTMLElement).click();
      await page.waitForChanges();

      const listbox = root.querySelector('.pds-combobox__listbox') as HTMLElement;
      expect({
        drilledIn: root.querySelector('.pds-combobox__group-back') !== null,
        held: listbox.classList.contains('pds-combobox__listbox--height-hold'),
        height: listbox.style.height,
      }).toEqual({ drilledIn: false, held: false, height: '' });
    });
  });

  describe('field and empty-state copy', () => {
    it('shows no-options-found-label when nothing matches, in English by default', async () => {
      const render = async (attrs: string) => {
        const page = await newSpecPage({
          components: [PdsCombobox],
          html: `<pds-combobox component-id="empty" ${attrs}><option value="a">Apple</option></pds-combobox>`,
        });
        const component = page.rootInstance;
        component.isOpen = true;
        component.displayText = 'zzz';
        component.filterOptions();
        await page.waitForChanges();
        return page.root!.shadowRoot!.querySelector('.pds-combobox__empty')?.textContent;
      };

      expect(await render('')).toBe('No options found');
      expect(await render('no-options-found-label="Sin resultados"')).toBe('Sin resultados');
    });

    it('marks the button trigger label as a placeholder until an option is chosen', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="field" trigger="button" trigger-shape="input" placeholder="Select category"></pds-combobox>`,
      });
      (page.root as HTMLPdsComboboxElement).options = [{ id: 'a', text: 'Apple' }];
      await page.waitForChanges();
      const label = () => page.root!.shadowRoot!.querySelector('.pds-combobox__button-trigger-label')!;

      expect(label().textContent).toBe('Select category');
      expect(label().classList.contains('pds-combobox__button-trigger-label--placeholder')).toBe(true);

      page.root!.setAttribute('value', 'a');
      await page.waitForChanges();
      expect(label().textContent).toBe('Apple');
      expect(label().classList.contains('pds-combobox__button-trigger-label--placeholder')).toBe(false);
    });
  });

  describe('option icons', () => {
    // A category list: ungrouped options with icons, with groups listed between them.
    const categories = [
      { id: 'assessment', text: 'Assessment', icon: 'assessment' },
      { id: 'broadcast', text: 'Broadcast', group: 'Email', groupIcon: 'mail' },
      { id: 'sequence', text: 'Sequence', group: 'Email' },
      { id: 'event', text: 'Event', icon: 'calendar-date' },
      { id: 'custom', text: 'Custom fields', group: 'Fields', groupIcon: 'columns' },
      { id: 'tag', text: 'Tag', icon: 'hashtag' },
    ];

    const open = async (attrs: string, options: unknown[] = categories) => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="categories" mode="select-only" ${attrs}></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = options;
      await page.waitForChanges();
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();
      return { page, component, root: page.root!.shadowRoot! };
    };

    // A panel row's name: its text, or `group:` and its label for a group's row.
    const panelRows = (root: ShadowRoot) =>
      Array.from(root.querySelectorAll('.pds-combobox__group-row, [role="treeitem"].pds-combobox__option')).map(row =>
        row.classList.contains('pds-combobox__group-row') ? `group:${row.querySelector('.pds-combobox__group-row-label')!.textContent}` : row.textContent,
      );

    it("renders an option's icon before its text, hidden from assistive technology", async () => {
      const { root } = await open('');

      const assessment = Array.from(root.querySelectorAll('[role="option"]')).find(o => o.textContent === 'Assessment')!;
      const icon = assessment.querySelector('.pds-combobox__option-label > pds-icon.pds-combobox__option-icon')!;
      expect(icon.getAttribute('name')).toBe('assessment');
      expect(icon.getAttribute('aria-hidden')).toBe('true');
      // An option without one renders its text alone.
      const broadcast = Array.from(root.querySelectorAll('[role="option"]')).find(o => o.textContent === 'Broadcast')!;
      expect(broadcast.querySelector('pds-icon')).toBeNull();
    });

    // `icon` also loads URLs and data: SVGs into pds-icon unsanitized; `name` accepts icon names only.
    it('renders an option icon only for a Pine icon name, never a URL or data: SVG, and only from a string', async () => {
      const { component, root } = await open('', [
        { id: 'data', text: 'Data', icon: 'data:image/svg+xml;utf8,<svg></svg>' },
        { id: 'path', text: 'Path', icon: '/icons/evil.svg' },
        { id: 'number', text: 'Number', icon: 42 },
        { id: 'named', text: 'Named', icon: 'hashtag' },
      ]);

      expect(component.optionEls[2].hasAttribute('data-icon')).toBe(false);
      const icons = Array.from(root.querySelectorAll('[role="option"]')).map(o => o.querySelector('pds-icon'));
      expect(icons.slice(0, 3)).toEqual([null, null, null]);
      expect(icons[3]?.getAttribute('name')).toBe('hashtag');
      expect(icons[3]?.hasAttribute('icon')).toBe(false);
    });

    it("renders a slotted option's data-icon", async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="slotted-icon" mode="select-only"></pds-combobox>`,
      });
      const component = page.rootInstance;
      // The spec environment doesn't populate slot assignment, so the option is handed over directly.
      const option = page.doc.createElement('option') as HTMLOptionElement;
      option.value = 'tag';
      option.textContent = 'Tag';
      option.setAttribute('data-icon', 'hashtag');
      component.optionEls = [option];
      component.allItems = [option];
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();

      expect(page.root!.shadowRoot!.querySelector('[role="option"] pds-icon')?.getAttribute('name')).toBe('hashtag');
    });

    it.each(['flyout', 'drill-in'])('draws group-display="%s" rows in the order of the data', async display => {
      const { root } = await open(`group-display="${display}"`);

      expect(panelRows(root)).toEqual(['Assessment', 'group:Email', 'Event', 'group:Fields', 'Tag']);
      const positions = Array.from(root.querySelectorAll('[aria-level="1"]')).map(row => row.getAttribute('aria-posinset'));
      expect(positions).toEqual(['1', '2', '3', '4', '5']);
    });

    // A loose option after a group's options would read as part of that group under its heading.
    it('still lists ungrouped options first in the inline list', async () => {
      const { root } = await open('');

      const rows = Array.from(root.querySelectorAll('.pds-combobox__group-label, [role="option"]')).map(row =>
        row.classList.contains('pds-combobox__group-label') ? `group:${row.textContent}` : row.textContent,
      );
      expect(rows).toEqual(['Assessment', 'Event', 'Tag', 'group:Email', 'Broadcast', 'Sequence', 'group:Fields', 'Custom fields']);
    });

    it('opens the group a flyout row names, wherever the data puts it', async () => {
      const { page, component, root } = await open('group-display="flyout"');

      // Fields is the second group row, drawn after the ungrouped Assessment and Event.
      const fields = Array.from(root.querySelectorAll('.pds-combobox__group-row-trigger')).find(row => row.textContent === 'Fields')!;
      (fields as HTMLElement).click();
      await page.waitForChanges();

      expect(component.openGroup?.label).toBe('Fields');
      expect(Array.from(root.querySelectorAll('.pds-combobox__flyout [role="treeitem"]')).map(o => o.textContent)).toEqual(['Custom fields']);
    });

    // Async results: each page is merged into the options already loaded.
    it("adds a later page's options to their groups, and its ungrouped options after the rows above", async () => {
      const { page, root } = await open('group-display="drill-in"', [
        { id: 'assessment', text: 'Assessment', icon: 'assessment' },
        { id: 'broadcast', text: 'Broadcast', group: 'Email', groupIcon: 'mail' },
      ]);

      (page.root as HTMLPdsComboboxElement).options = [
        { id: 'assessment', text: 'Assessment', icon: 'assessment' },
        { id: 'broadcast', text: 'Broadcast', group: 'Email', groupIcon: 'mail' },
        { id: 'sequence', text: 'Sequence', group: 'Email' },
        { id: 'tag', text: 'Tag', icon: 'hashtag' },
      ];
      await page.waitForChanges();

      expect(panelRows(root)).toEqual(['Assessment', 'group:Email', 'Tag']);
    });

    it('keeps the order of the data when the options change', async () => {
      const { page, root } = await open('group-display="drill-in"');

      (page.root as HTMLPdsComboboxElement).options = [...categories].reverse();
      await page.waitForChanges();

      expect(panelRows(root)).toEqual(['Tag', 'group:Fields', 'Event', 'group:Email', 'Assessment']);
    });

    describe('in the button trigger', () => {
      const triggerIcon = (root: ShadowRoot) => root.querySelector('.pds-combobox__button-trigger-label pds-icon');

      it.each([
        ['its own icon', 'event', 'calendar-date'],
        ["its group's icon when it has none", 'sequence', 'mail'],
      ])('shows a selected option with %s', async (_case, value, icon) => {
        const { page, root } = await open(`trigger="button" group-display="drill-in" value="${value}"`);
        await page.waitForChanges();

        expect(triggerIcon(root)?.getAttribute('name')).toBe(icon);
        expect(triggerIcon(root)?.getAttribute('aria-hidden')).toBe('true');
      });

      it('shows no icon for the placeholder, or for a selection with no icon of its own or its group', async () => {
        const { page, root } = await open('trigger="button" placeholder="Select a category"', [
          { id: 'plain', text: 'Plain' },
          { id: 'grouped', text: 'Grouped', group: 'No icon' },
        ]);
        expect(triggerIcon(root)).toBeNull();

        for (const value of ['plain', 'grouped']) {
          page.root!.setAttribute('value', value);
          await page.waitForChanges();
          expect(triggerIcon(root)).toBeNull();
        }
      });
    });
  });

  describe('option badges', () => {
    const open = async (attrs: string, options: unknown[]) => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="badges" mode="select-only" ${attrs}></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = options;
      await page.waitForChanges();
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();
      return { page, component, root: page.root!.shadowRoot! };
    };

    const badgeOf = (root: ShadowRoot, text: string) =>
      Array.from(root.querySelectorAll('[role="option"], [role="treeitem"].pds-combobox__option'))
        .find(row => row.textContent?.startsWith(text))
        ?.querySelector('pds-chip.pds-combobox__option-badge') ?? null;

    it("renders an option's badge after its text, as a small chip", async () => {
      const { root } = await open('', [
        { id: 'broadcast', text: 'Broadcast' },
        { id: 'new-thing', text: 'New thing', badge: { label: 'New', sentiment: 'accent', icon: 'star' } },
      ]);

      const badge = badgeOf(root, 'New thing')!;
      expect(badge.textContent).toBe('New');
      expect(badge.getAttribute('size')).toBe('sm');
      expect(badge.getAttribute('sentiment')).toBe('accent');
      expect(badge.getAttribute('icon')).toBe('star');
      // The text, then the badge, at the end of the row.
      const row = badge.closest('[role="option"]')!;
      // Named outright, with a pause before the badge for screen readers.
      expect(row.getAttribute('aria-label')).toBe('New thing, New');
      expect(row.classList.contains('pds-combobox__option--with-badge')).toBe(true);
      expect(row.lastElementChild).toBe(badge);
      expect(badgeOf(root, 'Broadcast')).toBeNull();
      // A row without a badge keeps its content as its name.
      const plain = Array.from(root.querySelectorAll('[role="option"]')).find(option => option.textContent === 'Broadcast')!;
      expect(plain.hasAttribute('aria-label')).toBe(false);
    });

    it("renders a slotted option's data-badge", async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="slotted-badge" mode="select-only"></pds-combobox>`,
      });
      const component = page.rootInstance;
      // The spec environment doesn't populate slot assignment, so the option is handed over directly.
      const option = page.doc.createElement('option') as HTMLOptionElement;
      option.value = 'new-thing';
      option.textContent = 'New thing';
      option.setAttribute('data-badge', 'New');
      option.setAttribute('data-badge-sentiment', 'accent');
      component.optionEls = [option];
      component.allItems = [option];
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();

      const badge = page.root!.shadowRoot!.querySelector('[role="option"] pds-chip')!;
      expect(badge.textContent).toBe('New');
      expect(badge.getAttribute('sentiment')).toBe('accent');
    });

    it('falls back to neutral for an unknown sentiment, and drops an icon that is not a Pine icon name', async () => {
      const { root } = await open('', [
        { id: 'a', text: 'A', badge: { label: 'New', sentiment: 'sparkly', icon: 'https://example.com/x.svg' } },
        { id: 'b', text: 'B', badge: { label: 'New', icon: 'data:image/svg+xml;utf8,<svg></svg>' } },
      ]);

      for (const text of ['A', 'B']) {
        const badge = badgeOf(root, text)!;
        expect(badge.getAttribute('sentiment')).toBe('neutral');
        expect(badge.hasAttribute('icon')).toBe(false);
      }
    });

    it('shows no badge without a label, or from values that are not strings', async () => {
      const { component, root } = await open('', [
        { id: 'empty', text: 'Empty', badge: { label: '' } },
        { id: 'number', text: 'Number', badge: { label: 42 } },
        { id: 'string', text: 'String', badge: 'New' },
        { id: 'blank', text: 'Blank', badge: { label: '   ' } },
        { id: 'null', text: 'Null', badge: null },
      ]);

      expect(root.querySelectorAll('pds-chip')).toHaveLength(0);
      expect(component.optionEls.some((option: HTMLOptionElement) => option.hasAttribute('data-badge'))).toBe(false);
    });

    it('keeps the badge out of the selection label', async () => {
      const { page, root } = await open('trigger="button" value="new-thing"', [
        { id: 'new-thing', text: 'New thing', badge: { label: 'New' } },
      ]);
      await page.waitForChanges();

      expect(root.querySelector('.pds-combobox__button-trigger-label')?.textContent).toBe('New thing');
    });

    it("doesn't match a search on the badge's text", async () => {
      const { component } = await open('trigger="button" panel-search', [
        { id: 'tag', text: 'Tag', badge: { label: 'Fresh' } },
        { id: 'fresh', text: 'Fresh fields' },
      ]);

      component.panelQuery = 'Fresh';
      component.filterOptions();
      expect(component.filteredItems.map((item: HTMLOptionElement) => item.value)).toEqual(['fresh']);
    });

    // The spec environment has no option `value` property, so matching the value to an option is
    // covered by the first-paint e2e tests; this checks which elements are read.
    it("reads the host's options before the first render, leaving out its other slots' content", async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="first-paint" trigger="button" mode="select-only" placeholder="Select" value="b">
          <option value="a">Alpha</option>
          <option value="b">Beta</option>
          <option slot="trigger-content" value="ignored">Not an option</option>
        </pds-combobox>`,
      });
      const component = page.rootInstance;

      expect(component.optionEls.map((option: HTMLOptionElement) => option.getAttribute('value'))).toEqual(['a', 'b']);
    });

    it("matches a plain option's data-search-text, which replaces its label for search", async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="search-text" trigger="button" mode="select-only" panel-search></pds-combobox>`,
      });
      const component = page.rootInstance;
      const option = (value: string, text: string, searchText?: string) => {
        const el = page.doc.createElement('option') as HTMLOptionElement;
        el.value = value;
        el.textContent = text;
        if (searchText !== undefined) el.setAttribute('data-search-text', searchText);
        return el;
      };
      const options = [
        option('automation', 'Automation', 'Automation started finished'),
        option('tag', 'Tag'),
        option('plain', 'Plain', ''),
        option('keywords', 'Keywords', 'conditions only'),
      ];
      component.optionEls = options;
      component.allItems = options;

      const results = (query: string) => {
        component.panelQuery = query;
        component.filterOptions();
        return component.filteredItems.map((item: HTMLOptionElement) => item.value);
      };
      expect(results('finished')).toEqual(['automation']);
      expect(results('tag')).toEqual(['tag']);
      // An empty data-search-text is ignored: the label still matches.
      expect(results('plain')).toEqual(['plain']);
      // Search text that leaves out the label replaces it.
      expect(results('keywords')).toEqual([]);
      expect(results('conditions')).toEqual(['keywords']);
    });

    it("doesn't show a badge on a chip option", async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="chip-badge" mode="select-only"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const option = page.doc.createElement('option') as HTMLOptionElement;
      option.value = 'chip';
      option.textContent = 'Chip';
      option.setAttribute('chip-sentiment', 'success');
      option.setAttribute('data-badge', 'New');
      component.optionEls = [option];
      component.allItems = [option];
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();

      const row = page.root!.shadowRoot!.querySelector('[role="option"]')!;
      expect(row.querySelector('.pds-combobox__option-badge')).toBeNull();
      expect(row.classList.contains('pds-combobox__option--with-badge')).toBe(false);
    });

    it('renders the badge in a flyout and in search results', async () => {
      const { page, component, root } = await open('group-display="flyout" trigger="button" panel-search', [
        { id: 'broadcast', text: 'Broadcast', group: 'Email', groupIcon: 'mail' },
        { id: 'new-thing', text: 'New thing', group: 'Email', badge: { label: 'New' } },
      ]);

      component.openGroup = component.optionEls[0].parentElement;
      await page.waitForChanges();
      expect(badgeOf(root, 'New thing')?.textContent).toBe('New');

      component.openGroup = null;
      component.panelQuery = 'new';
      component.filterOptions();
      await page.waitForChanges();
      expect(badgeOf(root, 'New thing')?.textContent).toBe('New');
    });

    it('renders the badge in a drill-in group', async () => {
      const { page, component, root } = await open('group-display="drill-in"', [
        { id: 'broadcast', text: 'Broadcast', group: 'Email', groupIcon: 'mail' },
        { id: 'new-thing', text: 'New thing', group: 'Email', badge: { label: 'New', sentiment: 'accent' } },
      ]);

      component.openGroup = component.optionEls[0].parentElement;
      await page.waitForChanges();

      expect(badgeOf(root, 'New thing')?.textContent).toBe('New');
    });
  });

  describe('group badges', () => {
    const premium = { label: 'Premium', sentiment: 'brand', icon: 'premium' };
    const social = [
      { id: 'email', text: 'Send an email', group: 'Email', groupIcon: 'mail' },
      { id: 'fb-dm', text: 'Send a Facebook message', group: 'Facebook', groupBadge: premium, disabled: true },
      { id: 'fb-reply', text: 'Reply to a comment', group: 'Facebook', disabled: true },
      { id: 'ig-dm', text: 'Send an Instagram message', group: 'Instagram', groupBadge: premium, disabled: true },
    ];

    const open = async (attrs: string, options: unknown[] = social) => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="group-badges" mode="select-only" trigger="button" ${attrs}></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = options;
      await page.waitForChanges();
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();
      return { page, component, root: page.root!.shadowRoot! };
    };

    const groupRow = (root: ShadowRoot, label: string) =>
      Array.from(root.querySelectorAll('.pds-combobox__group-row')).find(
        row => row.querySelector('.pds-combobox__group-row-label')?.textContent === label,
      ) as HTMLElement | undefined;

    it("copies the first groupBadge in a group to its optgroup's data-badge attributes", async () => {
      const { component } = await open('', [
        { id: 'a', text: 'A', group: 'Facebook' },
        { id: 'b', text: 'B', group: 'Facebook', groupBadge: premium },
        { id: 'c', text: 'C', group: 'Facebook', groupBadge: { label: 'Later' } },
      ]);

      const optgroup = component.optionEls[0].parentElement as HTMLOptGroupElement;
      expect(optgroup.getAttribute('data-badge')).toBe('Premium');
      expect(optgroup.getAttribute('data-badge-sentiment')).toBe('brand');
      expect(optgroup.getAttribute('data-badge-icon')).toBe('premium');
    });

    it('renders a flyout group row\'s badge after its label, before the chevron', async () => {
      const { root } = await open('group-display="flyout"');

      const row = groupRow(root, 'Facebook')!;
      const trigger = row.querySelector('.pds-combobox__group-row-trigger')!;
      const badge = trigger.querySelector('pds-chip.pds-combobox__group-badge')!;
      expect(badge.textContent).toBe('Premium');
      expect(badge.getAttribute('size')).toBe('sm');
      expect(badge.getAttribute('sentiment')).toBe('brand');
      expect(badge.getAttribute('icon')).toBe('premium');
      const children = Array.from(trigger.children);
      expect(children.map(child => child.className)).toEqual([
        'pds-combobox__group-row-label',
        'pds-combobox__group-badge',
        'pds-combobox__group-row-caret',
      ]);
      // Named outright, with a pause before the badge.
      expect(row.getAttribute('aria-label')).toBe('Facebook, Premium');
      expect(row.hasAttribute('aria-labelledby')).toBe(false);
      // A disabled group stays disabled; its badge is muted with it.
      expect(row.classList.contains('pds-combobox__group-row--disabled')).toBe(true);
      expect(row.getAttribute('aria-disabled')).toBe('true');
    });

    it('keeps an unbadged group row named by its label', async () => {
      const { root } = await open('group-display="flyout"');

      const row = groupRow(root, 'Email')!;
      expect(row.querySelector('pds-chip')).toBeNull();
      expect(row.hasAttribute('aria-label')).toBe(false);
      expect(row.getAttribute('aria-labelledby')).toBe(`${row.id}-label`);
    });

    it('renders a drill-in group row\'s badge, and leaves it off the row back', async () => {
      const { page, component, root } = await open('group-display="drill-in"');

      const row = groupRow(root, 'Instagram')!;
      expect(row.querySelector('.pds-combobox__group-badge')?.textContent).toBe('Premium');
      expect(row.getAttribute('aria-label')).toBe('Instagram, Premium');

      component.openGroup = component.optionEls.find((option: HTMLOptionElement) => option.value === 'ig-dm').parentElement;
      await page.waitForChanges();
      const back = root.querySelector('.pds-combobox__group-back')!;
      expect(back.querySelector('.pds-combobox__group-badge')).toBeNull();
      expect(back.getAttribute('aria-labelledby')).toBe(`${back.id}-label`);
    });

    it("renders an inline group's badge after its label, in the group's name", async () => {
      const { root } = await open('');

      const group = Array.from(root.querySelectorAll('[role="group"]')).find(el => el.getAttribute('aria-label')?.startsWith('Facebook'))!;
      expect(group.getAttribute('aria-label')).toBe('Facebook, Premium');
      expect(group.classList.contains('pds-combobox__group--disabled')).toBe(true);
      const label = group.querySelector('.pds-combobox__group-label')!;
      expect(label.classList.contains('pds-combobox__group-label--with-badge')).toBe(true);
      expect(label.getAttribute('aria-hidden')).toBe('true');
      expect(label.lastElementChild!.className).toBe('pds-combobox__group-badge');
      expect(label.lastElementChild!.textContent).toBe('Premium');
      const email = Array.from(root.querySelectorAll('[role="group"]')).find(el => el.getAttribute('aria-label') === 'Email')!;
      expect(email.querySelector('pds-chip')).toBeNull();
    });

    it("renders a slotted optgroup's data-badge", async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="slotted-group-badge" mode="select-only" group-display="drill-in"></pds-combobox>`,
      });
      const component = page.rootInstance;
      // The spec environment doesn't populate slot assignment, so the optgroup is handed over directly.
      const optgroup = page.doc.createElement('optgroup') as HTMLOptGroupElement;
      optgroup.label = 'Facebook';
      optgroup.setAttribute('data-badge', 'Premium');
      optgroup.setAttribute('data-badge-sentiment', 'brand');
      optgroup.setAttribute('data-badge-icon', 'premium');
      const option = page.doc.createElement('option') as HTMLOptionElement;
      option.value = 'fb-dm';
      option.textContent = 'Send a Facebook message';
      optgroup.appendChild(option);
      component.optionEls = [option];
      component.allItems = [optgroup, option];
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();

      const badge = page.root!.shadowRoot!.querySelector('.pds-combobox__group-row pds-chip')!;
      expect(badge.textContent).toBe('Premium');
      expect(badge.getAttribute('sentiment')).toBe('brand');
      expect(badge.getAttribute('icon')).toBe('premium');
    });

    it('falls back to neutral for an unknown sentiment, drops a URL icon, and ignores values that are not strings', async () => {
      const { root } = await open('group-display="flyout"', [
        { id: 'a', text: 'A', group: 'Odd', groupBadge: { label: 'Premium', sentiment: 'sparkly', icon: 'https://example.com/x.svg' } },
        { id: 'b', text: 'B', group: 'Number', groupBadge: { label: 42 } },
        { id: 'c', text: 'C', group: 'Blank', groupBadge: { label: '  ' } },
        { id: 'd', text: 'D', group: 'String', groupBadge: 'Premium' },
      ]);

      const badge = groupRow(root, 'Odd')!.querySelector('pds-chip')!;
      expect(badge.getAttribute('sentiment')).toBe('neutral');
      expect(badge.hasAttribute('icon')).toBe(false);
      for (const label of ['Number', 'Blank', 'String']) expect(groupRow(root, label)!.querySelector('pds-chip')).toBeNull();
    });

    it("doesn't match a search on the group badge's text", async () => {
      const { component } = await open('group-display="drill-in" panel-search');

      component.panelQuery = 'Premium';
      component.filterOptions();
      expect(component.filteredItems.filter((item: Element) => item.tagName === 'OPTION')).toHaveLength(0);

      // The group's label still matches.
      component.panelQuery = 'Facebook';
      component.filterOptions();
      expect(component.filteredItems.filter((item: Element) => item.tagName === 'OPTION').map((item: HTMLOptionElement) => item.value)).toEqual([
        'fb-dm',
        'fb-reply',
      ]);
    });
  });

  // Opening places the dropdown a tick later, which can run before it has rendered and skip it.
  it('places a newly rendered dropdown once, without waiting for the opening tick', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="placed" trigger="button" mode="select-only" dropdown-width="300px" max-height="200px">
        <option value="a">Add a tag</option>
        <option value="b">Remove a tag</option>
      </pds-combobox>`,
    });
    const component = page.rootInstance;
    const place = jest.spyOn(component, 'positionDropdown').mockImplementation(() => Promise.resolve());

    // Opened without the trigger's handlers, so no opening tick is scheduled: rendering alone places it.
    component.isOpen = true;
    await page.waitForChanges();
    expect(place).toHaveBeenCalledTimes(1);

    // Later renders of the same dropdown don't place it again.
    component.highlightedIndex = 1;
    await page.waitForChanges();
    expect(place).toHaveBeenCalledTimes(1);

    // Reopened, it's a new dropdown, placed again.
    component.isOpen = false;
    await page.waitForChanges();
    component.isOpen = true;
    await page.waitForChanges();
    expect(place).toHaveBeenCalledTimes(2);
  });

  describe('disabled options', () => {
    const key = (component: { handleKeyDown: (e: KeyboardEvent) => void }, k: string) => {
      const event = new KeyboardEvent('keydown', { key: k, cancelable: true });
      component.handleKeyDown(event);
      return event;
    };

    const openList = async (options: unknown[], attrs = 'mode="select-only"') => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="locked" ${attrs}></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = options;
      await page.waitForChanges();
      component.isOpen = true;
      component.filterOptions();
      component.setInitialHighlightedIndex();
      await page.waitForChanges();
      return { page, component, root: page.root!.shadowRoot! };
    };

    const plans = [
      { id: 'free', text: 'Free' },
      { id: 'pro', text: 'Pro', disabled: true },
      { id: 'growth', text: 'Growth' },
      { id: 'premium', text: 'Premium', disabled: true },
    ];

    it('marks an option disabled from the options prop', async () => {
      const { component, root } = await openList(plans);

      expect(component.optionEls.map((o: HTMLOptionElement) => o.hasAttribute('disabled'))).toEqual([false, true, false, true]);
      const rendered = Array.from(root.querySelectorAll('[role="option"]'));
      expect(rendered.map(o => o.getAttribute('aria-disabled'))).toEqual([null, 'true', null, 'true']);
      expect(rendered[1].classList.contains('pds-combobox__option--disabled')).toBe(true);
    });

    it('disables every option in a disabled optgroup, and marks the group', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="locked-group" mode="select-only"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const optgroup = page.doc.createElement('optgroup') as HTMLOptGroupElement;
      optgroup.label = 'Premium';
      optgroup.setAttribute('disabled', '');
      const option = page.doc.createElement('option') as HTMLOptionElement;
      option.value = 'sms';
      option.textContent = 'Send a text message';
      optgroup.appendChild(option);
      component.optionEls = [option];
      component.allItems = [optgroup, option];
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();

      const root = page.root!.shadowRoot!;
      expect(root.querySelector('[role="group"]')?.getAttribute('aria-disabled')).toBe('true');
      expect(root.querySelector('[role="option"]')?.getAttribute('aria-disabled')).toBe('true');
    });

    // The APG listbox pattern keeps disabled options reachable, so they're announced as unavailable.
    it('reaches disabled options with the keys and points aria-activedescendant at them', async () => {
      const { page, component, root } = await openList(plans);
      expect(component.highlightedIndex).toBe(0);

      key(component, 'ArrowDown');
      await page.waitForChanges();
      expect(component.highlightedIndex).toBe(1);
      expect(root.querySelector('[role="combobox"]')?.getAttribute('aria-activedescendant')).toBe('locked-option-1');
      key(component, 'End');
      expect(component.highlightedIndex).toBe(3);
      key(component, 'Home');
      expect(component.highlightedIndex).toBe(0);
    });

    it('opens with nothing highlighted, and chooses nothing, when every option is disabled', async () => {
      const { page, component } = await openList(plans.map(plan => ({ ...plan, disabled: true })));
      expect(component.highlightedIndex).toBe(-1);

      key(component, 'ArrowDown');
      key(component, 'Enter');
      await page.waitForChanges();
      expect(component.highlightedIndex).toBe(0);
      expect(component.value).toBeFalsy();
      expect(component.isOpen).toBe(true);
    });

    it('marks an inline group disabled when none of its options can be chosen', async () => {
      const { root } = await openList([
        { id: 'free', text: 'Free', group: 'Plans' },
        { id: 'sms', text: 'Send a text message', group: 'Premium', disabled: true },
      ]);
      const groups = Array.from(root.querySelectorAll('[role="group"]'));
      expect(groups.map(group => group.getAttribute('aria-disabled'))).toEqual([null, 'true']);
      expect(groups[1].classList.contains('pds-combobox__group--disabled')).toBe(true);
    });

    it('defaults a chip trigger to its first enabled option', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="locked-chip" trigger="chip" mode="select-only"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
      const first = page.doc.createElement('option') as HTMLOptionElement;
      first.value = 'pro';
      first.setAttribute('disabled', '');
      const second = page.doc.createElement('option') as HTMLOptionElement;
      second.value = 'free';
      page.root!.append(first, second);
      component.updateOptions();
      await page.waitForChanges();
      warn.mockRestore();

      expect(component.selectedOption?.value).toBe('free');
    });

    it('starts on the first enabled option', async () => {
      const { component } = await openList([{ id: 'pro', text: 'Pro', disabled: true }, ...plans.slice(2)]);
      expect(component.highlightedIndex).toBe(1);
    });

    it('does not choose a disabled option by click, Enter or Space', async () => {
      // The button trigger, where Space chooses; the input trigger's Space types instead.
      const { page, component, root } = await openList(plans, 'mode="select-only" trigger="button"');

      (root.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
      await page.waitForChanges();
      expect(component.value).toBeFalsy();
      expect(component.isOpen).toBe(true);

      component.highlightedIndex = 1;
      key(component, 'Enter');
      key(component, ' ');
      await page.waitForChanges();
      expect(component.value).toBeFalsy();
      expect(component.isOpen).toBe(true);
    });

    it('highlights a disabled option under the pointer, as the keys do, without choosing it', async () => {
      const { page, component, root } = await openList(plans);

      root.querySelectorAll('[role="option"]')[1].dispatchEvent(new Event('mouseenter'));
      await page.waitForChanges();
      expect(component.highlightedIndex).toBe(1);
      key(component, 'Enter');
      expect(component.value).toBeFalsy();
    });

    it('shows a disabled option as the value, as a native select does, without highlighting it', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="locked-value" mode="select-only" trigger="button" value="pro"></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = plans;
      await page.waitForChanges();

      expect(component.selectedOption?.value).toBe('pro');
      component.isOpen = true;
      component.filterOptions();
      component.setInitialHighlightedIndex();
      expect(component.highlightedIndex).toBe(0);
    });

    it('keeps disabled options in search results, still disabled', async () => {
      const { page, component, root } = await openList(plans, 'mode="filter"');
      component.displayText = 'pr';
      component.filterOptions();
      await page.waitForChanges();

      expect(Array.from(root.querySelectorAll('[role="option"]')).map(o => [o.textContent, o.getAttribute('aria-disabled')])).toEqual([
        ['Pro', 'true'],
        ['Premium', 'true'],
      ]);
    });

    describe('in a flyout', () => {
      const actions = [
        { id: 'tag-add', text: 'Add a tag', group: 'Contact', groupIcon: 'contact' },
        { id: 'tag-premium', text: 'Score a contact', group: 'Contact', disabled: true },
        { id: 'tag-remove', text: 'Remove a tag', group: 'Contact' },
        { id: 'sms-send', text: 'Send a text message', group: 'Premium', groupIcon: 'mail', disabled: true },
        { id: 'email-send', text: 'Send an email', group: 'Email', groupIcon: 'mail' },
      ];

      it('keeps a group with nothing to choose marked once it is drilled into', async () => {
        const { page, component, root } = await openList(actions, 'mode="select-only" trigger="button" group-display="drill-in"');
        const group = (label: string) => component.optionEls.map((o: HTMLOptionElement) => o.parentElement).find((g: HTMLElement | null) => (g as HTMLOptGroupElement | null)?.label === label);
        component.openGroup = group('Premium');
        await page.waitForChanges();

        const back = root.querySelector('.pds-combobox__group-back')!;
        expect(back.getAttribute('aria-disabled')).toBe('true');
        expect(back.classList.contains('pds-combobox__group-back--disabled')).toBe(true);

        component.openGroup = group('Contact');
        await page.waitForChanges();
        expect(root.querySelector('.pds-combobox__group-back')!.hasAttribute('aria-disabled')).toBe(false);
      });

      it('marks a group with nothing to choose, which the keys still reach and open', async () => {
        const { page, component, root } = await openList(actions, 'mode="select-only" trigger="button" group-display="flyout"');
        const rows = Array.from(root.querySelectorAll('.pds-combobox__group-row'));
        expect(rows.map(row => row.getAttribute('aria-disabled'))).toEqual([null, 'true', null]);

        expect(component.highlightedGroup?.label).toBe('Contact');
        key(component, 'ArrowDown');
        await page.waitForChanges();
        expect(component.highlightedGroup?.label).toBe('Premium');

        key(component, 'ArrowRight');
        await page.waitForChanges();
        expect(component.openGroup?.label).toBe('Premium');
        expect(component.highlightedIndex).toBe(3);
        key(component, 'Enter');
        expect(component.value).toBeFalsy();
        expect(component.isOpen).toBe(true);
      });

      it('opens on the first group with something to choose when the value is a disabled option', async () => {
        const page = await newSpecPage({
          components: [PdsCombobox],
          html: `<pds-combobox component-id="locked" mode="select-only" trigger="button" group-display="flyout" value="sms-send"></pds-combobox>`,
        });
        const component = page.rootInstance;
        (page.root as HTMLPdsComboboxElement).options = actions;
        await page.waitForChanges();
        component.isOpen = true;
        component.filterOptions();
        component.setInitialHighlightedIndex();
        await page.waitForChanges();

        expect(component.selectedOption?.value).toBe('sms-send');
        expect(component.openGroup).toBeNull();
        expect(component.highlightedGroup?.label).toBe('Contact');
      });

      it('opens on the first group with something to choose', async () => {
        const { component } = await openList(
          [{ id: 'sms-send', text: 'Send a text message', group: 'Premium', disabled: true }, ...actions.slice(4)],
          'mode="select-only" trigger="button" group-display="flyout"',
        );
        expect(component.highlightedGroup?.label).toBe('Email');
      });

      it('opens a disabled group on hover and highlights its row', async () => {
        const { page, component, root } = await openList(actions, 'mode="select-only" trigger="button" group-display="flyout"');
        const premium = root.querySelectorAll('.pds-combobox__group-row')[1];

        premium.dispatchEvent(new Event('mouseenter'));
        premium.querySelector('.pds-combobox__group-row-trigger')!.dispatchEvent(new Event('mouseenter'));
        await page.waitForChanges();

        expect(component.openGroup?.label).toBe('Premium');
        expect(component.highlightedGroup?.label).toBe('Premium');
        expect(root.querySelector('.pds-combobox__flyout [role="treeitem"]')?.getAttribute('aria-disabled')).toBe('true');
      });

      it('drills into a disabled group from the keyboard', async () => {
        const { page, component } = await openList(actions, 'mode="select-only" trigger="button" group-display="drill-in"');
        // Opened from the keyboard, so the first row already shows.
        component.keyboardNavigating = true;
        key(component, 'ArrowDown');
        key(component, 'ArrowRight');
        await page.waitForChanges();

        expect(component.openGroup?.label).toBe('Premium');
        expect(component.highlightedIndex).toBe(3);
      });
    });
  });

  describe('panel-search', () => {
    const actions = [
      { id: 'tag-add', text: 'Add a tag', group: 'Tag' },
      { id: 'tag-remove', text: 'Remove a tag', group: 'Tag' },
      { id: 'email-send', text: 'Send an email', group: 'Email' },
    ];

    const openWithSearch = async (attrs: string) => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="searchy" label="Action" ${attrs}></pds-combobox>`,
      });
      const component = page.rootInstance;
      (page.root as HTMLPdsComboboxElement).options = actions;
      await page.waitForChanges();
      component.isOpen = true;
      component.filterOptions();
      await page.waitForChanges();
      return { page, component, root: page.root!.shadowRoot! };
    };

    const search = (root: ShadowRoot) => root.querySelector('.pds-combobox__panel-search-input') as HTMLInputElement;
    const visibleValues = (component: { filteredItems: HTMLElement[] }) =>
      component.filteredItems.filter(i => i.tagName === 'OPTION').map(o => (o as HTMLOptionElement).value);

    it('puts a labelled search field above the options for the button trigger', async () => {
      const { root } = await openWithSearch(
        'trigger="button" panel-search search-placeholder="Search actions" search-options-label="Search actions"',
      );

      const panel = root.querySelector('.pds-combobox__listbox--with-search')!;
      expect(panel.querySelector('.pds-combobox__panel-search-input')?.getAttribute('placeholder')).toBe('Search actions');
      expect(search(root).getAttribute('aria-label')).toBe('Search actions');
      expect(search(root).getAttribute('aria-controls')).toBe('searchy-listbox');
      expect(panel.querySelector('ul[role="listbox"]')?.id).toBe('searchy-listbox');
    });

    it('ignores panel-search on the input trigger, which already searches', async () => {
      const { root } = await openWithSearch('panel-search');

      expect(search(root)).toBeNull();
      expect(root.querySelector('ul.pds-combobox__listbox[role="listbox"]')).not.toBeNull();
    });

    it('leaves the dropdown markup unchanged without panel-search', async () => {
      const { root } = await openWithSearch('trigger="button" mode="select-only"');

      expect(root.querySelector('.pds-combobox__listbox--with-search')).toBeNull();
      expect(root.querySelector('ul.pds-combobox__listbox[role="listbox"]')).not.toBeNull();
    });

    it('filters as you type, matching group labels in a grouped display', async () => {
      const { page, component, root } = await openWithSearch('trigger="button" panel-search group-display="flyout"');

      search(root).value = 'email';
      search(root).dispatchEvent(new Event('input'));
      await page.waitForChanges();
      expect(visibleValues(component)).toEqual(['email-send']);

      search(root).value = 'tag';
      search(root).dispatchEvent(new Event('input'));
      await page.waitForChanges();
      expect(visibleValues(component)).toEqual(['tag-add', 'tag-remove']);
      // Results are listed, not the group rows.
      expect(root.querySelector('.pds-combobox__group-row')).toBeNull();
    });

    it('filters a select-only button trigger too', async () => {
      const { page, component, root } = await openWithSearch('trigger="button" mode="select-only" panel-search');

      search(root).value = 'remove';
      search(root).dispatchEvent(new Event('input'));
      await page.waitForChanges();

      expect(visibleValues(component)).toEqual(['tag-remove']);
    });

    it('types a space instead of selecting, and selects on Enter', async () => {
      const { page, component, root } = await openWithSearch('trigger="button" mode="select-only" panel-search');

      component.highlightedIndex = 1;
      search(root).dispatchEvent(new KeyboardEvent('keydown', { key: ' ' }));
      await page.waitForChanges();
      expect(component.value).toBe('');

      search(root).dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
      await page.waitForChanges();
      expect(component.value).toBe('tag-remove');
    });

    it('leaves Home and End to move the caret in the search field', async () => {
      const { page, component, root } = await openWithSearch('trigger="button" mode="select-only" panel-search');

      component.highlightedIndex = 1;
      for (const key of ['Home', 'End']) {
        const event = new KeyboardEvent('keydown', { key, cancelable: true });
        search(root).dispatchEvent(event);
        expect(event.defaultPrevented).toBe(false);
      }
      await page.waitForChanges();
      expect(component.highlightedIndex).toBe(1);
    });

    it('keeps options out of the tab order, since focus stays in the search field', async () => {
      const { page, component, root } = await openWithSearch('trigger="button" mode="select-only" panel-search');

      component.highlightedIndex = 0;
      await page.waitForChanges();

      expect(Array.from(root.querySelectorAll('[role="option"]')).map(o => o.getAttribute('tabindex'))).toEqual(['-1', '-1', '-1']);
    });

    it('refetches an empty query on reopen, rather than showing the last search\'s results', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="remote-reopen" trigger="button" mode="select-only" panel-search async-url="/api/actions"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const fetch = jest.spyOn(component, 'debouncedFetchAsyncOptions').mockImplementation(() => undefined);
      component.internalOptions = [{ id: 'a', text: 'Add a tag' }];
      component.lastFetchedQuery = 'tag';

      (page.root!.shadowRoot!.querySelector('.pds-combobox__button-trigger') as HTMLElement).click();
      await page.waitForChanges();

      expect(fetch).toHaveBeenCalledWith('', 1);
    });

    it('starts refetching the empty query when it closes after a search', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="remote-close" trigger="button" mode="select-only" panel-search async-url="/api/actions"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const fetch = jest.spyOn(component, 'debouncedFetchAsyncOptions').mockImplementation(() => undefined);
      component.internalOptions = [{ id: 'a', text: 'Add a tag' }];
      component.isOpen = true;
      await page.waitForChanges();
      component.lastFetchedQuery = 'tag';

      component.isOpen = false;
      await page.waitForChanges();

      expect(fetch).toHaveBeenCalledWith('', 1);
    });

    it('keeps the last loaded query when a refetch fails, so the next reopen tries again', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="remote-fail" trigger="button" mode="select-only" panel-search async-url="/api/actions"></pds-combobox>`,
      });
      const component = page.rootInstance;
      component.internalOptions = [{ id: 'a', text: 'Add a tag' }];
      component.lastFetchedQuery = 'tag';
      const originalFetch = global.fetch;
      global.fetch = jest.fn().mockRejectedValue(new Error('offline'));
      const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
      try {
        await component.fetchOptions('', 1);
      } finally {
        global.fetch = originalFetch;
        error.mockRestore();
      }

      expect(component.lastFetchedQuery).toBe('tag');
    });

    it('places the dropdown again as the panel search filters the list', async () => {
      const { component, root } = await openWithSearch('trigger="button" mode="select-only" panel-search');
      const place = jest.spyOn(component, 'openDropdownPositioning').mockImplementation(() => undefined);

      jest.useFakeTimers();
      try {
        search(root).value = 'tag';
        search(root).dispatchEvent(new Event('input'));
        jest.advanceTimersByTime(0);
      } finally {
        jest.useRealTimers();
      }

      expect(place).toHaveBeenCalled();
    });

    it('refetches an empty query on a keyboard reopen too', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="remote-reopen" trigger="button" mode="select-only" panel-search async-url="/api/actions"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const fetch = jest.spyOn(component, 'debouncedFetchAsyncOptions').mockImplementation(() => undefined);
      component.internalOptions = [{ id: 'a', text: 'Add a tag' }];
      component.lastFetchedQuery = 'tag';

      const trigger = page.root!.shadowRoot!.querySelector('.pds-combobox__button-trigger') as HTMLElement;
      trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      await page.waitForChanges();

      expect(component.isOpen).toBe(true);
      expect(fetch).toHaveBeenCalledWith('', 1);
    });

    it('emits an empty search when closing clears what was typed in the panel', async () => {
      const { page, component, root } = await openWithSearch('trigger="button" mode="select-only" panel-search debounce="0"');
      const searched = jest.fn();
      page.root!.addEventListener('pdsComboboxSearch', searched);

      jest.useFakeTimers();
      try {
        search(root).value = 'tag';
        search(root).dispatchEvent(new Event('input'));
        component.isOpen = false;
        jest.advanceTimersByTime(0);
      } finally {
        jest.useRealTimers();
      }

      expect(searched.mock.calls[searched.mock.calls.length - 1]?.[0].detail.query).toBe('');
      expect(component.panelQuery).toBe('');
    });

    it('keeps focus in the search field when the panel\'s padding is pressed', async () => {
      const { root } = await openWithSearch('trigger="button" mode="select-only" panel-search');
      const panel = root.querySelector('.pds-combobox__listbox--with-search')!;

      const onPanel = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      panel.dispatchEvent(onPanel);
      const onField = new MouseEvent('mousedown', { bubbles: true, cancelable: true });
      search(root).dispatchEvent(onField);

      expect(onPanel.defaultPrevented).toBe(true);
      expect(onField.defaultPrevented).toBe(false);
    });

    it('fetches from async-url as you type in the panel, and loads more for that query', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="remote" trigger="button" mode="select-only" panel-search async-url="/api/actions"></pds-combobox>`,
      });
      const component = page.rootInstance;
      const fetchSpy = jest.spyOn(component, 'debouncedFetchAsyncOptions').mockImplementation(() => undefined);
      component.isOpen = true;
      await page.waitForChanges();

      const input = page.root!.shadowRoot!.querySelector('.pds-combobox__panel-search-input') as HTMLInputElement;
      input.value = 'tag';
      input.dispatchEvent(new Event('input'));
      expect(fetchSpy).toHaveBeenCalledWith('tag', 1);

      // As the stubbed first page would have: more pages are for the query its options came from.
      component.lastFetchedQuery = 'tag';
      component.hasMore = true;
      component.currentPage = 1;
      component.handleScroll({ target: { scrollHeight: 100, scrollTop: 90, clientHeight: 10 } } as unknown as Event);
      expect(fetchSpy).toHaveBeenLastCalledWith('tag', 2);
    });

    it('stays open when focus moves to the trigger inside the shadow root', async () => {
      const { component, root } = await openWithSearch('trigger="button" mode="select-only" panel-search');

      const trigger = root.querySelector('[part="button-trigger"]') as HTMLElement;
      component.onComboboxFocusOut({ relatedTarget: trigger } as unknown as FocusEvent);

      expect(component.isOpen).toBe(true);
    });

    it('puts aria-activedescendant on the search field, not the trigger', async () => {
      const { page, component, root } = await openWithSearch('trigger="button" mode="select-only" panel-search');

      component.highlightedIndex = 2;
      await page.waitForChanges();

      expect(search(root).getAttribute('aria-activedescendant')).toBe('searchy-option-2');
      expect(root.querySelector('[part="button-trigger"]')!.hasAttribute('aria-activedescendant')).toBe(false);
    });

    it('clears the search when the dropdown closes', async () => {
      const { page, component, root } = await openWithSearch('trigger="button" mode="select-only" panel-search');

      search(root).value = 'remove';
      search(root).dispatchEvent(new Event('input'));
      await page.waitForChanges();
      component.isOpen = false;
      await page.waitForChanges();

      expect(component.panelQuery).toBe('');
    });

    it('comes back closed once opened in the same task it was removed in, and focuses the search field when opened again', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="searchy" label="Action" trigger="button" mode="select-only" panel-search></pds-combobox>`,
      });
      const host = page.root as HTMLPdsComboboxElement;
      host.options = actions;
      await page.waitForChanges();
      const component = page.rootInstance;
      const trigger = host.shadowRoot!.querySelector<HTMLElement>('.pds-combobox__button-trigger')!;

      trigger.click();
      host.remove();
      await page.waitForChanges();
      page.body.appendChild(host);
      host.label = 'Next action';
      await page.waitForChanges();
      const readdedPanel = search(host.shadowRoot!) !== null;
      const focusPanel = jest.spyOn(component, 'focusPanel');
      trigger.click();
      await page.waitForChanges();

      expect({ readdedPanel, focused: focusPanel.mock.calls.map(([el]) => el) }).toEqual({ readdedPanel: false, focused: [search(host.shadowRoot!)] });
    });
  });

  describe('dropdownMount body', () => {
    it('renders the listbox in document.body when open', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="portal-combobox" dropdown-mount="body" label="Pick">
          <option value="a">A</option>
          <option value="b">B</option>
        </pds-combobox>`,
      });

      const input = page.root?.shadowRoot?.querySelector('input') as HTMLInputElement;
      expect(input?.getAttribute('aria-controls')).toBe('portal-combobox-listbox');
      expect(document.querySelector('.pds-combobox-dropdown-portal')).toBeNull();

      input?.click();
      await page.waitForChanges();

      const portal = document.querySelector('.pds-combobox-dropdown-portal');
      expect(portal).not.toBeNull();
      const listbox = portal?.shadowRoot?.querySelector('ul[role="listbox"]');
      expect(listbox?.id).toBe('portal-combobox-listbox');
      expect(page.root?.shadowRoot?.querySelector('ul[role="listbox"]')).toBeNull();
    });

    it('appends the portal inside an open dialog ancestor when present', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<dialog open>
          <pds-combobox component-id="portal-in-dialog" dropdown-mount="body" label="Pick">
            <option value="a">A</option>
          </pds-combobox>
        </dialog>`,
      });

      const dialog = page.doc.querySelector('dialog');
      const input = page.root?.shadowRoot?.querySelector('input') as HTMLInputElement;
      input?.click();
      await page.waitForChanges();

      const portal = dialog?.querySelector('.pds-combobox-dropdown-portal');
      expect(portal).not.toBeNull();
      expect(portal?.parentElement === dialog).toBe(true);
    });

    it('appends the portal inside pds-modal native dialog (nested slots / shadow)', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox, PdsModal],
        html: `<pds-modal component-id="cb-portal-modal" open="false">
          <pds-combobox component-id="cb-in-pine-modal" dropdown-mount="body" label="Pick">
            <option value="a">A</option>
          </pds-combobox>
        </pds-modal>`,
      });

      const modal = page.doc.querySelector('pds-modal');
      const dialog = modal?.querySelector('dialog');
      expect(dialog).not.toBeNull();

      const combobox = page.doc.querySelector('pds-combobox');
      const input = combobox?.shadowRoot?.querySelector('input') as HTMLInputElement;
      input?.click();
      await page.waitForChanges();

      const portal = dialog?.querySelector('.pds-combobox-dropdown-portal');
      expect(portal).not.toBeNull();
      expect(portal?.parentElement === dialog).toBe(true);
    });

    it('does not leave duplicate listboxes in the portal on rapid reopen', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="portal-rapid" dropdown-mount="body" label="Pick">
          <option value="a">A</option>
        </pds-combobox>`,
      });

      const input = page.root?.shadowRoot?.querySelector('input') as HTMLInputElement;
      const component = page.rootInstance as PdsCombobox;

      input?.click();
      await page.waitForChanges();

      component.isOpen = false;
      await page.waitForChanges();
      component.isOpen = true;
      await page.waitForChanges();

      const portal = document.querySelector('.pds-combobox-dropdown-portal');
      const listboxes = portal?.shadowRoot?.querySelectorAll('ul[role="listbox"]');
      expect(listboxes?.length).toBe(1);
    });

    it('carries a theme set on an ancestor over to the portal', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<div data-theme="dark"><pds-combobox component-id="portal-theme" dropdown-mount="body" label="Pick">
          <option value="a">A</option>
        </pds-combobox></div>`,
      });
      const combobox = page.body.querySelector('pds-combobox');
      (combobox?.shadowRoot?.querySelector('input') as HTMLInputElement).click();
      await page.waitForChanges();

      const portal = document.querySelector('.pds-combobox-dropdown-portal');
      expect(portal?.getAttribute('data-theme')).toBe('dark');
      expect(portal?.shadowRoot?.querySelector('ul[role="listbox"]')).not.toBeNull();
    });

    // The mock DOM doesn't compute direction or inherited custom properties; e2e covers those.
    it('carries the language over to the portal', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<div lang="ar">
          <pds-combobox component-id="portal-context" dropdown-mount="body" label="Pick">
            <option value="a">A</option>
          </pds-combobox>
        </div>`,
      });
      const combobox = page.body.querySelector('pds-combobox');
      (combobox?.shadowRoot?.querySelector('input') as HTMLInputElement).click();
      await page.waitForChanges();

      const portal = document.querySelector('.pds-combobox-dropdown-portal') as HTMLElement;
      expect(portal.lang).toBe('ar');
    });

    it('removes the portal container when the dropdown closes', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="portal-combobox-2" dropdown-mount="body" label="Pick">
          <option value="a">A</option>
        </pds-combobox>`,
      });

      const input = page.root?.shadowRoot?.querySelector('input') as HTMLInputElement;
      input?.click();
      await page.waitForChanges();
      expect(document.querySelector('.pds-combobox-dropdown-portal')).not.toBeNull();

      input?.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
      await page.waitForChanges();
      await new Promise(resolve => setTimeout(resolve, 0));

      expect(document.querySelector('.pds-combobox-dropdown-portal')).toBeNull();
    });

    it('renders the listbox in document.body for button trigger', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="portal-button" dropdown-mount="body" trigger="button" label="Pick">
          <option value="a">A</option>
        </pds-combobox>`,
      });

      const trigger = page.root?.shadowRoot?.querySelector('.pds-combobox__button-trigger') as HTMLElement;
      trigger?.click();
      await page.waitForChanges();

      expect(document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('ul[role="listbox"]')).not.toBeNull();
    });

    it('starts body portal autoUpdate once per open', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="portal-autoupdate" dropdown-mount="body" label="Pick">
          <option value="a">A</option>
          <option value="b">B</option>
        </pds-combobox>`,
      });

      const component = page.rootInstance as PdsCombobox;
      const input = page.root?.shadowRoot?.querySelector('input') as HTMLInputElement;
      input?.click();
      await page.waitForChanges();

      expect((component as any).bodyPortalAutoUpdateActive).toBe(true);

      component.displayText = 'a';
      await page.waitForChanges();

      expect((component as any).bodyPortalAutoUpdateActive).toBe(true);
    });

    it('does not re-mount the listbox on re-render while open', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="portal-stable" dropdown-mount="body" label="Pick">
          <option value="a">A</option>
          <option value="b">B</option>
        </pds-combobox>`,
      });

      const component = page.rootInstance as PdsCombobox;
      const input = page.root?.shadowRoot?.querySelector('input') as HTMLInputElement;
      input?.click();
      await page.waitForChanges();

      const listbox = document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('ul[role="listbox"]');
      component.displayText = 'a';
      await page.waitForChanges();

      expect(document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('ul[role="listbox"]') === listbox).toBe(true);
    });

    it('removes the portal when the component disconnects while open', async () => {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="portal-unmount" dropdown-mount="body" label="Pick">
          <option value="a">A</option>
        </pds-combobox>`,
      });

      const input = page.root?.shadowRoot?.querySelector('input') as HTMLInputElement;
      input?.click();
      await page.waitForChanges();
      expect(document.querySelector('.pds-combobox-dropdown-portal')).not.toBeNull();

      page.root?.parentNode?.removeChild(page.root);
      await page.waitForChanges();

      expect(document.querySelector('.pds-combobox-dropdown-portal')).toBeNull();
    });

    it('leaves no list or positioning behind when a render queued before removal runs afterwards', async () => {
      trackPositioning();
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="portal-removed" dropdown-mount="body" label="Pick">
          <option value="a">A</option>
          <option value="b">B</option>
        </pds-combobox>`,
      });
      const input = page.root!.shadowRoot!.querySelector('input')!;
      input.click();
      await page.waitForChanges();
      expect(positioning.size).toBe(1);

      input.value = 'a';
      input.dispatchEvent(new Event('input'));
      page.root!.remove();
      await page.waitForChanges();

      expect({ portals: document.querySelectorAll('.pds-combobox-dropdown-portal').length, positioning: positioning.size }).toEqual({ portals: 0, positioning: 0 });
    });
  });
});

describe('pds-combobox removed while open', () => {
  const openFruit = async (mount: string) => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="fruit" label="Fruit" dropdown-mount="${mount}"><option value="apple">Apple</option><option value="pear">Pear</option></pds-combobox>`,
    });
    const host = page.root as HTMLPdsComboboxElement;
    const input = host.shadowRoot!.querySelector('input')!;
    input.click();
    await page.waitForChanges();
    const state = () => ({
      expanded: input.getAttribute('aria-expanded'),
      list: !!(host.shadowRoot!.querySelector('[role="listbox"]') ?? document.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot?.querySelector('[role="listbox"]')),
    });
    return { page, host, input, component: page.rootInstance, state };
  };
  const open = { expanded: 'true', list: true };

  it.each(['host', 'body'])('comes back closed once removed and added back, and opens again on a click (%s mount)', async mount => {
    const { page, host, input, state } = await openFruit(mount);
    expect(state()).toEqual(open);

    host.remove();
    await page.waitForChanges();
    page.body.appendChild(host);
    await page.waitForChanges();
    const readded = state();
    input.click();
    await page.waitForChanges();

    expect({ readded, reopened: state() }).toEqual({ readded: { expanded: 'false', list: false }, reopened: open });
  });

  it('shows the selected option again, not an uncommitted typed filter, once removed and added back', async () => {
    const { page, host, input, component } = await openFruit('host');
    const pear = host.querySelector('option[value="pear"]') as HTMLOptionElement;
    component.setSelectedOption(pear);
    component.value = 'pear';
    component.displayText = 'pe';
    await page.waitForChanges();

    host.remove();
    await page.waitForChanges();
    page.body.appendChild(host);
    await page.waitForChanges();

    expect(input.value).toBe('Pear');
  });

  // Browsers run disconnectedCallback after a one-operation move, with the element already back in the page; the
  // spec DOM runs it mid-move, before the element is back, so the move holds them and calls them in the browser's order.
  const move = (component: { el: HTMLElement; disconnectedCallback(): void; connectedCallback(): void }, to?: Element) => {
    if (to) {
      const held = [jest.spyOn(component, 'disconnectedCallback').mockImplementation(() => undefined), jest.spyOn(component, 'connectedCallback').mockImplementation(() => undefined)];
      to.appendChild(component.el);
      held.forEach(spy => spy.mockRestore());
    }
    component.disconnectedCallback();
    component.connectedCallback();
  };

  it.each(['host', 'body'])('stays open, showing its list, when moved in one operation (%s mount)', async mount => {
    const { page, component, state } = await openFruit(mount);

    move(component);
    await page.waitForChanges();

    expect(state()).toEqual(open);
  });

  it('takes its body-mounted list along into the dialog it moves into', async () => {
    const { page, component, state } = await openFruit('body');
    const dialog = page.doc.createElement('dialog');
    dialog.setAttribute('open', '');
    page.body.appendChild(dialog);

    move(component, dialog);
    await page.waitForChanges();

    expect({ ...state(), listInDialog: !!dialog.querySelector('.pds-combobox-dropdown-portal') }).toEqual({ ...open, listInDialog: true });
  });

  it('keeps one list and one positioning loop, restarted, when a body-mounted combobox moves twice in one task', async () => {
    trackPositioning();
    const { page, component } = await openFruit('body');
    const started = floatingUI.autoUpdate.mock.calls.length;

    move(component);
    move(component);
    await page.waitForChanges();

    const portals = Array.from(document.querySelectorAll('.pds-combobox-dropdown-portal'));
    expect({
      portals: portals.length,
      lists: portals.filter(portal => portal.shadowRoot?.querySelector('[role="listbox"]')).length,
      positioning: positioning.size,
      restarts: floatingUI.autoUpdate.mock.calls.length - started,
    }).toEqual({ portals: 1, lists: 1, positioning: 1, restarts: 2 });
  });

  it('renders nothing again when a closed combobox moves', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="fruit" label="Fruit" dropdown-mount="body"><option value="apple">Apple</option></pds-combobox>`,
    });
    const component = page.rootInstance;
    const rendered = jest.spyOn(component, 'componentDidRender');

    move(component);
    await page.waitForChanges();

    expect(rendered).not.toHaveBeenCalled();
  });

  it('keeps a search in flight when moved, and stops it when removed', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="remote" label="Person" async-url="/api/people"></pds-combobox>`,
    });
    const component = page.rootInstance;
    const fetchMock = hangingFetch();
    void component.fetchOptions('ada', 1);
    const signal = (fetchMock.mock.calls[0] as unknown as [string, RequestInit])[1].signal!;

    move(component);
    const aborted = { moved: signal.aborted };
    page.root!.remove();

    expect({ ...aborted, removed: signal.aborted }).toEqual({ moved: false, removed: true });
  });

  it('starts no refetch and sends no cleared search when a panel search that loaded results is removed while open', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="remote" label="Action" trigger="button" mode="select-only" panel-search async-url="/api/actions"></pds-combobox>`,
    });
    const component = page.rootInstance;
    component.internalOptions = [{ id: 'a', text: 'Add a tag' }];
    component.isOpen = true;
    await page.waitForChanges();
    component.lastFetchedQuery = 'tag';
    component.panelQuery = 'tag';
    const search = jest.fn();
    page.root!.addEventListener('pdsComboboxSearch', search);
    const fetchMock = hangingFetch();

    jest.useFakeTimers();
    try {
      page.root!.remove();
      jest.runOnlyPendingTimers();
    } finally {
      jest.useRealTimers();
    }

    expect({ open: component.isOpen, fetches: fetchMock.mock.calls.length, searches: search.mock.calls.length }).toEqual({ open: false, fetches: 0, searches: 0 });
  });
});

describe('pds-combobox validation messages', () => {
  const render = async (attrs: string) => {
    const { root } = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="cb" ${attrs}></pds-combobox>`,
    });

    const shadow = root.shadowRoot;
    const trigger = shadow.querySelector('[role="combobox"]');

    return {
      shadow,
      trigger,
      describedBy: trigger.getAttribute('aria-describedby'),
      ariaInvalid: trigger.getAttribute('aria-invalid'),
      describedText: (id: string) => shadow.querySelector(`#${id}`)?.textContent,
    };
  };

  it('renders the error message with an id the trigger can reference', async () => {
    const { shadow, describedBy, ariaInvalid, describedText } = await render(
      'invalid error-message="Please choose one"'
    );

    expect(shadow.querySelector('.pds-combobox__error')).toBeTruthy();
    expect(describedBy).toBe('cb__error-message');
    expect(ariaInvalid).toBe('true');
    expect(describedText(describedBy)).toContain('Please choose one');
  });

  it('treats an error message on its own as an invalid state', async () => {
    const { describedBy, ariaInvalid } = await render('error-message="Please choose one"');

    expect(describedBy).toBe('cb__error-message');
    expect(ariaInvalid).toBe('true');
  });

  it('renders the helper message and describes it when valid', async () => {
    const { shadow, describedBy, ariaInvalid, describedText } = await render(
      'helper-message="Start typing to filter"'
    );

    expect(shadow.querySelector('.pds-combobox__helper')).toBeTruthy();
    expect(describedBy).toBe('cb__helper-message');
    expect(ariaInvalid).toBeNull();
    expect(describedText(describedBy)).toContain('Start typing to filter');
  });

  it('hides the helper message while an error message is shown', async () => {
    const { shadow, describedBy } = await render(
      'invalid helper-message="Start typing" error-message="Required"'
    );

    expect(shadow.querySelector('.pds-combobox__helper')).toBeNull();
    expect(shadow.querySelector('.pds-combobox__error')).toBeTruthy();
    expect(describedBy).toBe('cb__error-message');
  });

  it('describes nothing and is not invalid without messages', async () => {
    const { shadow, describedBy, ariaInvalid } = await render('label="Country"');

    expect(shadow.querySelector('.pds-combobox__helper')).toBeNull();
    expect(shadow.querySelector('.pds-combobox__error')).toBeNull();
    expect(describedBy).toBeNull();
    expect(ariaInvalid).toBeNull();
  });

  it('applies the invalid modifier to the input trigger', async () => {
    const { trigger } = await render('invalid error-message="Required"');

    expect(trigger.classList.contains('pds-combobox__input--invalid')).toBe(true);
  });

  it('does not apply the invalid modifier when valid', async () => {
    const { trigger } = await render('helper-message="Pick one"');

    expect(trigger.classList.contains('pds-combobox__input--invalid')).toBe(false);
  });

  it.each(['input', 'button', 'chip'])('wires the error association on the %s trigger', async (trigger) => {
    const { describedBy, ariaInvalid, describedText } = await render(
      `trigger="${trigger}" invalid error-message="Required"`
    );

    expect(describedBy).toBe('cb__error-message');
    expect(ariaInvalid).toBe('true');
    expect(describedText(describedBy)).toContain('Required');
  });
});

describe('pds-combobox required', () => {
  const DEFAULT_MESSAGE = 'Please select an option.';

  const setUp = async (attributes = 'required') => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="animal" name="animal" label="Animal" ${attributes}></pds-combobox>`,
    });
    page.root.options = [
      { id: 'cat', text: 'Cat' },
      { id: 'dog', text: 'Dog' },
    ];
    await page.waitForChanges();
    const setValidity = jest.fn();
    page.rootInstance.internals = { setFormValue: jest.fn(), setValidity };
    const trigger = page.root.shadowRoot.querySelector('input');
    return { page, component: page.rootInstance, setValidity, trigger };
  };

  const lastCall = (mock: jest.Mock) => mock.mock.calls[mock.mock.calls.length - 1];

  const act = (page: { waitForChanges: () => Promise<void> }, change: () => unknown) =>
    withFormAssociationEnabled(async () => {
      await change();
      await page.waitForChanges();
    });

  it.each([
    ['input', '', 'input'],
    ['button', 'trigger="button" mode="select-only"', '.pds-combobox__button-trigger'],
    ['chip', 'trigger="chip" mode="select-only"', '.pds-combobox__chip-trigger'],
  ])('reports valueMissing with the default message, anchored to the %s trigger', async (_, attributes, selector) => {
    const { page, component, setValidity } = await setUp(`required ${attributes}`);
    const trigger = page.root.shadowRoot.querySelector(selector);
    expect(trigger).not.toBeNull();

    await act(page, () => component.clear());

    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, DEFAULT_MESSAGE, trigger]);
  });

  it('reports the required-message text', async () => {
    const { page, component, setValidity, trigger } = await setUp('required required-message="Choisissez une option."');

    await act(page, () => component.clear());

    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, 'Choisissez une option.', trigger]);
  });

  it('falls back to the default for an empty required-message attribute', async () => {
    const { page, component, setValidity, trigger } = await setUp('required required-message=""');

    await act(page, () => component.clear());

    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, DEFAULT_MESSAGE, trigger]);
  });

  it.each([
    ['an empty string', ''],
    ['a whitespace-only string', '   '],
    ['null', null],
    ['undefined', undefined],
  ])('falls back to the default for %s', async (_, value) => {
    const { page, setValidity, trigger } = await setUp('required required-message="Choose one."');

    await act(page, () => {
      (page.root as any).requiredMessage = value;
    });

    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, DEFAULT_MESSAGE, trigger]);
  });

  it('reports the new message when required-message changes', async () => {
    const { page, setValidity, trigger } = await setUp();

    await act(page, () => page.root.setAttribute('required-message', 'Choisissez une option.'));

    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, 'Choisissez une option.', trigger]);
  });

  it('updates validity when required is turned off and back on', async () => {
    const { page, setValidity, trigger } = await setUp();

    await act(page, () => {
      page.root.required = false;
    });
    expect(lastCall(setValidity)).toEqual([{}]);

    await act(page, () => {
      page.root.required = true;
    });
    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, DEFAULT_MESSAGE, trigger]);
  });

  it('is valid once an option is picked, and missing again after clear()', async () => {
    const { page, component, setValidity, trigger } = await setUp();

    await act(page, () => component.handleOptionClick(component.optionEls[1]));
    expect(lastCall(setValidity)).toEqual([{}]);

    await act(page, () => component.clear());
    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, DEFAULT_MESSAGE, trigger]);
  });

  it('is valid with a value set from script, and missing again when it is emptied', async () => {
    const { page, setValidity, trigger } = await setUp();

    await act(page, () => {
      page.root.value = 'dog';
    });
    expect(lastCall(setValidity)).toEqual([{}]);

    await act(page, () => {
      page.root.value = '';
    });
    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, DEFAULT_MESSAGE, trigger]);
  });

  it('is valid while disabled, and missing again once enabled', async () => {
    const { page, setValidity, trigger } = await setUp();

    await act(page, () => {
      page.root.disabled = true;
    });
    expect(lastCall(setValidity)).toEqual([{}]);

    await act(page, () => {
      page.root.disabled = false;
    });
    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, DEFAULT_MESSAGE, trigger]);
  });

  it('is valid while a disabled fieldset disables it, and missing again once enabled', async () => {
    const { page, component, setValidity, trigger } = await setUp();
    const fieldset = page.doc.createElement('fieldset');
    page.root.parentNode.insertBefore(fieldset, page.root);
    fieldset.appendChild(page.root);
    fieldset.setAttribute('disabled', '');

    await act(page, () => component.formDisabledCallback(true));
    expect(lastCall(setValidity)).toEqual([{}]);

    fieldset.removeAttribute('disabled');
    await act(page, () => component.formDisabledCallback(false));
    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, DEFAULT_MESSAGE, trigger]);
  });

  it('is missing after a form reset, even with a value before it', async () => {
    const { page, component, setValidity, trigger } = await setUp('required value="dog"');

    await act(page, () => component.formResetCallback());

    expect(lastCall(setValidity)).toEqual([{ valueMissing: true }, DEFAULT_MESSAGE, trigger]);
  });

  it('reports valid on every update without required', async () => {
    const { page, component, setValidity } = await setUp('');

    await act(page, () => component.clear());
    await act(page, () => {
      page.root.disabled = true;
    });

    expect(setValidity.mock.calls.length).toBeGreaterThan(0);
    expect(setValidity.mock.calls.map(call => call.slice(0, 2))).toEqual(setValidity.mock.calls.map(() => [{}]));
  });

  it.each([
    ['input', 'true', ''],
    ['button', 'true', 'trigger="button" mode="select-only"'],
    ['chip', 'true', 'trigger="chip" mode="select-only"'],
    ['button with panel-search', null, 'trigger="button" mode="select-only" panel-search'],
    ['chip with panel-search', null, 'trigger="chip" mode="select-only" panel-search'],
  ])('with required, renders the %s trigger the same apart from aria-required=%p', async (_, ariaRequired, attributes) => {
    const render = async (extra: string) => {
      const { root } = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="animal" label="Animal" ${attributes} ${extra}><option value="cat">Cat</option></pds-combobox>`,
      });
      return root.shadowRoot;
    };
    const required = await render('required');
    const trigger = required.querySelector('#animal');

    expect(trigger.getAttribute('aria-required')).toBe(ariaRequired);
    trigger.removeAttribute('aria-required');
    expect(required.innerHTML).toBe((await render('')).innerHTML);
  });

  it('removes aria-required when required is turned off', async () => {
    const { page } = await setUp();
    const trigger = page.root.shadowRoot.querySelector('input');
    expect(trigger.getAttribute('aria-required')).toBe('true');

    page.root.required = false;
    await page.waitForChanges();

    expect(trigger.hasAttribute('aria-required')).toBe(false);
  });
});

describe('pds-combobox truncate', () => {
  const LONG = 'Assessment for the quarterly onboarding cohort';

  // The spec environment doesn't populate slot assignment, so the options come from the prop.
  const render = async (attributes = '') => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="cb" label="Category" mode="select-only" ${attributes}></pds-combobox>`,
    });
    const root = page.root as HTMLPdsComboboxElement;
    root.options = [
      { id: 'long', text: LONG },
      { id: 'icon', text: `${LONG} with an icon`, icon: 'assessment' },
    ];
    await page.waitForChanges();
    if (root.value === '') root.value = 'long';
    await page.waitForChanges();
    const shadow = page.root!.shadowRoot!;
    const open = async () => {
      page.rootInstance.isOpen = true;
      page.rootInstance.filterOptions();
      await page.waitForChanges();
    };
    return { page, shadow, open };
  };

  it('defaults to false', async () => {
    const { page } = await render();
    expect(page.rootInstance.truncate).toBe(false);
  });

  it('renders the button trigger and the options as before without truncate', async () => {
    const { shadow, open } = await render('trigger="button"');
    await open();

    expect(shadow.querySelector('.pds-combobox__button-trigger')!.classList.contains('pds-combobox__button-trigger--truncate')).toBe(false);
    expect(shadow.querySelector('.pds-combobox__button-trigger-text')).toBeNull();
    expect(shadow.querySelector('.pds-combobox__button-trigger-label')!.textContent).toBe(LONG);
    expect(shadow.querySelector('.pds-combobox__listbox')!.classList.contains('pds-combobox__listbox--truncate')).toBe(false);
    expect(shadow.querySelector('.pds-combobox__option-text')).toBeNull();
  });

  it('puts the button trigger text in a span that clips', async () => {
    const { shadow } = await render('trigger="button" truncate');

    expect(shadow.querySelector('.pds-combobox__button-trigger')!.classList.contains('pds-combobox__button-trigger--truncate')).toBe(true);
    expect(shadow.querySelector('.pds-combobox__button-trigger-label > .pds-combobox__button-trigger-text')!.textContent).toBe(LONG);
  });

  it('puts the button trigger text in a span after the icon', async () => {
    const { shadow } = await render('trigger="button" truncate value="icon"');

    const label = shadow.querySelector('.pds-combobox__button-trigger-label')!;
    expect(label.querySelector('pds-icon')!.getAttribute('name')).toBe('assessment');
    expect(label.querySelector('.pds-combobox__button-trigger-text')!.textContent).toBe(`${LONG} with an icon`);
  });

  it('leaves the chip trigger as it is', async () => {
    const { shadow } = await render('trigger="chip" truncate');

    const label = shadow.querySelector('.pds-combobox__chip-trigger-label')!;
    expect(label.children.length).toBe(0);
    expect(label.textContent).toBe(LONG);
  });

  it('leaves the input trigger alone, and truncates its options', async () => {
    const { shadow, open } = await render('truncate');
    await open();

    expect(shadow.querySelector('.pds-combobox__button-trigger-text')).toBeNull();
    expect(shadow.querySelector('.pds-combobox__listbox')!.classList.contains('pds-combobox__listbox--truncate')).toBe(true);
  });

  it('puts each option label in a span that clips, after its icon too', async () => {
    const { shadow, open } = await render('trigger="button" truncate');
    await open();

    const options = Array.from(shadow.querySelectorAll('[role="option"]'));
    expect(options.map(option => option.querySelector('.pds-combobox__option-text')!.textContent)).toEqual([LONG, `${LONG} with an icon`]);
    expect(options[1].querySelector('.pds-combobox__option-label > .pds-combobox__option-text')).not.toBeNull();
    // The option keeps its name from its text: no aria-label, and no title on the option itself.
    expect(options.every(option => !option.hasAttribute('aria-label') && !option.hasAttribute('title'))).toBe(true);
  });

  const measure = (el: HTMLElement, scrollWidth: number, clientWidth: number) => {
    Object.defineProperty(el, 'scrollWidth', { configurable: true, value: scrollWidth });
    Object.defineProperty(el, 'clientWidth', { configurable: true, value: clientWidth });
  };

  const tooltip = (page) => page.doc.querySelector('.pds-truncation-tooltip');
  // The keyboard's tooltip opens after a delay, once the list has placed and scrolled the option.
  const settle = () => new Promise(resolve => setTimeout(resolve, 200));
  const key = async (page, el: HTMLElement, name: string) => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true }));
    await page.waitForChanges();
    await settle();
  };

  it('shows a cut option label in full in a tooltip on hover, and nothing for one that fits', async () => {
    const { page, shadow, open } = await render('trigger="button" truncate');
    await open();

    const option = shadow.querySelector<HTMLElement>('[role="option"][data-option-index="1"]')!;
    const text = option.querySelector<HTMLElement>('.pds-combobox__option-text')!;

    measure(text, 150, 150);
    option.dispatchEvent(new Event('mouseenter'));
    await page.waitForChanges();
    expect(tooltip(page)).toBeNull();

    option.dispatchEvent(new Event('mouseleave'));
    measure(text, 400, 150);
    option.dispatchEvent(new Event('mouseenter'));
    await page.waitForChanges();
    expect(tooltip(page)?.textContent).toBe(`${LONG} with an icon`);
    // The text never holds a title of its own any more.
    expect(text.hasAttribute('title')).toBe(false);
  });

  it('shows the cut label of the option the keyboard highlights, and moves with the highlight', async () => {
    const { page, shadow } = await render('trigger="button" truncate');
    const trigger = shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger')!;

    await key(page, trigger, 'ArrowDown');
    const texts = Array.from(shadow.querySelectorAll<HTMLElement>('.pds-combobox__option-text'));
    texts.forEach(text => measure(text, 400, 150));
    const highlighted = () => Number(page.rootInstance.highlightedIndex);

    // Measured after opening, so move once more to show the measured option's tooltip.
    await key(page, trigger, 'ArrowDown');
    expect(tooltip(page)?.textContent).toBe(highlighted() === 1 ? `${LONG} with an icon` : LONG);

    await key(page, trigger, 'ArrowUp');
    expect(page.doc.querySelectorAll('.pds-truncation-tooltip').length).toBe(1);
    expect(tooltip(page)?.textContent).toBe(highlighted() === 1 ? `${LONG} with an icon` : LONG);
  });

  it('closes the keyboard\'s tooltip when the pointer takes over or the list closes', async () => {
    const { page, shadow } = await render('trigger="button" truncate');
    const trigger = shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger')!;

    await key(page, trigger, 'ArrowDown');
    shadow.querySelectorAll<HTMLElement>('.pds-combobox__option-text').forEach(text => measure(text, 400, 150));
    await key(page, trigger, 'ArrowDown');
    expect(tooltip(page)).not.toBeNull();

    // The pointer lands on a row that fits: the keyboard's tooltip goes, and none opens for it.
    const other = shadow.querySelector<HTMLElement>(`[role="option"]:not([data-option-index="${page.rootInstance.highlightedIndex}"])`)!;
    measure(other.querySelector<HTMLElement>('.pds-combobox__option-text')!, 150, 150);
    // Moved there from elsewhere on the combobox: a pointer that hasn't moved doesn't take the keyboard's place.
    page.root!.dispatchEvent(new MouseEvent('mousemove', { clientX: 0, clientY: 0 }));
    other.dispatchEvent(new MouseEvent('mouseenter', { clientX: 10, clientY: 10 }));
    await page.waitForChanges();
    await settle();
    expect(tooltip(page)).toBeNull();

    await key(page, trigger, 'ArrowDown');
    expect(tooltip(page)).not.toBeNull();
    await key(page, trigger, 'Escape');
    expect(tooltip(page)).toBeNull();
  });

  it.each(['host', 'body'])('opens no tooltip and watches no page scrolls when a render queued before removal runs afterwards, with dropdown-mount="%s"', async mount => {
    const { page, shadow } = await render(`trigger="button" truncate dropdown-mount="${mount}"`);
    const trigger = shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger')!;

    await key(page, trigger, 'ArrowDown');
    const listRoot = page.doc.querySelector('.pds-combobox-dropdown-portal')?.shadowRoot ?? shadow;
    listRoot.querySelectorAll<HTMLElement>('.pds-combobox__option-text').forEach(text => measure(text, 400, 150));
    await key(page, trigger, 'ArrowDown');
    expect(tooltip(page)).not.toBeNull();

    const addListener = jest.spyOn(window, 'addEventListener');
    trigger.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowUp', bubbles: true }));
    page.root!.remove();
    await page.waitForChanges();
    await settle();

    const scrollWatchers = addListener.mock.calls.filter(([type]) => type === 'scroll').length;
    addListener.mockRestore();
    const count = (selector: string) => page.doc.querySelectorAll(selector).length;
    expect({ portals: count('.pds-combobox-dropdown-portal'), tooltips: count('.pds-truncation-tooltip'), scrollWatchers }).toEqual({ portals: 0, tooltips: 0, scrollWatchers: 0 });
  });

  it('shows no option tooltip without truncate', async () => {
    const { page, shadow } = await render('trigger="button"');
    const trigger = shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger')!;

    await key(page, trigger, 'ArrowDown');
    await key(page, trigger, 'ArrowDown');

    expect(tooltip(page)).toBeNull();
  });

  it('shows a cut trigger label in full in a tooltip on hover, and nothing for one that fits', async () => {
    const { page, shadow } = await render('trigger="button" truncate');

    const trigger = shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger')!;
    const text = shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger-text')!;

    measure(text, 150, 150);
    trigger.dispatchEvent(new Event('mouseenter'));
    await page.waitForChanges();
    expect(tooltip(page)).toBeNull();

    trigger.dispatchEvent(new Event('mouseleave'));
    measure(text, 400, 150);
    trigger.dispatchEvent(new Event('mouseenter'));
    await page.waitForChanges();
    expect(tooltip(page)?.textContent).toBe(LONG);
    expect(text.hasAttribute('title')).toBe(false);
    // The trigger takes focus itself, so its label gets no tab stop.
    expect(text.hasAttribute('tabindex')).toBe(false);
  });

  it('hides the keyboard\'s tooltip while the list scrolls, and brings it back once the scrolling stops', async () => {
    const { page, shadow } = await render('trigger="button" truncate');
    const trigger = shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger')!;

    await key(page, trigger, 'ArrowDown');
    shadow.querySelectorAll<HTMLElement>('.pds-combobox__option-text').forEach(text => measure(text, 400, 150));
    await key(page, trigger, 'ArrowDown');
    expect(tooltip(page)).not.toBeNull();

    shadow.querySelector<HTMLElement>('.pds-combobox__listbox')!.dispatchEvent(new Event('scroll'));
    expect(tooltip(page)).toBeNull();

    await settle();
    expect(tooltip(page)).not.toBeNull();
  });

  it('binds the trigger\'s tooltip again when the element is moved', async () => {
    const { page, shadow } = await render('trigger="button" truncate');
    const host = page.root!;

    const parent = host.parentElement!;
    host.remove();
    parent.appendChild(host);
    await page.waitForChanges();

    const trigger = shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger')!;
    measure(shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger-text')!, 400, 150);
    trigger.dispatchEvent(new Event('mouseenter'));
    expect(tooltip(page)?.textContent).toBe(LONG);
  });

  it("drops the trigger's tooltip while the list is open", async () => {
    const { page, shadow, open } = await render('trigger="button" truncate');

    const trigger = shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger')!;
    measure(shadow.querySelector<HTMLElement>('.pds-combobox__button-trigger-text')!, 400, 150);
    trigger.dispatchEvent(new Event('mouseenter'));
    await page.waitForChanges();
    expect(tooltip(page)?.textContent).toBe(LONG);

    await open();
    expect(tooltip(page)).toBeNull();
  });
});

describe('pds-combobox form reset', () => {
  const setUp = async (attributes = '') => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="animal" name="animal" label="Animal" ${attributes}></pds-combobox>`,
    });
    page.root.options = [
      { id: 'cat', text: 'Cat' },
      { id: 'dog', text: 'Dog' },
    ];
    await page.waitForChanges();
    const changes = jest.fn();
    page.root.addEventListener('pdsComboboxChange', changes);
    return { page, component: page.rootInstance, changes };
  };

  it.each([
    { extra: '', state: 'enabled' },
    { extra: ' disabled', state: 'disabled, as a native control does' },
  ])('empties a value it started with, without emitting pdsComboboxChange, while $state', async ({ extra }) => {
    const { page, component, changes } = await setUp(`value="dog"${extra}`);
    expect(component.displayText).toBe('Dog');

    component.formResetCallback();
    await page.waitForChanges();

    expect(component.value).toBe('');
    expect(component.displayText).toBe('');
    expect(component.selectedOption).toBeNull();
    expect(changes).not.toHaveBeenCalled();
  });

  it('submits an empty value after a reset', async () => {
    const { component } = await setUp('value="dog"');
    const setFormValue = jest.fn();
    component.internals = { setFormValue };

    await withFormAssociationEnabled(() => component.formResetCallback());

    expect(setFormValue).toHaveBeenLastCalledWith('');
  });

  it('empties text typed without a pick', async () => {
    const { page, component } = await setUp();
    component.displayText = 'do';
    await page.waitForChanges();

    component.formResetCallback();
    await page.waitForChanges();

    expect(component.displayText).toBe('');
    expect(page.root.shadowRoot.querySelector('input').value).toBe('');
  });

  it('closes an open dropdown', async () => {
    const { page, component } = await setUp('value="cat"');
    component.isOpen = true;
    await page.waitForChanges();

    component.formResetCallback();
    await page.waitForChanges();

    expect(component.isOpen).toBe(false);
    expect(page.root.shadowRoot.querySelector('.pds-combobox__listbox')).toBeNull();
  });

  it('resets pagination along with the async search results it drops', async () => {
    const originalFetch = global.fetch;
    global.fetch = jest.fn(() => new Promise(() => {})) as unknown as typeof fetch;
    try {
      const page = await newSpecPage({
        components: [PdsCombobox],
        html: `<pds-combobox component-id="people" name="person" label="Person" async-url="/api/people"></pds-combobox>`,
      });
      const component = page.rootInstance;
      component.internalOptions = [{ id: 'grace', text: 'Grace Hopper' }];
      component['lastFetchedQuery'] = 'gr';
      component.hasMore = true;
      component.currentPage = 2;
      await page.waitForChanges();

      component.formResetCallback();
      await page.waitForChanges();

      expect(component.internalOptions).toEqual([]);
      expect(component.hasMore).toBe(false);
      expect(component.currentPage).toBe(1);
      component['clearAsyncFetchState']();
    } finally {
      global.fetch = originalFetch;
    }
  });
});

describe('native change event', () => {
  const render = () => newSpecPage({ components: [PdsCombobox], html: `<pds-combobox component-id="pets"></pds-combobox>` });
  const pick = async (page: Awaited<ReturnType<typeof render>>, value: string) => {
    const option = createMockOption(value, value);
    page.rootInstance.optionEls = [option];
    page.rootInstance.allItems = [option];
    page.rootInstance.handleOptionClick(option);
    await page.waitForChanges();
  };

  it('fires a bubbling change from the host after pdsComboboxChange, with the picked value', async () => {
    const page = await render();
    const events: string[] = [];
    page.root?.addEventListener('pdsComboboxChange', () => events.push('pdsComboboxChange'));
    page.doc.addEventListener('change', (event) => {
      events.push(`change:${(event.target as HTMLElement).tagName.toLowerCase()}:${(event.target as HTMLPdsComboboxElement).value}`);
    });

    await pick(page, 'cat');

    expect(events).toEqual(['pdsComboboxChange', 'change:pds-combobox:cat']);
  });

  it('does not fire change when the user picks the option already selected', async () => {
    const page = await render();
    await pick(page, 'cat');

    const pdsChange = jest.fn();
    const change = jest.fn();
    page.root?.addEventListener('pdsComboboxChange', pdsChange);
    page.doc.addEventListener('change', change);

    await pick(page, 'cat');

    expect(pdsChange).toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
  });

  it('reads the picked value on change when the option is picked again after a script cleared the value', async () => {
    const page = await render();
    const option = createMockOption('cat', 'cat');
    page.rootInstance.optionEls = [option];
    page.rootInstance.allItems = [option];
    page.rootInstance.handleOptionClick(option);
    await page.waitForChanges();

    (page.root as HTMLPdsComboboxElement).value = '';
    await page.waitForChanges();

    const values: string[] = [];
    page.doc.addEventListener('change', (event) => values.push((event.target as HTMLPdsComboboxElement).value));

    page.rootInstance.handleOptionClick(option);
    await page.waitForChanges();

    expect(values).toEqual(['cat']);
    expect((page.root as HTMLPdsComboboxElement).value).toBe('cat');
  });

  it('does not fire change from clear(), as setting the value from script does not', async () => {
    const page = await render();
    await pick(page, 'cat');

    const pdsChange = jest.fn();
    const change = jest.fn();
    page.root?.addEventListener('pdsComboboxChange', pdsChange);
    page.doc.addEventListener('change', change);

    await (page.root as HTMLPdsComboboxElement).clear();
    await page.waitForChanges();

    expect(pdsChange).toHaveBeenCalled();
    expect(change).not.toHaveBeenCalled();
  });
});

describe('pdsComboboxChange detail', () => {
  const people = () => [
    { id: 1, text: 'Ada Lovelace', email: 'ada@example.com' },
    { id: 2, text: 'Grace Hopper', email: 'grace@example.com' },
  ];

  const render = async (attributes = '') => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="people" label="People" ${attributes}></pds-combobox>`,
    });
    const details: ComboboxChangeEventDetail[] = [];
    page.root!.addEventListener('pdsComboboxChange', event => details.push((event as CustomEvent<ComboboxChangeEventDetail>).detail));
    return { page, root: page.root as HTMLPdsComboboxElement, details };
  };

  const renderWithOptions = async (options: ComboboxOption[] = people()) => {
    const rendered = await render();
    rendered.root.options = options;
    await rendered.page.waitForChanges();
    return { ...rendered, options };
  };

  const pick = async (page: SpecPage, text: string) => {
    await (page.root as HTMLPdsComboboxElement).open();
    await page.waitForChanges();
    const option = Array.from(page.root!.shadowRoot!.querySelectorAll<HTMLElement>('[role="option"]')).find(
      el => el.textContent?.trim() === text,
    );
    option!.click();
    await page.waitForChanges();
  };

  const respondWith = (results: unknown[], totalCount?: number) => {
    global.fetch = jest.fn(() =>
      Promise.resolve({ ok: true, json: () => Promise.resolve({ results, totalCount }) }),
    ) as unknown as typeof fetch;
  };

  it('carries the option a click picks from options, with its extra fields', async () => {
    const { page, details, options } = await renderWithOptions();

    await pick(page, 'Grace Hopper');

    expect(details).toEqual([{ value: '2', item: options[1] }]);
  });

  it('carries the option Enter picks from options', async () => {
    const { page, root, details, options } = await renderWithOptions();
    const input = page.root!.shadowRoot!.querySelector('input')!;

    await root.open();
    await page.waitForChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', cancelable: true }));
    await page.waitForChanges();
    input.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', cancelable: true }));
    await page.waitForChanges();

    expect(details).toEqual([{ value: '2', item: options[1] }]);
  });

  it('carries an async-url result with the fields the response gave it', async () => {
    respondWith([
      { id: 7, text: 'Course', price: '$10' },
      { id: 8, text: 'Coaching', price: '$20' },
    ]);
    const { page, details } = await render('async-url="/api/products"');
    await page.rootInstance.fetchOptions('', 1);
    await page.waitForChanges();

    await pick(page, 'Coaching');

    expect(details).toEqual([{ value: '8', item: { id: 8, text: 'Coaching', price: '$20' } }]);
  });

  it('carries the option formatResult returned for an async-url result', async () => {
    respondWith([{ productId: 7, name: 'Course', price: '$10' }]);
    const { page, root, details } = await render('async-url="/api/products"');
    root.formatResult = (raw: unknown) => {
      const product = raw as { productId: number; name: string };
      return { id: product.productId, text: product.name, product };
    };
    await page.rootInstance.fetchOptions('', 1);
    await page.waitForChanges();

    await pick(page, 'Course');

    expect(details).toEqual([
      { value: '7', item: { id: 7, text: 'Course', product: { productId: 7, name: 'Course', price: '$10' } } },
    ]);
  });

  it('carries the option clicked when another option shares its id', async () => {
    const options = [
      { id: 1, text: 'Ada Lovelace', group: 'Staff', role: 'admin' },
      { id: 1, text: 'Ada Lovelace (guest)', group: 'Guests', role: 'guest' },
    ];
    const { page, details } = await renderWithOptions(options);

    await pick(page, 'Ada Lovelace (guest)');

    expect(details[0].item).toEqual(options[1]);
  });

  it('carries the new entry when options are replaced', async () => {
    const { page, root, details } = await renderWithOptions();
    const replaced = people().map(person => ({ ...person, email: `new.${person.email}` }));
    root.options = replaced;
    await page.waitForChanges();

    await pick(page, 'Grace Hopper');

    expect(details).toEqual([{ value: '2', item: replaced[1] }]);
  });

  it('carries the id and text of an option whose class defines them as getters', async () => {
    class PersonOption {
      person: { key: number; name: string };
      constructor(person: { key: number; name: string }) {
        this.person = person;
      }
      get id() {
        return this.person.key;
      }
      get text() {
        return this.person.name;
      }
    }
    const option = new PersonOption({ key: 2, name: 'Grace Hopper' }) as unknown as ComboboxOption;
    const { page, details } = await renderWithOptions([option]);

    await pick(page, 'Grace Hopper');

    expect(details[0].item).toMatchObject({ id: 2, text: 'Grace Hopper' });
  });

  it('keeps the options listed as they were when a listener changes the item', async () => {
    respondWith(
      [
        { id: 'ada', text: 'Ada Lovelace' },
        { id: 'grace', text: 'Grace Hopper' },
      ],
      3,
    );
    const { page, details } = await render('async-url="/api/people"');
    await page.rootInstance.fetchOptions('', 1);
    await page.waitForChanges();
    await pick(page, 'Grace Hopper');

    Object.assign(details[0].item!, { id: 'changed', text: 'Changed' });
    respondWith([{ id: 'katherine', text: 'Katherine Johnson' }], 3);
    await page.rootInstance.fetchOptions('', 2);
    await page.waitForChanges();

    const { optionEls, selectedOption } = page.rootInstance;
    expect(optionEls.map((option: HTMLOptionElement) => [option.value, option.textContent])).toEqual([
      ['ada', 'Ada Lovelace'],
      ['grace', 'Grace Hopper'],
      ['katherine', 'Katherine Johnson'],
    ]);
    expect(optionEls).toContain(selectedOption);
  });

  it('carries the option again when the selected one is picked again', async () => {
    const { page, details, options } = await renderWithOptions();

    await pick(page, 'Grace Hopper');
    await pick(page, 'Grace Hopper');

    expect(details).toEqual([
      { value: '2', item: options[1] },
      { value: '2', item: options[1] },
    ]);
  });

  it('carries a null item when clear() empties it', async () => {
    const { page, root, details, options } = await renderWithOptions();
    await pick(page, 'Grace Hopper');

    await root.clear();
    await page.waitForChanges();

    expect(details).toEqual([
      { value: '2', item: options[1] },
      { value: '', item: null },
    ]);
  });
});

describe('pds-combobox keyboard paging', () => {
  const setUp = async (attributes = 'async-url="/api/people" debounce="0"') => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test" label="People" ${attributes}></pds-combobox>`,
    });
    const component = page.rootInstance;
    component.internalOptions = [
      { id: 'ada', text: 'Ada Lovelace' },
      { id: 'grace', text: 'Grace Hopper' },
      { id: 'katherine', text: 'Katherine Johnson' },
    ];
    component.updateOptionsFromAsync();
    component.hasMore = true;
    component.currentPage = 1;
    component.isOpen = true;
    await page.waitForChanges();
    const input = page.root!.shadowRoot!.querySelector('input')!;
    const loadSpy = jest.fn();
    page.root!.addEventListener('pdsComboboxLoadOptions', loadSpy);
    const press = async (key: string, times = 1) => {
      for (let i = 0; i < times; i++) input.dispatchEvent(new KeyboardEvent('keydown', { key, cancelable: true }));
      await page.waitForChanges();
    };
    return { page, component, loadSpy, press };
  };

  // Without max-height the list doesn't scroll at all, so only the keyboard can ask for the next page.
  it('asks for the next page when the keyboard reaches the last loaded option', async () => {
    const fetchMock = hangingFetch();
    const { component, loadSpy, press } = await setUp();

    await press('ArrowDown', 2);
    expect(loadSpy).not.toHaveBeenCalled();

    await press('ArrowDown');
    expect(component.highlightedIndex).toBe(2);
    expect(loadSpy).toHaveBeenCalledTimes(1);
    expect(loadSpy.mock.calls[0][0].detail).toEqual({ query: '', page: 2 });

    await new Promise(resolve => setTimeout(resolve, 0));
    const url = new URL((fetchMock.mock.calls[0] as unknown as [string])[0], 'http://localhost');
    expect(url.searchParams.get('page')).toBe('2');
  });

  it.each(['End', 'PageDown'])('asks for the next page when %s reaches the last loaded option', async key => {
    hangingFetch();
    const { component, loadSpy, press } = await setUp();

    await press(key);

    expect(component.highlightedIndex).toBe(2);
    expect(loadSpy).toHaveBeenCalledTimes(1);
  });

  it('asks once, however often the keyboard and scrolling ask before it loads', async () => {
    hangingFetch();
    const { component, loadSpy, press } = await setUp('async-url="/api/people" debounce="300"');

    const scrollToBottom = () =>
      component.handleScroll({ target: { scrollHeight: 100, scrollTop: 100, clientHeight: 0 } } as unknown as Event);
    scrollToBottom();
    scrollToBottom();
    await press('End');
    await press('ArrowDown', 2);

    expect(loadSpy).toHaveBeenCalledTimes(1);
  });

  it("doesn't ask while a new search waits to run, so the old results' next page can't replace it", async () => {
    hangingFetch();
    const { component, loadSpy, press } = await setUp('async-url="/api/people" debounce="300"');
    component.debouncedFetchAsyncOptions('gr', 1);

    component.handleScroll({ target: { scrollHeight: 100, scrollTop: 100, clientHeight: 0 } } as unknown as Event);
    await press('End');

    expect(loadSpy).not.toHaveBeenCalled();
  });

  it('keeps the last option highlighted once the next page arrives below it', async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ results: [{ id: 'mary', text: 'Mary Jackson' }], totalCount: 4 }),
      })
    ) as unknown as typeof fetch;
    const { page, component, press } = await setUp();

    await press('End');
    await new Promise(resolve => setTimeout(resolve, 0));
    await page.waitForChanges();

    const options = component.filteredItems.filter((item: Element) => item.tagName === 'OPTION');
    expect(options).toHaveLength(4);
    expect(options[component.highlightedIndex].value).toBe('katherine');

    await press('ArrowDown');
    expect(options[component.highlightedIndex].value).toBe('mary');
  });

  // Whatever clears the highlight while the page loads, the option the keyboard reached is the one kept.
  it('keeps the option the keyboard reached even if the highlight was cleared while the page loaded', async () => {
    let answer: () => void = () => undefined;
    global.fetch = jest.fn(
      () =>
        new Promise(resolve => {
          answer = () =>
            resolve({ ok: true, json: () => Promise.resolve({ results: [{ id: 'mary', text: 'Mary Jackson' }], totalCount: 4 }) });
        })
    ) as unknown as typeof fetch;
    const { page, component, press } = await setUp();

    await press('End');
    await new Promise(resolve => setTimeout(resolve, 0));
    component.highlightedIndex = -1;
    answer();
    await new Promise(resolve => setTimeout(resolve, 0));
    await page.waitForChanges();

    const options = component.filteredItems.filter((item: Element) => item.tagName === 'OPTION');
    expect(options).toHaveLength(4);
    expect(options[component.highlightedIndex].value).toBe('katherine');
  });

  // A touch or scrollbar user scrolls past the highlight; pulling the list back to it would undo their scroll.
  it('leaves the highlight alone when scrolling loaded the page', async () => {
    global.fetch = jest.fn(() =>
      Promise.resolve({
        ok: true,
        json: () => Promise.resolve({ results: [{ id: 'mary', text: 'Mary Jackson' }], totalCount: 4 }),
      })
    ) as unknown as typeof fetch;
    const { page, component } = await setUp();
    component.highlightedIndex = 0;

    component.handleScroll({ target: { scrollHeight: 100, scrollTop: 100, clientHeight: 0 } } as unknown as Event);
    await new Promise(resolve => setTimeout(resolve, 0));
    await page.waitForChanges();

    expect(component.filteredItems.filter((item: Element) => item.tagName === 'OPTION')).toHaveLength(4);
    expect(component.highlightedIndex).toBe(-1);
    expect(component.pendingOptionFocus).toBe(false);
  });

  it("doesn't ask again for a page that failed, until the list reopens", async () => {
    const fetchMock = jest.fn(() => Promise.resolve({ ok: false, json: () => Promise.resolve({}) }));
    global.fetch = fetchMock as unknown as typeof fetch;
    jest.spyOn(console, 'error').mockImplementation(() => undefined);
    const { page, component, loadSpy, press } = await setUp();

    await press('End');
    await new Promise(resolve => setTimeout(resolve, 0));
    await page.waitForChanges();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(component.loading).toBe(false);

    await press('ArrowDown', 3);
    await press('End');
    component.handleScroll({ target: { scrollHeight: 100, scrollTop: 100, clientHeight: 0 } } as unknown as Event);
    expect(loadSpy).toHaveBeenCalledTimes(1);

    component.isOpen = false;
    await page.waitForChanges();
    component.isOpen = true;
    await page.waitForChanges();
    await press('End');
    expect(loadSpy).toHaveBeenCalledTimes(2);
    (console.error as jest.Mock).mockRestore();
  });

  // The load-more row is hidden from assistive tech, so a status beside the listbox says a next page is loading.
  it('says a next page is loading in a status outside the listbox, and not for a new search', async () => {
    hangingFetch();
    const { page, component, press } = await setUp();
    const loaderInStatus = () =>
      Array.from(page.root!.shadowRoot!.querySelectorAll('.visually-hidden[role="status"]')).some(el => el.querySelector('pds-loader'));
    expect(page.root!.shadowRoot!.querySelector('.visually-hidden[role="status"]')).not.toBeNull();
    expect(loaderInStatus()).toBe(false);

    await press('End');
    await new Promise(resolve => setTimeout(resolve, 0));
    await page.waitForChanges();
    expect(component.fetchingPage).toBe(2);
    expect(loaderInStatus()).toBe(true);
    const statusEl = Array.from(page.root!.shadowRoot!.querySelectorAll('.visually-hidden[role="status"]')).find(el => el.querySelector('pds-loader'))!;
    expect(statusEl.closest('[role="listbox"]')).toBeNull();

    component.clearAsyncFetchState();
    void component.fetchOptions('gr', 1);
    await page.waitForChanges();
    expect(loaderInStatus()).toBe(false);
  });

  // The field can show other text than the loaded options' query, such as the chosen option's label.
  it('asks for the next page of the query the loaded options came from', async () => {
    hangingFetch();
    const { component, loadSpy, press } = await setUp();
    component.lastFetchedQuery = 'a';
    component.displayText = 'Grace Hopper';

    await press('End');

    expect(loadSpy.mock.calls[0][0].detail).toEqual({ query: 'a', page: 2 });
  });

  // The panel shows rows in data order, while ungrouped options come first among the selectable ones, so the
  // last selectable option can sit mid-panel.
  it("asks for the next page from the grouped panel's last row, not the last selectable option", async () => {
    hangingFetch();
    const { page, component, loadSpy } = await setUp();
    component.internalOptions = [
      { id: 'ada', text: 'Ada Lovelace', group: 'Pioneers' },
      { id: 'grace', text: 'Grace Hopper', group: 'Pioneers' },
      { id: 'katherine', text: 'Katherine Johnson' },
    ];
    component.updateOptionsFromAsync();
    await page.waitForChanges();

    const entries = component.panelEntries();
    const lastRow = entries[entries.length - 1];
    expect(lastRow.kind).toBe('option');
    const group = entries.find((entry: { kind: string }) => entry.kind === 'group').group;
    const lastInGroup = group.options[group.options.length - 1].index;
    expect(lastInGroup).not.toBe(lastRow.index);

    component.highlightPanelItem(group.optgroup);
    component.highlightPanelItem(lastInGroup);
    expect(loadSpy).not.toHaveBeenCalled();

    component.highlightPanelItem(lastRow.index);
    expect(loadSpy).toHaveBeenCalledTimes(1);
  });

  it('asks for the next page from a last group row and from its last option', async () => {
    hangingFetch();
    const { page, component, loadSpy } = await setUp('async-url="/api/people" debounce="300"');
    component.internalOptions = [
      { id: 'katherine', text: 'Katherine Johnson' },
      { id: 'ada', text: 'Ada Lovelace', group: 'Pioneers' },
      { id: 'grace', text: 'Grace Hopper', group: 'Pioneers' },
    ];
    component.updateOptionsFromAsync();
    await page.waitForChanges();

    const entries = component.panelEntries();
    const last = entries[entries.length - 1];
    expect(last.kind).toBe('group');

    component.highlightPanelItem(last.group.optgroup);
    expect(loadSpy).toHaveBeenCalledTimes(1);

    clearTimeout(component.fetchDebounceTimer);
    component.fetchDebounceTimer = undefined;
    component.highlightPanelItem(last.group.options[last.group.options.length - 1].index);
    expect(loadSpy).toHaveBeenCalledTimes(2);
  });

  // A newer search aborts the older one; the older one's cleanup must not end the newer one's loading.
  it('stays loading until the newest request settles', async () => {
    const answers: (() => void)[] = [];
    global.fetch = jest.fn((_url: string, init: RequestInit) =>
      new Promise((resolve, reject) => {
        init.signal!.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
        answers.push(() => resolve({ ok: true, json: () => Promise.resolve({ results: [], totalCount: 0 }) }));
      })
    ) as unknown as typeof fetch;
    const { component } = await setUp();

    const older = component.fetchOptions('a', 1);
    const newer = component.fetchOptions('ab', 1);
    await older;
    expect(component.loading).toBe(true);

    answers[1]();
    await newer;
    expect(component.loading).toBe(false);
  });

  it('ends loading when it cancels its own request, but not a loading value the consumer set', async () => {
    hangingFetch();
    const { component } = await setUp();

    void component.fetchOptions('', 2);
    expect(component.loading).toBe(true);
    component.clearAsyncFetchState();
    expect(component.loading).toBe(false);

    component.loading = true;
    component.clearAsyncFetchState();
    expect(component.loading).toBe(true);
  });

  it.each([
    ['nothing more to load', { hasMore: false }],
    ['a page already loading', { loading: true }],
  ])("doesn't ask with %s", async (_case, state) => {
    hangingFetch();
    const { page, component, loadSpy, press } = await setUp();
    Object.assign(component, state);
    await page.waitForChanges();

    await press('End');

    expect(loadSpy).not.toHaveBeenCalled();
  });
});

describe('pds-combobox load-more row', () => {
  // A listbox holds only options and groups; the row's loader is a live region.
  it('is hidden from assistive tech', async () => {
    const page = await newSpecPage({
      components: [PdsCombobox],
      html: `<pds-combobox component-id="test" label="People" async-url="/api/people"></pds-combobox>`,
    });
    const component = page.rootInstance;
    component.internalOptions = [{ id: 'ada', text: 'Ada Lovelace' }];
    component.updateOptionsFromAsync();
    component.hasMore = true;
    component.isOpen = true;
    await page.waitForChanges();

    const row = page.root!.shadowRoot!.querySelector('.pds-combobox__load-more')!;
    expect(row.getAttribute('aria-hidden')).toBe('true');
  });
});

describe('pds-combobox async-url value named by a slotted option', () => {
  type Result = { id: string; text: string };
  type Page = Awaited<ReturnType<typeof newSpecPage>>;

  let answers: ((results: Result[]) => void)[];
  let fetchMock: jest.Mock;

  beforeEach(() => {
    answers = [];
    fetchMock = jest.fn(
      (_url: string, init: RequestInit) =>
        new Promise((resolve, reject) => {
          init.signal!.addEventListener('abort', () => reject(Object.assign(new Error('aborted'), { name: 'AbortError' })));
          answers.push(results => resolve({ ok: true, json: () => Promise.resolve({ results }) }));
        }),
    );
    global.fetch = fetchMock as unknown as typeof fetch;
  });

  // Mock-doc's parser gives an <option> no `value` property, so tests build options with one, as a browser has.
  const makeOption = (page: Page, value: string, text: string) => {
    const option = page.doc.createElement('option') as HTMLOptionElement;
    option.value = value;
    option.textContent = text;
    return option;
  };
  const slottedOptions = (page: Page) => [
    makeOption(page, '1', 'Bestsellers'),
    makeOption(page, '2', 'Webinar'),
    makeOption(page, '3', 'Course'),
  ];
  const noOptions = () => [];

  const setUp = async (
    attributes: Record<string, string>,
    children: (page: Page) => Element[] = slottedOptions,
    beforeConnect?: (el: HTMLPdsComboboxElement) => void,
  ) => {
    const page = await newSpecPage({ components: [PdsCombobox], html: '' });
    const changeSpy = jest.fn();
    page.doc.addEventListener('pdsComboboxChange', changeSpy);
    const el = page.doc.createElement('pds-combobox') as HTMLPdsComboboxElement;
    Object.entries({ 'component-id': 'offers', label: 'Offer', 'async-url': '/api/offers', debounce: '0', ...attributes }).forEach(
      ([name, value]) => el.setAttribute(name, value),
    );
    children(page).forEach(child => el.appendChild(child));
    beforeConnect?.(el);
    page.body.appendChild(el);
    await page.waitForChanges();
    return { page, el, component: page.rootInstance, changeSpy };
  };

  const settle = async (page: Page) => {
    await new Promise(resolve => setTimeout(resolve, 0));
    await page.waitForChanges();
  };
  const answerLatest = async (page: Page, results: Result[]) => {
    answers[answers.length - 1](results);
    await settle(page);
  };
  const open = async (page: Page) => {
    page.rootInstance.openDropdown();
    await settle(page);
  };
  const fetchedPages = () =>
    fetchMock.mock.calls.map(([url]) => {
      const { searchParams } = new URL(url as string);
      return `${searchParams.get('search')}:${searchParams.get('page')}`;
    });

  const inputTrigger = { attributes: {}, shown: (el: HTMLElement) => el.shadowRoot!.querySelector('input')!.value };
  const buttonTrigger = {
    attributes: { trigger: 'button', mode: 'select-only', 'panel-search': '', placeholder: 'Pick an offer' },
    shown: (el: HTMLElement) => el.shadowRoot!.querySelector('.pds-combobox__button-trigger-label')!.textContent,
  };
  const triggers: [string, typeof inputTrigger][] = [
    ['input', inputTrigger],
    ['button', buttonTrigger],
  ];

  it.each(triggers)('names a preset value in the %s trigger before any fetch, without a change', async (_name, trigger) => {
    const { el, changeSpy } = await setUp({ ...trigger.attributes, value: '2' });

    expect(trigger.shown(el)).toBe('Webinar');
    expect(el.value).toBe('2');
    expect(fetchMock).not.toHaveBeenCalled();
    expect(changeSpy).not.toHaveBeenCalled();
  });

  it('names a value from an option inside an optgroup', async () => {
    const { el } = await setUp({ value: '2' }, page => {
      const group = page.doc.createElement('optgroup');
      group.setAttribute('label', 'Live');
      group.appendChild(makeOption(page, '2', 'Webinar'));
      return [group];
    });

    expect(inputTrigger.shown(el)).toBe('Webinar');
  });

  it.each(triggers)(
    "takes the fetched option's text in the %s trigger once a fetch returns the value, without a change",
    async (_name, trigger) => {
      const { page, el, component, changeSpy } = await setUp({ ...trigger.attributes, value: '2' });

      await open(page);
      expect(trigger.shown(el)).toBe('Webinar');
      await answerLatest(page, [
        { id: '2', text: 'Webinar (live)' },
        { id: '4', text: 'Coaching' },
      ]);

      expect(component.optionEls).toContain(component.selectedOption);
      component.isOpen = false;
      await page.waitForChanges();
      expect(trigger.shown(el)).toBe('Webinar (live)');
      expect(el.value).toBe('2');
      expect(changeSpy).not.toHaveBeenCalled();
    },
  );

  it('keeps the slotted name and lists only fetched options when a fetched page lacks the value', async () => {
    const { page, el, component, changeSpy } = await setUp({ value: '2' });
    expect(component.optionEls).toEqual([]);

    await open(page);
    await answerLatest(page, [{ id: '4', text: 'Coaching' }]);

    expect(listedValues(component)).toEqual(['4']);
    expect(Array.from(el.shadowRoot!.querySelectorAll('[role="option"]')).map(row => row.getAttribute('aria-selected'))).toEqual(['false']);
    expect(inputTrigger.shown(el)).toBe('Webinar');
    expect(el.value).toBe('2');
    expect(changeSpy).not.toHaveBeenCalled();
  });

  it('keeps text being typed when the fetch for it returns the named value', async () => {
    const { page, el } = await setUp({ value: '2' });
    const input = el.shadowRoot!.querySelector('input')!;

    input.value = 'Web';
    input.dispatchEvent(new Event('input'));
    await settle(page);
    expect(fetchedPages()).toEqual(['Web:1']);
    await answerLatest(page, [{ id: '2', text: 'Webinar (live)' }]);

    expect(input.value).toBe('Web');
  });

  it.each(['9', ''])('drops the slotted name when `value` changes to %p, which no option names', async value => {
    const { page, el, changeSpy } = await setUp({ value: '2' });
    expect(inputTrigger.shown(el)).toBe('Webinar');

    el.value = value;
    await page.waitForChanges();

    expect(inputTrigger.shown(el)).toBe('');
    expect(el.value).toBe(value);
    expect(await el.getSelectedValue()).toBeNull();
    expect(changeSpy).not.toHaveBeenCalled();
  });

  it("treats the rendered name as a name, not a search, after the option's text changes", async () => {
    const { page, el } = await setUp({ value: '2' });
    Array.from(el.querySelectorAll('option')).find(option => option.value === '2')!.textContent = 'Webinar (live)';

    await open(page);
    expect(fetchedPages()).toEqual([':1']);
    await answerLatest(page, [{ id: '2', text: 'Webinar (live)' }]);
    await el.close();
    await page.waitForChanges();

    expect(inputTrigger.shown(el)).toBe('Webinar (live)');
  });

  it("treats the option's changed text as a name once leaving the field shows it", async () => {
    const { page, el } = await setUp({ value: '2' });
    Array.from(el.querySelectorAll('option')).find(option => option.value === '2')!.textContent = 'Webinar (live)';
    el.shadowRoot!.querySelector('.pds-combobox')!.dispatchEvent(new FocusEvent('focusout', { relatedTarget: document.createElement('div') }));
    await page.waitForChanges();
    expect(inputTrigger.shown(el)).toBe('Webinar (live)');

    await open(page);

    expect(fetchedPages()).toEqual([':1']);
  });

  it('names a value set from script', async () => {
    const { page, el, changeSpy } = await setUp({});

    el.value = '3';
    await page.waitForChanges();

    expect(inputTrigger.shown(el)).toBe('Course');
    expect(changeSpy).not.toHaveBeenCalled();
  });

  it('names a value from slotted options added later', async () => {
    const { page, el } = await setUp({ value: '2' }, noOptions);
    expect(inputTrigger.shown(el)).toBe('');

    slottedOptions(page).forEach(option => el.appendChild(option));
    el.shadowRoot!.querySelector('slot:not([name])')!.dispatchEvent(new Event('slotchange'));
    await page.waitForChanges();

    expect(inputTrigger.shown(el)).toBe('Webinar');
  });

  describe('with a child observer', () => {
    // Keeps each observer's callback and calls, since mock-doc has no MutationObserver.
    class RecordingObserver {
      static instances: RecordingObserver[] = [];
      calls: string[] = [];
      constructor(readonly callback: () => void) {
        RecordingObserver.instances.push(this);
      }
      observe() {
        this.calls.push('observe');
      }
      disconnect() {
        this.calls.push('disconnect');
      }
    }

    const original = globalThis.MutationObserver;
    beforeEach(() => {
      RecordingObserver.instances = [];
      globalThis.MutationObserver = RecordingObserver as unknown as typeof MutationObserver;
    });
    afterEach(() => {
      globalThis.MutationObserver = original;
    });

    const groupWithoutValue = (page: Page) => {
      const group = page.doc.createElement('optgroup');
      group.setAttribute('label', 'Live');
      group.appendChild(makeOption(page, '1', 'Bestsellers'));
      return [group];
    };
    const addValueToGroup = (page: Page, el: HTMLElement) => el.querySelector('optgroup')!.appendChild(makeOption(page, '2', 'Webinar'));
    const reportMutations = () => RecordingObserver.instances.forEach(observer => observer.callback());

    it.each(triggers)('names a value in the %s trigger from an option added inside an optgroup, without a change', async (_name, trigger) => {
      const { page, el, changeSpy } = await setUp({ ...trigger.attributes, value: '2' }, groupWithoutValue);
      expect(trigger.shown(el)).not.toBe('Webinar');

      addValueToGroup(page, el);
      reportMutations();
      await page.waitForChanges();

      expect(trigger.shown(el)).toBe('Webinar');
      expect(el.value).toBe('2');
      expect(fetchMock).not.toHaveBeenCalled();
      expect(changeSpy).not.toHaveBeenCalled();
    });

    it('stops observing while out of the page, and observes again with the same observer once back', async () => {
      const { page, el } = await setUp({});
      const calls = () => RecordingObserver.instances.map(observer => observer.calls);
      expect(calls()).toEqual([['observe']]);

      el.remove();
      await page.waitForChanges();
      expect(calls()).toEqual([['observe', 'disconnect']]);

      page.body.appendChild(el);
      await page.waitForChanges();
      expect(calls()).toEqual([['observe', 'disconnect', 'observe']]);
    });

    it('names a value from an option added inside an optgroup while out of the page', async () => {
      const { page, el } = await setUp({ value: '2' }, groupWithoutValue);

      el.remove();
      await page.waitForChanges();
      addValueToGroup(page, el);
      page.body.appendChild(el);
      await page.waitForChanges();

      expect(inputTrigger.shown(el)).toBe('Webinar');
    });

    it('keeps text being typed when an option added inside an optgroup names the value, until focus leaves', async () => {
      const { page, el } = await setUp({ value: '2' }, groupWithoutValue);
      const input = el.shadowRoot!.querySelector('input')!;
      input.value = 'We';
      input.dispatchEvent(new Event('input'));
      await settle(page);

      addValueToGroup(page, el);
      reportMutations();
      await page.waitForChanges();
      expect(input.value).toBe('We');
      expect(await el.getSelectedValue()).toBe('2');

      el.shadowRoot!.querySelector('.pds-combobox')!.dispatchEvent(new FocusEvent('focusout', { relatedTarget: document.createElement('div') }));
      await page.waitForChanges();
      expect(input.value).toBe('Webinar');
    });
  });

  it('shows no name without slotted options until a fetch returns the value', async () => {
    const { page, el } = await setUp({ value: '2' }, noOptions);
    expect(inputTrigger.shown(el)).toBe('');

    await open(page);
    await answerLatest(page, [{ id: '2', text: 'Webinar' }]);

    expect(inputTrigger.shown(el)).toBe('Webinar');
  });

  it.each(triggers)('fetches the same pages with slotted options as without them, with the %s trigger', async (_name, trigger) => {
    const fetchesFor = async (children: (page: Page) => Element[]) => {
      fetchMock.mockClear();
      answers = [];
      const { page, component } = await setUp({ ...trigger.attributes, value: '2' }, children);
      await open(page);
      await answerLatest(page, [{ id: '4', text: 'Coaching' }]);
      component.isOpen = false;
      await settle(page);
      await open(page);
      return fetchedPages();
    };

    const without = await fetchesFor(noOptions);
    expect(without[0]).toBe(':1');
    expect(await fetchesFor(slottedOptions)).toEqual(without);
  });

  it.each(triggers)(
    'keeps the name, fetches the same pages and emits no change when options are lent before load and taken back, with the %s trigger',
    async (_name, trigger) => {
      const lendAndTakeBack = async (children: (page: Page) => Element[]) => {
        fetchMock.mockClear();
        answers = [];
        const { page, el, changeSpy } = await setUp({ ...trigger.attributes, value: '2' }, children, combobox => {
          combobox.options = [{ id: '2', text: 'Webinar' }];
        });
        el.options = [];
        el.options = undefined;
        await page.waitForChanges();
        const lent = trigger.shown(el);
        await open(page);
        page.rootInstance.isOpen = false;
        await page.waitForChanges();
        return { lent, shown: trigger.shown(el), value: el.value, fetches: fetchedPages(), changes: changeSpy.mock.calls.length };
      };

      const without = await lendAndTakeBack(noOptions);
      expect(without).toEqual(expect.objectContaining({ lent: 'Webinar', shown: 'Webinar', value: '2', changes: 0 }));
      expect(without.fetches).toHaveLength(1);
      expect(await lendAndTakeBack(slottedOptions)).toEqual(without);
    },
  );
});
