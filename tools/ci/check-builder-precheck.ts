/**
 * check:builder risk rows and --pc-only go straight to the PC (a 12-minute round per red). Two risk-branch PC gates (2026-12-20) went red on
 * lint and repo guards that a local eslint of the changed files plus the affected repo tests catch in about a minute
 * (risk-gate-local-precheck-1220). Pure decision: the runner (injected) returns an exit status per step; the first red stops the run and no submit happens.
 * The affected-test selector is gate:fast's own (`vitest --changed <base>`).
 */
import { existsSync } from 'node:fs';

export interface PrecheckStep { name: string; args: string[] }
export interface PrecheckResult { submit: boolean; failed?: string; status: number; ran: string[] }

const LINTABLE = /\.(ts|tsx|mts|cjs|js|mjs)$/;

export function precheckSteps(changed: readonly string[], base: string, guardTests: (live: readonly string[]) => string[], exists: (p: string) => boolean = existsSync): PrecheckStep[] {
  const live = changed.filter((p) => exists(p));
  const steps: PrecheckStep[] = [];
  const lint = live.filter((p) => LINTABLE.test(p));
  if (lint.length) steps.push({ name: 'lint', args: ['exec', 'eslint', '--cache', '--cache-strategy', 'content', '--cache-location', '.scratch/eslintcache', ...lint] });
  const guards = guardTests(live);
  steps.push({ name: 'test:repo-changed', args: ['exec', 'vitest', 'run', '--project', 'repo', '--changed', base, '--passWithNoTests', ...guards] });
  return steps;
}

export function precheckThenSubmit(steps: readonly PrecheckStep[], run: (s: PrecheckStep) => number, submit: () => number): PrecheckResult & { rc: number } {
  const ran: string[] = [];
  for (const s of steps) {
    ran.push(s.name);
    const status = run(s);
    if (status !== 0) return { submit: false, failed: s.name, status, ran, rc: status };
  }
  return { submit: true, status: 0, ran, rc: submit() };
}
