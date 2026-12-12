/**
 * Stale worktree base check for `pool:check --claim` (exit 25). Builder worktrees made by the agent harness start at origin/main,
 * which can lag local main by hundreds of commits; the merge queue then refuses the branch (rc 8). The threshold is the merge queue's
 * own MAX_BASE_BEHIND (first-parent commits), never a second number.
 */
import { MAX_BASE_BEHIND } from './mq-runner-pure';

export const EXIT_STALE_WORKTREE_BASE = 25;

export interface StaleBaseFacts {
  /** `git rev-list --count --first-parent HEAD..main` */
  behind: number;
  /** `git rev-list --count main..HEAD`: commits the worktree has that main lacks. */
  ownCommits: number;
  /** `git status --porcelain` is empty. */
  clean: boolean;
}

export type StaleBaseVerdict = { action: 'ok' } | { action: 'refuse' | 'warn'; line: string };

/** Pure: refuse only a clean, strict-ancestor HEAD further behind main than the merge queue tolerates; otherwise warn; fresh is ok. */
export function staleBaseVerdict(f: StaleBaseFacts, sha7: string, max: number = MAX_BASE_BEHIND): StaleBaseVerdict {
  if (f.behind <= max) return { action: 'ok' };
  if (f.clean && f.ownCommits === 0) {
    return { action: 'refuse', line: `pool:check: worktree base ${sha7} is ${String(f.behind)} commits behind main; run: git reset --hard main` };
  }
  return { action: 'warn', line: `pool:check: warning: worktree base ${sha7} is ${String(f.behind)} commits behind main (limit ${String(max)}); rebase or merge main before merge:queue (it refuses a stale base, rc 8)` };
}
