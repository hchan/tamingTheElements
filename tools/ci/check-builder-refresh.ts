/**
 * check:builder step before the stale-base refusal: a clean worktree that is behind main merges main itself (merge commit,
 * as mq-add does) instead of exiting 9, so a builder queued behind a draining merge queue needs one PC run, not one per refusal.
 * A dirty tree is left to the refusal; a conflicting merge is aborted and exits 9 with the conflicting files named.
 */
import { execFileSync } from 'node:child_process';

export const EXIT_REFRESH_CONFLICT = 9;

export interface RefreshDeps {
  dirty(): boolean;
  /** Runs `git merge --no-edit main`; true on a clean merge. */
  merge(): boolean;
  conflictFiles(): string[];
  abort(): void;
}

export interface RefreshResult { rc?: number; message: string }

/** Pure decision: undefined = nothing to do (fresh, unmeasured, dirty or opted out; the stale-base refusal still applies). */
export function refreshBase(behind: number | undefined, allowStale: boolean, d: RefreshDeps): RefreshResult | undefined {
  if (allowStale || behind === undefined || !(behind > 0) || d.dirty()) return undefined;
  if (d.merge()) return { message: `check:builder: merged main into the branch (${String(behind)} commit(s) behind) so the PC run tests a fresh base` };
  const files = d.conflictFiles();
  d.abort();
  return { rc: EXIT_REFRESH_CONFLICT, message: `check:builder: git merge main conflicts (${files.join(', ') || 'unknown files'}); merge aborted, tree unchanged. Resolve by hand: git merge main` };
}

const git = (args: string[]): string => execFileSync('git', args, { encoding: 'utf8', timeout: 120_000, stdio: ['ignore', 'pipe', 'ignore'] });

export function realRefreshDeps(): RefreshDeps {
  return {
    dirty: () => { try { return git(['status', '--porcelain']).trim() !== ''; } catch { return true; } },
    merge: () => { try { git(['merge', '--no-edit', 'main']); return true; } catch { return false; } },
    conflictFiles: () => { try { return git(['diff', '--name-only', '--diff-filter=U']).split('\n').filter(Boolean); } catch { return []; } },
    abort: () => { try { git(['merge', '--abort']); } catch { /* nothing to abort */ } },
  };
}
