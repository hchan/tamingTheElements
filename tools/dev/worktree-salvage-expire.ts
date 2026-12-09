/** Expire old refs/salvage/* refs (made by worktree-prune). Only that namespace is ever listed or deleted. */
import { execFileSync } from 'node:child_process';
import { DAY_MS } from '../ci/time-units';

export const DEFAULT_SALVAGE_DAYS = 14;

export interface SalvageRef { ref: string; commitMs: number; subject: string }

/** Pure: refs under refs/salvage/ whose commit is older than `days` days at `nowMs`. */
export function selectExpired(refs: readonly SalvageRef[], nowMs: number, days: number): SalvageRef[] {
  return refs.filter((r) => r.ref.startsWith('refs/salvage/') && nowMs - r.commitMs > days * DAY_MS);
}

export function listSalvage(repo: string): SalvageRef[] {
  const out = execFileSync('git', ['for-each-ref', '--format=%(refname)%09%(committerdate:unix)%09%(contents:subject)', 'refs/salvage/'], { cwd: repo, encoding: 'utf8' });
  return out.split('\n').filter(Boolean).map(parseSalvageLine);
}

/** Pure: one for-each-ref line. A missing, empty or non-positive date gives commitMs NaN (undated), never 1970. */
export function parseSalvageLine(l: string): SalvageRef {
  const [ref = '', ts = '', ...rest] = l.split('\t');
  const sec = ts.trim() === '' ? NaN : Number(ts);
  return { ref, commitMs: sec > 0 ? sec * 1000 : NaN, subject: rest.join('\t') };
}

/** Log (and with apply, delete) expired salvage refs. Returns the refs selected. */
export function expireSalvage(repo: string, days: number, nowMs: number, apply: boolean, log: (s: string) => void): string[] {
  const all = listSalvage(repo);
  const old = selectExpired(all, nowMs, days);
  for (const r of all) if (Number.isNaN(r.commitMs)) log(`${r.ref} undated, kept`);
  for (const r of old) {
    log(`${apply ? 'delete' : 'would delete'} ${r.ref} (${new Date(r.commitMs).toISOString().slice(0, 10)}) ${r.subject}`);
    if (apply) execFileSync('git', ['update-ref', '-d', r.ref], { cwd: repo });
  }
  log(`salvage refs: ${String(all.length)} total, ${String(old.length)} older than ${String(days)} days${apply ? ' deleted' : '; dry run, pass --apply to delete'}`);
  return old.map((r) => r.ref);
}
