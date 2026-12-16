/**
 * Shared lease primitive for gate locks (re-architecture slice 2a; used by gate-locks, browser-slot, coord-state and nightly-fix-state).
 * A lease is one JSON file `<dir>/<name>.lease`: {name, pid, token, heartbeatAt, deadlineAt, heartbeatMs}.
 * Acquire is O_EXCL create (atomic: one racer wins); reclaim removes the stale file by atomic rename to a unique
 * name first, so two reclaimers cannot both delete a fresh lease. Heartbeat rewrites via temp file + rename.
 * Pure rules (isReclaimable, verifyToken) are separate from the fs functions.
 */
import { closeSync, linkSync, mkdirSync, openSync, readFileSync, renameSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';
import { join } from 'node:path';

export interface LeaseState {
  name: string;
  pid: number;
  token: string;
  heartbeatAt: number;
  deadlineAt: number;
  heartbeatMs: number;
}
export interface LeaseOpts {
  /** Hard cap in ms: past acquire time + ttlHard the lease is reclaimable even with a live, heartbeating holder. */
  ttlHard: number;
  heartbeatMs: number;
  now?: () => number;
  pid?: number;
  pidAlive?: (pid: number) => boolean;
  /** Receives every reclaim decision (reason string). */
  log?: (line: string) => void;
  /** Test seam: runs after the reclaim decision, before the lease file is moved aside. */
  beforeReclaim?: () => void;
}
export interface Lease {
  file: string;
  state: LeaseState;
}

/** A holder that misses this many heartbeat intervals is presumed dead. */
const STALE_HEARTBEATS = 3;

/** Pure: reason string when the lease may be taken over, else null. */
export function isReclaimable(state: LeaseState, now: number, pidAlive: (pid: number) => boolean): string | null {
  if (!pidAlive(state.pid)) return `holder pid ${state.pid} is dead`;
  if (now >= state.deadlineAt) return `past hard deadline (${now - state.deadlineAt} ms over)`;
  if (now - state.heartbeatAt > STALE_HEARTBEATS * state.heartbeatMs) return `heartbeat stale (${now - state.heartbeatAt} ms old)`;
  return null;
}

/** Pure: writers call this and refuse to act when it is false (the lease was lost or reclaimed). */
export function verifyToken(lease: { state: Pick<LeaseState, 'token'> } | Pick<LeaseState, 'token'>, token: string): boolean {
  const t = 'state' in lease ? lease.state.token : lease.token;
  return t.length > 0 && t === token;
}

export function pidIsAlive(pid: number): boolean {
  // kill(0, 0) and kill(-n, 0) address process groups and succeed; only a positive integer names one process.
  if (!Number.isInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return (e as NodeJS.ErrnoException).code === 'EPERM';
  }
}

const leaseFile = (dir: string, name: string): string => join(dir, `${name}.lease`);

function readState(file: string): LeaseState | null {
  try {
    const s = JSON.parse(readFileSync(file, 'utf8')) as LeaseState;
    return typeof s.token === 'string' && typeof s.pid === 'number' ? s : null;
  } catch {
    return null;
  }
}

function tryCreate(file: string, state: LeaseState): boolean {
  let fd: number;
  try {
    fd = openSync(file, 'wx');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'EEXIST') return false;
    throw e;
  }
  try {
    writeFileSync(fd, JSON.stringify(state));
  } finally {
    closeSync(fd);
  }
  return true;
}

/** Moves the lease file to a unique name (atomic: only one mover wins); null when it was already gone. */
function takeAside(file: string): { grave: string; state: LeaseState | null } | null {
  const grave = `${file}.aside.${process.pid}.${randomBytes(4).toString('hex')}`;
  try {
    renameSync(file, grave);
  } catch {
    return null;
  }
  return { grave, state: readState(grave) };
}

/** Puts a moved-aside file back. linkSync cannot overwrite, so a newer lease that appeared meanwhile is never clobbered. */
function putBack(grave: string, file: string): void {
  try { linkSync(grave, file); } catch { /* a newer lease exists, or the grave vanished */ }
  try { unlinkSync(grave); } catch { /* already gone */ }
}

/** True while a file that cannot be parsed may still be mid-write by its creator. */
function unreadableIsHeld(file: string, nowMs: number, heartbeatMs: number): boolean {
  try {
    return nowMs - statSync(file).mtimeMs <= STALE_HEARTBEATS * heartbeatMs;
  } catch {
    return false;
  }
}

/** Returns the lease, or null when a live, non-reclaimable holder exists (or a racer won). */
export function acquireLease(dir: string, name: string, opts: LeaseOpts): { token: string; lease: Lease } | null {
  const now = opts.now ?? Date.now;
  const alive = opts.pidAlive ?? pidIsAlive;
  mkdirSync(dir, { recursive: true });
  const file = leaseFile(dir, name);
  for (let attempt = 0; attempt < 2; attempt++) {
    const t = now();
    const state: LeaseState = {
      name, pid: opts.pid ?? process.pid, token: randomBytes(16).toString('hex'),
      heartbeatAt: t, deadlineAt: t + opts.ttlHard, heartbeatMs: opts.heartbeatMs,
    };
    if (tryCreate(file, state)) return { token: state.token, lease: { file, state } };
    const cur = readState(file);
    let why: string | null;
    if (cur) {
      why = isReclaimable(cur, now(), alive);
    } else if (unreadableIsHeld(file, now(), opts.heartbeatMs)) {
      return null; // a creator may be between open and write
    } else {
      why = 'unreadable lease file past grace (creator crashed)';
    }
    if (!why) return null;
    opts.beforeReclaim?.();
    const moved = takeAside(file);
    if (!moved) continue; // someone else moved it; retry the create
    if ((moved.state?.token ?? null) !== (cur?.token ?? null)) {
      putBack(moved.grave, file); // we moved a different (fresh) lease than the stale one we judged
      return null;
    }
    try { unlinkSync(moved.grave); } catch { /* already gone */ }
    opts.log?.(`lease ${name}: reclaimed from ${cur ? `pid ${cur.pid}` : 'unreadable file'}: ${why}`);
  }
  return null;
}

/** Extends the lease; false (and no write) when the file carries another token or the hard deadline has passed. */
export function heartbeat(lease: Lease, now: () => number = Date.now): boolean {
  const cur = readState(lease.file);
  if (!cur || !verifyToken(cur, lease.state.token)) return false;
  const t = now();
  if (t >= cur.deadlineAt) return false;
  lease.state = { ...cur, heartbeatAt: t };
  const tmp = `${lease.file}.tmp.${process.pid}`;
  writeFileSync(tmp, JSON.stringify(lease.state));
  renameSync(tmp, lease.file);
  return true;
}

/** Removes the lease only when the stored token matches (checked on the moved file, so no check-then-unlink gap). */
/** `beforeMove` is a test seam: runs before the file is moved aside. */
export function releaseLease(lease: Lease, beforeMove?: () => void): boolean {
  beforeMove?.();
  const moved = takeAside(lease.file);
  if (!moved) return false;
  if (!moved.state || !verifyToken(moved.state, lease.state.token)) {
    putBack(moved.grave, lease.file);
    return false;
  }
  try { unlinkSync(moved.grave); } catch { /* already gone */ }
  return true;
}
