/**
 * Dual-write of the nightly e2e flow into the single run ledger (tools/ci/run-ledger.ts, runs.jsonl). Advisory only:
 * nightly-status.json, nightly-history.jsonl and nightly-precheck.json stay the source of truth, and a throwing append
 * (appendRun refuses off darwin) never changes an exit code or the old files.
 */
import { appendRun, type RunRow } from './run-ledger';
import type { NightlyStatus } from './nightly-status';

/** appendRun that never throws. */
export function appendRunSafe(dir: string, row: RunRow): void {
  try { appendRun(dir, row); } catch { /* the ledger is advisory */ }
}

const ref = (t: { file: string; line?: number }): string => `${t.file}${t.line ? `:${String(t.line)}` : ''}`;

/** Ids: the PC job id for an e2e run that got one, else a synthetic id from the start time. */
export const e2eRunId = (rawId: string, startedAt: string): string => (rawId !== '' ? rawId : `e2e-${startedAt}`);
export const precheckRunId = (startedAt: string): string => `precheck-${startedAt}`;

export function e2eStart(dir: string, sha: string, rawId: string, startedAt: string): void {
  appendRunSafe(dir, { v: 1, runId: e2eRunId(rawId, startedAt), event: 'start', kind: 'e2e', lane: 'full', machine: 'pc', sha, startedAt, rawId });
}

/** End row for a collected run (verdict ok | red | not-run). */
export function e2eEnd(dir: string, s: NightlyStatus): void {
  if (s.state === 'pending') return;
  const verdict = s.state === 'pass' ? 'ok' : s.state === 'red' ? 'red' : 'not-run';
  const failing = s.failed.slice(0, 10).map(ref);
  const redClass = s.state === 'red' ? (s.unrecorded.length > 0 ? 'unrecorded' : 'known-red') : undefined;
  appendRunSafe(dir, {
    v: 1, runId: e2eRunId(s.rawId, s.startedAt), event: 'end', kind: 'e2e', lane: 'full', machine: 'pc', sha: s.sha, startedAt: s.startedAt, endedAt: s.finishedAt,
    verdict, ...(s.exit !== null ? { code: s.exit } : {}), ...(s.counts ? { counts: { ...s.counts, unrecorded: s.unrecorded.length } } : {}),
    ...(failing.length > 0 ? { failing } : {}), ...(s.reason !== '' ? { reason: s.reason } : {}), ...(s.ranOn !== '' ? { ranOn: s.ranOn } : {}),
    ...(s.rawId !== '' ? { rawId: s.rawId } : {}), ...(redClass ? { redClass } : {}), logRef: 'nightly-results.json',
  });
}

/** A submit that failed or was blocked: an end row with verdict not-run and the reason. */
export function e2eNotRun(dir: string, sha: string, startedAt: string, endedAt: string, exit: number | null, reason: string): void {
  appendRunSafe(dir, { v: 1, runId: e2eRunId('', startedAt), event: 'end', kind: 'e2e', lane: 'full', machine: 'pc', sha, startedAt, endedAt, verdict: 'not-run', ...(exit !== null ? { code: exit } : {}), reason });
}

export function precheckRow(dir: string, event: 'start' | 'end', sha: string, startedAt: string, end?: { endedAt: string; pass: boolean; code?: number; reason?: string }): void {
  appendRunSafe(dir, {
    v: 1, runId: precheckRunId(startedAt), event, kind: 'precheck', lane: 'commit', machine: 'mac', sha, startedAt,
    ...(end ? { endedAt: end.endedAt, verdict: end.pass ? 'ok' : 'red', ...(end.code !== undefined ? { code: end.code } : {}), ...(end.reason ? { reason: end.reason } : {}), logRef: 'nightly-precheck.json' } : {}),
  });
}
