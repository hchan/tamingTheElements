/** Exclusive mkdir lock around the pool:check claim read-modify-write, so two concurrent claims cannot both win the sim slot or a shared file. */
import { acquireLockBlocking, makeOwner, releaseLock } from './gate-locks';

/** A lock directory older than this is stale even when its pid looks alive (the holder only keeps it for milliseconds). */
export const LOCK_STALE_MS = 30_000;
/** Longest a claimer waits for the lock before giving up. */
export const LOCK_WAIT_MS = 20_000;

/** Exit code pool:check returns when the claim lock stays busy (24; it was 20, which collided with EXIT_BLOCKED_BY; 19 is pacing, 18 battery, 17 gated). */
export const EXIT_CLAIM_LOCK_BUSY = 24;

/** The claim lock could not be had within the wait bound. */
export class ClaimLockBusyError extends Error {}

/** Runs `fn` while holding `<root>/claims.lock`. Throws if the lock cannot be had within `waitMs`. */
export function withClaimLock<T>(root: string, fn: () => T, waitMs: number = LOCK_WAIT_MS, rand: () => number = Math.random): T {
  const opts = { root, maxAgeMs: LOCK_STALE_MS };
  if (!acquireLockBlocking(opts, 'claims', makeOwner('pool:check claim'), waitMs, rand)) {
    throw new ClaimLockBusyError(`claim lock ${root}/claims.lock busy for ${String(waitMs)} ms`);
  }
  try {
    return fn();
  } finally {
    releaseLock(opts, 'claims');
  }
}
