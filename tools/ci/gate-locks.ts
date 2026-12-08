/**
 * Shared named lock helper for gate tooling (merge lock, CPU slot, pc-gate, claims). Built on the lock-directory
 * primitives in browser-slot.ts: atomic mkdir, owner.json, stale pid reclaimed. Adds a per-lock max age (the
 * browser-slot default is 4 h) so callers can pick e.g. 30 min for the merge lock.
 */
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { type Lease, acquireLease, releaseLease } from './lease';
import { type Clock, type Owner, isStale, pidAlive, readOwner, release } from './browser-slot';

export interface GateLockOptions {
  /** Directory holding all lock dirs (callers choose; tests pass a tmp dir). */
  root: string;
  /** Lock age after which a live owner is still considered stale. Default 30 min. */
  maxAgeMs?: number;
  clock?: Clock;
  /** Receives lease reclaim decisions (reason strings). */
  log?: (line: string) => void;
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

function staleNow(dir: string, clock: Clock, maxAgeMs: number): boolean {
  const held = readOwner(dir);
  return isStale(dir, clock) || (held !== undefined && clock.now() - held.startedAt > maxAgeMs);
}

let reclaimSeq = 0;

/**
 * Atomic stale reclaim: rename the lock dir to a unique name (only one claimer's rename can succeed), re-check the
 * renamed dir is still stale, then delete it; a fresh lock that slipped in after the first stale read is put back.
 */
function reclaimStale(dir: string, clock: Clock, maxAgeMs: number): void {
  const away = `${dir}.reclaim-${String(process.pid)}-${String(reclaimSeq++)}-${String(Date.now())}`;
  try {
    renameSync(dir, away);
  } catch {
    return; // gone already (another claimer reclaimed or the owner released)
  }
  if (staleNow(away, clock, maxAgeMs)) {
    rmSync(away, { recursive: true, force: true });
    return;
  }
  try {
    renameSync(away, dir); // live fresh lock: put it back
  } catch {
    rmSync(away, { recursive: true, force: true }); // someone re-created the lock meanwhile; theirs stands
  }
}

/** Leases this process holds, by lease file, so release uses the token-checked path. */
const held = new Map<string, Lease>();
const leaseFileOf = (root: string, name: string): string => join(root, `${name}.lease`);

/**
 * Takes the named lock. False when a live, not-too-old owner holds it. Mutual exclusion is a lease file
 * (`<root>/<name>.lease`, lease.ts) whose deadline is owner.startedAt + maxAge and whose liveness check is the clock's
 * pid check. The `<name>.lock/owner.json` directory stays as the Owner-compatible mirror that callers read (cpu-slot,
 * merge-queue-pure, redmain-state, gate-fast-dedupe, coord-state); a legacy dir without a lease still blocks until
 * stale and is reclaimed atomically.
 */
export function acquireLock(opts: GateLockOptions, name: string, owner: Owner): boolean {
  const clock = opts.clock ?? realClock;
  const maxAgeMs = opts.maxAgeMs ?? DEFAULT_MAX_AGE_MS;
  const dir = lockPath(opts.root, name);
  if (existsSync(dir)) {
    if (!staleNow(dir, clock, maxAgeMs)) return false;
    reclaimStale(dir, clock, maxAgeMs);
    if (existsSync(dir)) return false; // a fresh lock slipped in; it stands
  }
  const got = acquireLease(opts.root, name, {
    ttlHard: Math.max(1, owner.startedAt + maxAgeMs - clock.now()),
    heartbeatMs: maxAgeMs, // the deadline always trips first; callers never heartbeat
    now: () => clock.now(),
    pid: owner.pid,
    pidAlive: (pid) => clock.isAlive(pid),
    log: opts.log,
  });
  if (!got) return false;
  try {
    mkdirSync(dir);
    writeFileSync(join(dir, 'owner.json'), JSON.stringify(owner));
  } catch (e) {
    releaseLease(got.lease);
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw e;
  }
  held.set(leaseFileOf(opts.root, name), got.lease);
  return true;
}

/** Releases the named lock when `pid` (default this process) owns it. */
export function releaseLock(opts: GateLockOptions, name: string, pid: number = process.pid): void {
  const dir = lockPath(opts.root, name);
  if (readOwner(dir)?.pid !== pid) return;
  release(dir, pid);
  const file = leaseFileOf(opts.root, name);
  const mine = held.get(file);
  held.delete(file);
  if (mine) {
    releaseLease(mine);
    return;
  }
  try { // lease taken by another process: remove it only when it names this pid
    if ((JSON.parse(readFileSync(file, 'utf8')) as { pid?: number }).pid === pid) unlinkSync(file);
  } catch { /* no lease (legacy dir) or already gone */ }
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
