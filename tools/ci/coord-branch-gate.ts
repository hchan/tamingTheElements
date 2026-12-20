/**
 * `== branch gates ==` block of `pnpm coord:show`: per `.claude/worktrees/agent-*` branch with commits ahead of main, the newest
 * PC gate job in the worktree's `.scratch/gate-pc/` (id, sha current or stale vs the branch tip, pending/green/red/rc=124),
 * so a stale log is not read as a current red. One line per branch. Never throws.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseWorktrees, type GitRun, type WorktreeInfo } from './coord-worktrees';

export interface GateJob { id: string; sha?: string; state?: string; rc?: number }
export interface BranchGateIo {
  ahead(path: string): number;
  tip(path: string): string;
  /** Newest gate job of the worktree, or undefined when it has none. */
  newestJob(path: string): GateJob | undefined;
}

const JOB_PREFIX = 'raw-';

/** Newest job id under `<worktree>/.scratch/gate-pc`: ids start with a sortable timestamp; the `raw-` twin carries `out/status.json`. */
export function readNewestJob(path: string): GateJob | undefined {
  const dir = join(path, '.scratch', 'gate-pc');
  if (!existsSync(dir)) return undefined;
  const ids = readdirSync(dir).map((n) => n.startsWith(JOB_PREFIX) ? n.slice(JOB_PREFIX.length) : n).sort();
  const id = ids[ids.length - 1];
  if (!id) return undefined;
  const file = join(dir, `${JOB_PREFIX}${id}`, 'out', 'status.json');
  if (!existsSync(file)) return { id };
  try {
    const s = JSON.parse(readFileSync(file, 'utf8')) as { state?: unknown; rc?: unknown; sha?: unknown };
    return { id, ...(typeof s.sha === 'string' && s.sha ? { sha: s.sha } : {}), ...(typeof s.state === 'string' ? { state: s.state } : {}), ...(typeof s.rc === 'number' ? { rc: s.rc } : {}) };
  } catch { return { id }; }
}

export function resultOf(j: GateJob): string {
  if (j.state !== 'done' || j.rc === undefined) return 'pending';
  if (j.rc === 0) return 'green';
  return j.rc === 124 ? 'rc=124' : 'red';
}

export function branchGateLine(branch: string, tip: string, job: GateJob | undefined): string {
  if (!job) return `${branch} | no gate job`;
  const fresh = job.sha === undefined ? 'sha unknown' : job.sha === tip ? 'current' : 'stale';
  return `${branch} | ${job.id} | ${fresh} | ${resultOf(job)}`;
}

export function branchGateLines(trees: readonly WorktreeInfo[], io: BranchGateIo): string[] {
  const lines: string[] = [];
  for (const t of trees) {
    if (!/(^|\/)agent-[^/]+$/.test(t.path)) continue;
    try {
      if (io.ahead(t.path) === 0) continue;
      lines.push(branchGateLine(t.branch, io.tip(t.path), io.newestJob(t.path)));
    } catch { /* skip an unreadable worktree */ }
  }
  return lines;
}

const defaultRun: GitRun = (cwd, args) => execFileSync('git', args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], timeout: 5000 });

export const realBranchGateIo = (run: GitRun = defaultRun): BranchGateIo => ({
  ahead: (p) => Number(run(p, ['rev-list', '--count', 'main..HEAD']).trim()),
  tip: (p) => run(p, ['rev-parse', 'HEAD']).trim(),
  newestJob: readNewestJob,
});

export function branchGateText(cwd: string, io: BranchGateIo = realBranchGateIo(), run: GitRun = defaultRun): string {
  try {
    const lines = branchGateLines(parseWorktrees(run(cwd, ['worktree', 'list', '--porcelain'])), io);
    return lines.length ? lines.join('\n') : '(none)';
  } catch { return '(unavailable)'; }
}
