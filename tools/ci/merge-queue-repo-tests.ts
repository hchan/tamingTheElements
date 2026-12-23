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

/** Top-level trees whose edits can break a tests/repo test that reads them as data; a change under one selects that tree's readers (`treeReaderTests`). */
const DATA_TREES = ['ideas', 'docs', '.claude'] as const;
export const dataTreeOf = (p: string): string | undefined => DATA_TREES.find((t) => p.startsWith(`${t}/`));

const FS_READ = /readdirSync|readFileSync|readFile\(|walkFiles|walk\(|existsSync|statSync|ls-files|globSync|readdir\(/;
/** Guard tests by file name (idea/doc/link/known-red/QA/wait-until pins) that the source rule may miss. */
const TREE_TEST_NAME = /\/(?:[^/]*(?:idea|docs?-|-docs?\b|known-red|qa-regress|done-bug|links?\b|repo-map|wait-until|readme)[^/]*)\.test\.ts$/;
/** Explicit extras the rule misses: the 2026-12-17 and 2026-12-22 cross-test reds (rc 21). */
export const TREE_EXTRA_TESTS = [
  'tests/repo/src-idea-paths.test.ts', 'tests/repo/known-red-ideas-exist.test.ts', 'tests/repo/done-ideas-no-open-slice.test.ts',
  'tests/repo/e2e-raw-waits.test.ts', 'tests/repo/no-low-test-timeouts.test.ts', 'tests/repo/test-timeout-floor.test.ts',
  'tests/repo/wait-until.test.ts', 'tests/repo/repo-map.test.ts', 'tests/repo/links.test.ts',
] as const;

/**
 * Data-driven selection for ideas/, docs/ and .claude/ changes: for each changed tree, the tests whose source references that tree
 * (`ideas/`, `'docs'`, `.claude`) AND reads files (readdir, readFileSync, walk...), plus name-matched guard tests and TREE_EXTRA_TESTS.
 * A new guard test that reads one of these trees is picked up without a hand list.
 */
export function treeReaderTests(changed: readonly string[], tests: ReadonlyMap<string, string>): string[] {
  const trees = new Set(changed.map(dataTreeOf).filter((t): t is string => t !== undefined));
  if (!trees.size) return [];
  const refs = [...trees].map((t) => (t === '.claude' ? /\.claude\b/ : new RegExp(`['"\`/]${t}(?:['"\`/]|\\b)`)));
  const out = new Set<string>(TREE_EXTRA_TESTS.filter((t) => tests.has(t)));
  for (const [path, text] of tests) {
    if (TREE_TEST_NAME.test(path) || (FS_READ.test(text) && refs.some((r) => r.test(text)))) out.add(path);
  }
  return [...out].sort();
}

/** Reads tests/repo under `root` and applies `treeReaderTests`. */
export function treeReaderTestsOnDisk(changed: readonly string[], root = fileURLToPath(new URL('../..', import.meta.url))): string[] {
  if (!changed.some((p) => dataTreeOf(p))) return [];
  const dir = join(root, 'tests/repo');
  const tests = new Map<string, string>();
  for (const f of readdirSync(dir)) if (f.endsWith('.test.ts')) tests.set(`tests/repo/${f}`, readFileSync(join(dir, f), 'utf8'));
  return treeReaderTests(changed, tests);
}

/** A Playwright spec file; editing one never changes how vitest selects or runs tests/repo, only what the spec-scanning guards see. */
export const isSpecPath = (p: string): boolean => /^tests\/(?:e2e|e2e-pages|visual|browser)\/.*\.spec\.ts$/.test(p);

/**
 * Selection for spec-only edits (mq-row-time-cut-1223): the tests that read files AND reference the spec trees or `.spec.ts`
 * (raw-wait, timeout, shot-name, tier, touched-spec and duration guards), plus the TREE_EXTRA_TESTS list. Tests that merely mention the
 * changed path are added by `mentionedRepoTests`.
 */
export function specReaderTests(changed: readonly string[], tests: ReadonlyMap<string, string>): string[] {
  if (!changed.some(isSpecPath)) return [];
  const ref = /tests\/(?:e2e|e2e-pages|visual|browser)|\.spec\.ts|['"`]tests['"`]/;
  const out = new Set<string>([...TREE_EXTRA_TESTS, ...SPEC_EXTRA_TESTS].filter((t) => tests.has(t)));
  for (const [path, text] of tests) if (FS_READ.test(text) && ref.test(text)) out.add(path);
  return [...out].sort();
}

/** Spec guards that read specs through a helper module (no direct fs call in the test source). */
export const SPEC_EXTRA_TESTS = [
  'tests/repo/e2e-nightly-set.test.ts', 'tests/repo/spawn-timeout-guard.test.ts', 'tests/repo/e2e-durations-sync-src-tests.test.ts',
  'tests/repo/touched-specs.test.ts', 'tests/repo/test-tiers.test.ts', 'tests/repo/e2e-shot-timeout.test.ts',
] as const;

/** Reads tests/repo under `root` and applies `specReaderTests`. */
export function specReaderTestsOnDisk(changed: readonly string[], root = fileURLToPath(new URL('../..', import.meta.url))): string[] {
  if (!changed.some(isSpecPath)) return [];
  const dir = join(root, 'tests/repo');
  const tests = new Map<string, string>();
  for (const f of readdirSync(dir)) if (f.endsWith('.test.ts')) tests.set(`tests/repo/${f}`, readFileSync(join(dir, f), 'utf8'));
  return specReaderTests(changed, tests);
}
