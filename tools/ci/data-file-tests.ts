/**
 * Data-file -> repo tests (affected-tests-data-files). `vitest related` and `--changed` follow imports only, so a JSON file read at
 * runtime (readFileSync, `new URL('./x.json', import.meta.url)`, a loader) selects nothing: a durations refresh (7c7e5b0) turned
 * main red because tests/repo/e2e-p0.test.ts pins an estimate computed from it. This pure selector maps a changed
 * tools/ci/*.json or tests/fixtures/** file to the tests/repo tests that name its basename, directly or through one tools/ci
 * module that names it. Bounded: one pass over tests/repo and tools/ci sources.
 */
import { existsSync, readdirSync, readFileSync } from 'node:fs';

export const DATA_FILE = /^(tools\/ci\/[^/]+|tests\/fixtures\/.+)\.json$/;

/** Tests an import trace cannot reach but that pin the same data (a spec in the durations file must have a tier). */
export const EXTRA_TESTS_BY_FILE: Readonly<Record<string, readonly string[]>> = {
  'tools/ci/e2e-durations.json': ['tests/repo/test-tiers.test.ts'],
};

export interface SourceFs {
  /** Repo-relative paths of tests/repo/*.test.ts and tools/ci/*.ts. */
  list(): { tests: string[]; modules: string[] };
  read(path: string): string;
}

export const realSourceFs: SourceFs = {
  list: () => ({
    tests: readdirSync('tests/repo').filter((f) => f.endsWith('.test.ts')).map((f) => `tests/repo/${f}`),
    modules: readdirSync('tools/ci').filter((f) => f.endsWith('.ts')).map((f) => `tools/ci/${f}`),
  }),
  read: (p) => (existsSync(p) ? readFileSync(p, 'utf8') : ''),
};

const base = (p: string): string => p.slice(p.lastIndexOf('/') + 1);
const stem = (p: string): string => base(p).replace(/\.ts$/, '');

/** Repo tests that read a changed data file; [] when no changed path is a data file. */
export function dataFileTests(changed: readonly string[], fs: SourceFs = realSourceFs): string[] {
  const data = changed.filter((p) => DATA_FILE.test(p));
  if (!data.length) return [];
  const { tests, modules } = fs.list();
  const out = new Set<string>();
  const testSrc = new Map(tests.map((t) => [t, fs.read(t)] as const));
  const modSrc = new Map(modules.map((m) => [m, fs.read(m)] as const));
  for (const d of data) {
    const name = base(d);
    for (const t of EXTRA_TESTS_BY_FILE[d] ?? []) out.add(t);
    const readers = modules.filter((m) => modSrc.get(m)?.includes(name));
    for (const [t, src] of testSrc) {
      if (src.includes(name) || readers.some((m) => new RegExp(`/${stem(m)}['"]`).test(src))) out.add(t);
    }
  }
  return [...out].sort();
}
