import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { repoRoot as root } from './helpers/repo-root';

// docs/TESTING.md command table rows must keep up with vitest.config.ts and package.json (source text only, no imports of either).
const testing = readFileSync(resolve(root, 'docs/TESTING.md'), 'utf8');
const rowStarting = (prefix: string): string => {
  const row = testing.split('\n').find((l) => l.startsWith(prefix));
  expect(row, prefix).toBeDefined();
  return row ?? '';
};

it('the `pnpm test` row names every directory the repo project includes', () => {
  const cfg = readFileSync(resolve(root, 'vitest.config.ts'), 'utf8');
  const include = /name: 'repo'[^\n]*include: \['tests\/\{([a-z,]+)\}\/\*\*\/\*\.test\.ts'\]/.exec(cfg);
  expect(include, 'repo project include glob').not.toBeNull();
  const row = rowStarting('| `pnpm test` |');
  for (const dir of (include?.[1] ?? '').split(',')) expect(row, `tests/${dir}/`).toContain(`tests/${dir}/`);
});

it('the visual row names every visual:* script in package.json', () => {
  const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> };
  const names = Object.keys(pkg.scripts).filter((k) => k.startsWith('visual:'));
  expect(names.length).toBeGreaterThan(0);
  const row = rowStarting('| `pnpm visual:capture`');
  for (const n of names) expect(row, n).toContain(n.slice('visual:'.length));
});
