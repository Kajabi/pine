import {
  FlyoutController,
  buildPanelEntries,
  findGroup,
  groupBadgeOf,
  groupIconOf,
  groupLabelOf,
  isGroupDisabled,
  isOptionDisabled,
  panelColumn,
  parentOptgroupOf,
  scrollIntoViewWithin,
  type PanelItem,
} from '../grouped-options-panel';

const optgroup = (label: string, icon?: string, ...values: string[]) => {
  const group = document.createElement('optgroup');
  group.label = label;
  if (icon !== undefined) group.setAttribute('data-icon', icon);
  const options = values.map(value => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    group.appendChild(option);
    return option;
  });
  return { group, options };
};

// Compare group rows by label: a failed match on mock-doc elements can crash the Jest worker while it serializes the failure.
const rowsOf = (column: PanelItem[]) =>
  column.map(row => (typeof row === 'number' ? row : `group:${row.label}`));

const option = (value: string) => {
  const el = document.createElement('option');
  el.value = value;
  return el;
};

describe('buildPanelEntries', () => {
  it('collects each optgroup into one entry and counts indexes across all options', () => {
    const tag = optgroup('Tag', 'hashtag', 'tag-add', 'tag-remove');
    const email = optgroup('Email', undefined, 'email-send');
    const loose = option('loose');

    const entries = buildPanelEntries([loose, tag.group, ...tag.options, email.group, ...email.options]);

    expect(entries.map(entry => (entry.kind === 'group' ? `group:${entry.group.label}` : entry.option.value))).toEqual([
      'loose',
      'group:Tag',
      'group:Email',
    ]);
    const [, tagEntry, emailEntry] = entries;
    expect(tagEntry.kind === 'group' && tagEntry.group.icon).toBe('hashtag');
    expect(tagEntry.kind === 'group' && tagEntry.group.optgroup.label).toBe('Tag');
    expect(tagEntry.kind === 'group' && tagEntry.group.options.map(o => o.index)).toEqual([1, 2]);
    expect(emailEntry.kind === 'group' && emailEntry.group.icon).toBeNull();
    expect(emailEntry.kind === 'group' && emailEntry.group.options.map(o => o.index)).toEqual([3]);
  });

  it('builds a group from options alone, as a filtered list leaves them', () => {
    const tag = optgroup('Tag', undefined, 'tag-add', 'tag-remove');

    const entries = buildPanelEntries([tag.options[1]]);

    expect(entries).toHaveLength(1);
    expect(entries[0].kind === 'group' && entries[0].group.options.map(o => [o.option.value, o.index])).toEqual([
      ['tag-remove', 0],
    ]);
  });
});

describe('panelColumn', () => {
  const tag = optgroup('Tag', undefined, 'tag-add', 'tag-remove');
  const email = optgroup('Email', undefined, 'email-send');
  const loose = option('loose');
  const entries = buildPanelEntries([loose, tag.group, ...tag.options, email.group, ...email.options]);

  it('is the top level, rows and ungrouped options, unless the keyboard is inside the open group', () => {
    expect(rowsOf(panelColumn(entries, null, null, false))).toEqual([0, 'group:Tag', 'group:Email']);
    expect(rowsOf(panelColumn(entries, tag.group, tag.group, false))).toEqual([0, 'group:Tag', 'group:Email']);
    expect(rowsOf(panelColumn(entries, tag.group, 2, false))).toEqual([1, 2]);
  });

  it('puts the drilled-in group above its options', () => {
    expect(rowsOf(panelColumn(entries, email.group, null, true))).toEqual(['group:Email', 3]);
  });

  it('falls back to the top level when the open group is not showing', () => {
    const other = optgroup('Other', undefined, 'other');
    expect(rowsOf(panelColumn(entries, other.group, 0, true))).toEqual([0, 'group:Tag', 'group:Email']);
    expect(findGroup(entries, other.group)).toBeUndefined();
  });
});

describe('disabled options', () => {
  it("disables an option by its own attribute or its optgroup's", () => {
    const open = optgroup('Tag', undefined, 'tag-add', 'tag-remove');
    open.options[1].setAttribute('disabled', '');
    const locked = optgroup('Coupon', undefined, 'coupon-send');
    locked.group.setAttribute('disabled', '');

    expect(open.options.map(isOptionDisabled)).toEqual([false, true]);
    expect(isOptionDisabled(locked.options[0])).toBe(true);
    expect(isOptionDisabled(option('loose'))).toBe(false);
    expect(isOptionDisabled(undefined)).toBe(false);
  });

  it('keeps disabled options and groups in the column, so the keys can reach them', () => {
    const tag = optgroup('Tag', undefined, 'tag-add', 'tag-remove');
    tag.options[0].setAttribute('disabled', '');
    const coupon = optgroup('Coupon', undefined, 'coupon-send');
    coupon.group.setAttribute('disabled', '');
    const loose = option('loose');
    loose.setAttribute('disabled', '');
    const entries = buildPanelEntries([loose, tag.group, ...tag.options, coupon.group, ...coupon.options]);
    const [, tagEntry, couponEntry] = entries;

    expect(tagEntry.kind === 'group' && isGroupDisabled(tagEntry.group)).toBe(false);
    expect(couponEntry.kind === 'group' && isGroupDisabled(couponEntry.group)).toBe(true);
    expect(rowsOf(panelColumn(entries, null, null, false))).toEqual([0, 'group:Tag', 'group:Coupon']);
    expect(rowsOf(panelColumn(entries, tag.group, 2, false))).toEqual([1, 2]);
    expect(rowsOf(panelColumn(entries, coupon.group, null, true))).toEqual(['group:Coupon', 3]);
  });
});

describe('groupLabelOf', () => {
  it("returns an option's optgroup label, or null when it has none", () => {
    const tag = optgroup('Tag', undefined, 'tag-add');
    expect(groupLabelOf(tag.options[0])).toBe('Tag');
    expect(groupLabelOf(option('loose'))).toBeNull();
    expect(groupLabelOf(undefined)).toBeNull();
  });
});

describe('parentOptgroupOf / groupIconOf', () => {
  it('finds the optgroup, and treats a missing or empty data-icon as no icon', () => {
    const withIcon = optgroup('Tag', 'hashtag', 'tag-add');
    const empty = optgroup('Email', '', 'email-send');
    expect(parentOptgroupOf(withIcon.options[0])?.label).toBe('Tag');
    expect(parentOptgroupOf(option('loose'))).toBeNull();
    expect(groupIconOf(withIcon.group)).toBe('hashtag');
    expect(groupIconOf(empty.group)).toBeNull();
  });
});

describe('groupBadgeOf', () => {
  it("reads an optgroup's data-badge attributes into its panel group", () => {
    const facebook = optgroup('Facebook', undefined, 'fb-dm');
    facebook.group.setAttribute('data-badge', ' Premium ');
    facebook.group.setAttribute('data-badge-sentiment', 'brand');
    facebook.group.setAttribute('data-badge-icon', 'premium');
    const email = optgroup('Email', undefined, 'email-send');

    expect(groupBadgeOf(facebook.group)).toEqual({ label: 'Premium', sentiment: 'brand', icon: 'premium' });
    expect(groupBadgeOf(email.group)).toBeNull();
    const [facebookEntry, emailEntry] = buildPanelEntries([facebook.group, ...facebook.options, email.group, ...email.options]);
    expect(facebookEntry.kind === 'group' && facebookEntry.group.badge?.label).toBe('Premium');
    expect(emailEntry.kind === 'group' && emailEntry.group.badge).toBeNull();
  });

  it('falls back to neutral and drops an icon that is not a Pine icon name, as an option badge does', () => {
    const odd = optgroup('Odd');
    odd.group.setAttribute('data-badge', 'Premium');
    odd.group.setAttribute('data-badge-sentiment', 'sparkly');
    odd.group.setAttribute('data-badge-icon', '../icons/premium.svg');
    const blank = optgroup('Blank');
    blank.group.setAttribute('data-badge', '   ');

    expect(groupBadgeOf(odd.group)).toEqual({ label: 'Premium', sentiment: 'neutral', icon: null });
    expect(groupBadgeOf(blank.group)).toBeNull();
  });
});

describe('scrollIntoViewWithin', () => {
  const box = (top: number, bottom: number) => {
    const el = document.createElement('div');
    el.getBoundingClientRect = () => ({ top, bottom }) as DOMRect;
    return el;
  };

  it('scrolls the container just enough to show the element, and nothing else', () => {
    const container = box(100, 200);
    container.scrollTop = 50;

    scrollIntoViewWithin(container, box(180, 230));
    expect(container.scrollTop).toBe(80);

    scrollIntoViewWithin(container, box(70, 90));
    expect(container.scrollTop).toBe(50);

    scrollIntoViewWithin(container, box(120, 160));
    expect(container.scrollTop).toBe(50);
  });

  it('centers an element out of view with center, and leaves one in view alone', () => {
    const container = box(100, 200);
    container.scrollTop = 50;

    // Middle 230 to the container's 150.
    scrollIntoViewWithin(container, box(220, 240), true);
    expect(container.scrollTop).toBe(130);

    scrollIntoViewWithin(container, box(40, 60), true);
    expect(container.scrollTop).toBe(30);

    // In view, below the middle: centering would scroll, so it doesn't.
    scrollIntoViewWithin(container, box(170, 190), true);
    expect(container.scrollTop).toBe(30);
  });
});

describe('FlyoutController.reveal', () => {
  const pendingRevealOf = (controller: FlyoutController<string>) =>
    (controller as unknown as { pendingReveal?: { option: HTMLElement; center: boolean } }).pendingReveal;
  const box = (top: number, bottom: number) => {
    const el = document.createElement('div');
    el.getBoundingClientRect = () => ({ top, bottom }) as DOMRect;
    return el;
  };

  it('scrolls now, and again after the first placement caps the flyout\'s height', () => {
    const controller = new FlyoutController<string>(() => null, () => undefined);
    const flyout = box(100, 200);
    flyout.scrollTop = 0;
    const option = box(180, 230);
    flyout.appendChild(option);

    controller.reveal(flyout, option);
    expect(flyout.scrollTop).toBe(30);
    expect(pendingRevealOf(controller)).toEqual({ option, center: false });

    controller.stopPositioning();
    expect(pendingRevealOf(controller)).toBeUndefined();
  });

  it('centers the option, now and after the first placement, with center', () => {
    const controller = new FlyoutController<string>(() => null, () => undefined);
    const flyout = box(100, 200);
    flyout.scrollTop = 0;
    const option = box(280, 300);
    flyout.appendChild(option);

    controller.reveal(flyout, option, true);
    expect(flyout.scrollTop).toBe(140);
    expect(pendingRevealOf(controller)).toEqual({ option, center: true });
  });

  it('does not wait for a placement once the flyout is already capped', () => {
    const controller = new FlyoutController<string>(() => null, () => undefined);
    const flyout = box(100, 200);
    flyout.style.maxHeight = '100px';
    const option = box(120, 160);
    flyout.appendChild(option);

    controller.reveal(flyout, option);
    expect(pendingRevealOf(controller)).toBeUndefined();
  });
});

describe('FlyoutController', () => {
  let open: string | null;
  let controller: FlyoutController<string>;

  beforeEach(() => {
    jest.useFakeTimers();
    open = null;
    controller = new FlyoutController(
      () => open,
      label => {
        open = label;
      },
    );
  });

  afterEach(() => {
    controller.reset();
    jest.useRealTimers();
  });

  it('opens the first group hovered straight away', () => {
    controller.enter('Tag');
    expect(open).toBe('Tag');
  });

  it('waits before switching to another group, so a diagonal move into the flyout keeps it', () => {
    controller.enter('Tag');
    controller.enter('Email');
    expect(open).toBe('Tag');

    // Back over Tag (or into its flyout) before the delay: the switch is cancelled.
    controller.enter('Tag');
    jest.runAllTimers();
    expect(open).toBe('Tag');
  });

  it('switches once the pointer rests on another group', () => {
    controller.enter('Tag');
    controller.enter('Email');
    jest.runAllTimers();
    expect(open).toBe('Email');
  });

  it('closes after leaving, unless the pointer comes back across the gap', () => {
    controller.enter('Tag');
    controller.leave('Tag');
    expect(open).toBe('Tag');
    controller.enter('Tag');
    jest.runAllTimers();
    expect(open).toBe('Tag');

    controller.leave('Tag');
    jest.runAllTimers();
    expect(open).toBeNull();
  });

  // Hover opens the group before the click lands, and a tap fires an emulated mouseenter first.
  it('keeps a hovered group open when its row is clicked', () => {
    controller.enter('Tag');
    controller.open('Tag');
    expect(open).toBe('Tag');
  });

  it('opens a group on click, cancelling a pending switch or close', () => {
    controller.enter('Tag');
    controller.enter('Email');
    controller.open('Coupon');
    jest.runAllTimers();
    expect(open).toBe('Coupon');
  });
});
