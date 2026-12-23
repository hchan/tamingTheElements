/**
 * Per-branch status file of the PC check jobs (`check:pc`, `check:builder` PC path) and the read-only `pnpm pc:checks` list.
 * File: <main checkout>/.scratch/pc-checks/<branch>.json (gitignored), fields branch, sha, jobId, submittedAt, state, exitCode,
 * ranOnLine. State is derived from the lines the check already prints (`submitted <id>`, `waiting for <id>: running`,
 * `ran on: PC ... -> exit N`, `not run ... exit N`), so the two callers only wrap their `out`. Never throws into the check.
 * Never reads or prints a host or key.
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

export type CheckState = 'queued' | 'running' | 'green' | 'red' | 'exit94' | 'exit95';

export interface CheckRecord {
  branch: string;
  sha: string;
  jobId: string;
  submittedAt: string;
  state: CheckState;
  exitCode: number | null;
  ranOnLine: string | null;
}

export const STALE_QUEUED_MIN = 30;

/** What one printed line says about the job, or null when it says nothing. */
export interface LineFacts { jobId?: string; state?: CheckState; exitCode?: number; ranOnLine?: string }

const stateOfExit = (rc: number): CheckState => (rc === 0 ? 'green' : rc === 95 ? 'exit95' : rc === 94 ? 'exit94' : 'red');

/** Pure: the facts in one line of check:pc / gate-pc output. */
export function parseCheckLine(raw: string): LineFacts | null {
  const line = raw.trim();
  const sub = /^(?:check:pc|gate): submitted (\S+)/.exec(line);
  if (sub) return { jobId: sub[1] as string, state: 'queued' };
  const wait = /^check:pc: waiting for (\S+?): (.*?), \d+ s$/.exec(line);
  if (wait) return { jobId: wait[1] as string, state: wait[2] === 'running' ? 'running' : 'queued' };
  const ran = /^(?:check:pc|gate) ran on: PC \(job (\S+),.*-> exit (\d+)$/.exec(line);
  if (ran) return { jobId: ran[1] as string, exitCode: Number(ran[2]), ranOnLine: line, state: stateOfExit(Number(ran[2])) };
  const none = /^check:pc ran on: nowhere .*-> exit (\d+)$/.exec(line);
  if (none) return { exitCode: Number(none[1]), ranOnLine: line, state: stateOfExit(Number(none[1])) };
  const notRun = /^gate not run on the PC \(.*?(?:exit (\d+))?\)/.exec(line);
  if (notRun) { const rc = notRun[1] === '95' ? 95 : 94; return { exitCode: rc, ranOnLine: line, state: stateOfExit(rc) }; }
  return null;
}

/** Pure: apply facts to the current record; a new job id in a submit line starts a new record. */
export function applyFacts(cur: CheckRecord | null, f: LineFacts, ctx: { branch: string; sha: string; now: string }): CheckRecord | null {
  if (f.state === 'queued' && f.jobId && !f.ranOnLine && (!cur || cur.jobId !== f.jobId)) {
    return { branch: ctx.branch, sha: ctx.sha, jobId: f.jobId, submittedAt: ctx.now, state: 'queued', exitCode: null, ranOnLine: null };
  }
  if (cur && (cur.state === 'green' || cur.state === 'red')) return cur; // final
  const base: CheckRecord = cur ?? { branch: ctx.branch, sha: ctx.sha, jobId: f.jobId ?? '', submittedAt: ctx.now, state: 'queued', exitCode: null, ranOnLine: null };
  return {
    ...base,
    ...(f.state ? { state: f.state } : {}),
    ...(f.exitCode !== undefined ? { exitCode: f.exitCode } : {}),
    ...(f.ranOnLine ? { ranOnLine: f.ranOnLine } : {}),
  };
}

const fileName = (branch: string): string => `${branch.replace(/[^\w.-]+/g, '__')}.json`;

/** The main checkout (parent of the common git dir), so worktrees share one directory. */
export function mainCheckoutOf(cwd: string): string {
  const common = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd, encoding: 'utf8', timeout: 30_000 }).trim();
  return resolve(common, '..');
}

export const checksDir = (mainCheckout: string): string => join(mainCheckout, '.scratch', 'pc-checks');

function readRecord(file: string): CheckRecord | null {
  try { return JSON.parse(readFileSync(file, 'utf8')) as CheckRecord; } catch { return null; }
}

/** Record one output line into the branch's status file (best effort). Returns the new record when one was written. */
export function recordLine(dir: string, ctx: { branch: string; sha: string; now: string }, line: string): CheckRecord | null {
  const f = parseCheckLine(line);
  if (!f) return null;
  const file = join(dir, fileName(ctx.branch));
  const next = applyFacts(readRecord(file), f, ctx);
  if (!next) return null;
  mkdirSync(dirname(file), { recursive: true });
  const tmp = `${file}.${String(process.pid)}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(next, null, 2)}\n`);
  renameSync(tmp, file);
  return next;
}

/** Wrap a caller's `out` so every line it prints also updates the status file. Never throws. */
export function withStatusFile(out: (s: string) => void, cwd: string, now: () => Date = () => new Date()): (s: string) => void {
  let ctx: { dir: string; branch: string; sha: string } | null | undefined;
  return (s) => {
    out(s);
    try {
      if (ctx === undefined) {
        const git = (a: string[]): string => execFileSync('git', a, { cwd, encoding: 'utf8', timeout: 30_000 }).trim();
        ctx = { dir: checksDir(mainCheckoutOf(cwd)), branch: git(['rev-parse', '--abbrev-ref', 'HEAD']), sha: git(['rev-parse', 'HEAD']) };
      }
      if (!ctx) return;
      for (const l of s.split('\n')) if (l) recordLine(ctx.dir, { branch: ctx.branch, sha: ctx.sha, now: now().toISOString() }, l);
    } catch { ctx = null; /* the status file is an extra */ }
  };
}

/** Pure: one line per record, `branch sha7 state N min [STALE-QUEUED]`. */
export function formatChecks(records: readonly CheckRecord[], nowMs: number): string[] {
  return [...records].sort((a, b) => a.branch.localeCompare(b.branch)).map((r) => {
    const age = Math.max(0, Math.round((nowMs - Date.parse(r.submittedAt)) / 60_000));
    const stale = r.state === 'queued' && age > STALE_QUEUED_MIN ? ' STALE-QUEUED' : '';
    return `${r.branch} ${r.sha.slice(0, 7)} ${r.state} ${String(age)} min${stale}`;
  });
}

export function readChecks(dir: string): CheckRecord[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => readRecord(join(dir, f))).filter((r): r is CheckRecord => r !== null);
}

export function main(cwd: string = process.cwd()): number {
  const lines = formatChecks(readChecks(checksDir(mainCheckoutOf(cwd))), Date.now());
  process.stdout.write(lines.length ? `${lines.join('\n')}\n` : 'pc:checks: no PC check status files\n');
  return 0;
}

if (process.argv[1]?.endsWith('pc-checks-status.ts')) process.exit(main());
