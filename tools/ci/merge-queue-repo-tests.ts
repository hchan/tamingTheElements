/**
 * Merge-queue selector (ideas/done/merge-affected-repo-tests): the tests/repo tests whose source mentions a changed path, so a
 * merge that breaks a pin test (a `?ff=` flag without a docs/TESTING.md row, 2026-12-16) is refused by the cheap check (rc 7).
 * A test is picked when its text contains the changed path (with or without extension) or the quoted path of an ancestor
 * directory of at least two segments (`'src/game'`, as a walkFiles root). Plain substring and regex only: no tree walking here.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const escapeRe = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Ancestor directories of `p` with at least two segments (`src/game/platform/flags.ts` -> `src/game/platform`, `src/game`). */
export function ancestorDirs(p: string): string[] {
  const seg = p.split('/').slice(0, -1);
  const out: string[] = [];
  for (let n = seg.length; n >= 2; n--) out.push(seg.slice(0, n).join('/'));
  return out;
}

/** Pure selector: `tests` maps a tests/repo test path to its source text. Sorted result. */
export function mentionedRepoTests(changed: readonly string[], tests: ReadonlyMap<string, string>): string[] {
  const exact = new Set<string>();
  const dirs = new Set<string>();
  for (const p of changed) {
    // A bare root name (`a.ts`, `package.json`) is a substring of too many texts; only paths with a directory count.
    if (p.includes('/')) { exact.add(p); exact.add(p.replace(/\.[a-z]+$/, '')); }
    for (const d of ancestorDirs(p)) dirs.add(d);
  }
  const dirRe = dirs.size ? new RegExp(`['"\`](?:${[...dirs].map(escapeRe).join('|')})/?['"\`]`) : undefined;
  const out: string[] = [];
  for (const [path, text] of tests) {
    if (changed.includes(path) || [...exact].some((e) => text.includes(e)) || dirRe?.test(text)) out.push(path);
  }
  return out.sort();
}

/** Reads every tests/repo/*.test.ts under `root` (default: this checkout) and selects with `mentionedRepoTests`. */
export function mentionedRepoTestsOnDisk(changed: readonly string[], root = fileURLToPath(new URL('../..', import.meta.url))): string[] {
  if (changed.length === 0) return [];
  const dir = join(root, 'tests/repo');
  const tests = new Map<string, string>();
  for (const f of readdirSync(dir)) if (f.endsWith('.test.ts')) tests.set(`tests/repo/${f}`, readFileSync(join(dir, f), 'utf8'));
  return mentionedRepoTests(changed, tests);
}
