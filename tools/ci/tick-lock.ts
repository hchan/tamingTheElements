/**
 * Tick lock for pc-gate (owner 2026-12-01: a hung tick held the lock 4 h 38 min and 5 hourly slots were missed).
 * The lease already lets a later tick reclaim a hung holder's lease; this also kills the stale holder (its process group,
 * else the pid) so it cannot keep running or write state after the takeover. One log line per kill.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { acquireLease, isReclaimable, pidIsAlive, type LeaseOpts, type LeaseState } from './lease';

export type Killer = (pid: number, signal: NodeJS.Signals) => void;

const defaultKill: Killer = (pid, signal) => {
  try {
    process.kill(-pid, signal);
  } catch {
    process.kill(pid, signal);
  }
};

/** Acquire the lease; a live but reclaimable (over-deadline or stale) holder is killed first. */
export function acquireTickLease(dir: string, name: string, opts: LeaseOpts, kill: Killer = defaultKill): ReturnType<typeof acquireLease> {
  const now = opts.now ?? Date.now;
  const alive = opts.pidAlive ?? pidIsAlive;
  let cur: LeaseState | null = null;
  try {
    cur = JSON.parse(readFileSync(join(dir, `${name}.lease`), 'utf8')) as LeaseState;
  } catch {
    cur = null;
  }
  if (cur && typeof cur.pid === 'number' && cur.pid !== process.pid && alive(cur.pid) && isReclaimable(cur, now(), alive)) {
    try {
      kill(cur.pid, 'SIGKILL');
      opts.log?.(`tick lock: killed hung holder pid ${cur.pid}`);
    } catch (e) {
      opts.log?.(`tick lock: could not kill hung holder pid ${cur.pid} (${(e as Error).message})`);
    }
  }
  return acquireLease(dir, name, opts);
}
