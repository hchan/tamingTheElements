import { spawnSync } from 'node:child_process';
import { queueTestEnv } from './mq-test-env';
/**
 * `merge:queue` auto-resolution of a conflict limited to the generated sprite-sheet index: take the branch's file, run
 * `assets:sheets` to repack it from the merged assets, check tests/repo/sprite-sheets.test.ts, then the caller commits.
 * Pure decision `sheetsConflictPlan` plus a thin runner `resolveSheetsConflict` with injected commands; unit-tested in
 * tests/repo/merge-queue-sheets-conflict.test.ts. Any other conflicted file keeps the abort path (rc 4).
 */
export const SHEETS_FILE = 'src/game/assets/sheets.generated.json';

/** Commands (as `corepack` args) that regenerate and verify the sheet index. */
export const SHEETS_STEPS: readonly (readonly string[])[] = [
  ['pnpm', '-s', 'assets:sheets'],
  ['pnpm', '-s', 'exec', 'vitest', 'run', '--project', 'repo', 'tests/repo/sprite-sheets.test.ts'],
];

/** `repack` only when the sheet index is the single conflicted file. */
export function sheetsConflictPlan(files: readonly string[]): 'repack' | 'none' {
  return files.length === 1 && files[0] === SHEETS_FILE ? 'repack' : 'none';
}

export interface SheetsIo {
  /** Runs a git command (args after `git`); returns its exit status. */
  git: (args: string[]) => number;
  /** Runs a `corepack` command; returns its exit status. */
  corepack: (args: string[]) => number;
}

/** Checks out theirs, repacks, verifies and stages the file. True when ready to commit; false leaves the merge for the caller to abort. */
export function resolveSheetsConflict(io: SheetsIo): boolean {
  if (io.git(['checkout', '--theirs', '--', SHEETS_FILE]) !== 0) return false;
  for (const step of SHEETS_STEPS) if (io.corepack([...step]) !== 0) return false;
  return io.git(['add', SHEETS_FILE]) === 0;
}

/** Runs the sheets auto-resolve in the repo; 0 = merge committed, else the exit code (merge aborted). */
export function autoResolveSheets(git: (a: string[]) => string): number {
  const cp = (a: string[]): number => spawnSync('corepack', a, { stdio: 'inherit', env: queueTestEnv() }).status ?? 1;
  if (resolveSheetsConflict({ git: (a) => spawnSync('git', a, { stdio: 'inherit' }).status ?? 1, corepack: cp })) {
    git(['commit', '--no-edit']);
    console.log('merge:queue: auto-resolved sheets.generated.json (took theirs, assets:sheets, sprite-sheets test passed)');
    return 0;
  }
  spawnSync('git', ['merge', '--abort']);
  console.error('merge:queue: sheets.generated.json repack or its test failed; merge aborted');
  return 4;
}
