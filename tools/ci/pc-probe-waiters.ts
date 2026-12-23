// pc:probe's split of "who is queued": jobs on the PC job server versus Mac-side waiters (local cpu-slot processes waiting for a slot).
// Reads the cpu-slot lock dir the router's wrappers already write (<git common dir>/tte-cpu-slots); no ssh. Never throws.
import { spawnSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { basename } from 'node:path';
import { pidAlive, type Owner } from './browser-slot';
import { lockHolder } from './gate-locks';
import type { QueueStatus } from './pc-probe-queue';
import { pidStartMs, ticketLive } from './pid-reuse';

export interface MacWaiter { pid: number; where: string; ageSec: number }
export interface MacSide { waiters: MacWaiter[]; holder?: { id: string; ageSec: number } }

const CPU = ['cpu-short', 'cpu-full', 'cpu-unit'];
const ageSec = (o: Owner, now: number): number => Math.max(0, Math.round((now - o.startedAt) / 1000));
const fmtAge = (s: number): string => (s >= 3600 ? `${String(Math.round(s / 360) / 10)}h` : s >= 60 ? `${String(Math.round(s / 60))}m` : `${String(s)}s`);

/** Branch of the waiter's worktree (git), else the directory name; never the full path. */
function whereOf(cwd: string): string {
  const g = spawnSync('git', ['-C', cwd, 'branch', '--show-current'], { encoding: 'utf8', timeout: 3000 });
  const b = g.status === 0 ? g.stdout.trim() : '';
  return b || basename(cwd) || '?';
}

/** Live `cpu-wait-<pid>` tickets (Mac-side waiters) and the oldest live slot holder under `root`; empty when the dir is missing. */
export function readMacSide(root: string, now: number, where: (cwd: string) => string = whereOf, startOf: (pid: number) => number | undefined = pidStartMs): MacSide | undefined {
  if (!existsSync(root)) return undefined;
  const waiters: MacWaiter[] = [];
  let holder: MacSide['holder'];
  let hAge = -1;
  try {
    for (const f of readdirSync(root)) {
      const m = /^(cpu-wait-\d+|cpu-slot-(?:\d+|q))\.lock$/.exec(f);
      const name = m?.[1];
      const o = name ? lockHolder({ root }, name) : undefined;
      if (!name || !o || !ticketLive(o, pidAlive, startOf)) continue;
      const a = ageSec(o, now);
      if (name.startsWith('cpu-wait-')) waiters.push({ pid: o.pid, where: where(o.cwd), ageSec: a });
      else if (a > hAge) { hAge = a; holder = { id: `${name} pid ${String(o.pid)}`, ageSec: a }; }
    }
  } catch { /* unreadable: show what we have */ }
  waiters.sort((a, b) => b.ageSec - a.ageSec);
  return { waiters, ...(holder ? { holder } : {}) };
}

/** One line: PC job server jobs, Mac-side waiters (pid, branch, age) and the current holder with its age. */
export function formatWaiters(pc: QueueStatus | undefined, mac: MacSide): string {
  let q = 0;
  let r = 0;
  for (const n of CPU) { q += pc?.[n]?.queued?.length ?? 0; r += pc?.[n]?.running?.length ?? 0; }
  const pcPart = pc ? `PC jobs ${String(r)} running, ${String(q)} queued` : 'PC jobs unknown';
  const w = mac.waiters;
  const macPart = `Mac waiters ${String(w.length)}${w.length ? ` (${w.slice(0, 5).map((x) => `pid ${String(x.pid)} ${x.where} ${fmtAge(x.ageSec)}`).join(', ')}${w.length > 5 ? `, +${String(w.length - 5)}` : ''})` : ''} (not on the PC, no --pc-cancel)`;
  return `${pcPart}; ${macPart}; holder ${mac.holder ? `${mac.holder.id} up ${fmtAge(mac.holder.ageSec)}` : 'none'}`;
}
