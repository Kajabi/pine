import { html } from 'lit';
import { useEffect } from 'storybook/preview-api';
import './palette-proposed.css';
import './palette-review.css';

/*
 * Foundations/Palette review (FLEX-9994): today's palette beside the proposed one,
 * light and dark, on stand-in components. Proposed values live in
 * palette-proposed.css, scoped to .palette-proposed, so nothing here ships.
 */

const GREY_TODAY = ['050', '100', '150', '200', '300', '400', '500', '600', '700', '800', null, '900', '950'];
const GREY_PROPOSED = ['050', '100', '150', '200', '300', '400', '500', '600', '700', '800', '850', '900', '950'];
const STEPS = ['050', '100', '150', '200', '300', '400', '500', '600', '700', '800', '900', '950'];
const SCALES = [
  ['red', 'red'], ['mercury', 'orange'], ['yellow', 'amber'], ['green', 'green'],
  ['teal', 'teal'], ['blue', 'blue'], ['purple', 'indigo'], ['pink', 'pink'],
  ['sky', 'sky'], ['forest', 'emerald'], ['lime', 'lime'], ['magenta', 'fuchsia'], ['salmon', 'rose'],
];
const SENTIMENTS = ['success', 'warning', 'danger', 'info', 'accent'];
const ALERTS = [
  ['info', 'Heads up', 'Your changes are saved as a draft.'],
  ['success', 'Published', 'Your offer is live.'],
  ['warning', 'Expiring soon', 'Your card expires this month.'],
  ['danger', 'Payment failed', 'We couldn’t charge your card.'],
];

// ---------------------------------------------------------------------------
// Swatches
// ---------------------------------------------------------------------------

const swatchRow = (name, steps) => html`
  <div class="pr-ramp" role="list">
    ${steps.map((step) =>
      step === null
        ? html`<div class="pr-swatch pr-swatch--empty" aria-hidden="true"></div>`
        : html`
        <div class="pr-swatch" role="listitem">
          <span class="pr-swatch__chip" style="background: var(--pine-color-${name}-${step})"></span>
          <span class="pr-swatch__step">${step}</span>
          <span class="pr-swatch__value" data-pr-value="--pine-color-${name}-${step}"></span>
        </div>
      `,
    )}
  </div>
`;

const greyRamps = () => html`
  <section class="pr-section" aria-labelledby="pr-greys">
    <h2 id="pr-greys" class="pr-section__title">Grey ramp</h2>
    <p class="pr-section__lede">
      Tailwind v4 neutral, keeping Pine’s step names (100 is Tailwind 50, 150 is Tailwind 100, 200 and up match by name), plus a new 850 for dark hover.
    </p>
    <div class="pr-ramp-row">
      <span class="pr-ramp-row__label">Today</span>
      ${swatchRow('grey', GREY_TODAY)}
    </div>
    <div class="pr-ramp-row palette-proposed">
      <span class="pr-ramp-row__label">Proposed</span>
      ${swatchRow('grey', GREY_PROPOSED)}
    </div>
  </section>
`;

const colorScales = () => html`
  <section class="pr-section" aria-labelledby="pr-scales">
    <h2 id="pr-scales" class="pr-section__title">Color scales</h2>
    <p class="pr-section__lede">
      The other 13 names stay as real scales (14 with grey), each swapped to its nearest Tailwind v4 family at the same step offset as grey. 050 is new at L 0.99 and half of Tailwind 50’s chroma. Chroma is clamped to the sRGB edge, keeping L and H.
    </p>
    ${SCALES.map(
      ([name, family]) => html`
        <div class="pr-scale">
          <h3 class="pr-scale__title">${name} <span class="pr-scale__family">→ Tailwind ${family}</span></h3>
          <div class="pr-ramp-row">
            <span class="pr-ramp-row__label">Today</span>
            ${swatchRow(name, STEPS)}
          </div>
          <div class="pr-ramp-row palette-proposed">
            <span class="pr-ramp-row__label">Proposed</span>
            ${swatchRow(name, STEPS)}
          </div>
        </div>
      `,
    )}
  </section>
`;

// ---------------------------------------------------------------------------
// Stand-in components, one set per panel
// ---------------------------------------------------------------------------

const textTiers = () => html`
  <div class="pr-group">
    <h4 class="pr-group__title">Text tiers</h4>
    <ul class="pr-tiers">
      <li style="color: var(--pine-color-text)">Text</li>
      <li style="color: var(--pine-color-text-secondary)">Secondary</li>
      <li style="color: var(--pine-color-text-tertiary)">Tertiary</li>
      <li style="color: var(--pine-color-text-subtle)">Subtle</li>
      <li style="color: var(--pine-color-text-placeholder)">Placeholder</li>
      <li style="color: var(--pine-color-text-disabled)">Disabled</li>
    </ul>
  </div>
`;

const chips = () => html`
  <div class="pr-group">
    <h4 class="pr-group__title">Chips <span class="pr-group__note">text · dot · tag · dropdown (hover) · sm</span></h4>
    <div class="pr-chip-grid">
      ${SENTIMENTS.map(
        (s) => html`
          <div class="pr-chip-row">
            <pds-chip sentiment=${s}>${s}</pds-chip>
            <pds-chip sentiment=${s} dot>Published</pds-chip>
            <pds-chip sentiment=${s} variant="tag">Tag</pds-chip>
            <pds-chip sentiment=${s} variant="dropdown" class="pr-force-hover" inert>Status</pds-chip>
            <pds-chip sentiment=${s} size="sm" dot>Small</pds-chip>
          </div>
        `,
      )}
    </div>
  </div>
`;

const alerts = () => html`
  <div class="pr-group">
    <h4 class="pr-group__title">Alerts</h4>
    <div class="pr-stack">
      ${ALERTS.map(
        ([variant, heading, body]) => html`<pds-alert variant=${variant} heading=${heading}>${body}</pds-alert>`,
      )}
    </div>
  </div>
`;

const buttons = () => html`
  <div class="pr-group">
    <h4 class="pr-group__title">Buttons</h4>
    <div class="pr-inline">
      <pds-button variant="primary">Primary</pds-button>
      <pds-button variant="secondary">Secondary</pds-button>
      <pds-button variant="accent">Accent</pds-button>
      <pds-button variant="destructive">Delete</pds-button>
      <pds-button variant="primary" disabled>Disabled</pds-button>
    </div>
  </div>
`;

const inputs = (id) => html`
  <div class="pr-group">
    <h4 class="pr-group__title">Inputs</h4>
    <div class="pr-input-grid">
      <pds-input component-id="${id}-default" label="Default" value="Intro to watercolor"></pds-input>
      <pds-input component-id="${id}-placeholder" label="Placeholder" placeholder="Search products"></pds-input>
      <pds-input component-id="${id}-helper" label="With helper" value="intro-to-watercolor" helper-message="Used in the page URL."></pds-input>
      <div class="pr-focus">
        <span class="pr-focus__label">Focus ring</span>
        <span class="pr-focus__field">Focused field</span>
      </div>
      <pds-input component-id="${id}-error" label="Error" value="not-an-email" invalid error-message="Enter a valid email."></pds-input>
      <pds-input component-id="${id}-disabled" label="Disabled" value="Locked" disabled></pds-input>
    </div>
  </div>
`;

const menu = () => html`
  <div class="pr-group">
    <h4 class="pr-group__title">Menu <span class="pr-group__note">overlay on the card, second item hovered</span></h4>
    <div class="pr-menu" inert>
      <pds-dropdown-menu-item>Edit</pds-dropdown-menu-item>
      <pds-dropdown-menu-item class="pr-force-hover-item">Duplicate</pds-dropdown-menu-item>
      <pds-dropdown-menu-item>Archive</pds-dropdown-menu-item>
      <pds-dropdown-menu-separator></pds-dropdown-menu-separator>
      <pds-dropdown-menu-item destructive>Delete</pds-dropdown-menu-item>
    </div>
  </div>
`;

const table = (id) => html`
  <div class="pr-group">
    <h4 class="pr-group__title">Table <span class="pr-group__note">second row hovered</span></h4>
    <pds-table class="pr-table" component-id="${id}-table" row-dividers>
      <pds-table-head>
        <pds-table-head-cell>Product</pds-table-head-cell>
        <pds-table-head-cell>Status</pds-table-head-cell>
        <pds-table-head-cell>Members</pds-table-head-cell>
      </pds-table-head>
      <pds-table-body>
        <pds-table-row>
          <pds-table-cell>Watercolor basics</pds-table-cell>
          <pds-table-cell><pds-chip sentiment="success" dot size="sm">Published</pds-chip></pds-table-cell>
          <pds-table-cell>1,204</pds-table-cell>
        </pds-table-row>
        <pds-table-row class="pr-force-hover-row">
          <pds-table-cell>Color theory</pds-table-cell>
          <pds-table-cell><pds-chip sentiment="warning" dot size="sm">Draft</pds-chip></pds-table-cell>
          <pds-table-cell>312</pds-table-cell>
        </pds-table-row>
        <pds-table-row>
          <pds-table-cell>Portrait studio</pds-table-cell>
          <pds-table-cell><pds-chip sentiment="neutral" dot size="sm">Archived</pds-chip></pds-table-cell>
          <pds-table-cell>88</pds-table-cell>
        </pds-table-row>
      </pds-table-body>
    </pds-table>
  </div>
`;

const panel = (theme, version) => {
  const proposed = version === 'proposed';
  const id = `pr-${theme}-${version}`;
  const title = `${theme === 'dark' ? 'Dark' : 'Light'} · ${proposed ? 'Proposed' : 'Today'}`;
  return html`
    <section
      class="pr-panel ${proposed ? 'palette-proposed' : ''}"
      data-theme=${theme}
      data-pr-scope="${theme}-${version}"
      aria-labelledby="${id}-title"
    >
      <h3 id="${id}-title" class="pr-panel__title">${title}</h3>
      <p class="pr-panel__caption">Page <code>background-app</code> · card <code>background-container</code> · menu <code>background-overlay</code></p>
      <div class="pr-card">
        ${textTiers()} ${chips()} ${alerts()} ${buttons()} ${inputs(id)} ${menu()} ${table(id)}
      </div>
    </section>
  `;
};

// ---------------------------------------------------------------------------
// Contrast, measured live from each panel's resolved tokens
// ---------------------------------------------------------------------------

/*
 * Each pair names a foreground and background custom property, and optionally the
 * element inside the panel to read them from (chip tokens live on the pds-chip
 * host). `min` is the WCAG 2 ratio the pair should clear; non-text pairs use 3.
 */
const chipPairs = (theme) =>
  SENTIMENTS.flatMap((s) => [
    { label: `Chip text on tint · ${s}`, fg: `--pine-chip-color-${s}-text`, bg: `--pine-chip-color-${s}`, el: `pds-chip[sentiment="${s}"]:not(.pr-force-hover)`, min: 4.5 },
    { label: `Chip text on hover fill · ${s}`, fg: `--pine-chip-color-${s}-text`, bg: `--pine-chip-color-${s}-hover`, el: `pds-chip[sentiment="${s}"]:not(.pr-force-hover)`, min: 4.5 },
    ...(theme === 'dark'
      ? [{ label: `Chip tint on card · ${s}`, fg: `--pine-chip-color-${s}`, bg: '--pine-color-background-container', el: `pds-chip[sentiment="${s}"]:not(.pr-force-hover)`, min: null }]
      : []),
  ]);
const statusPairs = ['success', 'warning', 'danger', 'info'].map((s) => ({
  label: `Status text on card · ${s}`, fg: `--pine-color-text-${s}`, bg: '--pine-color-background-container', min: 4.5,
}));

const CONTRAST = {
  light: [
    { label: 'Text on card', fg: '--pine-color-text', bg: '--pine-color-background-container', min: 4.5 },
    { label: 'Secondary on card', fg: '--pine-color-text-secondary', bg: '--pine-color-background-container', min: 4.5 },
    { label: 'Tertiary on card', fg: '--pine-color-text-tertiary', bg: '--pine-color-background-container', min: 4.5 },
    { label: 'Subtle on card', fg: '--pine-color-text-subtle', bg: '--pine-color-background-container', min: 4.5 },
    { label: 'Subtle on page', fg: '--pine-color-text-subtle', bg: '--pine-color-background-app', min: 4.5 },
    { label: 'Placeholder on card', fg: '--pine-color-text-placeholder', bg: '--pine-color-background-container', min: 4.5 },
    { label: 'Focus ring on card (non-text)', fg: '--pine-color-focus-ring', bg: '--pine-color-background-container', min: 3 },
    ...chipPairs('light'),
    ...statusPairs,
    { label: 'White on danger (destructive button)', fg: '--pine-color-white', bg: '--pine-color-danger', min: 4.5 },
  ],
  dark: [
    { label: 'Text on card', fg: '--pine-color-text', bg: '--pine-color-background-container', min: 4.5 },
    { label: 'Secondary on card', fg: '--pine-color-text-secondary', bg: '--pine-color-background-container', min: 4.5 },
    { label: 'Tertiary on card', fg: '--pine-color-text-tertiary', bg: '--pine-color-background-container', min: 4.5 },
    { label: 'Subtle on card', fg: '--pine-color-text-subtle', bg: '--pine-color-background-container', min: 4.5 },
    { label: 'Subtle on overlay', fg: '--pine-color-text-subtle', bg: '--pine-color-background-overlay', min: 4.5 },
    { label: 'Icon-subtle on card (non-text)', fg: '--pine-color-icon-subtle', bg: '--pine-color-background-container', min: 3 },
    { label: 'Card on page (surface step)', fg: '--pine-color-background-container', bg: '--pine-color-background-app', min: null },
    { label: 'Overlay on card (surface step)', fg: '--pine-color-background-overlay', bg: '--pine-color-background-container', min: null },
    ...chipPairs('dark'),
    ...statusPairs,
    { label: 'White on danger (destructive button)', fg: '--pine-color-white', bg: '--pine-color-danger', min: 4.5 },
  ],
};

/** Resolves any CSS color string to sRGB 0–1 by painting it on a 1px canvas. */
let paintCtx;
function toRgb(color) {
  if (!color) return null;
  if (!paintCtx) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 1;
    paintCtx = canvas.getContext('2d', { willReadFrequently: true });
  }
  paintCtx.clearRect(0, 0, 1, 1);
  // An unparseable value leaves fillStyle on the sentinel; report it as unmeasured, not black.
  paintCtx.fillStyle = '#010203';
  paintCtx.fillStyle = color;
  if (paintCtx.fillStyle === '#010203') return null;
  paintCtx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = paintCtx.getImageData(0, 0, 1, 1).data;
  return a === 0 ? null : [r / 255, g / 255, b / 255];
}
const toHex = (rgb) => `#${rgb.map((v) => Math.round(v * 255).toString(16).padStart(2, '0')).join('')}`;
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const luminance = ([r, g, b]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
function wcag(fg, bg) {
  const a = luminance(fg);
  const b = luminance(bg);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
// APCA-W3 0.0.98G-4g. Positive for dark text on light, negative for light on dark.
function apca(fg, bg) {
  const y = ([r, g, b]) => 0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.072175 * b ** 2.4;
  const clampBlack = (v) => (v > 0.022 ? v : v + (0.022 - v) ** 1.414);
  const yt = clampBlack(y(fg));
  const yb = clampBlack(y(bg));
  if (Math.abs(yb - yt) < 0.0005) return 0;
  if (yb > yt) {
    const s = (yb ** 0.56 - yt ** 0.57) * 1.14;
    return s < 0.1 ? 0 : (s - 0.027) * 100;
  }
  const s = (yb ** 0.65 - yt ** 0.62) * 1.14;
  return s > -0.1 ? 0 : (s + 0.027) * 100;
}

function measure(scope, pair) {
  const el = pair.el ? scope.querySelector(pair.el) : scope;
  if (!el) return null;
  const style = getComputedStyle(el);
  const fg = toRgb(style.getPropertyValue(pair.fg).trim());
  const bg = toRgb(style.getPropertyValue(pair.bg).trim());
  if (!fg || !bg) return null;
  return { ratio: wcag(fg, bg), lc: apca(fg, bg) };
}

function cell(result, min) {
  const td = document.createElement('td');
  if (!result) {
    td.textContent = '–';
    return td;
  }
  const fails = min != null && result.ratio < min;
  td.textContent = `${result.ratio.toFixed(1)}:1 · Lc ${Math.round(result.lc)}${fails ? ' · fails' : ''}`;
  if (fails) td.classList.add('pr-contrast__fail');
  return td;
}

async function whenHydrated(root) {
  const tags = ['pds-chip', 'pds-alert', 'pds-button', 'pds-input', 'pds-table', 'pds-dropdown-menu-item'];
  await Promise.all(tags.map((t) => customElements.whenDefined(t)));
  const els = [...root.querySelectorAll(tags.join(','))];
  await Promise.all(els.map((el) => (el.componentOnReady ? el.componentOnReady() : null)));
  await new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

/** Fills the contrast tables and the swatch value labels once Pine has hydrated. */
class PaletteReviewMeasure extends HTMLElement {
  async connectedCallback() {
    const root = this.closest('.palette-review');
    if (!root) return;
    await whenHydrated(root);
    if (!this.isConnected) return;

    root.querySelectorAll('[data-pr-value]').forEach((label) => {
      const rgb = toRgb(getComputedStyle(label).getPropertyValue(label.dataset.prValue).trim());
      label.textContent = rgb ? toHex(rgb) : '';
    });

    root.querySelectorAll('[data-pr-contrast]').forEach((tbody) => {
      const theme = tbody.dataset.prContrast;
      const today = root.querySelector(`[data-pr-scope="${theme}-today"]`);
      const proposed = root.querySelector(`[data-pr-scope="${theme}-proposed"]`);
      tbody.replaceChildren(
        ...CONTRAST[theme].map((pair) => {
          const tr = document.createElement('tr');
          const th = document.createElement('th');
          th.scope = 'row';
          th.textContent = pair.label;
          const target = document.createElement('td');
          target.textContent = pair.min ? `${pair.min}:1` : '–';
          tr.append(th, target, cell(measure(today, pair), pair.min), cell(measure(proposed, pair), pair.min));
          return tr;
        }),
      );
    });
  }
}
if (!customElements.get('palette-review-measure')) {
  customElements.define('palette-review-measure', PaletteReviewMeasure);
}

const contrastTable = (theme) => html`
  <div class="pr-contrast">
    <h3 class="pr-contrast__title">${theme === 'dark' ? 'Dark' : 'Light'}</h3>
    <table class="pr-contrast__table">
      <thead>
        <tr>
          <th scope="col">Pair</th>
          <th scope="col">Target</th>
          <th scope="col">Today</th>
          <th scope="col">Proposed</th>
        </tr>
      </thead>
      <tbody data-pr-contrast=${theme}>
        <tr><td colspan="4">Measuring…</td></tr>
      </tbody>
    </table>
  </div>
`;

// ---------------------------------------------------------------------------
// Story
// ---------------------------------------------------------------------------

// Pine's tokens and component :host-context() rules follow the nearest
// [data-theme] ancestor, so a dark html or body would turn the light panels
// dark. This pins the page light for this story whatever the theme toolbar or
// URL says. Story decorators run inside the global theme decorator, so this
// effect runs after it and wins.
const forceLightPage = () => {
  document.documentElement.setAttribute('data-theme', 'light');
  document.body.setAttribute('data-theme', 'light');
};

function withLightPage(storyFn, context) {
  forceLightPage();
  useEffect(forceLightPage, [context.globals.theme]);
  return storyFn();
}

export default {
  title: 'Foundations/Palette review',
  tags: ['!autodocs'],
  // Pine has no [data-theme=light] reset, so the light panels need a light page.
  globals: { theme: 'light' },
  decorators: [withLightPage],
  parameters: {
    layout: 'fullscreen',
    // The Today columns fail contrast on purpose; a11y.disable is the only opt-out the gate honors.
    a11y: { disable: true },
  },
};

export const PaletteReview = {
  name: 'Palette review',
  render: () => html`
    <div class="palette-review">
      <header class="pr-header">
        <h1 class="pr-header__title">Palette review</h1>
        <p class="pr-header__lede">
          Today’s palette beside the proposed one (FLEX-9994), light and dark. Proposed values are applied only inside this page, through <code>.palette-proposed</code>; nothing here ships.
        </p>
      </header>

      ${greyRamps()} ${colorScales()}

      <section class="pr-section" aria-labelledby="pr-components">
        <h2 id="pr-components" class="pr-section__title">On components</h2>
        <p class="pr-section__lede">
          Each panel is a page with a card on it and a menu on the card, so all three surfaces show. Hover states are forced on one dropdown chip per sentiment, one menu item and one table row.
        </p>
        <div class="pr-panels">
          ${panel('light', 'today')} ${panel('light', 'proposed')} ${panel('dark', 'today')} ${panel('dark', 'proposed')}
        </div>
      </section>

      <section class="pr-section" aria-labelledby="pr-contrast">
        <h2 id="pr-contrast" class="pr-section__title">Contrast</h2>
        <p class="pr-section__lede">
          WCAG 2 ratio and APCA Lc, measured from the tokens each panel above resolves. The Target column and the “fails” flag are WCAG 2: 4.5:1 for text, 3:1 for non-text UI. Lc is shown for reference (body text aims for |Lc| 75). Surface steps have no target.
        </p>
        <div class="pr-contrast-grid">${contrastTable('light')} ${contrastTable('dark')}</div>
      </section>

      <palette-review-measure></palette-review-measure>
    </div>
  `,
};
