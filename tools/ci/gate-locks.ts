/**
 * Shared named lock helper for gate tooling (merge lock, CPU slot, pc-gate, claims). Built on the lock-directory
 * primitives in browser-slot.ts: atomic mkdir, owner.json, stale pid reclaimed. Adds a per-lock max age (the
 * browser-slot default is 4 h) so callers can pick e.g. 30 min for the merge lock.
 */
import { mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { type Clock, type Owner, pidAlive, readOwner, release, tryAcquire } from './browser-slot';

export interface GateLockOptions {
  /** Directory holding all lock dirs (callers choose; tests pass a tmp dir). */
  root: string;
  /** Lock age after which a live owner is still considered stale. Default 30 min. */
  maxAgeMs?: number;
  clock?: Clock;
}

export const DEFAULT_MAX_AGE_MS = 30 * 60_000;
const realClock: Clock = { now: () => Date.now(), isAlive: pidAlive };

export function lockPath(root: string, name: string): string {
  if (!/^[\w.-]+$/.test(name)) throw new Error(`gate-locks: bad lock name ${name}`);
  return join(root, `${name}.lock`);
}

export function lockHolder(opts: GateLockOptions, name: string): Owner | undefined {
  return readOwner(lockPath(opts.root, name));
}

/** Takes the named lock. False when a live, not-too-old owner holds it. Reclaims dead-pid and over-age locks. */
export function acquireLock(opts: GateLockOptions, name: string, owner: Owner): boolean {
  const clock = opts.clock ?? realClock;
  const dir = lockPath(opts.root, name);
  const held = readOwner(dir);
  if (held && clock.now() - held.startedAt > (opts.maxAgeMs ?? DEFAULT_MAX_AGE_MS)) rmSync(dir, { recursive: true, force: true });
  return tryAcquire(dir, owner, clock);
}

/** Releases the named lock when `pid` (default this process) owns it. */
export function releaseLock(opts: GateLockOptions, name: string, pid: number = process.pid): void {
  release(lockPath(opts.root, name), pid);
}

export function makeOwner(cmd: string, now: number = Date.now()): Owner {
  return { pid: process.pid, startedAt: now, cwd: process.cwd(), cmd: cmd.slice(0, 200) };
}

const nap = (ms: number): void => { Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms); };

/** Blocking `acquireLock`: retries with a short jittered nap until taken or `waitMs` has passed. False on timeout. */
export function acquireLockBlocking(opts: GateLockOptions, name: string, owner: Owner, waitMs: number, rand: () => number = Math.random): boolean {
  mkdirSync(opts.root, { recursive: true });
  const clock = opts.clock ?? realClock;
  const start = clock.now();
  for (;;) {
    if (acquireLock(opts, name, owner)) return true;
    if (clock.now() - start > waitMs) return false;
    nap(5 + Math.floor(rand() * 20));
  }
}
