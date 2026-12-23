/**
 * Worktree branches with commits not on main that are not in the merge queue, and those whose last merge-queue run failed.
 * Pure logic; git and file reads sit behind `UnqueuedDeps`. Never throws.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { parseWorktrees } from './coord-worktrees';
import { classCountsText, classifyFailed, failedListText, gitClassifyDeps, type ClassifiedRow, type ClassifyDeps } from './unqueued-classify';

export interface UnqueuedDeps {
  /** Worktree branch names (linked worktrees, not main). */
  branches(): string[];
  /** Commits on the branch that are not on main. */
  aheadOfMain(branch: string): number;
  /** Text of the merge queue file (`branch<TAB>subject` rows). */
  queueText(): string;
  /** Text of the merge-queue runner log. */
  logText(): string;
  /** Optional: classification of failed rows (absent = unclassified). */
  classify?: ClassifyDeps;
}

export interface UnqueuedReport {
  unqueued: number;
  failedNotRetried: number;
  /** Up to 5 newest (by last log line) failed-not-retried branches. */
  newest: { branch: string; rc: number }[];
  /** Every failed-not-retried branch with its class, newest first (empty without `deps.classify`). */
  classified: ClassifiedRow[];
}

/** Last `mq: <branch> rc=N` per branch, with the line index so callers can order by recency. */
export function lastRcs(log: string): Map<string, { rc: number; at: number }> {
  const out = new Map<string, { rc: number; at: number }>();
  log.split('\n').forEach((line, at) => {
    const m = /^mq: (\S+) rc=(\d+)/.exec(line);
    if (m?.[1] && m[2]) out.set(m[1], { rc: Number(m[2]), at });
  });
  return out;
}

export function unqueuedReport(deps: UnqueuedDeps): UnqueuedReport {
  const queued = new Set(deps.queueText().split('\n').map((l) => l.split('\t')[0]?.trim() ?? '').filter(Boolean));
  const rcs = lastRcs(deps.logText());
  const unq = deps.branches().filter((b) => !queued.has(b) && deps.aheadOfMain(b) > 0);
  const failed = unq.flatMap((branch) => { const r = rcs.get(branch); return r && r.rc !== 0 ? [{ branch, rc: r.rc, at: r.at }] : []; });
  failed.sort((a, b) => b.at - a.at);
  const passed = [...rcs].flatMap(([branch, r]) => (r.rc === 0 ? [{ branch, at: r.at }] : []));
  const classified = deps.classify ? classifyFailed(failed, passed, deps.classify) : [];
  return { unqueued: unq.length, failedNotRetried: failed.length, newest: failed.slice(0, 5).map(({ branch, rc }) => ({ branch, rc })), classified };
}

export function unqueuedLine(r: UnqueuedReport): string {
  const newest = r.newest.length ? `; newest: ${r.newest.map((n) => `${n.branch} rc=${String(n.rc)}`).join(', ')}` : '';
  const classes = r.classified.length ? ` [${classCountsText(r.classified)}]` : '';
  return `unqueued branches: ${String(r.unqueued)} (failed not retried: ${String(r.failedNotRetried)}${classes}${newest})`;
}

const read = (p: string): string => (existsSync(p) ? readFileSync(p, 'utf8') : '');

export function realUnqueuedDeps(): UnqueuedDeps {
  const git = (...args: string[]): string => execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 15_000 });
  return {
    branches: () => parseWorktrees(git('worktree', 'list', '--porcelain')).map((w) => w.branch),
    aheadOfMain: (b) => Number(git('rev-list', '--count', `main..${b}`).trim()) || 0,
    queueText: () => read(join(homedir(), 'claudetmp', 'mq.queue')),
    logText: () => read(join(homedir(), 'claudetmp', 'mq-runner.log')),
    classify: gitClassifyDeps(git),
  };
}

/** `coord:show --failed`: one line per failed-not-retried branch with its class. */
export function failedListing(deps: UnqueuedDeps = realUnqueuedDeps()): string {
  try { return failedListText(unqueuedReport(deps).classified); } catch { return 'failed not retried: (unavailable)'; }
}

export function unqueuedText(deps: UnqueuedDeps = realUnqueuedDeps()): string {
  try { return unqueuedLine(unqueuedReport(deps)); } catch { return 'unqueued branches: (unavailable)'; }
}
