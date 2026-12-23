/**
 * `gate:builder-lite`: the one fallback a builder runs when `gate:fast` exits 3 (skipped in a builder worktree, no-laptop-gates on).
 * Steps: typecheck, depcruise, eslint of files changed vs main, vitest on test files changed vs main (plus tests/repo idea tests
 * when ideas/ changed). Last line is always `NOT FULL GATE: builder-lite <pass|fail>`; exit is non-zero on any failure.
 * Run through cpu-slot (package.json), so TTE_CPU_SLOTS is respected, never raised.
 */
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { guardList, guardsRefusal } from './mq-add-guards-precheck-pure';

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

/** Guards that scan a source tree (not mapped by guards-for-files): tests/repo/dark-flags-ledger.test.ts reads every file under src/core. */
export const SCAN_GUARDS: readonly { root: string; guard: string }[] = [{ root: 'src/core/', guard: 'tests/repo/dark-flags-ledger.test.ts' }];

/** Pure: extra scan guards for a diff; empty (no slowdown) when nothing under their root changed. */
export function scanGuards(changed: readonly string[]): string[] {
  return SCAN_GUARDS.filter((g) => changed.some((p) => p.startsWith(g.root))).map((g) => g.guard);
}

/** Pure: changed files (repo-relative, existing) in, the pnpm steps out. */
export function liteSteps(changed: readonly string[], mappedGuards?: readonly string[]): LiteStep[] {
  const steps: LiteStep[] = [
    { name: 'typecheck', args: ['typecheck'] },
    { name: 'depcruise', args: ['depcruise'] },
  ];
  const lint = changed.filter((p) => LINTABLE.test(p));
  if (lint.length) steps.push({ name: 'eslint', args: ['exec', 'eslint', '--cache', '--cache-strategy', 'content', '--cache-location', '.scratch/eslintcache', ...lint] });
  const tests = changed.filter((p) => TEST_FILE.test(p));
  if (changed.some((p) => p.startsWith('ideas/'))) for (const t of IDEA_TESTS) if (!tests.includes(t)) tests.push(t);
  if (tests.length) steps.push({ name: 'vitest', args: ['exec', 'vitest', 'run', ...tests] });
  // The same guard set mq-add runs before queueing (rc 85), so a file-size or ideas guard is red here, not at queue time.
  if (mappedGuards) steps.push({ name: 'repo-guards', args: ['exec', 'vitest', 'run', '--project', 'repo', ...guardList([...mappedGuards, ...scanGuards(changed)])] });
  return steps;
}

function mappedGuards(changed: readonly string[]): string[] {
  const r = spawnSync('corepack', ['pnpm', '-s', 'exec', 'tsx', 'tools/ci/guards-for-files.ts', 'main', ...changed], { encoding: 'utf8', timeout: 60_000 });
  return r.status === 0 ? r.stdout.split('\n').filter(Boolean) : [];
}

export const finalLine = (ok: boolean): string => `NOT FULL GATE: builder-lite ${ok ? 'pass' : 'fail'}`;

function changedVsMain(): string[] {
  const r = spawnSync('git', ['diff', '--name-only', '--diff-filter=d', 'main...HEAD'], { encoding: 'utf8', timeout: 60_000 });
  const w = spawnSync('git', ['diff', '--name-only', '--diff-filter=d', 'HEAD'], { encoding: 'utf8', timeout: 60_000 });
  return [...new Set(`${r.stdout}\n${w.stdout}`.split('\n').map((s) => s.trim()).filter(Boolean))];
}

function main(): number {
  let ok = true;
  const changed = changedVsMain();
  for (const s of liteSteps(changed, mappedGuards(changed))) {
    console.log(`builder-lite: ${s.name}`);
    if (s.name === 'repo-guards') {
      const args = s.args.filter((a) => !a.startsWith('tests/repo/') || existsSync(a));
      const g = spawnSync('corepack', ['pnpm', '-s', ...args], { encoding: 'utf8', timeout: 300_000, maxBuffer: 64 * 1024 * 1024 });
      const msg = guardsRefusal('this branch', { timedOut: g.status === null, exitCode: g.status ?? 1, output: `${g.stdout}\n${g.stderr}` });
      if (msg) { ok = false; console.log(`${msg}\nbuilder-lite: ${s.name} FAILED`); }
      continue;
    }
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
