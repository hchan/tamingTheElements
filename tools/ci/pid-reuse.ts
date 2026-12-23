// A cpu-slot wait ticket names a pid; after a reboot that pid can belong to an unrelated process (pc:probe showed a 551 h "waiter").
// A ticket is live only when its pid is alive AND that process started no later than the ticket was written.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { pidAlive, type Owner } from './browser-slot';
import { lockHolder, releaseLock } from './gate-locks';

/** `ps` start time has 1 s resolution; allow this much slack between process start and ticket write. */
export const START_SLACK_MS = 5000;

/** Pure: `ps -o etime=` text ([[dd-]hh:]mm:ss) to seconds, undefined when malformed. */
export function etimeSec(s: string): number | undefined {
  const m = /^(?:(\d+)-)?(?:(\d+):)?(\d+):(\d+)$/.exec(s.trim());
  if (!m) return undefined;
  const n = (i: number): number => Number(m[i] ?? 0);
  return ((n(1) * 24 + n(2)) * 60 + n(3)) * 60 + n(4);
}

/**
 * Epoch ms when `pid` started, undefined when unknown. Uses elapsed time (`ps -o etime=`) rather than `lstart`,
 * which is printed in a local time zone that can differ from the one Node parses it in.
 */
export function pidStartMs(pid: number, now: number = Date.now()): number | undefined {
  const r = spawnSync('ps', ['-o', 'etime=', '-p', String(pid)], { encoding: 'utf8', timeout: 3000 });
  const e = r.status === 0 ? etimeSec(r.stdout) : undefined;
  return e === undefined ? undefined : now - e * 1000;
}

/** Pure: live pid whose process started before the ticket was written (unknown start counts as live). */
export function ticketLive(o: Owner, alive: (pid: number) => boolean = pidAlive, startOf: (pid: number) => number | undefined = pidStartMs): boolean {
  if (!alive(o.pid)) return false;
  const s = startOf(o.pid);
  return s === undefined || s <= o.startedAt + START_SLACK_MS;
}

/** Removes wait/high tickets under `root` whose pid is dead or reused; never a live one. Returns the removed names. */
export function sweepStaleTickets(root: string, alive: (pid: number) => boolean = pidAlive, startOf: (pid: number) => number | undefined = pidStartMs): string[] {
  const gone: string[] = [];
  if (!existsSync(root)) return gone;
  try {
    for (const f of readdirSync(root)) {
      const m = /^(cpu-(?:wait|high)-\d+)\.lock$/.exec(f);
      const name = m?.[1];
      const o = name ? lockHolder({ root }, name) : undefined;
      if (!name || !o || ticketLive(o, alive, startOf)) continue;
      releaseLock({ root }, name, o.pid);
      gone.push(name);
    }
  } catch { /* best effort */ }
  return gone;
}
