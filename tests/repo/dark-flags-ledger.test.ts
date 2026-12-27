import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { describe, expect, it } from 'vitest';

import { repoRoot as ROOT } from './helpers/repo-root';

// Read-only guard for docs/design/dark-flags.md: every false `*_ENABLED` / `*_ON` flag in src/core is listed,
// and every flag listed there still exists.
const DOC = join(ROOT, 'docs/design/dark-flags.md');
const CORE = join(ROOT, 'src/core');

const sourceFiles = (dir: string): string[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const p = join(dir, e.name);
    if (e.isDirectory()) return e.name === 'tests' || e.name === '__tests__' ? [] : sourceFiles(p);
    return /\.ts$/.test(e.name) && !/\.(test|spec)\.ts$/.test(e.name) ? [p] : [];
  });

// `export const NAME = false`, `export const NAME: boolean = false`, `export const NAME = Boolean(0)`.
const DECL = /export\s+const\s+([A-Z0-9_]+_(?:ENABLED|ON))\s*(?::\s*[^=;]+?)?\s*=\s*(false|Boolean\(0\))\s*;/g;
const ANY_DECL = /export\s+const\s+([A-Z0-9_]+_(?:ENABLED|ON))\b/g;

const scanFlags = (texts: readonly string[]): { dark: Set<string>; all: Set<string> } => {
  const dark = new Set<string>();
  const all = new Set<string>();
  for (const t of texts) {
    for (const m of t.matchAll(DECL)) dark.add((m[1] ?? ''));
    for (const m of t.matchAll(ANY_DECL)) all.add((m[1] ?? ''));
  }
  return { dark, all };
};

const docFlags = (doc: string): string[] => [...doc.matchAll(/^\|\s*`([A-Z0-9_]+_(?:ENABLED|ON))`/gm)].map((m) => (m[1] ?? ''));

describe('dark flags ledger', () => {
  const doc = readFileSync(DOC, 'utf8');
  const { dark, all } = scanFlags(sourceFiles(CORE).map((f) => readFileSync(f, 'utf8')));
  const listed = docFlags(doc);

  it('regex accepts plain, typed and Boolean(0) declarations and skips true ones', () => {
    const r = scanFlags([
      'export const A_ENABLED = false;',
      'export const B_ON: boolean = false;',
      'export const C_ON = Boolean(0);',
      'export const D_ENABLED = true;',
      'export const E_ENABLED: boolean =\n  false;',
    ]);
    expect([...r.dark].sort()).toEqual(['A_ENABLED', 'B_ON', 'C_ON', 'E_ENABLED']);
    expect(r.all.has('D_ENABLED')).toBe(true);
  });

  it('finds a plausible number of dark flags in src/core', () => {
    expect(dark.size).toBeGreaterThan(20); // a sanity floor for the scan, well under the count so a go-live does not trip it
  });

  it('lists every false flag', () => {
    const missing = [...dark].filter((f) => !listed.includes(f)).sort();
    expect(missing, `add these to docs/design/dark-flags.md: ${missing.join(', ')}`).toEqual([]);
  });

  it('lists no flag that is gone from src/core', () => {
    const gone = listed.filter((f) => !all.has(f)).sort();
    expect(gone, `remove from docs/design/dark-flags.md: ${gone.join(', ')}`).toEqual([]);
  });

  it('lists no flag that is now true (flipped flags leave the ledger)', () => {
    const flipped = listed.filter((f) => all.has(f) && !dark.has(f)).sort();
    expect(flipped, `flipped to true, drop the row: ${flipped.join(', ')}`).toEqual([]);
  });

  it('lists each flag once', () => {
    expect(listed.filter((f, i) => listed.indexOf(f) !== i)).toEqual([]);
  });

  it('every relative link in the doc resolves', () => {
    const bad: string[] = [];
    const links = [...doc.matchAll(/\]\((\.\.?\/[^)#]+)(?:#[^)]*)?\)/g)];
    expect(links.length, 'no relative links matched, the check would pass vacuously').toBeGreaterThan(0);
    for (const m of links) {
      if (!existsSync(join(dirname(DOC), (m[1] ?? '')))) bad.push((m[1] ?? ''));
    }
    expect(bad).toEqual([]);
  });
});
