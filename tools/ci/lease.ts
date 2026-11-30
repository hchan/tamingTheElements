/**
 * Shared lease primitive for gate locks (re-architecture slice 2a, not wired into any lock yet).
 * A lease is one JSON file `<dir>/<name>.lease`: {name, pid, token, heartbeatAt, deadlineAt, heartbeatMs}.
 * Acquire is O_EXCL create (atomic: one racer wins); reclaim removes the stale file by atomic rename to a unique
 * name first, so two reclaimers cannot both delete a fresh lease. Heartbeat rewrites via temp file + rename.
 * Pure rules (isReclaimable, verifyToken) are separate from the fs functions.
 */
import { closeSync, mkdirSync, openSync, readFileSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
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
}
export interface Lease {
  file: string;
  state: LeaseState;
}

/** A holder that misses this many heartbeat intervals is presumed dead. */
export const STALE_HEARTBEATS = 3;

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
    // Unreadable file: a creator may be mid-write; treat as held.
    if (!cur) return null;
    const why = isReclaimable(cur, now(), alive);
    if (!why) return null;
    const grave = `${file}.reclaim.${process.pid}.${randomBytes(4).toString('hex')}`;
    try {
      renameSync(file, grave); // atomic: only one reclaimer moves it
    } catch {
      continue;
    }
    try { unlinkSync(grave); } catch { /* already gone */ }
    opts.log?.(`lease ${name}: reclaimed from pid ${cur.pid}: ${why}`);
  }
  return null;
}

/** Extends the lease; false (and no write) when the file now carries another token. */
export function heartbeat(lease: Lease, now: () => number = Date.now): boolean {
  const cur = readState(lease.file);
  if (!cur || !verifyToken(cur, lease.state.token)) return false;
  lease.state = { ...cur, heartbeatAt: now() };
  const tmp = `${lease.file}.tmp.${process.pid}`;
  writeFileSync(tmp, JSON.stringify(lease.state));
  renameSync(tmp, lease.file);
  return true;
}

/** Removes the lease only when the stored token matches; false otherwise. */
export function releaseLease(lease: Lease): boolean {
  const cur = readState(lease.file);
  if (!cur || !verifyToken(cur, lease.state.token)) return false;
  try { unlinkSync(lease.file); } catch { return false; }
  return true;
}
