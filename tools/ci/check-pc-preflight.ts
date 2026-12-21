/**
 * check:pc preflight: the fast repo guards (ideas front matter, docs claims, done-bug ideas, e2e page errors) run on the Mac
 * in seconds before the ~20 min PC job is submitted, so a front-matter slip never costs a PC run.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';

const ANSI = new RegExp(`${String.fromCharCode(27)}\\[[0-9;]*m`, 'g');
const FIXED = ['tests/repo/docs-claims-batch-10-1218.test.ts', 'tests/repo/done-bug-ideas-name-a-test.test.ts'];

export interface PreflightResult { ok: boolean; first?: string }
/** Runs vitest on the given files; returns the exit status and combined output. */
export type PreflightRunner = (tests: readonly string[]) => { status: number; output: string };

/** Pure: the guard test files to run for this changed-file list (only those that exist). */
export function preflightTests(
  changed: readonly string[],
  list: () => string[] = () => readdirSync('tests/repo'),
  exists: (p: string) => boolean = existsSync,
): string[] {
  const ideas = list().filter((f) => /^ideas[\w-]*\.test\.ts$/.test(f)).sort().map((f) => `tests/repo/${f}`);
  const extra = changed.some((p) => p.startsWith('tests/e2e/')) ? ['tests/repo/e2e-page-errors.test.ts'] : [];
  return [...new Set([...ideas, ...FIXED, ...extra])].filter((p) => exists(p));
}

/** Pure: first failing test (`file > name`) in vitest output, else null. */
export function firstFailingTest(output: string): string | null {
  for (const l of output.split('\n').map((x) => x.replace(ANSI, ''))) {
    const m = /^\s*(?:FAIL|×)\s+(?:\|[^|]+\|\s+)?(\S+\.test\.ts(?:\s+>\s+.+)?)/.exec(l);
    if (m) return (m[1] as string).trim();
  }
  return null;
}

export const realRunner: PreflightRunner = (tests) => {
  const r = spawnSync('corepack', ['pnpm', 'exec', 'vitest', 'run', '--project', 'repo', ...tests], { encoding: 'utf8', timeout: 180_000, env: { ...process.env, TTE_CPU_SLOT_SKIP: '1' } });
  return { status: r.status ?? 1, output: `${r.stdout}\n${r.stderr}` };
};

export function runPreflight(changed: readonly string[], runner: PreflightRunner = realRunner, tests: string[] = preflightTests(changed)): PreflightResult {
  if (!tests.length) return { ok: true };
  const r = runner(tests);
  if (r.status === 0) return { ok: true };
  return { ok: false, first: firstFailingTest(r.output) ?? `vitest exit ${String(r.status)} (no failing test parsed)` };
}
