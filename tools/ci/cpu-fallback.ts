/**
 * Manual fallback run by cpu-slot.ts when the CPU-slot wait is over: eslint of changed files, typecheck, depcruise, vitest related,
 * one after another (the gate:fast pieces by hand). Exit code is the first failing step's.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const LINTABLE = /\.(ts|tsx|mts|cjs|js|mjs)$/;

/** Unmistakable final line: the fallback never ran the full gate. `n` = changed files handed to vitest related. */
export function notGateCommitLine(n: number): string {
  return `NOT a full gate:commit: cpu-fallback ran only ${n} targeted test files`;
}

/** Pure planner: changed paths -> pnpm argument lists. */
export function fallbackSteps(changed: readonly string[], exists: (p: string) => boolean = existsSync): string[][] {
  const live = changed.filter((p) => LINTABLE.test(p) && exists(p));
  const steps: string[][] = [];
  if (live.length) steps.push(['exec', 'eslint', ...live]);
  steps.push(['typecheck'], ['depcruise']);
  if (live.length) steps.push(['exec', 'vitest', 'related', '--run', '--passWithNoTests', ...live]);
  return steps;
}

/** Files this branch changed since its merge-base with main (not files only main changed since), plus untracked ones. */
export function branchChanges(git: (args: string[]) => string[]): { base: string; files: string[] } {
  const base = git(['merge-base', 'main', 'HEAD'])[0] ?? 'main';
  const files = [...new Set([...git(['diff', '--no-renames', '--name-only', base]), ...git(['ls-files', '--others', '--exclude-standard'])])];
  return { base, files };
}

function main(): number {
  const git = (a: string[]): string[] => execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
  const { base, files: changed } = branchChanges(git);
  console.log(`cpu-fallback merge-base ${base}; changed files (${changed.length}): ${changed.join(' ') || '(none)'}`);
  const steps = fallbackSteps(changed);
  const targeted = steps.find((a) => a[1] === 'vitest')?.length ?? 0;
  const n = targeted ? targeted - 4 : 0;
  for (const args of steps) {
    const r = spawnSync('corepack', ['pnpm', ...args], { stdio: 'inherit' });
    if (r.status !== 0) { console.log(`cpu-fallback FAIL: pnpm ${args.slice(0, 3).join(' ')}`); return r.status ?? 1; }
  }
  // cpu-slot.ts prints its own pass line after us when it launched us (TTE_CPU_FALLBACK_AUTO=1).
  if (process.env['TTE_CPU_FALLBACK_AUTO'] !== '1') console.log('cpu-fallback pass (manual fallback, not gate:commit)');
  console.log(notGateCommitLine(n));
  return 0;
}

if (process.argv[1]?.endsWith('cpu-fallback.ts')) process.exit(main());
