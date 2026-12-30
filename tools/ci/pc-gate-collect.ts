/** PC gate collect and submit (split from pc-gate.ts, WP pc-gate-collect-split): finished-job collection, submit and ledger recording. Behaviour unchanged. */
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CtlError } from '../gpu-queue/client';
import { NOT_RUN_UNREACHABLE, SUMMARY_FETCH } from './pc-gate-real';
import type { FallbackEntry } from './fallback-log';
import { classifyRed, type RedClass } from './pc-gate-fallbacks';
import { analyzeFailure, failureLines, parseSummary, type FailureInfo, isUnreachableError, finish, submitted, type PcGateStatus } from './pc-gate-logic';
import { redact } from './redact';
import { recordEvidence } from './nightly-precheck';
import { exitToResult } from './exit-result';
import { addNotice } from './red-notices';
import { fromGate, type PcRun } from './pc-run';
import { appendRunSafe } from './run-ledger-safe';
import { LEDGER_FILE, mirrorRun, readLedger, upsert, withLedgerLease, writeLedger } from './pc-run-ledger';
import { statusFile, errText, type StoredStatus } from './pc-gate-store';
import { shouldRequeueTimeout, TIMEOUT_REQUEUED_LINE } from './pc-gate-requeue';
import type { Deps } from './pc-gate';

export const logFb = (d: Deps, e: Omit<FallbackEntry, 'ts'>): void => { try { d.fallback?.(e); } catch { /* logging must never break the gate */ } };

/** Failing steps/files from a fetched gate-summary.json; empty when absent or unreadable. */
export function failedFromSummary(text: string): string[] {
  try {
    const s = JSON.parse(text) as { steps?: { name: string; ok: boolean; failingFiles?: string[] }[] };
    const out: string[] = [];
    for (const st of s.steps ?? []) if (!st.ok) out.push(...(st.failingFiles && st.failingFiles.length > 0 ? st.failingFiles : [st.name]));
    return [...new Set(out)];
  } catch {
    return [];
  }
}

/** Upsert one PcRun for a finished, not-run or unreachable status; never throws (the ledger must not break the gate). */
export function recordRun(d: Deps, s: StoredStatus, runId: string, stage?: string): void {
  try {
    const run = fromGate(s, { logPath: s.jobId ? `pc-gate/${s.jobId}/out/output.log` : null });
    upsert(join(d.dir, LEDGER_FILE), { ...run, runId, ...(stage ? { stage: run.stage ? `${run.stage}; ${stage}` : stage } : {}) }, undefined,
      { ...(s.rawId ? { rawId: s.rawId } : {}), ...(s.redClass ? { redClass: s.redClass.verdict } : {}) });
  } catch (e) { d.out(`pc-gate: run record failed (${errText(e)})\n`); }
}
/** Shadow evidence for a cancelled or superseded job (no verdict arrived): one `not-run` row when the status has a sha; never throws. */
export function recordNotRunEvidence(d: Deps, s: StoredStatus, runId: string): void {
  const sha = s.sha;
  if (!sha) return;
  recordEvidence(d.dir, { sha, check: 'gate-commit', verdict: 'not-run', coverage: 'full', ranOn: 'pc', at: d.now().toISOString(), logRef: `pc-gate/${runId}` }, () => d.treeOf?.(sha) ?? '');
}
/** A green clears the open red gate rows whose sha is the green's sha or an ancestor of it (d.isAncestor; absent: exact match only); never throws. */
export function resolveReds(d: Deps, greenRunId: string, greenSha: string | null): void {
  try {
    const file = join(d.dir, LEDGER_FILE);
    const covers = (red: string): boolean => {
      if (!greenSha) return false;
      if (red === greenSha) return true;
      try { return d.isAncestor?.(red, greenSha) === true; } catch { return false; }
    };
    // Read-modify-write under the ledger lease so a concurrent upsert is not overwritten by this stale read.
    const resolved: PcRun[] = [];
    withLedgerLease(file, () => {
      const rows = readLedger(file);
      for (const r of rows) {
        if (r.verdict === 'red' && !r.resolvedBy && r.runId !== greenRunId && (r.kind === 'gate' || r.kind === 'gate-fast') && covers(r.sha)) { r.resolvedBy = greenRunId; resolved.push(r); }
      }
      if (resolved.length > 0) writeLedger(file, rows);
    });
    for (const r of resolved) mirrorRun(file, r, 'note', { note: { resolvedBy: greenRunId } });
  } catch (e) { d.out(`pc-gate: resolvedBy failed (${errText(e)})\n`); }
}
export const noJobId = (s: StoredStatus): string => `${s.state ?? 'none'}-${(s.sha ?? '').slice(0, 7)}-${s.updatedAt}`;

const codeOf = (e: unknown): number => (e instanceof CtlError ? e.code : NOT_RUN_UNREACHABLE);

/** `requeue: false` (push-slot-pc-wait.ts) records a timed-out job as not-run without submitting it again. */
export async function collect(d: Deps, s: StoredStatus, opts: { requeue?: boolean } = {}): Promise<StoredStatus> {
  const rawId = s.rawId;
  if (!rawId) {
    const nr: StoredStatus = { ...finish(s, { now: d.now(), sha: s.sha ?? '', rc: NOT_RUN_UNREACHABLE }), failure: s.failure, rawId: null, jobId: null, updatedAt: d.now().toISOString() };
    recordRun(d, nr, noJobId(nr));
    recordNotRunEvidence(d, s, noJobId(nr)); // shadow: a pending status with no job id is a not-run verdict too
    return nr;
  }
  let rc: number | undefined;
  try {
    rc = await d.queue.poll(rawId);
  } catch (e) {
    d.out(`pc-gate: PC not reachable, job stays pending (${errText(e)})\n`);
    return s;
  }
  if (rc === undefined) {
    d.out(`pc-gate: ${rawId} still running\n`);
    return s;
  }
  let failed: string[] = [];
  let failure: FailureInfo | null = null;
  let log = '';
  let fetchErr: string | null = null;
  let summary: ReturnType<typeof parseSummary> = null;
  if (rc !== undefined) {
    const dest = join(d.dir, 'pc-gate', s.jobId ?? rawId, 'out');
    try {
      await d.queue.fetch(rawId, dest);
      const f = join(dest, 'fetch', SUMMARY_FETCH);
      if (existsSync(f)) { const t = readFileSync(f, 'utf8'); failed = failedFromSummary(t); summary = parseSummary(t); }
    } catch (e) {
      fetchErr = errText(e);
      d.out(`pc-gate: could not fetch results (${fetchErr})\n`);
    }
    // Read the log even when fetch threw: a partial extract may still hold the tail.
    try { const lg = join(dest, 'output.log'); if (existsSync(lg)) log = readFileSync(lg, 'utf8'); } catch { /* unreadable: empty log */ }
    if (rc === 1 && failed.length === 0) failed = ['gate:commit'];
    if (rc !== 0) failure = { ...analyzeFailure(log, rc, failed[0] ?? null, rawId, redact, summary), sha: s.sha };
  }
  const next = finish({ ...s, state: s.state }, { now: d.now(), sha: s.sha ?? '', rc, failed });
  let redClass: RedClass | null = null;
  if (next.state === 'red') {
    redClass = await classifyRed(next.failed, d.rerun?.(s.sha));
    if (redClass) {
      logFb(d, { id: 'red-classify', trigger: `red ${(s.sha ?? '').slice(0, 7)}: ${redClass.specs.join(',')}`, outcome: redClass.verdict });
      d.out(`pc-gate: red-classify: ${redClass.specs.join(', ')} -> ${redClass.verdict}\n`);
    }
  }
  if (next.state === 'red') {
    try { addNotice(d.dir, { at: d.now(), sha: s.sha ?? '', failed: next.failed, ...(failure ? { detail: failureLines(failure) } : {}), redmain: existsSync(join(d.repo, '.claude', 'red-main.on')) }); } catch { /* a notice must never break collect */ }
  }
  if (rc !== undefined && s.sha) {
    const sha = s.sha;
    recordEvidence(d.dir, { sha, check: 'gate-commit', verdict: rc === 0 ? 'ok' : rc === 1 ? 'red' : exitToResult(rc).verdict === 'infra-lost' ? 'infra-lost' : 'not-run', coverage: 'full', ranOn: 'pc', at: d.now().toISOString(), logRef: `pc-gate/${s.jobId ?? rawId}` }, () => d.treeOf?.(sha) ?? '');
  }
  d.out(`pc-gate: ${rawId} finished rc ${String(rc)} -> ${next.state ?? '?'}\n`);
  const out: StoredStatus = { ...next, rawId: null, jobId: rc === 0 || rc === 1 ? s.jobId : null, failure: rc === 0 ? null : (failure ?? s.failure), redClass, updatedAt: d.now().toISOString() };
  recordRun(d, out, s.jobId ?? rawId, fetchErr ? `fetch failed: ${fetchErr}` : undefined);
  if (out.state === 'pass') resolveReds(d, s.jobId ?? rawId, s.sha);
  if (opts.requeue !== false && shouldRequeueTimeout({ rc, sha: s.sha, requeuedSha: s.timeoutRequeuedSha })) {
    d.out(`${TIMEOUT_REQUEUED_LINE}\n`);
    const again = await submitJob(d, { ...out, timeoutRequeuedSha: s.sha }, s.sha ?? '');
    return { ...again, timeoutRequeuedSha: s.sha };
  }
  return out;
}

/** Every pc-gate submission is queued `top` (server cap raw-priority-top: ahead of every waiting job whatever its age, behind running jobs and other top jobs; the client falls back to `high`, then to the cpu-full lane, see submitPlan). Only pc-gate passes this. */
export async function submitJob(d: Deps, s: StoredStatus, sha: string, _decided?: 'high'): Promise<StoredStatus> {
  const stamp = (n: PcGateStatus, extra: Partial<Pick<StoredStatus, 'rawId' | 'jobId' | 'attemptId' | 'attemptSha'>> = {}): StoredStatus => ({ ...n, failure: s.failure, rawId: null, jobId: null, attemptId: null, attemptSha: null, ...extra, updatedAt: d.now().toISOString() });
  const notRun = (why: string, rc: number): StoredStatus => {
    d.out(`pc-gate: not run (${why})\n`);
    const nr = stamp(finish(s, { now: d.now(), sha, rc }));
    recordRun(d, nr, noJobId(nr), why);
    return nr;
  };
  // Never stack: a previous submit may have been accepted by the queue before it errored. Adopt that job if it exists.
  if (s.attemptId && !s.rawId) {
    for (const cand of [`raw-${s.attemptId}`, s.attemptId]) {
      try {
        await d.queue.poll(cand);
      } catch (e) {
        if (isUnreachableError(errText(e))) { d.out('pc-gate: PC unreachable while checking the earlier attempt; no new submit\n'); return s; }
        continue;
      }
      d.out(`pc-gate: adopted earlier attempt ${cand}\n`);
      const adopted = { ...submitted(s, s.attemptSha ?? sha, d.now()), lastSubmitAt: s.lastSubmitAt ?? d.now().getTime() };
      return stamp(adopted, { rawId: cand, jobId: s.attemptId, attemptId: null, attemptSha: null });
    }
    s = { ...s, attemptId: null, attemptSha: null };
  }
  if (!(await d.queue.ready())) return notRun('PC or job server not usable', NOT_RUN_UNREACHABLE);
  const id = d.newId();
  const jobDir = join(d.dir, 'pc-gate', id, 'job');
  mkdirSync(jobDir, { recursive: true });
  try {
    d.prepare(sha, id, jobDir);
    // Status file only (no history line): a crash between here and the submit result must not lose the attempt id.
    writeFileSync(statusFile(d.dir), `${JSON.stringify({ ...s, attemptId: id, attemptSha: sha }, null, 2)}\n`);
    const rawId = await d.queue.submit(id, jobDir, 'top');
    let queuePlace: 'queued' | 'running' | null = null;
    try { if (d.queue.queued) queuePlace = (await d.queue.queued(rawId)) ? 'queued' : 'running'; } catch { /* unknown place */ }
    d.out(`pc-gate: submitted ${rawId} for ${sha.slice(0, 7)}\n`);
    appendRunSafe(d.dir, { v: 1, runId: id, event: 'start', kind: 'gate', lane: 'commit', machine: 'pc', sha, startedAt: d.now().toISOString(), rawId });
    return { ...stamp(submitted(s, sha, d.now()), { rawId, jobId: id }), sentPriority: 'top', queuePlace };
  } catch (e) {
    const nr = notRun(errText(e), codeOf(e));
    return { ...nr, attemptId: id, attemptSha: sha };
  } finally {
    rmSync(jobDir, { recursive: true, force: true });
  }
}
