import { newSpecPage } from '@stencil/core/testing';
import { PdsBox } from '../pds-box';

describe('pds-box', () => {
  it('renders', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box></pds-box>`,
    });
    expect(page.root).toBeTruthy();
  });

  it('renders a border-color when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box border-color="#dedede"></pds-box>`,
    });

    const element = page.root;

    expect(element).toEqualAttribute('style', '--color-border-box: #dedede;');
  });

  it('renders a min-height when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box min-height="175px"></pds-box>`,
    });

    const element = page.root;

    expect(element).toEqualAttribute('style', '--sizing-min-height-box: 175px;');
  });

  it('renders a min-width when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box min-width="300px"></pds-box>`,
    });

    const element = page.root;

    expect(element).toEqualAttribute('style', '--sizing-min-width-box: 300px;');
  });

  it('renders a max-height when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box max-height="400px"></pds-box>`,
    });

    expect(page.root).toEqualAttribute('style', '--sizing-max-height-box: 400px;');
  });

  it('renders a max-width when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box max-width="600px"></pds-box>`,
    });

    expect(page.root).toEqualAttribute('style', '--sizing-max-width-box: 600px;');
  });

  it('renders max and min sizes together', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box max-height="400px" max-width="600px" min-height="100px" min-width="200px"></pds-box>`,
    });

    expect(page.root).toEqualAttribute(
      'style',
      '--sizing-max-height-box: 400px; --sizing-max-width-box: 600px; --sizing-min-height-box: 100px; --sizing-min-width-box: 200px;',
    );
  });

  it('renders no max sizing without max-width or max-height', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box></pds-box>`,
    });

    expect(page.root).not.toHaveAttribute('style');
  });

  it('reflects max-width and max-height set as properties', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box></pds-box>`,
    });

    const box = page.root as HTMLPdsBoxElement;
    box.maxWidth = '50%';
    box.maxHeight = '10rem';
    await page.waitForChanges();

    expect(page.root).toEqualAttribute('max-width', '50%');
    expect(page.root).toEqualAttribute('max-height', '10rem');
    expect(page.root).toEqualAttribute('style', '--sizing-max-height-box: 10rem; --sizing-max-width-box: 50%;');
  });

  it('renders align-items class when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box align-items="center"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-align-items-center');
  });

  ['start', 'center', 'end', 'baseline', 'stretch'].forEach((value) => {
    it(`renders align-items class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-items="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-items-${value}`);
    });

    it(`renders align-items-xs class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-items-xs="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-items-xs-${value}`);
    });

    it(`renders align-items-sm class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-items-sm="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-items-sm-${value}`);
    });

    it(`renders align-items-md class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-items-md="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-items-md-${value}`);
    });

    it(`renders align-items-lg class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-items-lg="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-items-lg-${value}`);
    });

    it(`renders align-items-xl class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-items-xl="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-items-xl-${value}`);
    });
  });

  it('renders align-self class when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box align-self="center"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-align-self-center');
  });

  ['start', 'center', 'end', 'baseline', 'stretch'].forEach((value) => {
    it(`renders align-self class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-self="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-self-${value}`);
    });

    it(`renders align-self-xs class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-self-xs="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-self-xs-${value}`);
    });

    it(`renders align-self-sm class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-self-sm="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-self-sm-${value}`);
    });

    it(`renders align-self-md class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-self-md="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-self-md-${value}`);
    });

    it(`renders align-self-lg class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-self-lg="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-self-lg-${value}`);
    });

    it(`renders align-self-xl class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box align-self-xl="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-align-self-xl-${value}`);
    });
  });

  it('renders auto class when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box auto="true"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box--auto');
  });

  ['xs', 'sm', 'md', 'lg', 'xl'].forEach((breakpoint) => {
    it(`renders auto-${breakpoint} class when prop is set to true`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box auto-${breakpoint}="true"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-box--auto-${breakpoint}`);
    });
  });

  it('renders background-color class when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box background-color="#dedede"></pds-box>`,
    });

    const element = page.root;

    expect(element).toEqualAttribute('style', '--color-background-box: #dedede;');
  });

  it('passes through var(...) for background-color', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box background-color="var(--pine-color-green-400)"></pds-box>`,
    });

    const element = page.root;
    expect(element).toEqualAttribute('style', '--color-background-box: var(--pine-color-green-400);');
  });

  it('omits background-color when whitespace-only is provided', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box background-color="   "></pds-box>`,
    });

    const element = page.root;
    expect(element).not.toHaveAttribute('style');
  });

  it('renders border class when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box border="true"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box--border');
  });

  describe('per-side border props', () => {
    const sides = ['block-start', 'block-end', 'inline-start', 'inline-end'];

    it.each(sides)('renders the border class for "%s" when set to true', async (side) => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box border-${side}="true"></pds-box>`,
      });

      expect(page.root).toHaveClass(`pds-box--border-${side}`);
      expect(page.root).not.toHaveClass(`pds-box--border-${side}-none`);
      expect(page.root).not.toHaveClass('pds-box--border');
    });

    it.each(sides)('renders the none class for "%s" when set to false', async (side) => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box border-${side}="false"></pds-box>`,
      });

      expect(page.root).toHaveClass(`pds-box--border-${side}-none`);
      expect(page.root).not.toHaveClass(`pds-box--border-${side}`);
    });

    it('renders no per-side border classes when unset', async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box></pds-box>`,
      });

      sides.forEach((side) => {
        expect(page.root).not.toHaveClass(`pds-box--border-${side}`);
        expect(page.root).not.toHaveClass(`pds-box--border-${side}-none`);
      });
    });

    it('renders both classes when a side overrides border', async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box border="true" border-block-end="false"></pds-box>`,
      });

      expect(page.root).toHaveClass('pds-box--border');
      expect(page.root).toHaveClass('pds-box--border-block-end-none');
    });

    it('renders multiple sides together', async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box border-block-end="true" border-inline-start="true"></pds-box>`,
      });

      expect(page.root).toHaveClass('pds-box--border-block-end');
      expect(page.root).toHaveClass('pds-box--border-inline-start');
    });
  });

  it('renders border-color class when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box border-color="#dedede"></pds-box>`,
    });

    const element = page.root;

    expect(element).toEqualAttribute('style', '--color-border-box: #dedede;');
  });

  it('passes through var(...) for border-color', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box border-color="var(--pine-color-green-400)"></pds-box>`,
    });

    const element = page.root;
    expect(element).toEqualAttribute('style', '--color-border-box: var(--pine-color-green-400);');
  });

  it('omits border-color when whitespace-only is provided', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box border-color="   "></pds-box>`,
    });

    const element = page.root;
    expect(element).not.toHaveAttribute('style');
  });

  describe('border-style', () => {
    it('renders the dashed class when border-style is dashed', async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box border="true" border-style="dashed"></pds-box>`,
      });

      expect(page.root).toHaveClass('pds-box--border');
      expect(page.root).toHaveClass('pds-box--border-style-dashed');
    });

    it('applies to a per-side border', async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box border-block-end="true" border-style="dashed"></pds-box>`,
      });

      expect(page.root).toHaveClass('pds-box--border-block-end');
      expect(page.root).toHaveClass('pds-box--border-style-dashed');
    });

    it('renders no border-style class without the prop', async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box border="true"></pds-box>`,
      });

      expect(page.root?.className).not.toContain('pds-box--border-style-');
    });

    it('omits the border-style class when whitespace-only is provided', async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box border="true" border-style="   "></pds-box>`,
      });

      expect(page.root?.className).not.toContain('pds-box--border-style-');
    });
  });

  it('renders border-radius class when prop is set to none', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box border-radius="none"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-border-radius-none');
  });

  it('renders direction class when prop is set to column', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box direction="column"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-direction-column');
  });

  it('renders display class when prop is set to inline-block', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box display="inline-block"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box--display-inline-block');
  });

  it('renders fit class when prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box fit="true"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box--fit');
  });

  ['xs', 'sm', 'md', 'lg', 'xl'].forEach((breakpoint) => {
    it(`renders fit-${breakpoint} class when prop is set to true`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box fit-${breakpoint}="true"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-box--fit-${breakpoint}`);
    });
  });

  it('renders gap class when prop is set to xs', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box gap="xs"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-gap-xs');
  });

  ['xs', 'sm', 'md', 'lg', 'xl'].forEach((breakpoint) => {
    ['none', 'xxs', 'xs', 'sm', 'md', 'lg', 'xl', 'xxl', '025', '050', '100', '125', '150', '200', '250', '300', '350', '400', '450', '500', '550', '600', '650', '700', '750', '800'].forEach((size) => {
      it(`renders gap-${breakpoint} class when prop is set to ${size}`, async () => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box gap-${breakpoint}="${size}"></pds-box>`,
        });

        const element = page.root;
        expect(element).toHaveClass(`pds-box-gap-${breakpoint}-${size}`);
      });
    });
  });

  it('renders flex class when prop is set to grow', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box flex="grow"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box--flex-grow');
  });

  it('renders flex class when prop is set to none', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box flex="none"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box--flex-none');
  });

  it('renders flex class when prop is set to shrink', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box flex="shrink"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box--flex-shrink');
  });

  it('renders custom flex value as inline style when prop is set to "1"', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box flex="1"></pds-box>`,
    });

    const element = page.root;

    expect(element).toEqualAttribute('style', 'flex: 1;');
    expect(element).not.toHaveClass('pds-box--flex-1');
  });

  it('renders custom flex value as inline style when prop is set to "2"', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box flex="2"></pds-box>`,
    });

    const element = page.root;

    expect(element).toEqualAttribute('style', 'flex: 2;');
    expect(element).not.toHaveClass('pds-box--flex-2');
  });

  it('renders custom flex value as inline style when prop is set to "0 1 auto"', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box flex="0 1 auto"></pds-box>`,
    });

    const element = page.root;

    expect(element).toEqualAttribute('style', 'flex: 0 1 auto;');
    expect(element).not.toHaveClass('pds-box--flex-0 1 auto');
  });

  it('renders custom flex value as inline style when prop is set to "0 0 200px"', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box flex="0 0 200px"></pds-box>`,
    });

    const element = page.root;

    expect(element).toEqualAttribute('style', 'flex: 0 0 200px;');
    expect(element).not.toHaveClass('pds-box--flex-0 0 200px');
  });

  it('combines custom flex value with other inline styles', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box flex="1" background-color="#ff0000" min-height="100px"></pds-box>`,
    });

    const element = page.root;

    const styleAttr = element?.getAttribute('style');
    expect(styleAttr).toContain('flex: 1');
    expect(styleAttr).toContain('--color-background-box: #ff0000');
    expect(styleAttr).toContain('--sizing-min-height-box: 100px');
  });

  it('renders justify-content class when prop is set to center', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box justify-content="center"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-justify-content-center');
  });

  ['start', 'center', 'end', 'space-between', 'space-around', 'space-evenly'].forEach((value) => {
    it(`renders justify-content class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box justify-content="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-justify-content-${value}`);
    });

    it(`renders justify-content-xs class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box justify-content-xs="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-justify-content-xs-${value}`);
    });

    it(`renders justify-content-sm class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box justify-content-sm="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-justify-content-sm-${value}`);
    });

    it(`renders justify-content-md class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box justify-content-md="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-justify-content-md-${value}`);
    });

    it(`renders justify-content-lg class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box justify-content-lg="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-justify-content-lg-${value}`);
    });

    it(`renders justify-content-xl class when prop is set to ${value}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box justify-content-xl="${value}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-justify-content-xl-${value}`);
    });
  });

  it('renders offset class when prop is set to 2', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box offset="2"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-offset-2');
  });

  it('renders offset-xs class when prop is set to 2', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box offset-xs="2"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-offset-xs-2');
  });

  it('renders offset-sm class when prop is set to 2', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box offset-sm="2"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-offset-sm-2');
  });

  it('renders offset-md class when prop is set to 2', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box offset-md="2"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-offset-md-2');
  });

  it('renders offset-lg class when prop is set to 2', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box offset-lg="2"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-offset-lg-2');
  });

  it('renders offset-xl class when prop is set to 2', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box offset-xl="2"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-offset-xl-2');
  });

  [  'xxs', 'xs', 'sm', 'md', 'lg', 'xl', 'xxl', '025', '050', '100', '125', '150', '200', '250', '300', '350', '400', '450', '500', '550', '600', '650', '700', '750', '800' ].forEach((size) => {
    it(`renders margin-block-start class when prop is set to ${size}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box margin-block-start="${size}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-margin-block-start-${size}`);
    });

    it(`renders margin-inline-start class when prop is set to ${size}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box margin-inline-start="${size}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-margin-inline-start-${size}`);
    });

    it(`renders margin-inline-end class when prop is set to ${size}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box margin-inline-end="${size}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-margin-inline-end-${size}`);
    });

    it(`renders margin-block-end class when prop is set to ${size}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box margin-block-end="${size}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-margin-block-end-${size}`);
    });

    it(`renders padding class when prop is set to ${size}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box padding="${size}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-padding-${size}`);
    });

    it(`renders padding-block-start class when prop is set to ${size}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box padding-block-start="${size}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-padding-block-start-${size}`);
    });

    it(`renders padding-block-end class when prop is set to ${size}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box padding-block-end="${size}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-padding-block-end-${size}`);
    });

    it(`renders padding-inline-start class when prop is set to ${size}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box padding-inline-start="${size}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-padding-inline-start-${size}`);
    });

    it(`renders padding-inline-end class when prop is set to ${size}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box padding-inline-end="${size}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-padding-inline-end-${size}`);
    });

    it(`renders gap class when prop is set to ${size}`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box gap="${size}"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-box-gap-${size}`);
    });

    ['xs', 'sm', 'md', 'lg', 'xl'].forEach((breakpoint) => {
      it(`renders margin-block-start-${breakpoint} class when prop is set to ${size}`, async () => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box margin-block-start-${breakpoint}="${size}"></pds-box>`,
        });

        const element = page.root;
        expect(element).toHaveClass(`pds-margin-block-start-${breakpoint}-${size}`);
      });

      it(`renders margin-inline-start-${breakpoint} class when prop is set to ${size}`, async () => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box margin-inline-start-${breakpoint}="${size}"></pds-box>`,
        });

        const element = page.root;
        expect(element).toHaveClass(`pds-margin-inline-start-${breakpoint}-${size}`);
      });

      it(`renders margin-inline-end-${breakpoint} class when prop is set to ${size}`, async () => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box margin-inline-end-${breakpoint}="${size}"></pds-box>`,
        });

        const element = page.root;
        expect(element).toHaveClass(`pds-margin-inline-end-${breakpoint}-${size}`);
      });

      it(`renders margin-block-end-${breakpoint} class when prop is set to ${size}`, async () => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box margin-block-end-${breakpoint}="${size}"></pds-box>`,
        });

        const element = page.root;
        expect(element).toHaveClass(`pds-margin-block-end-${breakpoint}-${size}`);
      });

      it(`renders padding-${breakpoint} class when prop is set to ${size}`, async () => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box padding-${breakpoint}="${size}"></pds-box>`,
        });

        const element = page.root;
        expect(element).toHaveClass(`pds-padding-${breakpoint}-${size}`);
      });

      it(`renders padding-block-start-${breakpoint} class when prop is set to ${size}`, async () => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box padding-block-start-${breakpoint}="${size}"></pds-box>`,
        });

        const element = page.root;
        expect(element).toHaveClass(`pds-padding-block-start-${breakpoint}-${size}`);
      });

      it(`renders padding-block-end-${breakpoint} class when prop is set to ${size}`, async () => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box padding-block-end-${breakpoint}="${size}"></pds-box>`,
        });

        const element = page.root;
        expect(element).toHaveClass(`pds-padding-block-end-${breakpoint}-${size}`);
      });

      it(`renders padding-inline-start-${breakpoint} class when prop is set to ${size}`, async () => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box padding-inline-start-${breakpoint}="${size}"></pds-box>`,
        });

        const element = page.root;
        expect(element).toHaveClass(`pds-padding-inline-start-${breakpoint}-${size}`);
      });

      it(`renders padding-inline-end-${breakpoint} class when prop is set to ${size}`, async () => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box padding-inline-end-${breakpoint}="${size}"></pds-box>`,
        });

        const element = page.root;
        expect(element).toHaveClass(`pds-padding-inline-end-${breakpoint}-${size}`);
      });
    });
  });

  it('normalizes background-color when raw token is provided', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box background-color="--pine-color-green-400"></pds-box>`,
    });

    const element = page.root;
    expect(element).toEqualAttribute('style', '--color-background-box: var(--pine-color-green-400);');
  });

  it('normalizes border-color when raw token is provided', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box border-color="--pine-color-green-400"></pds-box>`,
    });

    const element = page.root;
    expect(element).toEqualAttribute('style', '--color-border-box: var(--pine-color-green-400);');
  });

  it('should normalize raw token values for backgroundColor', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box background-color="--pine-color-green-400"></pds-box>`,
    });
    expect(page.root.style.cssText).toContain('--color-background-box: var(--pine-color-green-400);');
  });

  it('should normalize raw token values for borderColor', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box border-color="--pine-color-blue-400"></pds-box>`,
    });
    expect(page.root.style.cssText).toContain('--color-border-box: var(--pine-color-blue-400);');
  });

  it('renders shadow class when prop is set to xs', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box shadow="xs"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-shadow-xs');
  });

  it('renders size class when prop is set to 6', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box size="6"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClasses(['pds-box', 'pds-box-6']);
  });

  it('renders size-xs class when prop is set to 6', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box size-xs="6"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-xs-6');
  });

  it('renders size-sm class when prop is set to 6', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box size-sm="6"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-sm-6');
  });

  it('renders size-md class when prop is set to 6', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box size-md="6"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-md-6');
  });

  it('renders size-lg class when prop is set to 6', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box size-lg="6"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-lg-6');
  });

  it('renders size-lg class when prop is set to 6', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box size-lg="6"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-lg-6');
  });

  it('renders size-xl class when prop is set to 6', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box size-xl="6"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box-xl-6');
  });

  it('renders layout-box class when no size prop is set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box');
  });

  it('renders wrap class when prop is set to true', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box wrap="true"></pds-box>`,
    });

    const element = page.root;

    expect(element).toHaveClass('pds-box--wrap');
  });

  it('does not render wrap class when prop is set to false', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box wrap="false"></pds-box>`,
    });

    const element = page.root;

    expect(element).not.toHaveClass('pds-box--wrap');
  });

  it('does not render wrap class when prop is not set', async () => {
    const page = await newSpecPage({
      components: [PdsBox],
      html: `<pds-box></pds-box>`,
    });

    const element = page.root;

    expect(element).not.toHaveClass('pds-box--wrap');
  });

  ['xs', 'sm', 'md', 'lg', 'xl'].forEach((breakpoint) => {
    it(`renders wrap-${breakpoint} class when prop is set to true`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box wrap-${breakpoint}="true"></pds-box>`,
      });

      const element = page.root;
      expect(element).toHaveClass(`pds-box--wrap-${breakpoint}`);
    });

    it(`does not render wrap-${breakpoint} class when prop is set to false`, async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box wrap-${breakpoint}="false"></pds-box>`,
      });

      const element = page.root;
      expect(element).not.toHaveClass(`pds-box--wrap-${breakpoint}`);
    });
  });

  describe('margin auto', () => {
    const sides = ['block-start', 'block-end', 'inline-start', 'inline-end'];

    it.each(sides)('renders the margin-%s auto class', async (side) => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box margin-${side}="auto"></pds-box>`,
      });

      expect(page.root).toHaveClass(`pds-margin-${side}-auto`);
    });

    it.each(sides.flatMap((side) => ['xs', 'sm', 'md', 'lg', 'xl'].map((breakpoint) => [side, breakpoint])))(
      'renders the margin-%s-%s auto class',
      async (side, breakpoint) => {
        const page = await newSpecPage({
          components: [PdsBox],
          html: `<pds-box margin-${side}-${breakpoint}="auto"></pds-box>`,
        });

        expect(page.root).toHaveClass(`pds-margin-${side}-${breakpoint}-auto`);
      },
    );
  });

  describe('container', () => {
    it.each(['inline-size', 'size'])('renders the container class for %s', async (value) => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box container="${value}"></pds-box>`,
      });

      expect(page.root).toHaveClass(`pds-box--container-${value}`);
    });

    it('renders no container class when the prop is not set', async () => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box></pds-box>`,
      });

      expect(page.root!.className).not.toContain('pds-box--container');
    });
  });

  // Removing an attribute from a live element (as a DOM morph does) sets its
  // string prop to `null`, not `undefined`.
  describe('when an attribute is removed', () => {
    let errorSpy: jest.SpyInstance;

    beforeEach(() => {
      errorSpy = jest.spyOn(console, 'error').mockImplementation();
    });

    afterEach(() => {
      errorSpy.mockRestore();
    });

    const breakpoints = ['', '-xs', '-sm', '-md', '-lg', '-xl'];
    const responsiveAttributes: [string, string][] = [
      ['align-items', 'center'],
      ['align-self', 'center'],
      ['gap', 'md'],
      ['justify-content', 'center'],
      ['margin-block-start', 'md'],
      ['margin-block-end', 'md'],
      ['margin-inline-start', 'md'],
      ['margin-inline-end', 'md'],
      ['margin-block-start', 'auto'],
      ['margin-block-end', 'auto'],
      ['margin-inline-start', 'auto'],
      ['margin-inline-end', 'auto'],
      ['offset', '2'],
      ['padding', 'md'],
      ['padding-block-start', 'md'],
      ['padding-block-end', 'md'],
      ['padding-inline-start', 'md'],
      ['padding-inline-end', 'md'],
      ['size', '6'],
    ];
    const attributes: [string, string][] = [
      ['border-radius', 'md'],
      ['border-style', 'dashed'],
      ['container', 'inline-size'],
      ['direction', 'column'],
      ['display', 'flex'],
      ['flex', 'grow'],
      ['shadow', '100'],
      ...responsiveAttributes.flatMap(([name, value]) =>
        breakpoints.map((breakpoint): [string, string] => [`${name}${breakpoint}`, value]),
      ),
    ];

    const classesOf = (el: Element) => Array.from(el.classList).sort();

    it.each(attributes)('drops its %s class without an error', async (attribute, value) => {
      const page = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box ${attribute}="${value}"></pds-box>`,
      });

      page.root!.removeAttribute(attribute);
      await page.waitForChanges();

      const fresh = await newSpecPage({
        components: [PdsBox],
        html: `<pds-box></pds-box>`,
      });
      expect(classesOf(page.root!)).toEqual(classesOf(fresh.root!));
      expect(errorSpy).not.toHaveBeenCalled();
    });
  });
});
