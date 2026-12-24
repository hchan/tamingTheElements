/**
 * `pool:check --live` (read-only): one line per claimed builder worktree, marked `active` (a live process whose cwd is inside the worktree: a waiting
 * sim:match, balance run, vitest, cpu-slot; its HEAD may still be in main, a builder that has not committed yet), `idle-unmerged` (unmerged, nothing
 * running) or `merged` (HEAD in main or worktree removed, nothing running), then `live builders: N` (N = active + idle-unmerged). ListAgents shows a
 * builder that waits on its own background job as completed; this is the on-disk truth. Everything is injectable: claims, process cwds
 * (`lsof -a -d cwd -Fpcn` text via parseLsofCwd) and the merged check.
 * CLI (`tsx tools/ci/pool-live-builders.ts <worktree>...`, used by .claude/hooks/stop-agent-pool.sh): prints each given worktree that has such a
 * process, from one lsof call.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { exitUsage } from '../assets/bake-rig-args';

export interface LiveClaim { slug: string; worktree: string; since: number }
export interface ProcCwd { pid: number; cwd: string; cmd?: string }
export type LiveState = 'active' | 'idle-unmerged' | 'merged';
export interface LiveRow { worktree: string; slugs: string[]; state: LiveState; pids: number[] }

const WORKTREE_RE = /^(.*[\\/]\.claude[\\/]worktrees[\\/][^\\/]+)(?:[\\/]|$)/;
const CLAIM_MAX_MS = 6 * 3600_000;
/** Never a sign of life: our own probes, and an esbuild service (a real run has its node parent in the same cwd). */
const NOT_A_RUN = new Set(['lsof', 'ps', 'esbuild']);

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

/** Pure, the one definition of "a process keeps this worktree's builder live": cwd inside it, pid not excluded, command not in NOT_A_RUN. */
export function pidsInside(wt: string, procs: readonly ProcCwd[], exclude: ReadonlySet<number> = new Set()): number[] {
  return procs.filter((p) => !exclude.has(p.pid) && !NOT_A_RUN.has(p.cmd ?? '') && (p.cwd === wt || p.cwd.startsWith(`${wt}/`))).map((p) => p.pid);
}

/** Pure: one row per distinct `.claude/worktrees/<slug>` among fresh claims; `exclude` pids (this CLI and its parents) are ignored. */
export function liveRows(claims: readonly LiveClaim[], procs: readonly ProcCwd[], isMerged: (worktree: string) => boolean, now: number, exclude: ReadonlySet<number> = new Set()): LiveRow[] {
  const rows: LiveRow[] = [];
  for (const c of claims) {
    const wt = WORKTREE_RE.exec(c.worktree)?.[1];
    if (wt === undefined || now - c.since > CLAIM_MAX_MS) continue;
    const have = rows.find((r) => r.worktree === wt);
    if (have) { if (!have.slugs.includes(c.slug)) have.slugs.push(c.slug); continue; }
    const pids = pidsInside(wt, procs, exclude);
    // A live process wins over the merged check: before its first commit a builder's HEAD is already in main.
    rows.push({ worktree: wt, slugs: [c.slug], pids, state: pids.length > 0 ? 'active' : isMerged(wt) ? 'merged' : 'idle-unmerged' });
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

function run(cmd: string, args: string[], timeout = 20_000): string {
  try { return execFileSync(cmd, args, { encoding: 'utf8', timeout, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] }); } catch (e) { return (e as { stdout?: string }).stdout ?? ''; }
}

/** This process and its parent chain (the pnpm/tsx wrappers run with cwd inside the worktree they were started in). */
function ancestors(): Set<number> {
  const s = new Set<number>([process.pid]);
  let p = process.ppid;
  for (let i = 0; i < 10 && p > 1 && !s.has(p); i++) { s.add(p); p = Number(run('ps', ['-o', 'ppid=', '-p', String(p)]).trim()) || 0; }
  return s;
}

/** Every process cwd that still exists (a removed worktree keeps no builder live), from one lsof call. */
function probeProcs(timeout?: number): ProcCwd[] {
  return parseLsofCwd(run('lsof', ['-a', '-d', 'cwd', '-Fpcn'], timeout)).filter((p) => existsSync(p.cwd));
}

const lsofCwd = (): string => execFileSync('lsof', ['-a', '-d', 'cwd', '-Fpcn'], { encoding: 'utf8', timeout: 20_000, maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });

/** `probeProcs` for callers that must not read a failure as "nothing runs": undefined when lsof is missing or killed (no exit status), or lists
 * no cwd at all (a working scan lists at least this process). A non-zero exit with a listing is a warning and counts. */
export function scanProcCwds(exec: () => string = lsofCwd): ProcCwd[] | undefined {
  let text: string;
  try { text = exec(); } catch (e) {
    const err = e as { status?: number | null; stdout?: string };
    if (typeof err.status !== 'number') return undefined;
    text = err.stdout ?? '';
  }
  const procs = parseLsofCwd(text).filter((p) => existsSync(p.cwd));
  return procs.length > 0 ? procs : undefined;
}

/** CLI half, called by pool-check.ts. Returns the exit code (always 0). */
export function runLive(lockRoot: string, now: number): number {
  const procs = probeProcs();
  const merged = (wt: string): boolean => {
    if (!existsSync(wt)) return true;
    try { execFileSync('git', ['-C', wt, 'merge-base', '--is-ancestor', 'HEAD', 'main'], { stdio: 'ignore', timeout: 10_000 }); return true; } catch { return false; }
  };
  for (const l of liveLines(liveRows(readLiveClaims(lockRoot), procs, merged, now, ancestors()))) console.log(l);
  return 0;
}

if (process.argv[1]?.endsWith('pool-live-builders.ts')) {
  const wts = process.argv.slice(2);
  if (wts.some((a) => a.startsWith('-'))) exitUsage('tsx tools/ci/pool-live-builders.ts <worktree>...');
  const procs = probeProcs(4_000); // inside the Stop hook's 5 s limit
  const own = ancestors();
  for (const wt of wts) if (pidsInside(wt, procs, own).length > 0) console.log(wt);
}
