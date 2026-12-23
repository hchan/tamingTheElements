/** Stale-fork helpers of merge:queue (split out of merge-queue-pure.ts, re-exported there): limit, distance, refusal text, auto-rebase and worktree-less refresh gate. */
import { execFileSync, spawnSync } from 'node:child_process';
import { EXIT_STALE_FORK } from './mq-rc';
import { onlyGeneratedConflicts, resolveDurationsInWorktree } from './merge-queue-durations';

/** Most first-parent commits main may be ahead of a branch's fork point before merge:queue refuses it (override: --allow-stale). */
export const MAX_FORK_BEHIND = 20;
export { EXIT_STALE_FORK };

/** First-parent commits on `into` (default HEAD) that the branch does not contain; merges count once, not their side commits. */
export function forkBehind(branch: string, cwd: string, into = 'HEAD'): number {
  return Number(execFileSync('git', ['rev-list', '--first-parent', '--count', `${branch}..${into}`], { cwd, encoding: 'utf8' }).trim());
}

/** True when the branch tip is already an ancestor of `into` (default HEAD): nothing to merge. */
export function alreadyMerged(branch: string, cwd: string, into = 'HEAD'): boolean {
  return spawnSync('git', ['merge-base', '--is-ancestor', branch, into], { cwd }).status === 0;
}

/** Refusal text when the branch is stale (more than `max` behind), else undefined. */
export function staleForkMessage(branch: string, behind: number, max = MAX_FORK_BEHIND): string | undefined {
  if (behind <= max) return undefined;
  return `${branch} forked ${String(behind)} first-parent commits behind main (limit ${String(max)}); merging could silently revert newer main work. To rebase: git checkout -B ${branch} main and redo, or git rebase main in its worktree; or pass --allow-stale.`;
}

export type RefreshResult = { ok: true } | { ok: false; conflicts: string[] };

/** Conflicted file names from `git merge-tree --write-tree --name-only` stdout (tree oid line, file names, blank line, messages). */
export function parseMergeTreeConflicts(stdout: string): string[] {
  const [, ...rest] = stdout.split('\n');
  const files: string[] = [];
  for (const l of rest) {
    if (l === '') break;
    if (!files.includes(l)) files.push(l);
  }
  return files;
}

export interface ForkFreshDeps {
  behind: () => number;
  /** Rebases the branch onto main in its own worktree; true on success (a failed rebase must be aborted by the callee). */
  rebase: () => boolean;
  /** True when the branch is checked out in a worktree (its ref must then not be moved under it). */
  hasWorktree?: () => boolean;
  /** Worktree-less refresh: merges main into the branch with merge-tree + commit-tree + atomic update-ref; reports conflicting files. */
  refresh?: () => RefreshResult;
  /** Fallback for a branch WITH a worktree whose rebase failed: `git merge main --no-edit` in that worktree, aborted (branch untouched) on conflicts. */
  mergeInWorktree?: () => RefreshResult;
  /** Redoes the main merge when its only conflict is the generated e2e-durations.json (main's side, then the srcTests sync); default: real worktree runner. */
  resolveGenerated?: () => RefreshResult;
}
export type ForkFresh = { ok: true; rebased: boolean } | { ok: false; message: string };

/**
 * Stale-fork gate with one auto-rebase: a stale branch is rebased once and rechecked; refuses only if the rebase fails or it is still stale.
 * When the rebase cannot run because the branch has no worktree, a conflict-free main merge refreshes the fork point instead; conflicts are refused and named.
 */
export function ensureForkFresh(branch: string, deps: ForkFreshDeps, max = MAX_FORK_BEHIND): ForkFresh {
  const first = staleForkMessage(branch, deps.behind(), max);
  if (!first) return { ok: true, rebased: false };
  if (!deps.rebase()) {
    if (deps.refresh && deps.hasWorktree && !deps.hasWorktree()) {
      const r = deps.refresh();
      if (!r.ok) return { ok: false, message: `${first} (no worktree to rebase in; merging main into it conflicts in: ${r.conflicts.join(', ') || 'unknown files'}; resolve by hand)` };
    } else if (deps.mergeInWorktree && deps.hasWorktree?.()) {
      let r = deps.mergeInWorktree();
      if (!r.ok && onlyGeneratedConflicts(r.conflicts)) r = (deps.resolveGenerated ?? (() => resolveDurationsInWorktree(branch)))();
      if (!r.ok) return { ok: false, message: `${first} (auto-rebase failed and merging main in its worktree conflicts in: ${r.conflicts.join(', ') || 'unknown files'}; resolve by hand)` };
    } else {
      return { ok: false, message: `${first} (auto-rebase failed: conflicts or no worktree; rebase by hand)` };
    }
  }
  const again = staleForkMessage(branch, deps.behind(), max);
  return again ? { ok: false, message: again } : { ok: true, rebased: true };
}

