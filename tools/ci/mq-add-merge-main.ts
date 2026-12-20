/**
 * mq-add.sh step: when the branch is behind main, run `git merge main` in the branch's own worktree before queueing
 * (the runner would otherwise fail a stale branch with rc=20 and cost a human round trip).
 * `tsx tools/ci/mq-add-merge-main.ts <branch> [repo]`: exit 0 (queue as before) or MQ_ADD_NOT_QUEUED_RC (4, nothing queued).
 * Never touches the main checkout: a branch checked out there (or in no worktree) is left to the stale-base check.
 */
import { spawnSync } from 'node:child_process';

export const MQ_ADD_NOT_QUEUED_RC = 4;

export interface MergeMainDeps {
  /** Commits on main that the branch does not have. */
  behind(branch: string): number;
  /** Worktree path of the branch, or undefined when it has none or only the main checkout holds it. */
  worktreeOf(branch: string): string | undefined;
  /** Uncommitted (tracked or untracked) paths in the worktree. */
  dirtyFiles(worktree: string): string[];
  /** Runs `git merge main` in the worktree; true on a clean merge. */
  merge(worktree: string): boolean;
  conflictFiles(worktree: string): string[];
  abort(worktree: string): void;
}

export interface MergeMainResult { rc: number; message?: string }

export function mergeMainIfBehind(branch: string, d: MergeMainDeps): MergeMainResult {
  const n = d.behind(branch);
  if (n <= 0) return { rc: 0 };
  const wt = d.worktreeOf(branch);
  if (!wt) return { rc: 0 };
  const dirty = d.dirtyFiles(wt);
  if (dirty.length > 0) {
    return { rc: MQ_ADD_NOT_QUEUED_RC, message: `mq-add: NOT queued (stale, uncommitted changes in: ${dirty.join(', ')})` };
  }
  if (d.merge(wt)) return { rc: 0, message: `mq-add: merged main into ${branch} (${String(n)} commits behind)` };
  const files = d.conflictFiles(wt);
  d.abort(wt);
  return { rc: MQ_ADD_NOT_QUEUED_RC, message: `mq-add: NOT queued (stale, conflicts in: ${files.join(', ')})` };
}

const run = (cwd: string, ...args: string[]) => spawnSync('git', args, { cwd, encoding: 'utf8', timeout: 120_000 });
const lines = (s: string): string[] => s.split('\n').map((l) => l.trim()).filter(Boolean);

export function gitDeps(repo: string): MergeMainDeps {
  return {
    behind: (b) => Number(run(repo, 'rev-list', '--count', `${b}..main`, '--').stdout.trim()) || 0,
    worktreeOf: (b) => {
      const blocks = run(repo, 'worktree', 'list', '--porcelain').stdout.split('\n\n').filter(Boolean);
      // First block is the main checkout; never merge there.
      for (const blk of blocks.slice(1)) {
        const path = /^worktree (.+)$/m.exec(blk)?.[1];
        if (path && new RegExp(`^branch refs/heads/${b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'm').test(blk)) return path;
      }
      return undefined;
    },
    dirtyFiles: (w) => run(w, 'status', '--porcelain').stdout.split('\n').filter(Boolean).map((l) => l.slice(3)),
    merge: (w) => run(w, 'merge', 'main', '--no-edit').status === 0,
    conflictFiles: (w) => lines(run(w, 'diff', '--name-only', '--diff-filter=U').stdout),
    abort: (w) => { run(w, 'merge', '--abort'); },
  };
}

if (process.argv[1]?.endsWith('mq-add-merge-main.ts')) {
  const branch = process.argv[2];
  if (!branch) { console.error('usage: mq-add-merge-main.ts <branch> [repo]'); process.exit(64); }
  const r = mergeMainIfBehind(branch, gitDeps(process.argv[3] ?? process.cwd()));
  if (r.message) (r.rc === 0 ? console.log : console.error)(r.message);
  process.exit(r.rc);
}
