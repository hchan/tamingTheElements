// Nightly fix lock: body (start time plus the holder's pid) and the liveness rule shared by acquireLock (nightly-fix-state.ts) and
// nightly:diagnose. A lock is dead when its holder pid is gone (kill(pid,0) fails), when it is past the run's hard stop plus a margin
// (deadlineFor + LOCK_DEAD_MARGIN_MS), or past the old 12 h LOCK_STALE_MS; a lock without a pid (older runs, tests) is judged by age only.
import { pidAlive } from './browser-slot';
import { deadlineFor, LOCK_STALE_MS } from './nightly-fix-logic-schedule';

/** Slack after the 07:00 (night) or 22:00 (day) hard stop before a still-present lock is taken as dead. */
export const LOCK_DEAD_MARGIN_MS = 30 * 60_000;

export const lockBody = (now: Date, pid: number): string => `${now.toISOString()}\npid ${String(pid)}\n`;

export function parseLockPid(text: string): number | undefined {
  const m = /^pid (\d+)$/m.exec(text);
  return m?.[1] ? Number(m[1]) : undefined;
}

export interface LockFacts {
  /** When the lock file was written (its mtime). */
  readonly startedMs: number;
  readonly nowMs: number;
  readonly pid?: number | undefined;
  readonly isAlive?: ((pid: number) => boolean) | undefined;
  /** OS-minus-Node local shift (see `osOffsetMin`); default 0. */
  readonly localOffsetMin?: number | undefined;
}

export function lockDead(f: LockFacts): boolean {
  if (f.pid !== undefined && !(f.isAlive ?? pidAlive)(f.pid)) return true;
  if (f.nowMs - f.startedMs >= LOCK_STALE_MS) return true;
  const stop = deadlineFor(new Date(f.startedMs), f.localOffsetMin ?? 0).getTime();
  // A run begun at or after 22:00 has no hard stop (deadlineFor returns its start): only the pid and the 12 h limit apply.
  return stop > f.startedMs && f.nowMs >= stop + LOCK_DEAD_MARGIN_MS;
}
