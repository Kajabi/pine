import { readFileSync, readdirSync, statSync } from 'fs';
import { basename, dirname, join, relative, resolve } from 'path';

const SRC_DIR = resolve(__dirname, '../..');
const STYLES_DIR = join(dirname(require.resolve('@kajabi-ui/styles/package.json')), 'dist/pine');
const COMPONENT_TOKENS_DIR = join(STYLES_DIR, 'components');
const GLOBAL_DIR = join(SRC_DIR, 'global');

// Undefined today; drop an entry once its reference points at a real token.
const KNOWN_UNDEFINED = [
  'components/pds-avatar/pds-avatar.scss: --pine-border-radius-round',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-accent',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-accent-hover',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-danger',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-danger-hover',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-info',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-info-hover',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-neutral',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-neutral-hover',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-success',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-success-hover',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-warning',
  'components/pds-combobox/pds-combobox.scss: --pine-chip-color-warning-hover',
  'components/pds-copytext/pds-copytext.scss: --pine-font-weight-body-medium',
];

function listFiles(dir: string, extensions: string[], results: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const fullPath = join(dir, entry);
    if (statSync(fullPath).isDirectory()) {
      if (entry === 'test') continue;
      listFiles(fullPath, extensions, results);
    } else if (extensions.some((extension) => entry.endsWith(extension))) {
      results.push(fullPath);
    }
  }
  return results;
}

const declaredNames = (source: string) => Array.from(source.matchAll(/(--pine-[\w-]+)\s*:/g), (match) => match[1]);

// Whole names only: one followed by `#{`, `${` or `*` is built at runtime or is a wildcard in prose.
const referencedNames = (source: string) => Array.from(source.matchAll(/var\(\s*(--pine-[\w-]+)\s*[,)]/g), (match) => match[1]);

const quotedStrings = (source: string) => Array.from(source.matchAll(/['"]([^'"\n]+)['"]/g), (match) => match[1]);

// Only `styleUrl(s)` values and `@use`/`@import`/`@forward` lines, so a sheet named or loaded in a `//` comment doesn't count.
const loadedNames = (source: string) =>
  new Set(
    [
      ...Array.from(source.matchAll(/^\s*@(?:use|import|forward)\s+(['"][^'"\n]+['"])/gm), (match) => match[1]),
      ...Array.from(source.matchAll(/^\s*styleUrls?\s*:\s*(\[[^\]]*\]|['"][^'"\n]+['"])/gm), (match) => match[1].replace(/\/\/.*$/gm, '')),
    ]
      .flatMap(quotedStrings)
      .map((path) => basename(path).replace(/\.s?css$/, '')),
  );

const isScss = ({ file }: { file: string }) => file.endsWith('.scss');

describe('--pine-* token references', () => {
  it('references only tokens that @kajabi-ui/styles or Pine declares where they are used', () => {
    const sources = listFiles(SRC_DIR, ['.scss', '.ts', '.tsx']).map((file) => ({ file, text: readFileSync(file, 'utf8') }));
    // A component's token sheet or stylesheet declares on its own :host, so it only reaches the folder that loads it.
    const sheets = listFiles(STYLES_DIR, ['.css']).map((file) => ({
      name: basename(file, '.css'),
      scoped: file.startsWith(COMPONENT_TOKENS_DIR),
      tokens: declaredNames(readFileSync(file, 'utf8')),
    }));
    const declaredEverywhere = new Set([
      ...sheets.filter((sheet) => !sheet.scoped).flatMap((sheet) => sheet.tokens),
      ...sources.filter((source) => isScss(source) && source.file.startsWith(GLOBAL_DIR)).flatMap(({ text }) => declaredNames(text)),
    ]);
    const folders = new Map<string, typeof sources>();
    for (const source of sources) folders.set(dirname(source.file), [...(folders.get(dirname(source.file)) ?? []), source]);

    const undeclared = Array.from(folders.values()).flatMap((folderSources) => {
      const loaded = loadedNames(folderSources.map(({ text }) => text).join('\n'));
      const declared = new Set([
        ...declaredEverywhere,
        ...folderSources.filter(isScss).flatMap(({ text }) => declaredNames(text)),
        ...sheets.filter((sheet) => sheet.scoped && loaded.has(sheet.name)).flatMap((sheet) => sheet.tokens),
      ]);
      return folderSources.flatMap(({ file, text }) =>
        referencedNames(text)
          .filter((name) => !declared.has(name))
          .map((name) => `${relative(SRC_DIR, file)}: ${name}`),
      );
    });

    expect([...new Set(undeclared)].sort()).toEqual(KNOWN_UNDEFINED);
  });
});
