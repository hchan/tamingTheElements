/** merge:queue: a stale-fork main-merge whose only conflict is the generated tools/ci/e2e-durations.json is resolved by taking main's side and re-running the sync. */
import { spawnSync } from 'node:child_process';
import type { RefreshResult } from './merge-queue-fork';

export const DURATIONS_FILE = 'tools/ci/e2e-durations.json';

/** Pure decision: true when the conflicted files are exactly the generated durations file. */
export function onlyGeneratedConflicts(files: readonly string[]): boolean {
  return files.length > 0 && files.every((f) => f === DURATIONS_FILE);
}

export interface DurationsResolveDeps {
  /** Runs git in the branch worktree. */
  git: (args: string[]) => { status: number; stdout: string };
  /** Runs `e2e:durations -- --sync-src --write` in the branch worktree; true on success. */
  sync: () => boolean;
}

/** Re-does the main merge in the worktree; when only durations conflicts: checkout --theirs (main), commit, sync, commit. Anything else aborts and reports the conflicts. */
export function resolveDurationsConflict(mainRef: string, d: DurationsResolveDeps): RefreshResult {
  if (d.git(['merge', mainRef, '--no-edit']).status === 0) return { ok: true };
  const conflicts = d.git(['diff', '--name-only', '--diff-filter=U']).stdout.split('\n').filter(Boolean);
  const fail = (): RefreshResult => {
    d.git(['merge', '--abort']);
    return { ok: false, conflicts };
  };
  if (!onlyGeneratedConflicts(conflicts)) return fail();
  if (d.git(['checkout', '--theirs', DURATIONS_FILE]).status !== 0 || d.git(['add', DURATIONS_FILE]).status !== 0) return fail();
  if (d.git(['commit', '--no-edit']).status !== 0) return fail();
  if (!d.sync()) {
    d.git(['reset', '--hard', 'ORIG_HEAD']);
    return { ok: false, conflicts };
  }
  d.git(['add', DURATIONS_FILE]);
  if (d.git(['diff', '--cached', '--quiet']).status !== 0 && d.git(['commit', '-m', 'Re-sync e2e durations srcTests after merging main']).status !== 0) return { ok: false, conflicts };
  return { ok: true };
}

/** Real runners for the worktree of `branch` (path looked up from `git worktree list`). */
export function resolveDurationsInWorktree(branch: string, cwd?: string): RefreshResult {
  const list = spawnSync('git', ['worktree', 'list', '--porcelain'], { cwd, encoding: 'utf8', timeout: 60_000 }).stdout;
  const path = list.split('\n\n').find((b) => b.includes(`branch refs/heads/${branch}`))?.match(/^worktree (.+)$/m)?.[1];
  if (!path) return { ok: false, conflicts: [] };
  const main = spawnSync('git', ['rev-parse', 'HEAD'], { cwd, encoding: 'utf8', timeout: 60_000 }).stdout.trim();
  const env = { ...process.env, GIT_EDITOR: 'true' };
  return resolveDurationsConflict(main, {
    git: (a) => {
      const r = spawnSync('git', a, { cwd: path, encoding: 'utf8', env, timeout: 120_000 });
      return { status: r.status ?? 1, stdout: r.stdout };
    },
    sync: () => spawnSync('corepack', ['pnpm', 'e2e:durations', '--', '--sync-src', '--write'], { cwd: path, encoding: 'utf8', timeout: 300_000 }).status === 0,
  });
}
