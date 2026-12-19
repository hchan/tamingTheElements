/**
 * Durable ledger of `check:builder --pc-only` PC jobs: `<git common dir>/tte-gate/builder-gates.jsonl`, one row per submitted job.
 * A builder that ends its turn while the job is queued loses the verdict (2026-12-18: five builders, wrapper killed with 143);
 * `collectBuilderGates` (run by coord:tick) prints PASS/FAIL once per finished row and runs mq-add on a PASS that recorded a subject.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { GateQueue } from './pc-gate-real';

export const BUILDER_GATES_FILE = 'builder-gates.jsonl';
export const MAX_ROWS = 200;
export const SUBMITTED_RE = /^gate: submitted (\S+) for /m;

export interface BuilderGateRow {
  jobId: string;
  branch: string;
  sha: string;
  subject?: string;
  /** PASS/FAIL line already printed (a failed mq-add retries without printing PASS again). */
  reported?: boolean;
  /** mq-add succeeded (collector) or the wrapper queued the branch itself. */
  mqAdded?: boolean;
  /** Verdict fully handled: the next collect prints and does nothing. */
  collected?: boolean;
}

export const ledgerFile = (dir: string): string => join(dir, BUILDER_GATES_FILE);
const lockDir = (dir: string): string => `${ledgerFile(dir)}.lock`;
/** A lock older than this is a dead writer's (the longest holder runs one mq-add, capped at 120 s). */
export const LOCK_STALE_MS = 180_000;
const LOCK_WAIT_MS = 200_000;

function pause(ms: number): void {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

/** Runs fn holding the ledger lock (mkdir is atomic); a stale lock is broken after LOCK_STALE_MS. */
export function withLock<T>(dir: string, fn: () => T, staleMs = LOCK_STALE_MS, waitMs = LOCK_WAIT_MS): T {
  mkdirSync(dir, { recursive: true });
  const lk = lockDir(dir);
  const t0 = Date.now();
  for (;;) {
    try { mkdirSync(lk); break; } catch (e) {
      if ((e as NodeJS.ErrnoException).code !== 'EEXIST') throw e;
      try { if (Date.now() - statSync(lk).mtimeMs > staleMs) { rmSync(lk, { recursive: true, force: true }); continue; } } catch { continue; }
      if (Date.now() - t0 > waitMs) throw new Error('builder-gates ledger lock timeout', { cause: e });
      pause(50);
    }
  }
  try { return fn(); } finally { rmSync(lk, { recursive: true, force: true }); }
}

export function readRows(dir: string): BuilderGateRow[] {
  const f = ledgerFile(dir);
  if (!existsSync(f)) return [];
  const rows: BuilderGateRow[] = [];
  for (const line of readFileSync(f, 'utf8').split('\n')) {
    if (line.trim() === '') continue;
    try {
      const r = JSON.parse(line) as Partial<BuilderGateRow>;
      if (typeof r.jobId === 'string' && typeof r.branch === 'string' && typeof r.sha === 'string') rows.push(r as BuilderGateRow);
    } catch { /* skip a torn line */ }
  }
  return rows;
}

function writeRows(dir: string, rows: readonly BuilderGateRow[]): void {
  mkdirSync(dir, { recursive: true });
  const f = ledgerFile(dir);
  const tmp = `${f}.${String(process.pid)}.tmp`;
  writeFileSync(tmp, `${rows.slice(-MAX_ROWS).map((r) => JSON.stringify(r)).join('\n')}\n`);
  renameSync(tmp, f);
}

/** Appends a row (a repeat of the same job id is replaced), under the lock. */
export function appendRow(dir: string, row: BuilderGateRow): void {
  withLock(dir, () => { writeRows(dir, [...readRows(dir).filter((r) => r.jobId !== row.jobId), row]); });
}

/** Patches the flags of the uncollected rows of a branch+sha (the wrapper queued it itself), under the lock. */
export function markQueued(dir: string, branch: string, sha: string): void {
  withLock(dir, () => {
    const rows = readRows(dir);
    for (const r of rows) if (r.branch === branch && r.sha === sha && !r.collected) { r.mqAdded = true; r.collected = true; }
    writeRows(dir, rows);
  });
}

/** First failing test (vitest `FAIL` line, Playwright `✘`, tsc error) of a job log; empty when none is recognisable. */
export function firstFailingTest(log: string): string {
  for (const line of log.split('\n')) {
    const m = /^\s*(?:FAIL|✘|×)\s+(\S.*)$/.exec(line) ?? /^(\S+\(\d+,\d+\): error TS\d+:.*)$/.exec(line);
    if (m?.[1]) return m[1].trim().slice(0, 200);
  }
  return '';
}

export interface MqResult { ok: boolean; line: string }

export interface CollectDeps {
  dir: string;
  queue: Pick<GateQueue, 'state' | 'poll'>;
  /** Fetches the job log text; may throw. */
  log: (jobId: string) => Promise<string>;
  mqAdd: (branch: string, subject: string) => MqResult;
  out: (line: string) => void;
}

/**
 * Collects every finished, uncollected row once. An unfinished or unknown job is left alone; a PC error or a failed mq-add leaves the
 * row for the next tick. Each row is handled under the lock against a fresh read, and its flags are persisted at once, so a concurrent
 * append or a second collector is never overwritten or doubled.
 */
export async function collectBuilderGates(d: CollectDeps): Promise<void> {
  for (const snap of readRows(d.dir)) {
    if (snap.collected) continue;
    try {
      if (!d.queue.state || (await d.queue.state(snap.jobId)) !== 'final') continue;
      const rc = await d.queue.poll(snap.jobId);
      if (rc === undefined) continue;
      let log = '';
      if (rc !== 0) { try { log = await d.log(snap.jobId); } catch { /* log unavailable */ } }
      withLock(d.dir, () => {
        const rows = readRows(d.dir);
        const row = rows.find((r) => r.jobId === snap.jobId);
        if (!row || row.collected) return;
        if (rc === 0) {
          if (!row.reported) { d.out(`PASS ${row.branch}`); row.reported = true; writeRows(d.dir, rows); }
          if (row.subject !== undefined && !row.mqAdded) {
            const res = d.mqAdd(row.branch, row.subject);
            d.out(res.line);
            if (!res.ok) return;
            row.mqAdded = true;
          }
        } else {
          d.out(`FAIL ${row.branch} ${firstFailingTest(log) || `(exit ${String(rc)}, job ${row.jobId}: see gpu:log)`}`);
        }
        row.collected = true;
        writeRows(d.dir, rows);
      });
    } catch { /* PC unreachable: retry next tick */ }
  }
}

/** Real mq-add: `~/claudetmp/mq-add.sh <branch> <subject>`; returns ok plus its one-line proof, or a failure note. */
export function realMqAdd(branch: string, subject: string): MqResult {
  const r = spawnSync('sh', [join(homedir(), 'claudetmp', 'mq-add.sh'), branch, subject], { encoding: 'utf8', timeout: 120_000 });
  const text = `${r.stdout}${r.stderr}`.trim().split('\n').pop() ?? '';
  return r.status === 0 ? { ok: true, line: text } : { ok: false, line: `mq-add FAILED for ${branch} (exit ${String(r.status)}), will retry: ${text}` };
}
