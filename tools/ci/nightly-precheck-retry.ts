/**
 * Retry of a failed 23:00 precheck (owner idea nightly-precheck-retry, 2026-12-01). When the precheck gate:commit fails, submit records
 * `not-run (precheck failed at <sha>; not submitted)` and nothing retried it, so a red fixed on main at 00:36 still cost the whole night.
 * launchd now also runs `nightly-e2e.ts submit-retry` at 00:15 and 01:15; this file holds the pure decision (no git, no clock reads) and the
 * small counter file. A retry runs the normal `submit` only when local main moved since the failed sha. Tests: tests/repo/nightly-precheck-retry.test.ts.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { PRECHECK_TIMEOUT_MS } from './nightly-precheck';
import { shiftLocal } from './pc-gate-logic';

/** Retries after the failed 23:00 precheck. */
export const PRECHECK_RETRY_MAX = 2;
/** A retry starts only before this local hour (the 02:00 collect owns the night after it). */
export const PRECHECK_RETRY_STOP_HOUR = 2;
/** A failed record older than this is another night's. */
export const PRECHECK_RETRY_MAX_AGE_MS = 6 * 3_600_000;

export interface RetryInput {
  /** The recorded nightly status (state, sha, reason, finishedAt), or undefined. */
  readonly status: { readonly state: string; readonly sha: string; readonly reason: string; readonly finishedAt: string } | undefined;
  /** Local main now. */
  readonly mainSha: string;
  readonly now: Date;
  /** Retries already started for this failure. */
  readonly retriesDone: number;
  /** Start time (ms) of the newest retry, when one ran. */
  readonly lastStartMs?: number;
  /** OS-minus-Node local shift in minutes (default 0), see `osOffsetMin`/`shiftLocal` in pc-gate-logic. */
  readonly localOffsetMin?: number;
}
export interface RetryDecision {
  readonly action: 'retry' | 'skip' | 'stop';
  readonly line: string;
}

export function decidePrecheckRetry(i: RetryInput): RetryDecision {
  const s = i.status;
  // A stale-target skip (2026-12-22: the 23:00 nightly skipped, main 81 past the last green) is cured the same way: main moved, retry on it.
  if (!s || s.state !== 'not-run' || !(s.reason.startsWith('precheck failed') || s.reason.startsWith('stale target'))) return { action: 'skip', line: 'precheck retry: no failed precheck or stale-target skip recorded, skip' };
  const age = i.now.getTime() - Date.parse(s.finishedAt);
  if (!Number.isFinite(age) || age > PRECHECK_RETRY_MAX_AGE_MS) return { action: 'stop', line: 'precheck retry: failed record is stale, stop' };
  const hour = shiftLocal(i.now, i.localOffsetMin ?? 0).getHours();
  if (hour >= PRECHECK_RETRY_STOP_HOUR && hour < 12) return { action: 'stop', line: `precheck retry: past ${String(PRECHECK_RETRY_STOP_HOUR).padStart(2, '0')}:00, stop` };
  if (i.retriesDone >= PRECHECK_RETRY_MAX) return { action: 'stop', line: `precheck retry: cap of ${String(PRECHECK_RETRY_MAX)} retries reached, stop` };
  if (i.lastStartMs !== undefined && i.now.getTime() - i.lastStartMs < PRECHECK_TIMEOUT_MS) return { action: 'skip', line: 'precheck retry: previous retry still running, skip' };
  if (i.mainSha === '' || i.mainSha === s.sha) return { action: 'skip', line: 'precheck retry: main unchanged, skip' };
  return { action: 'retry', line: `precheck retry at ${i.mainSha.slice(0, 7)}: main moved from ${s.sha.slice(0, 7)}` };
}

export interface RetryState { readonly failedSha: string; readonly count: number; readonly lastStartMs: number }
const file = (dir: string): string => join(dir, 'nightly-precheck-retry.json');

/** A missing file is the normal first run and stays silent; an existing file that does not read, parse or validate logs one stderr line (a silent reset of the retry cap counts as red). The return value is unchanged. */
export function readRetryState(dir: string): RetryState | undefined {
  return readRetryStateChecked(dir).state;
}

/** Like readRetryState, but also says whether an existing file was unusable, so a caller can count it as one retry used instead of resetting the cap. */
export function readRetryStateChecked(dir: string): { readonly state?: RetryState; readonly corrupt: boolean } {
  const path = file(dir);
  let raw: string;
  try {
    raw = readFileSync(path, 'utf8');
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code !== 'ENOENT') return bad(path, e instanceof Error ? e.message : String(e));
    return { corrupt: false };
  }
  let v: Partial<RetryState> | null;
  try {
    v = JSON.parse(raw) as Partial<RetryState> | null;
  } catch (e) {
    return bad(path, e instanceof Error ? e.message : String(e));
  }
  if (v !== null && typeof v === 'object' && typeof v.failedSha === 'string' && typeof v.count === 'number' && typeof v.lastStartMs === 'number') return { state: v as RetryState, corrupt: false };
  return bad(path, 'wrong shape (want failedSha string, count number, lastStartMs number)');
}

function bad(path: string, reason: string): { corrupt: true } {
  corrupt(path, reason);
  return { corrupt: true };
}

function corrupt(path: string, reason: string): void {
  process.stderr.write(`nightly-precheck-retry: corrupt retry state at ${path}: ${reason}\n`);
}

export function writeRetryState(dir: string, s: RetryState): void {
  writeFileSync(file(dir), `${JSON.stringify(s)}\n`);
}

/** One submit-retry log line: local OS time and the status it read (`status <state> <sha7> "<reason>"` or `status none`), so a line in a night-after-night log can be placed (idea nightly-retry-log-context-1223). */
export function retryLogLine(now: Date, localOffsetMin: number, status: { readonly state: string; readonly sha: string; readonly reason: string } | undefined, text: string): string {
  const l = shiftLocal(now, localOffsetMin);
  const p = (n: number): string => String(n).padStart(2, '0');
  const time = `${String(l.getFullYear())}-${p(l.getMonth() + 1)}-${p(l.getDate())} ${p(l.getHours())}:${p(l.getMinutes())}`;
  const st = status ? `status ${status.state} ${status.sha.slice(0, 7)} "${status.reason}"` : 'status none';
  return `nightly: ${time} ${st}: ${text}\n`;
}
