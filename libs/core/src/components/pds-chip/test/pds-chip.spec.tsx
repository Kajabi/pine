import { newSpecPage } from '@stencil/core/testing';
import { PdsChip } from '../pds-chip';

import { downSmall, remove as removeIcon } from '@pine-ds/icons/icons';

describe('pds-chip', () => {
  it('renders', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip />`,
    });
    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--text">
        <mock:shadow-root>
          <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
        </mock:shadow-root>
      </pds-chip>
    `);
  });

  it('does not write component-id onto the host id', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip component-id="test" />`,
    });

    expect(page.root).toEqualHtml(`
      <pds-chip class="pds-chip pds-chip--neutral pds-chip--text" component-id="test">
        <mock:shadow-root>
          <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
        </mock:shadow-root>
      </pds-chip>
    `);
  });

  it('keeps an author-set id even when component-id is also set', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip id="author-id" component-id="test" />`,
    });

    expect(page.root?.id).toBe('author-id');
  });

  it('renders label text when label prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip>Progress</pds-chip>`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--text">
      <mock:shadow-root>
        <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
      </mock:shadow-root>
      Progress
    </pds-chip>
    `);
  });

  it('renders with color when sentiment prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip sentiment="accent" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--accent pds-chip--text" sentiment="accent">
      <mock:shadow-root>
        <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders with a dot when dot prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip dot="true" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--text" dot="true">
      <mock:shadow-root>
        <span class="pds-chip__label">
          <i class="pds-chip__dot" part="dot" aria-hidden="true"></i>
          <span class="pds-chip__label-text"><slot></slot></span>
        </span>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders large size when size prop is lg', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip size="lg" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--lg pds-chip--neutral pds-chip--text" size="lg">
      <mock:shadow-root>
        <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders no size modifier class when size prop is md', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip size="md" />`,
    });

    expect(page.root.className).not.toContain('pds-chip--lg');
    expect(page.root.className).not.toContain('pds-chip--sm');
  });

  it('renders small size when size prop is sm', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip size="sm" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--sm pds-chip--neutral pds-chip--text" size="sm">
      <mock:shadow-root>
        <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders small icon when size is sm', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip size="sm" icon="archive" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--sm pds-chip--neutral pds-chip--text" size="sm" icon="archive">
      <mock:shadow-root>
        <span class="pds-chip__label">
          <pds-icon class="pds-chip__icon" part="icon" icon="archive" size="10px" aria-hidden="true"></pds-icon>
          <span class="pds-chip__label-text"><slot></slot></span>
        </span>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders small tag variant with close icon at 10px', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip size="sm" variant="tag" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--sm pds-chip--neutral pds-chip--tag" size="sm" variant="tag">
      <mock:shadow-root>
        <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
        <button class="pds-chip__close" type="button" aria-label="Remove">
          <pds-icon icon="${removeIcon}" size="10px" aria-hidden="true"></pds-icon>
        </button>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders small dropdown variant with icons at 10px', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip size="sm" variant="dropdown" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--sm pds-chip--dropdown pds-chip--neutral" size="sm" variant="dropdown">
      <mock:shadow-root>
        <button class="pds-chip__button" part="button" type="button">
          <span class="pds-chip__label-text"><slot></slot></span>
          <pds-icon icon="${downSmall}" size="10px" aria-hidden="true"></pds-icon>
        </button>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('does not add a size class when size is md (default)', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip size="md" />`,
    });

    expect(page.root.className).not.toContain('pds-chip--md');
    expect(page.root.className).not.toContain('pds-chip--sm');
    expect(page.root.className).not.toContain('pds-chip--lg');
  });

  it('renders with tag variant when variant prop is set as tag', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="tag" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--tag" variant="tag">
      <mock:shadow-root>
        <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
        <button class="pds-chip__close" type="button" aria-label="Remove" >
          <pds-icon icon="${removeIcon}" size="12px" aria-hidden="true"></pds-icon>
        </button>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders with dropdown variant when variant prop is set as dropdown', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="dropdown" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--dropdown" variant="dropdown">
      <mock:shadow-root>
        <button class="pds-chip__button" part="button" type="button">
          <span class="pds-chip__label-text"><slot></slot></span>
          <pds-icon icon="${downSmall}" size="12px" aria-hidden="true"></pds-icon>
        </button>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders with icon when icon prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip icon="archive" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--text" icon="archive">
      <mock:shadow-root>
        <span class="pds-chip__label">
          <pds-icon class="pds-chip__icon" part="icon" icon="archive" size="12px" aria-hidden="true"></pds-icon>
          <span class="pds-chip__label-text"><slot></slot></span>
        </span>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders with icon in dropdown variant when icon prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip icon="archive" variant="dropdown" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--dropdown" icon="archive" variant="dropdown">
      <mock:shadow-root>
        <button class="pds-chip__button" part="button" type="button">
          <pds-icon class="pds-chip__icon" part="icon" icon="archive" size="12px" aria-hidden="true"></pds-icon>
          <span class="pds-chip__label-text"><slot></slot></span>
          <pds-icon icon="${downSmall}" size="12px" aria-hidden="true"></pds-icon>
        </button>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders with large icon when icon and size lg are set', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip icon="archive" size="lg" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--lg pds-chip--neutral pds-chip--text" icon="archive" size="lg">
      <mock:shadow-root>
        <span class="pds-chip__label">
          <pds-icon class="pds-chip__icon" part="icon" icon="archive" size="14px" aria-hidden="true"></pds-icon>
          <span class="pds-chip__label-text"><slot></slot></span>
        </span>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders with both icon and dot when both props are set', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip icon="archive" dot="true" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--text" icon="archive" dot="true">
      <mock:shadow-root>
        <span class="pds-chip__label">
          <pds-icon class="pds-chip__icon" part="icon" icon="archive" size="12px" aria-hidden="true"></pds-icon>
          <i class="pds-chip__dot" part="dot" aria-hidden="true"></i>
          <span class="pds-chip__label-text"><slot></slot></span>
        </span>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders brand sentiment with icon but no dot when icon and dot props are set', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip icon="archive" dot="true" sentiment="brand" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--brand pds-chip--text" icon="archive" dot="true" sentiment="brand">
      <mock:shadow-root>
        <span class="pds-chip__label">
          <pds-icon class="pds-chip__icon" part="icon" icon="archive" size="12px" aria-hidden="true"></pds-icon>
          <span class="pds-chip__label-text"><slot></slot></span>
        </span>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders with large icons in tag variant when size is lg', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="tag" size="lg" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--lg pds-chip--neutral pds-chip--tag" variant="tag" size="lg">
      <mock:shadow-root>
        <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
        <button class="pds-chip__close" type="button" aria-label="Remove" >
          <pds-icon icon="${removeIcon}" size="14px" aria-hidden="true"></pds-icon>
        </button>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('renders dot within dropdown when variant is dropdown and dot prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="dropdown" dot="true" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--dropdown" variant="dropdown" dot="true">
      <mock:shadow-root>
        <button class="pds-chip__button" part="button" type="button">
          <i class="pds-chip__dot" part="dot" aria-hidden="true"></i>
          <span class="pds-chip__label-text"><slot></slot></span>
          <pds-icon icon="${downSmall}" size="12px" aria-hidden="true"></pds-icon>
        </button>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('emits the pdsTagCloseClick event when close button is clicked', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `
        <pds-chip variant="tag">Tag Chip</pds-chip>
      `,
    });

    const chip = page.body.querySelector('pds-chip');
    const eventSpy = jest.fn();
    const closeButton = chip?.shadowRoot?.querySelector('.pds-chip__close') as HTMLElement;

    page.root?.addEventListener('pdsTagCloseClick', eventSpy);
    closeButton?.dispatchEvent(new Event('click'));
    await page.waitForChanges();

    expect(eventSpy).toHaveBeenCalled();
  });

  describe('i18n (dismissLabel prop)', () => {
    const closeLabelOf = (page: { body: HTMLElement }) =>
      page.body
        .querySelector('pds-chip')
        ?.shadowRoot?.querySelector('.pds-chip__close')
        ?.getAttribute('aria-label');

    it('defaults the remove-button aria-label to English', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip variant="tag">Tag</pds-chip>`,
      });
      expect(closeLabelOf(page)).toBe('Remove');
    });

    it('uses a translated dismiss-label on the button variant', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip variant="tag" dismiss-label="Quitar">Tag</pds-chip>`,
      });
      expect(closeLabelOf(page)).toBe('Quitar');
    });

    it('uses a translated dismiss-label on the link variant', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip variant="tag" remove-url="/tags/1" dismiss-label="Quitar">Tag</pds-chip>`,
      });
      expect(closeLabelOf(page)).toBe('Quitar');
    });
  });

  describe('maxWidth prop', () => {
    it('hands max-width to the stylesheet as a custom property and reflects the attribute when provided', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip max-width="200px">Label</pds-chip>`,
      });

      // The width/min-width/box-sizing live in :host([max-width]) in the SCSS,
      // consuming this custom property — so a consumer can override the cap from
      // a stylesheet without !important. The reflected attribute is what gates
      // those rules.
      expect(page.root?.style.getPropertyValue('--pds-chip-max-width')).toBe('200px');
      expect(page.root?.getAttribute('max-width')).toBe('200px');
    });

    it('sets no inline host style when unset', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip>Label</pds-chip>`,
      });

      expect(page.root?.getAttribute('style')).toBeNull();
    });

    it('wraps the slot in an internal span regardless of variant, so a bare-text label has something ::slotted() could never target', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip variant="dropdown" max-width="150px">Label</pds-chip>`,
      });

      const chip = page.body.querySelector('pds-chip');
      expect(chip?.shadowRoot?.querySelector('.pds-chip__button > .pds-chip__label-text')).toBeTruthy();
    });

    it('shows a label passed in through a slot in its tooltip', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<div></div>`,
      });
      const wrapper = page.doc.createElement('slotted-chip');
      wrapper.attachShadow({ mode: 'open' }).innerHTML = `<pds-chip max-width="80px"><slot></slot></pds-chip>`;
      wrapper.textContent = 'A very long label that would otherwise overflow the chip';
      page.body.appendChild(wrapper);
      await page.waitForChanges();

      const chip = wrapper.shadowRoot!.querySelector('pds-chip') as HTMLElement;
      const label = chip.shadowRoot!.querySelector('.pds-chip__label-text') as HTMLElement;
      Object.defineProperty(label, 'scrollWidth', { value: 500, configurable: true });
      Object.defineProperty(label, 'clientWidth', { value: 80, configurable: true });

      chip.dispatchEvent(new MouseEvent('mouseenter'));
      await page.waitForChanges();

      expect(chip.textContent).toBe('');
      expect(page.doc.querySelector('.pds-truncation-tooltip')?.textContent).toBe('A very long label that would otherwise overflow the chip');

      chip.dispatchEvent(new MouseEvent('mouseleave'));
    });

    it('shows a label held in a slot outside any shadow root in its tooltip', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip max-width="80px"><slot>A very long label that would otherwise overflow the chip</slot></pds-chip>`,
      });

      const chip = page.root as HTMLElement;
      const label = chip.shadowRoot!.querySelector('.pds-chip__label-text') as HTMLElement;
      Object.defineProperty(label, 'scrollWidth', { value: 500, configurable: true });
      Object.defineProperty(label, 'clientWidth', { value: 80, configurable: true });

      chip.dispatchEvent(new MouseEvent('mouseenter'));
      await page.waitForChanges();

      expect(page.doc.querySelector('.pds-truncation-tooltip')?.textContent).toBe('A very long label that would otherwise overflow the chip');

      chip.dispatchEvent(new MouseEvent('mouseleave'));
    });
  });

  describe('dotColor prop', () => {
    it('maps a sentiment name to that sentiment\'s dot token', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip dot dot-color="success">Label</pds-chip>`,
      });

      expect(page.root?.style.getPropertyValue('--pds-chip-dot-color')).toBe('var(--pine-chip-color-success-dot)');
    });

    it('wraps a raw token in var()', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip dot dot-color="--pine-color-purple-500">Label</pds-chip>`,
      });

      expect(page.root?.style.getPropertyValue('--pds-chip-dot-color')).toBe('var(--pine-color-purple-500)');
    });

    it('passes a literal color value through unchanged', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip dot dot-color="#7c3aed">Label</pds-chip>`,
      });

      expect(page.root?.style.getPropertyValue('--pds-chip-dot-color')).toBe('#7c3aed');
    });

    it('sets no custom property for a blank value', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip dot dot-color="  ">Label</pds-chip>`,
      });

      expect(page.root?.getAttribute('style')).toBeNull();
    });

    it('updates the custom property when the prop changes', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip dot dot-color="success">Label</pds-chip>`,
      });

      page.root!.dotColor = 'danger';
      await page.waitForChanges();

      expect(page.root?.style.getPropertyValue('--pds-chip-dot-color')).toBe('var(--pine-chip-color-danger-dot)');
    });

    it('sets alongside max-width without dropping either', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip dot dot-color="info" max-width="200px">Label</pds-chip>`,
      });

      expect(page.root?.style.getPropertyValue('--pds-chip-dot-color')).toBe('var(--pine-chip-color-info-dot)');
      expect(page.root?.style.getPropertyValue('--pds-chip-max-width')).toBe('200px');
    });
  });

  describe('iconColor prop', () => {
    it('maps a sentiment name to that sentiment\'s dot token, shared with dotColor', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip icon="archive" icon-color="warning">Label</pds-chip>`,
      });

      expect(page.root?.style.getPropertyValue('--pds-chip-icon-color')).toBe('var(--pine-chip-color-warning-dot)');
    });

    it('passes a var() reference through unchanged', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip icon="archive" icon-color="var(--pine-color-blue-600)">Label</pds-chip>`,
      });

      expect(page.root?.style.getPropertyValue('--pds-chip-icon-color')).toBe('var(--pine-color-blue-600)');
    });

    it('does not pass a color to the leading pds-icon, so ::part(icon) can still override it', async () => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip icon="archive" icon-color="success">Label</pds-chip>`,
      });

      const icon = page.root?.shadowRoot?.querySelector('pds-icon[part="icon"]');
      expect(icon?.getAttribute('color')).toBeNull();
    });

    it('leaves the dropdown caret and tag close icons without the icon part', async () => {
      const dropdown = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip icon="archive" variant="dropdown" icon-color="success">Label</pds-chip>`,
      });
      const tag = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip icon="archive" variant="tag" icon-color="success">Label</pds-chip>`,
      });

      expect(dropdown.root?.shadowRoot?.querySelectorAll('[part="icon"]')).toHaveLength(1);
      expect(tag.root?.shadowRoot?.querySelectorAll('[part="icon"]')).toHaveLength(1);
    });
  });

  describe('subtle and solid sentiments', () => {
    it.each(['subtle', 'solid'])('applies the %s sentiment class', async (sentiment) => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip sentiment="${sentiment}">Label</pds-chip>`,
      });

      expect(page.root).toHaveClass(`pds-chip--${sentiment}`);
    });

    it.each(['subtle', 'solid'])('keeps the dot for the %s sentiment', async (sentiment) => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip sentiment="${sentiment}" dot>Label</pds-chip>`,
      });

      expect(page.root?.shadowRoot?.querySelector('[part="dot"]')).not.toBeNull();
    });

    it.each(['subtle', 'solid'])('maps dot-color="%s" to that sentiment\'s dot token', async (sentiment) => {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip dot dot-color="${sentiment}">Label</pds-chip>`,
      });

      expect(page.root?.style.getPropertyValue('--pds-chip-dot-color')).toBe(`var(--pine-chip-color-${sentiment}-dot)`);
    });
  });

  it('renders close button as link when removeUrl prop is provided', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="tag" remove-url="/filters/remove/1" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--tag" variant="tag" remove-url="/filters/remove/1">
      <mock:shadow-root>
        <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
        <a class="pds-chip__close" href="/filters/remove/1" aria-label="Remove">
          <pds-icon icon="${removeIcon}" size="12px" aria-hidden="true"></pds-icon>
        </a>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('adds data-method and data-turbo-method attributes when removeHttpMethod is provided', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="tag" remove-url="/tags/1" remove-http-method="delete" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--tag" variant="tag" remove-url="/tags/1" remove-http-method="delete">
      <mock:shadow-root>
        <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
        <a class="pds-chip__close" href="/tags/1" aria-label="Remove" data-method="delete" data-turbo-method="delete" rel="nofollow">
          <pds-icon icon="${removeIcon}" size="12px" aria-hidden="true"></pds-icon>
        </a>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('does not add rel="nofollow" for GET method', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="tag" remove-url="/tags/1" remove-http-method="get" />`,
    });

    const chip = page.body.querySelector('pds-chip');
    const closeLink = chip?.shadowRoot?.querySelector('.pds-chip__close') as HTMLAnchorElement;

    expect(closeLink.getAttribute('rel')).toBeNull();
    expect(closeLink.getAttribute('data-method')).toBe('get');
    expect(closeLink.getAttribute('data-turbo-method')).toBe('get');
  });

  it('adds target attribute when removeTarget is provided', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="tag" remove-url="/clear" remove-target="_blank" />`,
    });

    expect(page.root).toEqualHtml(`
    <pds-chip class="pds-chip pds-chip--neutral pds-chip--tag" variant="tag" remove-url="/clear" remove-target="_blank">
      <mock:shadow-root>
        <span class="pds-chip__label"><span class="pds-chip__label-text"><slot></slot></span></span>
        <a class="pds-chip__close" href="/clear" aria-label="Remove" target="_blank" rel="noopener noreferrer">
          <pds-icon icon="${removeIcon}" size="12px" aria-hidden="true"></pds-icon>
        </a>
      </mock:shadow-root>
    </pds-chip>
    `);
  });

  it('adds rel="noopener noreferrer" when removeTarget is "_blank"', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="tag" remove-url="/clear" remove-target="_blank" />`,
    });

    const chip = page.body.querySelector('pds-chip');
    const closeLink = chip?.shadowRoot?.querySelector('.pds-chip__close') as HTMLAnchorElement;

    expect(closeLink.getAttribute('rel')).toBe('noopener noreferrer');
    expect(closeLink.getAttribute('target')).toBe('_blank');
  });

  it('combines rel tokens when removeTarget="_blank" and removeHttpMethod is non-GET', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="tag" remove-url="/tags/1" remove-target="_blank" remove-http-method="delete" />`,
    });

    const chip = page.body.querySelector('pds-chip');
    const closeLink = chip?.shadowRoot?.querySelector('.pds-chip__close') as HTMLAnchorElement;

    expect(closeLink.getAttribute('rel')).toBe('noopener noreferrer nofollow');
    expect(closeLink.getAttribute('target')).toBe('_blank');
    expect(closeLink.getAttribute('data-method')).toBe('delete');
    expect(closeLink.getAttribute('data-turbo-method')).toBe('delete');
  });

  it('adds only nofollow when removeHttpMethod is non-GET without target="_blank"', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="tag" remove-url="/tags/1" remove-http-method="post" />`,
    });

    const chip = page.body.querySelector('pds-chip');
    const closeLink = chip?.shadowRoot?.querySelector('.pds-chip__close') as HTMLAnchorElement;

    expect(closeLink.getAttribute('rel')).toBe('nofollow');
    expect(closeLink.getAttribute('target')).toBeNull();
  });

  it('emits pdsTagCloseClick event when close link is clicked', async () => {
    const page = await newSpecPage({
      components: [PdsChip],
      html: `<pds-chip variant="tag" remove-url="/filters/remove/1">Filter</pds-chip>`,
    });

    const chip = page.body.querySelector('pds-chip');
    const eventSpy = jest.fn();
    const closeLink = chip?.shadowRoot?.querySelector('.pds-chip__close') as HTMLElement;

    page.root?.addEventListener('pdsTagCloseClick', eventSpy);
    closeLink?.dispatchEvent(new Event('click'));
    await page.waitForChanges();

    expect(eventSpy).toHaveBeenCalled();
  });

  it('supports all HTTP methods', async () => {
    const methods = ['get', 'post', 'put', 'patch', 'delete'];

    for (const method of methods) {
      const page = await newSpecPage({
        components: [PdsChip],
        html: `<pds-chip variant="tag" remove-url="/action" remove-http-method="${method}" />`,
      });

      const chip = page.body.querySelector('pds-chip');
      const closeLink = chip?.shadowRoot?.querySelector('.pds-chip__close') as HTMLAnchorElement;

      expect(closeLink.getAttribute('data-method')).toBe(method);
      expect(closeLink.getAttribute('data-turbo-method')).toBe(method);
    }
  });
});
