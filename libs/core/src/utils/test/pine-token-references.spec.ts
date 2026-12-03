import { readFileSync, readdirSync, statSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';

const SRC_DIR = resolve(__dirname, '../..');
const STYLES_DIR = join(dirname(require.resolve('@kajabi-ui/styles/package.json')), 'dist/pine');

// Undefined today; drop an entry once its reference points at a real token.
const KNOWN_UNDEFINED = [
  'components/pds-avatar/pds-avatar.scss: --pine-border-radius-round',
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

const declaredNames = (source: string) => Array.from(source.matchAll(/(--pine-[\w-]+)['"]?\s*:/g), (match) => match[1]);

// Whole names only: one followed by `#{`, `${` or `*` is built at runtime or is a wildcard in prose.
const referencedNames = (source: string) => Array.from(source.matchAll(/var\(\s*(--pine-[\w-]+)\s*[,)]/g), (match) => match[1]);

describe('--pine-* token references', () => {
  it('references only tokens that @kajabi-ui/styles or Pine declares', () => {
    const sources = listFiles(SRC_DIR, ['.scss', '.ts', '.tsx']).map((file) => ({ file, text: readFileSync(file, 'utf8') }));
    const declared = new Set([
      ...listFiles(STYLES_DIR, ['.css']).flatMap((file) => declaredNames(readFileSync(file, 'utf8'))),
      ...sources.flatMap(({ text }) => declaredNames(text)),
    ]);

    const undeclared = sources.flatMap(({ file, text }) =>
      referencedNames(text)
        .filter((name) => !declared.has(name))
        .map((name) => `${relative(SRC_DIR, file)}: ${name}`),
    );

    expect([...new Set(undeclared)].sort()).toEqual(KNOWN_UNDEFINED);
  });
});
