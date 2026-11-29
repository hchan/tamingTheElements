/**
 * Manual fallback run by cpu-slot.ts when the CPU-slot wait is over: eslint of changed files, typecheck, depcruise, vitest related,
 * one after another (the gate:fast pieces by hand). Exit code is the first failing step's.
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const LINTABLE = /\.(ts|tsx|mts|cjs|js|mjs)$/;

/** Pure planner: changed paths -> pnpm argument lists. */
export function fallbackSteps(changed: readonly string[], exists: (p: string) => boolean = existsSync): string[][] {
  const live = changed.filter((p) => LINTABLE.test(p) && exists(p));
  const steps: string[][] = [];
  if (live.length) steps.push(['exec', 'eslint', ...live]);
  steps.push(['typecheck'], ['depcruise']);
  if (live.length) steps.push(['exec', 'vitest', 'related', '--run', '--passWithNoTests', ...live]);
  return steps;
}

function main(): number {
  const git = (a: string[]): string[] => execFileSync('git', a, { encoding: 'utf8' }).split('\n').filter(Boolean);
  const changed = [...new Set([...git(['diff', '--no-renames', '--name-only', 'main']), ...git(['ls-files', '--others', '--exclude-standard'])])];
  for (const args of fallbackSteps(changed)) {
    const r = spawnSync('corepack', ['pnpm', ...args], { stdio: 'inherit' });
    if (r.status !== 0) { console.log(`cpu-fallback FAIL: pnpm ${args.slice(0, 3).join(' ')}`); return r.status ?? 1; }
  }
  // cpu-slot.ts prints the pass line itself when it launched us (TTE_CPU_FALLBACK_AUTO=1).
  if (process.env['TTE_CPU_FALLBACK_AUTO'] !== '1') console.log('cpu-fallback pass (manual fallback, not gate:commit)');
  return 0;
}

if (process.argv[1]?.endsWith('cpu-fallback.ts')) process.exit(main());
