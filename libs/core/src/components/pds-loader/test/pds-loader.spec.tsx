import { newSpecPage } from '@stencil/core/testing';
import { PdsLoader } from '../pds-loader';

describe('pds-loader', () => {
  it('renders', async () => {
    const page = await newSpecPage({
      components: [PdsLoader],
      html: `<pds-loader></pds-loader>`,
    });
    expect(page.root).toBeTruthy();
  });

  it('renders the typing variant when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsLoader],
      html: `<pds-loader variant="typing"></pds-loader>`,
    });
    expect(page.root).toEqualAttribute('variant', 'typing');
  });

  it('renders with a custom size when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsLoader],
      html: `<pds-loader size="60px"></pds-loader>`,
    });
    const svg = page.root?.shadowRoot?.querySelector('svg');

    expect(svg).toEqualAttribute('style', 'height: 60px; width: 60px;');
  });

  it('renders with a preset size when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsLoader],
      html: `<pds-loader size="lg"></pds-loader>`,
    });
    const svg = page.root?.shadowRoot?.querySelector('svg');

    expect(svg).toEqualAttribute('style', 'height: 64px; width: 64px;');
  });

  describe('an unknown size', () => {
    let warn: jest.SpyInstance;
    beforeEach(() => {
      warn = jest.spyOn(console, 'warn').mockImplementation(() => undefined);
    });
    afterEach(() => warn.mockRestore());

    it.each(['small', 'auto', 'large', 'constructor', 'size2', '24bananas', '60', '1e2'])('renders "%s" at md and warns', async size => {
      const page = await newSpecPage({
        components: [PdsLoader],
        html: `<pds-loader size="${size}"></pds-loader>`,
      });
      const svg = page.root?.shadowRoot?.querySelector('svg');

      expect(svg).toEqualAttribute('style', 'height: 48px; width: 48px;');
      expect(warn).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledWith(`pds-loader: invalid size "${size}", using md`);
    });

    it('takes a custom property as a length, without warning', async () => {
      const page = await newSpecPage({
        components: [PdsLoader],
        html: `<pds-loader size="var(--pine-dimension-sm)"></pds-loader>`,
      });
      const svg = page.root?.shadowRoot?.querySelector('svg');

      expect(svg).toEqualAttribute('style', 'height: var(--pine-dimension-sm); width: var(--pine-dimension-sm);');
      expect(warn).not.toHaveBeenCalled();
    });

    it.each([
      'calc(var(--pine-dimension-md) + var(--pine-dimension-xs))',
      'calc(var(--pine-dimension-md)\n  + var(--pine-dimension-xs))',
      'max(var(--a), var(--b))',
      '1.5rem',
      '+24px',
      '1e2px',
      '.5em',
      '10dvh',
      '50%',
    ])(
      'takes "%s" as a length, without warning',
      async size => {
        const page = await newSpecPage({
          components: [PdsLoader],
          html: `<pds-loader size="${size}"></pds-loader>`,
        });

        expect(page.root?.shadowRoot?.querySelector('svg')).toEqualAttribute('style', `height: ${size}; width: ${size};`);
        expect(warn).not.toHaveBeenCalled();
      },
    );

    it('rejects a long run of digits with no unit in linear time', async () => {
      // Quadratic backtracking took seconds at this length; a linear check takes well under a millisecond.
      const size = `${'1'.repeat(50000)}!`;
      const started = performance.now();
      const page = await newSpecPage({
        components: [PdsLoader],
        html: `<pds-loader size="${size}"></pds-loader>`,
      });

      expect(performance.now() - started).toBeLessThan(1000);
      expect(page.root?.shadowRoot?.querySelector('svg')).toEqualAttribute('style', 'height: 48px; width: 48px;');
      expect(warn).toHaveBeenCalledTimes(1);
    });

    it('warns again when changed to another unknown size', async () => {
      const page = await newSpecPage({
        components: [PdsLoader],
        html: `<pds-loader size="small"></pds-loader>`,
      });
      expect(warn).toHaveBeenCalledTimes(1);

      page.root!.size = 'tiny';
      await page.waitForChanges();

      expect(warn).toHaveBeenCalledTimes(2);
      expect(warn).toHaveBeenLastCalledWith('pds-loader: invalid size "tiny", using md');
      expect(page.root?.shadowRoot?.querySelector('svg')).toEqualAttribute('style', 'height: 48px; width: 48px;');
    });

    it("doesn't warn for the typing variant, which ignores size, until it becomes a spinner", async () => {
      const page = await newSpecPage({
        components: [PdsLoader],
        html: `<pds-loader variant="typing" size="small"></pds-loader>`,
      });
      expect(warn).not.toHaveBeenCalled();

      page.root!.variant = 'spinner';
      await page.waitForChanges();

      expect(warn).toHaveBeenCalledWith('pds-loader: invalid size "small", using md');
    });
  });

  it('shows label when show-label prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsLoader],
      html: `<pds-loader show-label="true"></pds-loader>`,
    });
    const label = page.root?.shadowRoot?.querySelector('.pds-loader__label');

    expect(label).not.toHaveClass('pds-loader--hidden');
  });

  it('exposes loader-svg part for color customization', async () => {
    const page = await newSpecPage({
      components: [PdsLoader],
      html: `<pds-loader variant="spinner"></pds-loader>`,
    });

    const svg = page.root?.shadowRoot?.querySelector('svg[part="loader-svg"]');
    expect(svg).toBeTruthy();
    expect(svg?.getAttribute('part')).toBe('loader-svg');
  });

  it('does not expose loader-svg part for typing variant', async () => {
    const page = await newSpecPage({
      components: [PdsLoader],
      html: `<pds-loader variant="typing"></pds-loader>`,
    });

    const svg = page.root?.shadowRoot?.querySelector('svg[part="loader-svg"]');
    expect(svg).toBeNull();

    const typingContainer = page.root?.shadowRoot?.querySelector('.pds-loader--typing');
    expect(typingContainer).toBeTruthy();
  });

  it('renders spinner variant with correct HTML structure including parts', async () => {
    const page = await newSpecPage({
      components: [PdsLoader],
      html: `<pds-loader variant="spinner" is-loading="true"></pds-loader>`,
    });

    expect(page.root).toEqualHtml(`
      <pds-loader aria-busy="true" aria-live="polite" class="pds-loader" is-loading="true" size="md" variant="spinner">
        <mock:shadow-root>
          <div class="pds-loader--spinner">
            <svg fill="none" part="loader-svg" viewBox="0 0 200 200" style="height: 48px; width: 48px;">
              <defs>
                <linearGradient id="spinner-secondHalf">
                  <stop offset="0%" stop-color="currentColor" stop-opacity="0"></stop>
                  <stop offset="100%" stop-color="currentColor" stop-opacity="0.5"></stop>
                </linearGradient>
                <linearGradient id="spinner-firstHalf">
                  <stop offset="0%" stop-color="currentColor" stop-opacity="1"></stop>
                  <stop offset="100%" stop-color="currentColor" stop-opacity="0.5"></stop>
                </linearGradient>
              </defs>
              <g class="pds-loader__spinner-path">
                <path d="M 4 100 A 96 96 0 0 1 196 100" stroke="url(#spinner-secondHalf)"></path>
                <path d="M 196 100 A 96 96 0 0 1 4 100" stroke="url(#spinner-firstHalf)"></path>
                <path d="M 4 100 A 96 96 0 0 1 4 98" stroke="currentColor" stroke-linecap="round"></path>
              </g>
            </svg>
          </div>
          <div class="pds-loader--hidden pds-loader__label">
            <slot name="label">
              Loading...
            </slot>
          </div>
        </mock:shadow-root>
      </pds-loader>
    `);
  });
});
