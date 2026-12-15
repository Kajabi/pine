import { E2EPage, newE2EPage } from '@stencil/core/testing';
import { formatViolations, runAxe } from '../../../utils/test/axe';

const isSettled = () =>
  Array.from(document.querySelectorAll('pds-avatar')).every(
    (avatar) =>
      avatar.classList.contains('hydrated') &&
      Array.from(avatar.shadowRoot.querySelectorAll('img')).every((img) => img.complete) &&
      Array.from(avatar.shadowRoot.querySelectorAll('pds-icon')).every((icon) => icon.classList.contains('hydrated')),
  );

// Waits for every avatar's image to finish, then for the render a failure triggers and the
// fallback icon it may add.
const settle = async (page: E2EPage) => {
  await page.waitForFunction(isSettled);
  await page.waitForChanges();
  await page.waitForFunction(isSettled);
};

const svg = (attributes: string) =>
  'data:image/svg+xml,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${attributes}><rect width="64" height="64" fill="#c58b5a"/></svg>`);

describe('pds-avatar', () => {
  it('renders', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar></pds-avatar>');

    const element = await page.find('pds-avatar');
    expect(element).toHaveClass('hydrated');
  });

  it('renders admin variant with correct class', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar variant="admin"></pds-avatar>');

    const component = await page.find('pds-avatar');
    expect(component).toHaveClass('pds-avatar--admin');
  });

  it('renders avatar with size prop and correct corresponding style', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar size="xl"></pds-avatar>');

    const div = (await page.find('pds-avatar')).shadowRoot.querySelector('div');
    expect(div).toEqualAttribute('style', 'height: 64px; width: 64px;');
  });

  it('rounds the badge fully', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar badge="true"></pds-avatar>');

    const radius = await page.$eval('pds-avatar', (el) => getComputedStyle(el.shadowRoot.querySelector('.pds-avatar__badge')).borderRadius);

    expect(radius).toBe('9999px');
  });

  it('should render image when prop is set and not render default icon', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar image="https://placehold.co/64x64"></pds-avatar>');

    const image = await page.find('pds-avatar >>> img');

    await page.waitForChanges();
    expect(image).not.toBeNull();

    const avatar = await page.find('pds-avatar');
    expect(avatar.shadowRoot.querySelector('pds-icon')).toBeNull();
  });

  it('restores the default size and variant when those attributes are removed', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar size="xs" variant="admin"></pds-avatar>');
    const element = await page.find('pds-avatar');

    element.removeAttribute('size');
    element.removeAttribute('variant');
    await page.waitForChanges();

    expect(element).toEqualAttribute('size', 'lg');
    expect(element).toEqualAttribute('variant', 'customer');
  });

  it('takes a new size and variant after the default attributes are removed', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar></pds-avatar>');
    const element = await page.find('pds-avatar');

    // The attributes hold Pine's reflected defaults, the case a Turbo morph hits.
    element.removeAttribute('size');
    element.removeAttribute('variant');
    await page.waitForChanges();

    expect(element).toEqualAttribute('size', 'lg');
    expect(element).toEqualAttribute('variant', 'customer');

    element.setProperty('size', 'xs');
    element.setProperty('variant', 'admin');
    await page.waitForChanges();

    expect(await element.getProperty('size')).toBe('xs');
    expect(await element.getProperty('variant')).toBe('admin');
    expect(element).toEqualAttribute('size', 'xs');
    expect(element).toEqualAttribute('variant', 'admin');
  });

  // A null write strips the reflected attribute; it mustn't make the next write fall back too.
  it('resets size and variant set to null, and takes the next value', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar size="xs" variant="admin"></pds-avatar>');
    const element = await page.find('pds-avatar');

    element.setProperty('size', null);
    element.setProperty('variant', null);
    await page.waitForChanges();

    expect(await element.getProperty('size')).toBe('lg');
    expect(await element.getProperty('variant')).toBe('customer');
    expect(element).toEqualAttribute('size', 'lg');
    expect(element).toEqualAttribute('variant', 'customer');

    element.setProperty('size', 'sm');
    element.setProperty('variant', 'admin');
    await page.waitForChanges();

    expect(await element.getProperty('size')).toBe('sm');
    expect(await element.getProperty('variant')).toBe('admin');
  });
});

describe('pds-avatar accessibility', () => {
  it('has no axe violations', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar image="/avatar.jpg" alt="Jane Doe"></pds-avatar>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('has no axe violations without an image', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar></pds-avatar><pds-avatar dropdown></pds-avatar>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-avatar badge label', () => {
  it('gives the badge an accessible name', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar badge="true"></pds-avatar>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });

  it('has no axe violations with initials and a badge', async () => {
    const page = await newE2EPage();
    await page.setContent('<pds-avatar badge="true" initials="QJ"></pds-avatar>');
    const violations = await runAxe(page);
    expect(formatViolations(violations)).toBe('');
  });
});

describe('pds-avatar image fallback', () => {
  const good = svg('width="64" height="64"');
  // A data URL that is not an image, so it fails to decode without a network request.
  const broken = 'data:image/png;base64,bm90LWFuLWltYWdl';

  const shownBy = (page: E2EPage, selector: string) =>
    page.$eval(selector, (avatar) => {
      const shown = avatar.shadowRoot.querySelector('[part="asset-wrapper"]').firstElementChild;
      return {
        hasImageClass: avatar.classList.contains('pds-avatar--has-image'),
        tag: shown.tagName.toLowerCase(),
      };
    });

  // The full tree, since the `interestingOnly` filter drops a named image that has children,
  // such as a labelled `pds-icon`.
  const namedNodes = async (page: E2EPage, selector: string) => {
    const snapshot = await page.accessibility.snapshot({ root: await page.$(selector), interestingOnly: false });
    const nodes: string[] = [];
    const walk = (node: typeof snapshot) => {
      if (!node) return;
      if (node.name && node.role !== 'InlineTextBox') nodes.push(`${node.role} "${node.name}"`);
      (node.children ?? []).forEach(walk);
    };
    walk(snapshot);
    return nodes;
  };

  // Loads `image` once outside the avatar before appending it, so its own image finds the
  // result cached. `swallowErrors` keeps the image's native `error` from reaching the component.
  const appendAfterPreload = (page: E2EPage, attributes: Record<string, string>, { swallowErrors = false } = {}) =>
    page.evaluate(
      async (attrs, swallow) => {
        await new Promise((resolve) => {
          const preload = new Image();
          preload.onload = preload.onerror = resolve;
          preload.src = attrs.image;
        });
        const avatar = document.createElement('pds-avatar');
        if (swallow) avatar.shadowRoot.addEventListener('error', (event) => event.stopPropagation(), true);
        Object.entries(attrs).forEach(([name, value]) => avatar.setAttribute(name, value));
        document.body.appendChild(avatar);
      },
      attributes,
      swallowErrors,
    );

  const backgroundOf = (page: E2EPage, selector: string) =>
    page.$eval(selector, (avatar) => getComputedStyle(avatar.shadowRoot.querySelector('[part="asset-wrapper"]')).backgroundColor);

  it.each(['light', 'dark'])('falls back to the initials, or the default icon without them, when the image fails to load (%s)', async (theme) => {
    const page = await newE2EPage();
    await page.setContent(`
        <div data-theme="${theme}">
          <pds-avatar id="initials" alt="Jane Doe" image="${broken}" initials="JD"></pds-avatar>
          <pds-avatar id="icon" alt="Jane Doe" image="${broken}"></pds-avatar>
          <pds-avatar id="without-image" initials="JD"></pds-avatar>
        </div>
      `);
    await settle(page);

    expect(await shownBy(page, '#initials')).toEqual({ hasImageClass: false, tag: 'svg' });
    expect(await shownBy(page, '#icon')).toEqual({ hasImageClass: false, tag: 'pds-icon' });
    const background = theme === 'dark' ? 'rgb(26, 26, 25)' : 'rgb(252, 252, 252)';
    expect(await backgroundOf(page, '#without-image')).toBe(background);
    expect(await backgroundOf(page, '#initials')).toBe(background);
    expect(await backgroundOf(page, '#icon')).toBe(background);
    expect(await namedNodes(page, '#initials')).toEqual(['image "Jane Doe"']);
    expect(await namedNodes(page, '#icon')).toEqual(['image "Jane Doe"']);
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it('shows what an avatar without an image shows when a failed image has no alt', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-avatar id="initials" image="${broken}" initials="JD"></pds-avatar>
      <pds-avatar id="icon" image="${broken}"></pds-avatar>
    `);
    await settle(page);

    expect(await namedNodes(page, '#initials')).toEqual(['StaticText "JD"']);
    expect(await namedNodes(page, '#icon')).toEqual([]);
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it.each([
    ['initials', 'initials="JD"'],
    ['default icon', ''],
  ])('keeps the dropdown trigger, badge and status working around the %s fallback', async (_, initials) => {
    const page = await newE2EPage();
    await page.setContent(`
      <pds-avatar id="dropdown" alt="Jane Doe" badge="true" dropdown="true" image="${broken}" ${initials} trigger-label="Account menu"></pds-avatar>
      <pds-avatar id="badge" alt="Jane Doe" badge="true" image="${broken}" ${initials}></pds-avatar>
      <pds-avatar id="status" alt="Jane Doe" image="${broken}" ${initials} status="online" status-ring="true"></pds-avatar>
    `);
    await settle(page);

    expect(await namedNodes(page, '#dropdown')).toEqual(['button "Account menu"', 'image "Jane Doe"']);
    expect(await namedNodes(page, '#badge')).toEqual(['image "Jane Doe"', 'image "Verified"']);
    expect(await namedNodes(page, '#status')).toEqual(['image "Jane Doe"', 'image "online status"']);
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it('falls back when the image already failed before the component could listen', async () => {
    const page = await newE2EPage();
    // A cached failure is settled before the badge icon loads and lets the first-load check run;
    // the error event is swallowed, so only that check can find it.
    await page.setContent('<div></div>');
    await appendAfterPreload(page, { alt: 'Jane Doe', badge: 'true', image: broken, initials: 'JD' }, { swallowErrors: true });
    await settle(page);

    expect(await shownBy(page, 'pds-avatar')).toEqual({ hasImageClass: false, tag: 'svg' });
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it('falls back when an already-failed image changes to the same URL spelled differently before decoding settles', async () => {
    const page = await newE2EPage();
    await page.setContent('<div></div>');
    // Holds every `decode()` back until the test settles it, so the change lands first.
    await page.evaluate(() => {
      const { decode } = HTMLImageElement.prototype;
      HTMLImageElement.prototype.decode = function () {
        return new Promise((resolve, reject) => ((window as unknown as { settleDecode: () => void }).settleDecode = () => decode.call(this).then(resolve, reject)));
      };
    });
    await appendAfterPreload(page, { alt: 'Jane Doe', badge: 'true', image: broken.replace('data:', 'DATA:'), initials: 'JD' }, { swallowErrors: true });
    await page.waitForFunction(() => typeof (window as unknown as { settleDecode?: () => void }).settleDecode === 'function');

    await page.$eval('pds-avatar', (avatar: HTMLPdsAvatarElement, src) => (avatar.image = src), broken);
    await page.waitForChanges();
    await page.evaluate(() => (window as unknown as { settleDecode: () => void }).settleDecode());
    await settle(page);

    expect(await shownBy(page, 'pds-avatar')).toEqual({ hasImageClass: false, tag: 'svg' });
  });

  it('keeps an image that is already loaded on first render', async () => {
    const page = await newE2EPage();
    await page.setContent('<div></div>');
    await appendAfterPreload(page, { image: good, initials: 'JD' });
    await settle(page);

    expect(await shownBy(page, 'pds-avatar')).toEqual({ hasImageClass: true, tag: 'img' });
  });

  it('tries a new image after the previous one failed', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-avatar alt="Jane Doe" image="${broken}" initials="JD"></pds-avatar>`);
    await settle(page);
    expect(await shownBy(page, 'pds-avatar')).toEqual({ hasImageClass: false, tag: 'svg' });

    await page.$eval('pds-avatar', (avatar: HTMLPdsAvatarElement, src) => (avatar.image = src), good);
    await settle(page);

    expect(await shownBy(page, 'pds-avatar')).toEqual({ hasImageClass: true, tag: 'img' });
    expect(await page.$eval('pds-avatar', (avatar) => avatar.shadowRoot.querySelector('img').naturalWidth)).toBe(64);
    expect(await namedNodes(page, 'pds-avatar')).toEqual(['image "Jane Doe"']);
  });

  it('falls back when the image changes to the same URL spelled differently and then fails', async () => {
    const page = await newE2EPage();
    // `img.src` reads an uppercase scheme back lowercased, so Stencil leaves the new spelling unwritten.
    const upperCased = good.replace('data:', 'DATA:');
    await page.setContent(`<pds-avatar alt="Jane Doe" image="${upperCased}" initials="JD"></pds-avatar>`);
    await settle(page);

    await page.$eval('pds-avatar', (avatar: HTMLPdsAvatarElement, src) => (avatar.image = src), good);
    await page.waitForChanges();
    expect(await page.$eval('pds-avatar', (avatar) => avatar.shadowRoot.querySelector('img').getAttribute('src'))).toBe(upperCased);
    await page.$eval('pds-avatar', (avatar) => avatar.shadowRoot.querySelector('img').dispatchEvent(new Event('error')));
    await settle(page);

    expect(await shownBy(page, 'pds-avatar')).toEqual({ hasImageClass: false, tag: 'svg' });
    expect(await namedNodes(page, 'pds-avatar')).toEqual(['image "Jane Doe"']);
  });

  it('ignores an error for the old image that arrives before the new image renders', async () => {
    const page = await newE2EPage();
    await page.setContent(`<pds-avatar alt="Jane Doe" image="${good}" initials="JD"></pds-avatar>`);
    await settle(page);

    await page.$eval(
      'pds-avatar',
      (avatar: HTMLPdsAvatarElement, src) => {
        const img = avatar.shadowRoot.querySelector('img');
        avatar.image = src;
        img.dispatchEvent(new Event('error'));
      },
      svg('width="32" height="32"'),
    );
    await settle(page);

    expect(await shownBy(page, 'pds-avatar')).toEqual({ hasImageClass: true, tag: 'img' });
    expect(await page.$eval('pds-avatar', (avatar) => avatar.shadowRoot.querySelector('img').naturalWidth)).toBe(32);
  });
});

describe('pds-avatar layout', () => {
  const variants = {
    icon: '',
    image: `image="${svg('width="64" height="64"')}" alt="Jane Doe"`,
    initials: 'initials="JD"',
    dropdown: 'dropdown="true"',
  };
  const font = 'font: 14px/21px sans-serif';
  const text = '<div>Jane Doe<br>jane@example.com<br>Member</div>';

  it('sizes the host to the avatar it draws', async () => {
    const page = await newE2EPage();
    const avatars = ['sm', 'xl', '12px'].flatMap((size) =>
      Object.entries(variants).map(([name, attributes]) => `<div><pds-avatar data-name="${name} ${size}" size="${size}" ${attributes}></pds-avatar></div>`),
    );
    await page.setContent(`<div style="${font}">${avatars.join('')}</div>`);
    await settle(page);

    const mismatches = await page.$$eval('pds-avatar', (elements) =>
      elements.flatMap((avatar: HTMLElement) => {
        const host = avatar.getBoundingClientRect();
        const graphic = avatar.shadowRoot.querySelector('[part="asset-wrapper"]').getBoundingClientRect();
        const same = host.width === graphic.width && host.height === graphic.height;
        return same ? [] : [`${avatar.dataset.name}: host ${host.width}×${host.height}, graphic ${graphic.width}×${graphic.height}`];
      }),
    );

    expect(mismatches).toEqual([]);
    expect(formatViolations(await runAxe(page))).toBe('');
  });

  it('centers the avatar in a flex row beside taller text', async () => {
    const page = await newE2EPage();
    const rows = Object.entries(variants).map(
      ([name, attributes]) => `<div style="display: flex; align-items: center"><pds-avatar data-name="${name}" size="sm" ${attributes}></pds-avatar>${text}</div>`,
    );
    await page.setContent(`<div style="${font}">${rows.join('')}</div>`);
    await settle(page);

    const offsets = await page.$$eval('pds-avatar', (elements) =>
      elements.map((avatar: HTMLElement) => {
        const graphic = avatar.shadowRoot.querySelector('[part="asset-wrapper"]').getBoundingClientRect();
        const row = avatar.parentElement.getBoundingClientRect();
        return `${avatar.dataset.name}: ${Math.round(graphic.top + graphic.height / 2 - (row.top + row.height / 2))}`;
      }),
    );

    expect(offsets).toEqual(Object.keys(variants).map((name) => `${name}: 0`));
  });

  // A flex host or a block-level wrapper would also fit the host to the avatar, but once the
  // host is stretched, both ignore text-align, and a flex host also stretches the dropdown button.
  it('keeps the dropdown button and text-align centering when a row or cell stretches the host', async () => {
    const page = await newE2EPage();
    await page.setContent(`
      <div style="${font}">
        <div style="display: flex"><pds-avatar id="dropdown" size="sm" dropdown="true"></pds-avatar>${text}</div>
        <div style="display: grid; grid-template-columns: 200px; text-align: center"><pds-avatar id="centered" size="sm" initials="JD"></pds-avatar></div>
      </div>
    `);
    await settle(page);

    const button = await page.$eval('#dropdown', (avatar) => {
      const { width, height } = avatar.shadowRoot.querySelector('button').getBoundingClientRect();
      return `${width}×${height}`;
    });
    const offset = await page.$eval('#centered', (avatar) => {
      const graphic = avatar.shadowRoot.querySelector('[part="asset-wrapper"]').getBoundingClientRect();
      const cell = avatar.getBoundingClientRect();
      return `${Math.round(graphic.left + graphic.width / 2 - (cell.left + cell.width / 2))}`;
    });

    expect(button).toBe('32×32');
    expect(offset).toBe('0');
  });
});
