/**
 * `pool:check --live` (read-only): one line per claimed builder worktree, marked `active` (unmerged branch and a live process whose cwd is inside the
 * worktree: a waiting sim:match, balance run, vitest, cpu-slot), `idle-unmerged` (unmerged, nothing running) or `merged`, then `live builders: N`
 * (N = active + idle-unmerged). ListAgents shows a builder that waits on its own background job as completed; this is the on-disk truth.
 * Everything is injectable: claims, process cwds (`lsof -a -d cwd -Fpcn` text via parseLsofCwd) and the merged check.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

export interface LiveClaim { slug: string; worktree: string; since: number }
export interface ProcCwd { pid: number; cwd: string; cmd?: string }
export type LiveState = 'active' | 'idle-unmerged' | 'merged';
export interface LiveRow { worktree: string; slugs: string[]; state: LiveState; pids: number[] }

const WORKTREE_RE = /^(.*[\\/]\.claude[\\/]worktrees[\\/][^\\/]+)(?:[\\/]|$)/;
const CLAIM_MAX_MS = 6 * 3600_000;

/** Parses `lsof -Fpcn` output (`p<pid>` then `n<path>` lines) into pid/cwd pairs. */
export function parseLsofCwd(text: string): ProcCwd[] {
  const out: ProcCwd[] = [];
  let pid = 0;
  let cmd: string | undefined;
  for (const line of text.split('\n')) {
    if (line.startsWith('p')) { pid = Number(line.slice(1)); cmd = undefined; }
    else if (line.startsWith('c')) cmd = line.slice(1);
    else if (line.startsWith('n') && Number.isInteger(pid) && pid > 0) out.push(cmd === undefined ? { pid, cwd: line.slice(1) } : { pid, cwd: line.slice(1), cmd });
  }
  return out;
}

/** Pure: one row per distinct `.claude/worktrees/<slug>` among fresh claims; `exclude` pids (this CLI and its parents) are ignored. */
export function liveRows(claims: readonly LiveClaim[], procs: readonly ProcCwd[], isMerged: (worktree: string) => boolean, now: number, exclude: ReadonlySet<number> = new Set()): LiveRow[] {
  const rows: LiveRow[] = [];
  for (const c of claims) {
    const wt = WORKTREE_RE.exec(c.worktree)?.[1];
    if (wt === undefined || now - c.since > CLAIM_MAX_MS) continue;
    const have = rows.find((r) => r.worktree === wt);
    if (have) { if (!have.slugs.includes(c.slug)) have.slugs.push(c.slug); continue; }
    const pids = procs.filter((p) => !exclude.has(p.pid) && p.cmd !== 'lsof' && p.cmd !== 'ps' && (p.cwd === wt || p.cwd.startsWith(`${wt}/`))).map((p) => p.pid);
    rows.push({ worktree: wt, slugs: [c.slug], pids, state: isMerged(wt) ? 'merged' : pids.length > 0 ? 'active' : 'idle-unmerged' });
  }
  return rows;
}

export function liveLines(rows: readonly LiveRow[]): string[] {
  const lines = rows.map((r) => `${r.state} ${r.worktree} (${r.slugs.join(',')}${r.pids.length > 0 ? `; pids ${r.pids.join(',')}` : ''})`);
  const n = rows.filter((r) => r.state !== 'merged').length;
  lines.push(`live builders: ${n}`);
  return lines;
}

/** Reads claim files without deleting stale ones (read-only). */
export function readLiveClaims(root: string): LiveClaim[] {
  const dir = join(root, 'claims');
  if (!existsSync(dir)) return [];
  const out: LiveClaim[] = [];
  for (const f of readdirSync(dir)) {
    try {
      const c = JSON.parse(readFileSync(join(dir, f), 'utf8')) as Partial<LiveClaim>;
      if (typeof c.slug === 'string' && typeof c.worktree === 'string' && typeof c.since === 'number') out.push({ slug: c.slug, worktree: c.worktree, since: c.since });
    } catch { /* skip unreadable */ }
  }
  return out;
}

function run(cmd: string, args: string[]): string {
  try { return execFileSync(cmd, args, { encoding: 'utf8', timeout: 20_000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return (e as { stdout?: string }).stdout ?? ''; }
}

/** This process and its parent chain (the pnpm/tsx wrappers run with cwd inside the worktree they were started in). */
function ancestors(): Set<number> {
  const s = new Set<number>([process.pid]);
  let p = process.ppid;
  for (let i = 0; i < 10 && p > 1 && !s.has(p); i++) { s.add(p); p = Number(run('ps', ['-o', 'ppid=', '-p', String(p)]).trim()) || 0; }
  return s;
}

/** CLI half, called by pool-check.ts. Returns the exit code (always 0). */
export function runLive(lockRoot: string, now: number): number {
  const procs = parseLsofCwd(run('lsof', ['-a', '-d', 'cwd', '-Fpcn']));
  const merged = (wt: string): boolean => {
    if (!existsSync(wt)) return true;
    try { execFileSync('git', ['-C', wt, 'merge-base', '--is-ancestor', 'HEAD', 'main'], { stdio: 'ignore', timeout: 10_000 }); return true; } catch { return false; }
  };
  for (const l of liveLines(liveRows(readLiveClaims(lockRoot), procs, merged, now, ancestors()))) console.log(l);
  return 0;
}
