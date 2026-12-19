/**
 * Durable ledger of `check:builder --pc-only` PC jobs: `<git common dir>/tte-gate/builder-gates.jsonl`, one row per submitted job.
 * A builder that ends its turn while the job is queued loses the verdict (2026-12-18: five builders, wrapper killed with 143);
 * `collectBuilderGates` (run by coord:tick) prints PASS/FAIL once per finished row and runs mq-add on a PASS that recorded a subject.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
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
  /** Set once the verdict was printed (and mq-add run), so the next collect prints nothing. */
  collected?: boolean;
}

export const ledgerFile = (dir: string): string => join(dir, BUILDER_GATES_FILE);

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

/** Appends a row (a repeat of the same job id is replaced). */
export function appendRow(dir: string, row: BuilderGateRow): void {
  writeRows(dir, [...readRows(dir).filter((r) => r.jobId !== row.jobId), row]);
}

/** First failing test (vitest `FAIL` line, Playwright `✘`, tsc error) of a job log; empty when none is recognisable. */
export function firstFailingTest(log: string): string {
  for (const line of log.split('\n')) {
    const m = /^\s*(?:FAIL|✘|×)\s+(\S.*)$/.exec(line) ?? /^(\S+\(\d+,\d+\): error TS\d+:.*)$/.exec(line);
    if (m?.[1]) return m[1].trim().slice(0, 200);
  }
  return '';
}

export interface CollectDeps {
  dir: string;
  queue: Pick<GateQueue, 'state' | 'poll'>;
  /** Fetches the job log text; may throw. */
  log: (jobId: string) => Promise<string>;
  mqAdd: (branch: string, subject: string) => string;
  out: (line: string) => void;
}

/** Collects every finished, uncollected row once. An unfinished or unknown job is left alone; a PC error leaves the row for the next tick. */
export async function collectBuilderGates(d: CollectDeps): Promise<void> {
  const rows = readRows(d.dir);
  let changed = false;
  for (const row of rows) {
    if (row.collected) continue;
    try {
      if (!d.queue.state || (await d.queue.state(row.jobId)) !== 'final') continue;
      const rc = await d.queue.poll(row.jobId);
      if (rc === undefined) continue;
      if (rc === 0) {
        d.out(`PASS ${row.branch}`);
        if (row.subject !== undefined) d.out(d.mqAdd(row.branch, row.subject));
      } else {
        let first = '';
        try { first = firstFailingTest(await d.log(row.jobId)); } catch { /* log unavailable */ }
        d.out(`FAIL ${row.branch} ${first || `(exit ${String(rc)}, job ${row.jobId}: see gpu:log)`}`);
      }
      row.collected = true;
      changed = true;
    } catch { /* PC unreachable: retry next tick */ }
  }
  if (changed) writeRows(d.dir, rows);
}

/** Real mq-add: `~/claudetmp/mq-add.sh <branch> <subject>`; returns its one-line proof, or a failure note. */
export function realMqAdd(branch: string, subject: string): string {
  const r = spawnSync('sh', [join(homedir(), 'claudetmp', 'mq-add.sh'), branch, subject], { encoding: 'utf8', timeout: 120_000 });
  const text = `${r.stdout}${r.stderr}`.trim().split('\n').pop() ?? '';
  return r.status === 0 ? text : `mq-add FAILED for ${branch} (exit ${String(r.status)}): ${text}`;
}
