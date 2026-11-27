/**
 * Pure-ish helpers for the merge lock and the risk-lane shadow line (plan S12). The lock is the shared `merge` lock from
 * gate-locks.ts (stale after 30 min or a dead pid), kept in `<git-common-dir>/tte-locks` so every worktree sees it.
 */
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { acquireLock, lockHolder, makeOwner, releaseLock, type GateLockOptions } from './gate-locks';
import { classify } from './risk-paths';

export const MERGE_LOCK = 'merge';
export const EXIT_MERGE_LOCKED = 6;

export function lockRootFor(gitCommonDir: string): string {
  return join(gitCommonDir, 'tte-locks');
}

/** Shadow output only: which lane the branch diff would take. Never changes behaviour. */
export function riskLaneLine(changed: readonly string[]): string {
  const v = classify(changed);
  return `risk lane: ${v.risk === 'risky' ? 'risky - ' : 'safe - '}${v.reason}`;
}

export function lockedMessage(holder: { pid: number; cwd: string; cmd: string } | undefined): string {
  const who = holder ? `pid ${String(holder.pid)} (${holder.cmd})` : 'another process';
  return `merge lock held by ${who}; a second concurrent merge is refused. Retry when it finishes (stale after 30 min or a dead pid).`;
}

/** Runs `fn` holding the merge lock; releases it on every exit path. Returns `{ locked: true, message }` without running `fn` when held. */
export function withMergeLock<T>(opts: GateLockOptions, cmd: string, fn: () => T): { locked: false; value: T } | { locked: true; message: string } {
  mkdirSync(opts.root, { recursive: true });
  if (!acquireLock(opts, MERGE_LOCK, makeOwner(cmd))) return { locked: true, message: lockedMessage(lockHolder(opts, MERGE_LOCK)) };
  try {
    return { locked: false, value: fn() };
  } finally {
    releaseLock(opts, MERGE_LOCK);
  }
}

export async function withMergeLockAsync<T>(opts: GateLockOptions, cmd: string, fn: () => Promise<T>): Promise<{ locked: false; value: T } | { locked: true; message: string }> {
  mkdirSync(opts.root, { recursive: true });
  if (!acquireLock(opts, MERGE_LOCK, makeOwner(cmd))) return { locked: true, message: lockedMessage(lockHolder(opts, MERGE_LOCK)) };
  try {
    return { locked: false, value: await fn() };
  } finally {
    releaseLock(opts, MERGE_LOCK);
  }
}
