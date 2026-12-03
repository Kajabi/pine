import { newSpecPage, SpecPage } from '@stencil/core/testing';
import { PdsAvatar } from '../pds-avatar';

import { checkCircleFilled, userFilled } from '@pine-ds/icons/icons';

describe('pds-avatar', () => {
  it('renders a default avatar', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar></pds-avatar>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar" size="lg" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px;">
            <pds-icon aria-hidden="true" color="var(--pine-color-brand)" icon="${userFilled}" size="33.53%"></pds-icon>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('does not write component-id onto the host id', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar component-id="test"></pds-avatar>`,
    });

    expect(page.root).toEqualHtml(`
      <pds-avatar component-id="test" class="pds-avatar" size="lg" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px;">
            <pds-icon aria-hidden="true" color="var(--pine-color-brand)" icon="${userFilled}" size="33.53%"></pds-icon>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('keeps an author-set id even when component-id is also set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar id="author-id" component-id="test"></pds-avatar>`,
    });

    expect(page.root?.id).toBe('author-id');
  });

  it('renders the admin variant of avatar when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar variant="admin"></pds-avatar>`
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar pds-avatar--admin" size="lg" variant="admin">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px">
            <pds-icon aria-hidden="true" color="var(--pine-color-brand)" icon="${userFilled}" size="33.53%"></pds-icon>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders badge when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar badge="true"></pds-avatar>`
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar" badge="true" size="lg" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px;">
            <pds-icon aria-hidden="true" color="var(--pine-color-brand)" icon="${userFilled}" size="33.53%"></pds-icon>
            <pds-icon aria-label="Verified" class="pds-avatar__badge" color="var(--pine-color-purple-600)" icon="${checkCircleFilled}" size="33.53%"></pds-icon>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders avatar with a custom size when CSS custom prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar size="128px"></pds-avatar>`
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar" size="128px" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 128px; width: 128px">
            <pds-icon aria-hidden="true" color="var(--pine-color-brand)" icon="${userFilled}" size="33.53%"></pds-icon>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders an image when image prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar image="https://placehold.co/64x64" size="lg"></pds-avatar>`
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar pds-avatar--has-image" image="https://placehold.co/64x64" size="lg" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px;">
            <img src="https://placehold.co/64x64"/>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders image alt when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar alt="Customer Profile" image="https://placehold.co/64x64" size="lg"></pds-avatar>`
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar pds-avatar--has-image" alt="Customer Profile" image="https://placehold.co/64x64" size="lg" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px;">
            <img alt="Customer Profile" src="https://placehold.co/64x64"/>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders both an image and badge when props are set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar badge="true" alt="Customer Profile" image="https://placehold.co/64x64" size="lg"></pds-avatar>`
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar pds-avatar--has-image" badge="true" alt="Customer Profile" image="https://placehold.co/64x64" size="lg" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px">
            <img alt="Customer Profile" src="https://placehold.co/64x64"/>
            <pds-icon aria-label="Verified" class="pds-avatar__badge" color="var(--pine-color-purple-600)" icon="${checkCircleFilled}" size="33.53%"></pds-icon>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders avatar with a preset size when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar size="xl"></pds-avatar>`
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar" size="xl" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 64px; width: 64px;">
            <pds-icon aria-hidden="true" color="var(--pine-color-brand)" icon="${userFilled}" size="33.53%"></pds-icon>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders avatar as a button when dropdown prop is true', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar dropdown="true"></pds-avatar>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar" dropdown="true" size="lg" variant="customer">
        <mock:shadow-root>
          <button aria-label="Avatar dropdown trigger" class="pds-avatar__button" part="button" type="button">
            <div part="asset-wrapper" style="height: 56px; width: 56px;">
              <pds-icon aria-hidden="true" color="var(--pine-color-brand)" icon="${userFilled}" size="33.53%"></pds-icon>
            </div>
          </button>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders avatar without button when dropdown prop is false', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar dropdown="false"></pds-avatar>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar" dropdown="false" size="lg" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px;">
            <pds-icon aria-hidden="true" color="var(--pine-color-brand)" icon="${userFilled}" size="33.53%"></pds-icon>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders initials when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar initials="KJ"></pds-avatar>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar pds-avatar--has-initials" initials="KJ" size="lg" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px;">
            <svg class="pds-avatar__initials" part="initials" viewBox="0 0 32 32">
              <text x="16" y="20">KJ</text>
            </svg>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders image over initials when both are provided', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar image="https://placehold.co/64x64" initials="KJ"></pds-avatar>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar pds-avatar--has-image pds-avatar--has-initials" image="https://placehold.co/64x64" initials="KJ" size="lg" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px;">
            <img src="https://placehold.co/64x64"/>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  it('renders initials with badge when both props are set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar initials="KJ" badge="true"></pds-avatar>`,
    });
    expect(page.root).toEqualHtml(`
      <pds-avatar class="pds-avatar pds-avatar--has-initials" initials="KJ" badge="true" size="lg" variant="customer">
        <mock:shadow-root>
          <div part="asset-wrapper" style="height: 56px; width: 56px;">
            <svg class="pds-avatar__initials" part="initials" viewBox="0 0 32 32">
              <text x="16" y="20">KJ</text>
            </svg>
            <pds-icon aria-label="Verified" class="pds-avatar__badge" color="var(--pine-color-purple-600)" icon="${checkCircleFilled}" size="33.53%"></pds-icon>
          </div>
        </mock:shadow-root>
      </pds-avatar>
    `);
  });

  describe('i18n (triggerLabel prop)', () => {
    const triggerLabelOf = (page: { root: HTMLElement }) =>
      page.root.shadowRoot.querySelector('.pds-avatar__button')?.getAttribute('aria-label');

    it('defaults the dropdown-trigger aria-label to English', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar dropdown="true"></pds-avatar>`,
      });
      expect(triggerLabelOf(page)).toBe('Avatar dropdown trigger');
    });

    it('uses a translated trigger-label when provided', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar dropdown="true" trigger-label="Menú de la cuenta"></pds-avatar>`,
      });
      expect(triggerLabelOf(page)).toBe('Menú de la cuenta');
    });
  });

  it('does not render a status indicator by default', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar></pds-avatar>`,
    });

    expect(page.root.shadowRoot.querySelector('[part="status"]')).toBeNull();
  });

  it('renders a status indicator and reflects the status attribute when status is set', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar status="online"></pds-avatar>`,
    });

    const status = page.root.shadowRoot.querySelector('[part="status"]');
    expect(status).not.toBeNull();
    expect(status.getAttribute('aria-label')).toBe('online status');
    expect(status.getAttribute('role')).toBe('img');
    expect(page.root.getAttribute('status')).toBe('online');
  });

  it.each(['away', 'offline'])('renders and reflects the "%s" status', async (status) => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar status="${status}"></pds-avatar>`,
    });

    const dot = page.root.shadowRoot.querySelector('[part="status"]');
    expect(dot).not.toBeNull();
    expect(dot.getAttribute('aria-label')).toBe(`${status} status`);
    expect(page.root.getAttribute('status')).toBe(status);
  });

  it('adds the status-ring class only when statusRing is set alongside status', async () => {
    const withRing = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar status="away" status-ring="true"></pds-avatar>`,
    });
    expect(withRing.root.classList.contains('pds-avatar--status-ring')).toBe(true);

    const ringWithoutStatus = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar status-ring="true"></pds-avatar>`,
    });
    expect(ringWithoutStatus.root.classList.contains('pds-avatar--status-ring')).toBe(false);
  });

  it('uses a translated statusLabel for the status aria-label when provided', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar status="online" status-label="en línea"></pds-avatar>`,
    });

    expect(page.root.shadowRoot.querySelector('[part="status"]').getAttribute('aria-label')).toBe('en línea');
  });

  it('gives status precedence over badge (they share the same corner)', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar badge="true" status="online"></pds-avatar>`,
    });

    expect(page.root.shadowRoot.querySelector('.pds-avatar__status')).not.toBeNull();
    expect(page.root.shadowRoot.querySelector('.pds-avatar__badge')).toBeNull();
  });

  it('marks the status dot decorative inside a dropdown trigger', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar dropdown="true" status="online"></pds-avatar>`,
    });

    const dot = page.root.shadowRoot.querySelector('[part="status"]');
    expect(dot.getAttribute('aria-hidden')).toBe('true');
    expect(dot.hasAttribute('aria-label')).toBe(false);
    expect(dot.hasAttribute('role')).toBe(false);
  });

  it('exposes an "initials" shadow part so consumers can restyle the initials', async () => {
    const page = await newSpecPage({
      components: [PdsAvatar],
      html: `<pds-avatar initials="QJ"></pds-avatar>`,
    });

    const initials = page.root.shadowRoot.querySelector('[part="initials"]');
    expect(initials).not.toBeNull();
    expect(initials.tagName.toLowerCase()).toBe('svg');
    expect(initials.textContent).toContain('QJ');
  });

  describe('badge label', () => {
    it('labels the badge "Verified" by default', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar badge="true"></pds-avatar>`,
      });
      expect(page.root.shadowRoot.querySelector('.pds-avatar__badge').getAttribute('aria-label')).toBe('Verified');
    });

    it('uses a custom badge-label in place of the default', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar badge="true" badge-label="Vérifié"></pds-avatar>`,
      });
      expect(page.root.shadowRoot.querySelector('.pds-avatar__badge').getAttribute('aria-label')).toBe('Vérifié');
    });

    it('makes the badge decorative when badge-label is empty', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar badge="true" badge-label=""></pds-avatar>`,
      });
      const badge = page.root.shadowRoot.querySelector('.pds-avatar__badge');
      expect(badge.getAttribute('aria-hidden')).toBe('true');
      expect(badge.hasAttribute('aria-label')).toBe(false);
    });

    it('falls back to "Verified" when badgeLabel is cleared to undefined or null', async () => {
      for (const value of [undefined, null]) {
        const page = await newSpecPage({
          components: [PdsAvatar],
          html: `<pds-avatar badge="true" badge-label="Custom"></pds-avatar>`,
        });
        (page.root as HTMLPdsAvatarElement).badgeLabel = value as unknown as string;
        await page.waitForChanges();
        const badge = page.root.shadowRoot.querySelector('.pds-avatar__badge');
        expect(badge.getAttribute('aria-label')).toBe('Verified');
        expect(badge.hasAttribute('aria-hidden')).toBe(false);
      }
    });

    it('hides the badge inside a dropdown trigger, whose label owns the name', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar badge="true" dropdown="true"></pds-avatar>`,
      });
      const badge = page.root.shadowRoot.querySelector('.pds-avatar__badge');
      expect(badge.getAttribute('aria-hidden')).toBe('true');
      expect(badge.hasAttribute('aria-label')).toBe(false);
    });
  });

  describe('image fallback', () => {
    const imageOf = (avatar: Element) => avatar.shadowRoot.querySelector('img');

    const failImages = async (page: SpecPage, avatars: Element[] = [page.root]) => {
      avatars.forEach((avatar) => imageOf(avatar).dispatchEvent(new Event('error')));
      await page.waitForChanges();
    };

    const setImageState = (img: HTMLImageElement, state: Record<string, unknown>) => {
      Object.entries(state).forEach(([key, value]) => Object.defineProperty(img, key, { configurable: true, value }));
    };

    // `waitForChanges` returns at once while nothing is queued, so let a settled `decode()` run first.
    const afterDecode = async (page: SpecPage) => {
      await new Promise((resolve) => setTimeout(resolve));
      await page.waitForChanges();
    };

    // Renders an avatar whose image already reports `state` when the first-load check runs.
    const loadFinished = async (attributes: string, state: Record<string, unknown>) => {
      const page = await newSpecPage({ components: [PdsAvatar], html: `<pds-avatar ${attributes}></pds-avatar>` });
      setImageState(imageOf(page.root), state);
      page.rootInstance.componentDidLoad();
      await afterDecode(page);
      return page;
    };

    it('falls back to the initials, named by alt, when the image fails to load', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar alt="Jane Doe" image="/missing.png" initials="JD"></pds-avatar>`,
      });

      await failImages(page);

      expect(page.root).toEqualHtml(`
        <pds-avatar class="pds-avatar pds-avatar--has-initials" alt="Jane Doe" image="/missing.png" initials="JD" size="lg" variant="customer">
          <mock:shadow-root>
            <div part="asset-wrapper" style="height: 56px; width: 56px;">
              <svg aria-label="Jane Doe" class="pds-avatar__initials" part="initials" role="img" viewBox="0 0 32 32">
                <text aria-hidden="true" x="16" y="20">JD</text>
              </svg>
            </div>
          </mock:shadow-root>
        </pds-avatar>
      `);
    });

    it('falls back to the default icon, named by alt, when the image fails and there are no initials', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar alt="Jane Doe" image="/missing.png"></pds-avatar>`,
      });

      await failImages(page);

      expect(page.root).toEqualHtml(`
        <pds-avatar class="pds-avatar" alt="Jane Doe" image="/missing.png" size="lg" variant="customer">
          <mock:shadow-root>
            <div part="asset-wrapper" style="height: 56px; width: 56px;">
              <pds-icon aria-label="Jane Doe" color="var(--pine-color-brand)" icon="${userFilled}" size="33.53%"></pds-icon>
            </div>
          </mock:shadow-root>
        </pds-avatar>
      `);
    });

    it('falls back to what an avatar without an image shows when alt is unset', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar image="/missing.png" initials="JD"></pds-avatar><pds-avatar image="/missing.png"></pds-avatar>`,
      });
      const [withInitials, withIcon] = Array.from(page.body.querySelectorAll('pds-avatar'));

      await failImages(page, [withInitials, withIcon]);

      expect(withInitials.shadowRoot.querySelector('div')).toEqualHtml(`
        <div part="asset-wrapper" style="height: 56px; width: 56px;">
          <svg class="pds-avatar__initials" part="initials" viewBox="0 0 32 32">
            <text x="16" y="20">JD</text>
          </svg>
        </div>
      `);
      expect(withIcon.shadowRoot.querySelector('div')).toEqualHtml(`
        <div part="asset-wrapper" style="height: 56px; width: 56px;">
          <pds-icon aria-hidden="true" color="var(--pine-color-brand)" icon="${userFilled}" size="33.53%"></pds-icon>
        </div>
      `);
    });

    it('hides the fallback from assistive technology when alt is empty, as it hid the image', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar alt="" image="/missing.png" initials="JD"></pds-avatar><pds-avatar alt="" image="/missing.png"></pds-avatar>`,
      });
      const [withInitials, withIcon] = Array.from(page.body.querySelectorAll('pds-avatar'));

      await failImages(page, [withInitials, withIcon]);

      const initials = withInitials.shadowRoot.querySelector('[part="initials"]');
      expect(initials.getAttribute('aria-hidden')).toBe('true');
      expect(initials.hasAttribute('role')).toBe(false);
      expect(initials.hasAttribute('aria-label')).toBe(false);
      const icon = withIcon.shadowRoot.querySelector('pds-icon');
      expect(icon.getAttribute('aria-hidden')).toBe('true');
      expect(icon.hasAttribute('aria-label')).toBe(false);
    });

    it('keeps the image once it loads', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `<pds-avatar alt="Jane Doe" image="/a.png" initials="JD"></pds-avatar>`,
      });

      imageOf(page.root).dispatchEvent(new Event('load'));
      await page.waitForChanges();

      expect(imageOf(page.root).getAttribute('src')).toBe('/a.png');
      expect(page.root).toHaveClass('pds-avatar--has-image');
    });

    it('keeps the dropdown button, badge and status around the fallback', async () => {
      const page = await newSpecPage({
        components: [PdsAvatar],
        html: `
          <pds-avatar id="dropdown" alt="Jane Doe" badge="true" dropdown="true" image="/missing.png" initials="JD"></pds-avatar>
          <pds-avatar id="status" alt="Jane Doe" image="/missing.png" initials="JD" status="online" status-ring="true"></pds-avatar>
        `,
      });
      const dropdown = page.body.querySelector('#dropdown');
      const status = page.body.querySelector('#status');

      await failImages(page, [dropdown, status]);

      const button = dropdown.shadowRoot.querySelector('button');
      expect(button.getAttribute('aria-label')).toBe('Avatar dropdown trigger');
      expect(button.querySelector('[part="initials"]')).not.toBeNull();
      expect(button.querySelector('.pds-avatar__badge').getAttribute('aria-hidden')).toBe('true');
      expect(status.shadowRoot.querySelector('[part="initials"]')).not.toBeNull();
      expect(status.shadowRoot.querySelector('[part="status"]').getAttribute('aria-label')).toBe('online status');
      expect(status).toHaveClass('pds-avatar--status-ring');
    });

    describe('an image that finished before the component could listen', () => {
      it('falls back when the image already failed', async () => {
        const page = await loadFinished('alt="Jane Doe" image="/broken.png" initials="JD"', {
          complete: true,
          decode: () => Promise.reject(new Error('EncodingError')),
          naturalWidth: 0,
        });

        expect(imageOf(page.root)).toBeNull();
        expect(page.root.shadowRoot.querySelector('[part="initials"]').getAttribute('aria-label')).toBe('Jane Doe');
        expect(page.root).not.toHaveClass('pds-avatar--has-image');
      });

      it('keeps an image with no natural width that decodes, such as an SVG with no intrinsic size', async () => {
        const page = await loadFinished('image="/sizeless.svg" initials="JD"', { complete: true, decode: () => Promise.resolve(), naturalWidth: 0 });

        expect(imageOf(page.root).getAttribute('src')).toBe('/sizeless.svg');
      });

      it('keeps an image that already loaded without decoding it', async () => {
        const decode = jest.fn(() => Promise.reject(new Error('EncodingError')));
        const page = await loadFinished('image="/cached.png" initials="JD"', { complete: true, decode, naturalWidth: 40 });

        expect(decode).not.toHaveBeenCalled();
        expect(imageOf(page.root).getAttribute('src')).toBe('/cached.png');
      });

      it('leaves an image that is still loading to its native events', async () => {
        const decode = jest.fn(() => Promise.reject(new Error('EncodingError')));
        const page = await loadFinished('image="/slow.png" initials="JD"', { complete: false, decode, naturalWidth: 0 });

        expect(decode).not.toHaveBeenCalled();
        expect(imageOf(page.root).getAttribute('src')).toBe('/slow.png');
      });

      it('leaves an already-complete image to its native events when decode is unavailable', async () => {
        const page = await loadFinished('image="/broken.png" initials="JD"', { complete: true, decode: undefined, naturalWidth: 0 });

        expect(imageOf(page.root).getAttribute('src')).toBe('/broken.png');
      });

      it('drops a decode failure once the image has changed', async () => {
        const page = await newSpecPage({
          components: [PdsAvatar],
          html: `<pds-avatar image="/old.png" initials="JD"></pds-avatar>`,
        });
        let rejectDecode: () => void;
        setImageState(imageOf(page.root), {
          complete: true,
          decode: () => new Promise<void>((_, reject) => (rejectDecode = () => reject(new Error('EncodingError')))),
          naturalWidth: 0,
        });

        page.rootInstance.componentDidLoad();
        page.root.image = '/new.png';
        await page.waitForChanges();
        rejectDecode();
        await afterDecode(page);

        expect(imageOf(page.root).getAttribute('src')).toBe('/new.png');
        expect(page.root).toHaveClass('pds-avatar--has-image');
      });
      it('drops a decode failure once the image is cleared', async () => {
        const page = await newSpecPage({
          components: [PdsAvatar],
          html: `<pds-avatar alt="Jane Doe" image="/broken.png" initials="JD"></pds-avatar>`,
        });
        let rejectDecode: () => void;
        setImageState(imageOf(page.root), {
          complete: true,
          decode: () => new Promise<void>((_, reject) => (rejectDecode = () => reject(new Error('EncodingError')))),
          naturalWidth: 0,
        });

        page.rootInstance.componentDidLoad();
        page.root.image = null;
        await page.waitForChanges();
        rejectDecode();
        await afterDecode(page);

        expect(page.root.shadowRoot.querySelector('[part="initials"]').hasAttribute('aria-label')).toBe(false);
      });

      it('falls back when the image changes to the same URL as the browser resolves it before decoding settles', async () => {
        const page = await newSpecPage({
          components: [PdsAvatar],
          html: `<pds-avatar alt="Jane Doe" image="/broken.png" initials="JD"></pds-avatar>`,
        });
        let rejectDecode: () => void;
        setImageState(imageOf(page.root), {
          complete: true,
          decode: () => new Promise<void>((_, reject) => (rejectDecode = () => reject(new Error('EncodingError')))),
          naturalWidth: 0,
        });

        page.rootInstance.componentDidLoad();
        page.root.image = imageOf(page.root).src;
        await page.waitForChanges();
        rejectDecode();
        await afterDecode(page);

        expect(imageOf(page.root)).toBeNull();
        expect(page.root.shadowRoot.querySelector('[part="initials"]').getAttribute('aria-label')).toBe('Jane Doe');
      });
    });

    describe('a changed image', () => {
      it('tries the new image after the previous one failed', async () => {
        const page = await newSpecPage({
          components: [PdsAvatar],
          html: `<pds-avatar alt="Jane Doe" image="/missing.png" initials="JD"></pds-avatar>`,
        });
        await failImages(page);

        page.root.image = '/b.png';
        await page.waitForChanges();

        expect(imageOf(page.root).getAttribute('src')).toBe('/b.png');
        expect(imageOf(page.root).getAttribute('alt')).toBe('Jane Doe');
        expect(page.root.shadowRoot.querySelector('[part="initials"]')).toBeNull();
        expect(page.root).toHaveClass('pds-avatar--has-image');
      });

      it('ignores an error for the old image that arrives before the new one renders', async () => {
        const page = await newSpecPage({
          components: [PdsAvatar],
          html: `<pds-avatar image="/old.png" initials="JD"></pds-avatar>`,
        });

        page.root.image = '/new.png';
        imageOf(page.root).dispatchEvent(new Event('error'));
        await page.waitForChanges();

        expect(imageOf(page.root).getAttribute('src')).toBe('/new.png');
        expect(page.root).toHaveClass('pds-avatar--has-image');
      });

      it('tries an image again after it changes away and back', async () => {
        const page = await newSpecPage({
          components: [PdsAvatar],
          html: `<pds-avatar image="/a.png" initials="JD"></pds-avatar>`,
        });
        await failImages(page);

        page.root.image = '/b.png';
        await page.waitForChanges();
        page.root.image = '/a.png';
        await page.waitForChanges();

        expect(imageOf(page.root).getAttribute('src')).toBe('/a.png');
      });

      it('falls back when the new image is the same URL as the browser resolves it, and then fails', async () => {
        const page = await newSpecPage({
          components: [PdsAvatar],
          html: `<pds-avatar alt="Jane Doe" image="/a.png" initials="JD"></pds-avatar>`,
        });
        // Browsers read `src` back resolved, so Stencil leaves an equal URL unwritten.
        setImageState(imageOf(page.root), { src: 'https://example.com/a.png' });

        page.root.image = 'https://example.com/a.png';
        await page.waitForChanges();
        await failImages(page);

        expect(imageOf(page.root)).toBeNull();
        expect(page.root.shadowRoot.querySelector('[part="initials"]').getAttribute('aria-label')).toBe('Jane Doe');
      });

      it('shows what an avatar without an image shows once the image is cleared after a failure', async () => {
        const page = await newSpecPage({
          components: [PdsAvatar],
          html: `<pds-avatar alt="Jane Doe" image="/missing.png" initials="JD"></pds-avatar>`,
        });
        await failImages(page);

        page.root.image = null;
        await page.waitForChanges();

        const initials = page.root.shadowRoot.querySelector('[part="initials"]');
        expect(initials.hasAttribute('role')).toBe(false);
        expect(initials.hasAttribute('aria-label')).toBe(false);
      });
    });
  });
});
