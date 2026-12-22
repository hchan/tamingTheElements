/**
 * `gate:builder-lite`: the one fallback a builder runs when `gate:fast` exits 3 (skipped in a builder worktree, no-laptop-gates on).
 * Steps: typecheck, depcruise, eslint of files changed vs main, vitest on test files changed vs main (plus tests/repo idea tests
 * when ideas/ changed). Last line is always `NOT FULL GATE: builder-lite <pass|fail>`; exit is non-zero on any failure.
 * Run through cpu-slot (package.json), so TTE_CPU_SLOTS is respected, never raised.
 */
import { spawnSync } from 'node:child_process';

export type LiteStep = { name: string; args: string[] };

const LINTABLE = /\.(ts|tsx|js|mjs|cjs)$/;
const TEST_FILE = /\.test\.ts$/;
/** Idea-file ratchets (tests/repo) run whenever ideas/ changed. */
export const IDEA_TESTS = [
  'tests/repo/done-ideas-no-open-slice.test.ts',
  'tests/repo/done-bug-ideas-name-a-test.test.ts',
  'tests/repo/docs-ideas-links.test.ts',
  'tests/repo/docs-idea-paths.test.ts',
];

/** Pure: changed files (repo-relative, existing) in, the pnpm steps out. */
export function liteSteps(changed: readonly string[]): LiteStep[] {
  const steps: LiteStep[] = [
    { name: 'typecheck', args: ['typecheck'] },
    { name: 'depcruise', args: ['depcruise'] },
  ];
  const lint = changed.filter((p) => LINTABLE.test(p));
  if (lint.length) steps.push({ name: 'eslint', args: ['exec', 'eslint', '--cache', '--cache-strategy', 'content', '--cache-location', '.scratch/eslintcache', ...lint] });
  const tests = changed.filter((p) => TEST_FILE.test(p));
  if (changed.some((p) => p.startsWith('ideas/'))) for (const t of IDEA_TESTS) if (!tests.includes(t)) tests.push(t);
  if (tests.length) steps.push({ name: 'vitest', args: ['exec', 'vitest', 'run', ...tests] });
  return steps;
}

export const finalLine = (ok: boolean): string => `NOT FULL GATE: builder-lite ${ok ? 'pass' : 'fail'}`;

function changedVsMain(): string[] {
  const r = spawnSync('git', ['diff', '--name-only', '--diff-filter=d', 'main...HEAD'], { encoding: 'utf8', timeout: 60_000 });
  const w = spawnSync('git', ['diff', '--name-only', '--diff-filter=d', 'HEAD'], { encoding: 'utf8', timeout: 60_000 });
  return [...new Set(`${r.stdout}\n${w.stdout}`.split('\n').map((s) => s.trim()).filter(Boolean))];
}

function main(): number {
  let ok = true;
  for (const s of liteSteps(changedVsMain())) {
    console.log(`builder-lite: ${s.name}`);
    const r = spawnSync('corepack', ['pnpm', '-s', ...s.args], { stdio: 'inherit' });
    if (r.status !== 0) {
      ok = false;
      console.log(`builder-lite: ${s.name} FAILED`);
    }
  }
  console.log(finalLine(ok));
  return ok ? 0 : 1;
}

if (process.argv[1]?.endsWith('builder-lite.ts')) process.exit(main());
