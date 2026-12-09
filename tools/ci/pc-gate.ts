/**
 * PC periodic gate, IO shell (always-5 S11). Pure decisions live in pc-gate-logic.ts.
 *   tick            collect a finished job, cancel a stale one, then submit `gate:commit` on local main when due (new sha, at most once an hour unless red/not-run/unreachable);
 *   status          print the recorded status (always exit 0)
 *   submit --force  submit now, ignoring the window and the "sha already tested" rule (a pending job is never doubled)
 * Opt-in: `.claude/pc-gate.on` (gitignored). Without it tick/submit do nothing and say so.
 * The job is the unit lane (pc-job.ts kind gate) on the queue lane `cpu-short`. The Mac only pulls: no Mac fallback,
 * and only this gate's own job id is ever cancelled. Status: `<git common dir>/tte-gate/pc-gate-status.json` (+ history jsonl).
 * Exit: 0 normally (skips and not-runs are not failures), 2 usage. Every printed line goes through redact().
 * launchd template: tools/ci/launchd/dev.tte.pc-gate.plist.tmpl (StartInterval 300, not installed by this file).
 */
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { loadavg } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { CtlError } from '../gpu-queue/client';
import { releaseLease } from './lease';
import { acquireTickLease } from './tick-lock';
import { newId } from './e2e-route-remote';
import { git, realPrepare, realQueue, NOT_RUN_UNREACHABLE, POLL_TIMEOUT_MS, SUMMARY_FETCH, GATE_LOGS_FETCH, type GateQueue } from './pc-gate-real';
import { logFallback, type FallbackEntry } from './fallback-log';
import { STATUS_PROBE_TIMEOUT_MS, classifyRed, realRerun, withTimeout, type RedClass, type Rerun } from './pc-gate-fallbacks';
import { freshSubmitHint } from './pc-gate-stale';
import { checkPcDown, realDownDeps } from './gate-pc-down';
import { behindMainNote, hourStartMs, EMPTY_STATUS, RUNNING_CANCEL_MS, mayCancelPending, decide, analyzeFailure, failureLabel, failureLines, parseSummary, pendingLine, type FailureInfo, expireStale, isUnreachableError, markUnreachable, probeLine, osOffsetMin, unreachableLine, finish, needsReportLine, submitted, tickStale, type Decision, type NightlyState, type PcGateStatus } from './pc-gate-logic';
import { ledgerVerdicts, missedGateSlots, readMainLogChecked, type GateMissFacts } from './gate-miss';
import { osLocalMinutes } from './os-local-clock';
import { redact } from './redact';
import { recordEvidence } from './nightly-precheck';
import { addNotice } from './red-notices';
import { emitUnreadableStatus, heartbeat, missedLine, notice, notifyFile, sloBreachLines, staleVerdict, stalledAlarms, stalledLine, watchdogLine, type SloFindingLite } from './pc-gate-notify';
import { fromGate, type PcRun } from './pc-run';
import { appendRunSafe } from './run-ledger-safe';
import { LEDGER_FILE, mirrorRun, readLedger, upsert, withLedgerLease, writeLedger } from './pc-run-ledger';

type Env = Readonly<Record<string, string | undefined>>;
export { SUMMARY_FETCH, GATE_LOGS_FETCH, NOT_RUN_UNREACHABLE, POLL_TIMEOUT_MS, realPrepare, realQueue, type GateQueue };
const LOCK = 'pc-gate-tick';
/** Tick lease: a tick is short; the hard deadline frees a hung one, and heartbeatMs is a third of it because a tick does not heartbeat. */
export const TICK_LEASE_TTL_MS = 10 * 60_000;

export type StoredStatus = PcGateStatus & {
  rawId: string | null; jobId: string | null; updatedAt: string;
  /** Parsed failure of the last red job (detail max 10 lines, last 40 log lines, cause, stage, exit code; redacted). */
  failure: FailureInfo | null;
  /** Dedupe key of the last line written to the notification queue, and epoch ms of the last heartbeat line. */
  notifiedKey?: string | null; heartbeatAt?: number | null;
  /** Dedupe key of the last missed-slots alarm line (null when none is active). */
  missedKey?: string | null;
  /** red-classify fallback verdict of the last red (flaky: its unit specs pass alone); null when not classified. */
  redClass?: RedClass | null;
  /** Priority flag actually sent with the last submit, and where the job stood in the queue right after it. */
  sentPriority?: string | null; queuePlace?: 'queued' | 'running' | null;
  /** `stage:count` keys of the SLO breach lines already written (dedupe). */
  sloKeys?: string[];
  /** Keys (`slot:condition`) of the stalled and watchdog alarm lines already written this slot (dedupe). */
  stalledKeys?: string[];
  /** Episode key of the last stale-verdict line written (one line per episode). */
  staleKey?: string | null;
  /** Set by readStored when the status file exists but cannot be parsed (never persisted); absent for a missing file (never run). */
  unreadable?: string;
};

export interface Deps {
  env: Env;
  repo: string;
  /** The shared tte-gate dir. */
  dir: string;
  now: () => Date;
  /** OS-minus-Node local shift in minutes (real deps: from `date +%H%M`); absent means 0. */
  localOffsetMin?: () => number;
  mainSha: () => string;
  /** Main log and gate verdicts for the MISSED alarm; absent in tests that do not care (no alarm: nothing is known to be owed). */
  /** `{ error }` = the main log is unknown (git failed): alarmed as UNKNOWN, never counted as zero misses. */
  gateFacts?: () => Pick<GateMissFacts, 'mainLog' | 'verdicts'> | { error: string };
  /** Builds the job dir for `sha` under `jobDir` (bundle, job.sh, start.sh, meta.json); `fast` runs gate:fast. */
  prepare: (sha: string, id: string, jobDir: string, fast?: boolean, fastBase?: string) => void;
  queue: GateQueue;
  /** True when `.claude/pc-gate.on` exists. */
  optIn: () => boolean;
  /** Mac load1 (real deps: os.loadavg). Absent in tests that do not care; at or above LOAD_SKIP the tick skips its calls. */
  load1?: () => number;
  /** The shared pc:probe verdict (cache or one probe): a line when the PC is measured down, else undefined. Absent in tests that do not care. */
  pcDown?: () => Promise<string | undefined>;
  newId: () => string;
  out: (s: string) => void;
  /** True when commit `a` is an ancestor of (or equal to) `b`. Absent in tests that do not care: no "already passes" line. */
  isAncestor?: (a: string, b: string) => boolean;
  /** Fallback log sink (fallback-log.ts); absent in tests that do not care. Must never throw. */
  fallback?: (e: Omit<FallbackEntry, 'ts'>) => void;
  /** red-classify: re-run failing unit specs alone for sha; absent: no classification. */
  rerun?: (sha: string | null) => Rerun;
  /** status-fallback: probe timeout in ms (default STATUS_PROBE_TIMEOUT_MS). */
  probeTimeoutMs?: number;
  /** Tree sha of a commit (`git rev-parse <sha>^{tree}`) for the evidence ledger; absent: no row. */
  treeOf?: (sha: string) => string;
  /** Watchdog exit (real deps: process.exit); default process.exit. Tests inject a recorder. */
  exit?: (code: number) => void;
}

/** Hard cap for one tick (launchd never starts a new run while a hung one lives: 2026-12-01 15:13-17:10 silence). */
export const TICK_MAX_MS = 240_000;
export const WATCHDOG_EXIT_CODE = 124;

/** Largest delay Node's setTimeout accepts; above it the timer fires after about 1 ms. */
export const TIMER_MAX_MS = 2_147_483_647;

/** Lenient parse: plain decimal digits, a positive value within the timer limit, else the default. */
export function tickMaxMs(env: Env): number {
  const raw = env.TTE_TICK_MAX_MS;
  if (raw === undefined || !/^\d+$/.test(raw)) return TICK_MAX_MS;
  const n = Number(raw);
  return n > 0 && n <= TIMER_MAX_MS ? n : TICK_MAX_MS;
}

const logFb = (d: Deps, e: Omit<FallbackEntry, 'ts'>): void => { try { d.fallback?.(e); } catch { /* logging must never break the gate */ } };

export const statusFile = (dir: string): string => join(dir, 'pc-gate-status.json');
export const historyFile = (dir: string): string => join(dir, 'pc-gate-history.jsonl');

export function readStored(dir: string): StoredStatus {
  const blank: StoredStatus = { ...EMPTY_STATUS, rawId: null, jobId: null, updatedAt: '', failure: null };
  try {
    const j = JSON.parse(readFileSync(statusFile(dir), 'utf8')) as Partial<StoredStatus>;
    return { ...blank, ...j, freeze: { ...EMPTY_STATUS.freeze, ...(j.freeze ?? {}) }, failed: Array.isArray(j.failed) ? j.failed : [], failure: j.failure ?? null };
  } catch (e) {
    if (!existsSync(statusFile(dir))) return blank;
    return { ...blank, unreadable: `${statusFile(dir)}: ${errText(e)}` };
  }
}

/** RED line for a corrupt status file, so it is never mistaken for "never run"; null when readable or missing. */
export const unreadableLine = (s: StoredStatus): string | null =>
  s.unreadable ? `pc-gate: RED status file UNREADABLE (corrupt, not a fresh start): ${s.unreadable}; fix or delete it` : null;

function writeStored(dir: string, s: StoredStatus): void {
  mkdirSync(dir, { recursive: true });
  const tmp = `${statusFile(dir)}.${String(process.pid)}.tmp`;
  writeFileSync(tmp, `${JSON.stringify(s, null, 2)}\n`);
  renameSync(tmp, statusFile(dir));
  const hp = historyFile(dir);
  const old = existsSync(hp) ? readFileSync(hp, 'utf8').split('\n').filter(Boolean) : [];
  writeFileSync(hp, `${[...old, JSON.stringify(s)].slice(-200).join('\n')}\n`);
}

/** Injectable IO for the nightly status reads (tests); real: fs, process.stderr, Date.now. */
export interface NightlyIo { read: (f: string) => string; mtimeMs: (f: string) => number; now: () => number; warn: (s: string) => void }
const realNightlyIo: NightlyIo = {
  read: (f) => readFileSync(f, 'utf8'),
  mtimeMs: (f) => statSync(f).mtimeMs,
  now: () => Date.now(),
  warn: (s) => { process.stderr.write(`${s}\n`); },
};
/** A corrupt nightly-status.json older than this is treated as idle (no nightly can run that long). */
export const NIGHTLY_CORRUPT_MAX_AGE_MS = 12 * 3_600_000;

type NightlyRead = { kind: 'missing' } | { kind: 'ok'; json: { state?: unknown; startedAt?: string } } | { kind: 'corrupt'; err: string; ageMs: number | null };
function ageOf(f: string, io: NightlyIo): number | null {
  try { return io.now() - io.mtimeMs(f); } catch { return null; }
}
function readNightlyFile(dir: string, io: NightlyIo): NightlyRead {
  const f = join(dir, 'nightly-status.json');
  let text: string;
  try { text = io.read(f); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return { kind: 'missing' };
    return { kind: 'corrupt', err: errText(e), ageMs: ageOf(f, io) };
  }
  try {
    const j: unknown = JSON.parse(text);
    if (j === null || typeof j !== 'object') throw new Error('not a JSON object');
    return { kind: 'ok', json: j as { state?: unknown; startedAt?: string } };
  } catch (e) { return { kind: 'corrupt', err: errText(e), ageMs: ageOf(f, io) }; }
}

/** Epoch ms the nightly run started (nightly-status.json startedAt), or null when unknown or the file is missing/corrupt (readNightly, always called first, owns the corrupt warning). */
export function readNightlyStart(dir: string, io: NightlyIo = realNightlyIo): number | null {
  const r = readNightlyFile(dir, io);
  if (r.kind !== 'ok') return null;
  const t = Date.parse(r.json.startedAt ?? '');
  return Number.isNaN(t) ? null : t;
}

/**
 * Missing file: idle, silent. Corrupt file (owner rule: a silent check is red): one stderr line naming the file and error, then
 * the safe direction: 'pending' (the gate holds off the PC rather than collide with a possible nightly), bounded by the file's
 * mtime so a file left torn forever cannot block for good: older than 12 h (or mtime unknown) means idle plus the same line.
 */
export function readNightly(dir: string, io: NightlyIo = realNightlyIo): NightlyState {
  const r = readNightlyFile(dir, io);
  if (r.kind === 'missing') return 'idle';
  if (r.kind === 'ok') return r.json.state === 'pending' ? 'pending' : 'idle';
  const fresh = r.ageMs !== null && r.ageMs < NIGHTLY_CORRUPT_MAX_AGE_MS;
  io.warn(`pc-gate: nightly-status.json UNREADABLE (${join(dir, 'nightly-status.json')}: ${r.err}); treating as ${fresh ? 'pending (fresh, holds the gate)' : 'idle (older than 12 h or age unknown)'}`);
  return fresh ? 'pending' : 'idle';
}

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

/** One-line status; marks STALE when the status sha is not main HEAD (mainSha), so old reds are told from new ones. */
export const describe = (s: StoredStatus, mainSha?: string): string =>
  `pc-gate: ${s.unreadable ? 'UNREADABLE' : (s.state ?? 'never run')} sha ${(s.sha ?? '-').slice(0, 7)} lastGreen ${(s.lastGreenSha ?? '-').slice(0, 7)}` +
  `${s.failed.length > 0 ? ` failed ${s.failed.slice(0, 5).join(', ')}` : ''}${s.freeze.on ? ` FREEZE (${s.freeze.reason})` : ''}` +
  `${needsReportLine(s) ? ` NOT-RUN x${String(s.notRunStreak)}` : ''}` +
  `${mainSha && s.sha && s.sha !== mainSha ? ` STALE (main is ${mainSha.slice(0, 7)})` : ''}`;

/** Detail block for `status`: the last non-green failure (red, not-run or a retry pending), never after a pass; stage, exit code, cause, parsed lines, then the gpu:log command. */
export function detailLines(s: StoredStatus): string[] {
  if (s.state === 'pass') return [];
  const label = failureLabel(s.failure);
  const pend = pendingLine(s, s.rawId);
  return [...(pend ? [pend] : []), ...(label ? [label] : []), ...failureLines(s.failure)];
}

/** Sha of a later green record (lastGreen) that contains the failed sha and sits on main; null otherwise. */
export function passesOnMain(s: StoredStatus, head: string | undefined, isAncestor: ((a: string, b: string) => boolean) | undefined): string | null {
  if (!head || !isAncestor || !s.sha || (s.state !== 'red' && s.state !== 'not-run')) return null;
  const sha = s.sha;
  const cands = [s.lastGreenSha];
  for (const c of cands) {
    if (!c || c === sha) continue;
    try { if (isAncestor(sha, c) && isAncestor(c, head)) return c; } catch { /* unknown ancestry: no claim */ }
  }
  return null;
}

const errText = (e: unknown): string => redact(e instanceof Error ? e.message : String(e));
/** Upsert one PcRun for a finished, not-run or unreachable status; never throws (the ledger must not break the gate). */
function recordRun(d: Deps, s: StoredStatus, runId: string, stage?: string): void {
  try {
    const run = fromGate(s, { logPath: s.jobId ? `pc-gate/${s.jobId}/out/output.log` : null });
    upsert(join(d.dir, LEDGER_FILE), { ...run, runId, ...(stage ? { stage: run.stage ? `${run.stage}; ${stage}` : stage } : {}) }, undefined,
      { ...(s.rawId ? { rawId: s.rawId } : {}), ...(s.redClass ? { redClass: s.redClass.verdict } : {}) });
  } catch (e) { d.out(`pc-gate: run record failed (${errText(e)})\n`); }
}
/** Shadow evidence for a cancelled or superseded job (no verdict arrived): one `not-run` row when the status has a sha; never throws. */
function recordNotRunEvidence(d: Deps, s: StoredStatus, runId: string): void {
  const sha = s.sha;
  if (!sha) return;
  recordEvidence(d.dir, { sha, check: 'gate-commit', verdict: 'not-run', coverage: 'full', ranOn: 'pc', at: d.now().toISOString(), logRef: `pc-gate/${runId}` }, () => d.treeOf?.(sha) ?? '');
}
/** A green clears the open red gate rows whose sha is the green's sha or an ancestor of it (d.isAncestor; absent: exact match only); never throws. */
function resolveReds(d: Deps, greenRunId: string, greenSha: string | null): void {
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
const noJobId = (s: StoredStatus): string => `${s.state ?? 'none'}-${(s.sha ?? '').slice(0, 7)}-${s.updatedAt}`;

const codeOf = (e: unknown): number => (e instanceof CtlError ? e.code : NOT_RUN_UNREACHABLE);

async function collect(d: Deps, s: StoredStatus): Promise<StoredStatus> {
  const rawId = s.rawId;
  if (!rawId) {
    const nr: StoredStatus = { ...finish(s, { now: d.now(), sha: s.sha ?? '', rc: NOT_RUN_UNREACHABLE }), failure: s.failure, rawId: null, jobId: null, updatedAt: d.now().toISOString() };
    recordRun(d, nr, noJobId(nr));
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
    recordEvidence(d.dir, { sha, check: 'gate-commit', verdict: rc === 0 ? 'ok' : rc === 1 ? 'red' : 'not-run', coverage: 'full', ranOn: 'pc', at: d.now().toISOString(), logRef: `pc-gate/${s.jobId ?? rawId}` }, () => d.treeOf?.(sha) ?? '');
  }
  d.out(`pc-gate: ${rawId} finished rc ${String(rc)} -> ${next.state ?? '?'}\n`);
  const out: StoredStatus = { ...next, rawId: null, jobId: rc === 0 || rc === 1 ? s.jobId : null, failure: rc === 0 ? null : (failure ?? s.failure), redClass, updatedAt: d.now().toISOString() };
  recordRun(d, out, s.jobId ?? rawId, fetchErr ? `fetch failed: ${fetchErr}` : undefined);
  if (out.state === 'pass') resolveReds(d, s.jobId ?? rawId, s.sha);
  return out;
}

/** Every pc-gate submission is queued `top` (server cap raw-priority-top: ahead of every waiting job whatever its age, behind running jobs and other top jobs; the client falls back to `high`, then to the cpu-full lane, see submitPlan). Only pc-gate passes this. */
async function submitJob(d: Deps, s: StoredStatus, sha: string, _decided?: 'high'): Promise<StoredStatus> {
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

/**
 * Append at most one state-change line (plus a heartbeat when due) to the notification queue the coordinator monitors.
 * Never throws; with no file (no HOME, no override) nothing is written. The dedupe key and heartbeat time are persisted in the status.
 */
export function emitNotices(d: Deps, s: StoredStatus): void {
  try {
    const file = notifyFile(d.env);
    if (!file) return;
    const now = d.now();
    emitUnreadableStatus(statusFile(d.dir), file, now);
    const id = s.jobId ?? s.failure?.rawId ?? null;
    const n = notice({ now, status: s, lastKey: s.notifiedKey ?? null, logPath: id ? join(d.dir, 'pc-gate', id, 'out', 'output.log') : null });
    const hb = heartbeat(now, s, s.heartbeatAt ?? null);
    const lines = [n?.line, hb].filter((l): l is string => l !== null && l !== undefined);
    // First sighting of a pass records the key without a line (nothing to recover from).
    const key = n?.key ?? (s.state === 'pass' && !s.notifiedKey ? `green:${s.sha ?? '?'}` : null);
    if (lines.length > 0) {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, `${redact(lines.join('\n'))}\n`);
    }
    if (key !== null || hb) writeStored(d.dir, { ...s, notifiedKey: key ?? s.notifiedKey ?? null, heartbeatAt: hb ? now.getTime() : (s.heartbeatAt ?? null) });
  } catch (e) { d.out(`pc-gate: notify failed (${errText(e)})\n`); }
}

/**
 * Alarm (owner 2026-12-01): 2 or more consecutive daytime clock-hour slots without a pass/red verdict (a submission alone does not serve a slot) while main is untested writes one RED line
 * ("pc-gate MISSED N slots") to the notification queue, once per (count, last submit). Runs before the PC-down and load early returns of
 * tick so a dead PC or a loaded Mac cannot hide it. Never throws.
 */
export function emitMissedAlarm(d: Deps): void {
  try {
    const file = notifyFile(d.env);
    if (!file) return;
    const s = readStored(d.dir);
    const now = d.now();
    const main = d.mainSha();
    const gf = d.gateFacts?.();
    const unknown = gf && 'error' in gf ? gf.error : null;
    const n = gf && !('error' in gf) ? missedGateSlots({ nowMs: now.getTime(), localOffsetMin: d.localOffsetMin?.() ?? 0, ...gf }).length : 0;
    const line = unknown !== null ? missedUnknownLine(now, unknown, main) : missedLine(now, n, main, s.lastSubmitAt ?? null);
    const key = line ? (unknown !== null ? 'missed:unknown' : `missed:${String(n)}:${String(s.lastSubmitAt ?? 0)}`) : null;
    if (key === (s.missedKey ?? null)) return;
    if (line) {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, `${redact(line)}\n`);
    }
    writeStored(d.dir, { ...s, missedKey: key });
  } catch (e) { d.out(`pc-gate: missed-slot alarm failed (${errText(e)})\n`); }
}

/** RED line when the main log cannot be read: the miss count is UNKNOWN (never zero). */
export const missedUnknownLine = (now: Date, error: string, mainSha: string | null): string =>
  `${now.toISOString()} pc-gate RED stage=missed pc-gate MISSED UNKNOWN (git log of main failed: ${error}), main=${(mainSha ?? '?').slice(0, 7)}`;

/**
 * Append `pc-gate SLO BREACH <stage> missed=N` lines for unacked breaches in slo-status.json (written by slo:check), once per stage+count,
 * so the Monitor sees them without a coordinator tick. Never throws.
 */
export function emitSloBreaches(d: Deps): void {
  try {
    const file = notifyFile(d.env);
    if (!file) return;
    let findings: SloFindingLite[] = [];
    const sloFile = join(d.dir, 'slo-status.json');
    if (existsSync(sloFile)) {
      // Unreadable, unparsable or shapeless: keep sloKeys as is, so the next readable tick does not re-append the same lines.
      try {
        const parsed = JSON.parse(readFileSync(sloFile, 'utf8')) as { findings?: unknown } | null;
        if (parsed === null || !Array.isArray(parsed.findings)) return;
        findings = parsed.findings as SloFindingLite[];
      } catch { return; }
    }
    const s = readStored(d.dir);
    const { lines, keys } = sloBreachLines(d.now(), findings, s.sloKeys ?? []);
    if (lines.length > 0) {
      mkdirSync(dirname(file), { recursive: true });
      appendFileSync(file, `${redact(lines.join('\n'))}\n`);
    }
    if (keys.join() !== (s.sloKeys ?? []).join()) writeStored(d.dir, { ...s, sloKeys: keys });
  } catch (e) { d.out(`pc-gate: slo notify failed (${errText(e)})\n`); }
}

/**
 * Early alarms: one `RED stage=stalled <reason>` line per condition per clock-hour slot (notRunStreak >= 2, job pending >= 50 min, past :45 with no submit)
 * and one `RED stage=watchdog` line when the tick was killed by the watchdog. Deduped through stalledKeys (only the current slot's keys are kept). Never throws.
 */
export function emitStalledAlarms(d: Deps, watchdogMs?: number): void {
  try {
    const file = notifyFile(d.env);
    if (!file) return;
    const s = readStored(d.dir);
    const now = d.now();
    const off = d.localOffsetMin?.() ?? 0;
    const main = d.mainSha();
    const slot = String(hourStartMs(now, off));
    const alarms = stalledAlarms({ now, localOffsetMin: off, mainSha: main, status: s }).map((a) => ({ key: a.key, line: stalledLine(now, main, a.reason) }));
    if (watchdogMs !== undefined) alarms.push({ key: `${slot}:watchdog`, line: watchdogLine(now, watchdogMs) });
    const seen = (s.stalledKeys ?? []).filter((k) => k.startsWith(`${slot}:`));
    const fresh = alarms.filter((a) => !seen.includes(a.key));
    const stale = staleVerdict({ now, localOffsetMin: off, mainSha: main, status: s });
    const staleNew = stale !== null && stale.key !== s.staleKey;
    if (staleNew) fresh.push({ key: `${slot}:stale-verdict`, line: stalledLine(now, main, stale.reason).replace('stage=stalled', 'stage=stale-verdict') });
    const staleKey = stale === null ? null : stale.key;
    if (fresh.length === 0) { if ((s.staleKey ?? null) !== staleKey) writeStored(d.dir, { ...s, staleKey }); return; }
    mkdirSync(dirname(file), { recursive: true });
    appendFileSync(file, `${redact(fresh.map((a) => a.line).join('\n'))}\n`);
    writeStored(d.dir, { ...s, staleKey, stalledKeys: [...seen, ...fresh.filter((a) => !a.key.endsWith(':stale-verdict')).map((a) => a.key)] });
  } catch (e) { d.out(`pc-gate: stalled alarm failed (${errText(e)})\n`); }
}

export interface TickOpts {
  force?: boolean;
}

/** Mac load1 at or above which tick skips the PC calls (they stalled past 120 s at load 59). */
export const LOAD_SKIP = 28;
export const loadSkipLine = (load1: number): string => `pc-gate: skipped, Mac load1 ${load1.toFixed(1)} >= ${String(LOAD_SKIP)} (PC calls stall under this load); run again when load falls`;

/** pc:probe's verdict (same cache and flag); a throwing check counts as unknown, not down. */
async function downLine(d: Deps): Promise<string | undefined> {
  try { return await d.pcDown?.(); } catch { return undefined; }
}

/** A due gate submit still runs at high Mac load (the reserved job skips the PC load wait). */
function gateDue(d: Deps): boolean {
  try {
    const nightly = readNightly(d.dir);
    return decide({ now: d.now(), localOffsetMin: d.localOffsetMin?.() ?? 0, mainSha: d.mainSha(), status: readStored(d.dir), nightly, nightlyStartedAt: nightly === 'pending' ? readNightlyStart(d.dir) : null, optIn: true }).action === 'run';
  } catch { return false; }
}

export async function tick(d: Deps, o: TickOpts = {}): Promise<number> {
  if (!d.optIn()) {
    d.out('pc-gate: off (no-op); create .claude/pc-gate.on to enable\n');
    return 0;
  }
  emitMissedAlarm(d);
  emitSloBreaches(d);
  emitStalledAlarms(d);
  const load = d.load1?.();
  // Under load a due submit still runs (gateDue); otherwise only the cheap collect step runs, never a submit or cancel.
  const collectOnly = load !== undefined && load >= LOAD_SKIP && !gateDue(d);
  if (collectOnly) d.out(`pc-gate: Mac load1 ${load.toFixed(1)} >= ${String(LOAD_SKIP)}: collect-only (no submit, no cancel)\n`);
  const down = await downLine(d);
  if (down) {
    d.out(`pc-gate: ${down}; tick does nothing (no cancel, no submit)\n`);
    return 0;
  }
  const held = acquireTickLease(join(d.dir, 'locks'), LOCK, { ttlHard: TICK_LEASE_TTL_MS, heartbeatMs: TICK_LEASE_TTL_MS / 3, log: (l) => d.out(`pc-gate: ${l}\n`) });
  if (!held) {
    d.out('pc-gate: another tick holds the lock, skipping\n');
    return 0;
  }
  try {
    let s = readStored(d.dir);
    const bad = unreadableLine(s);
    if (bad) {
      // A corrupt state file may hold a red or a freeze: never read it as "never run" and overwrite it with a fresh submit (the red would vanish).
      d.out(`${bad}\n`);
      d.out(`pc-gate: UNREADABLE state ${statusFile(d.dir)}: treated as not green, tick does nothing and leaves the file as is\n`);
      return 0;
    }
    const mainSha = d.mainSha();
    const nightly = readNightly(d.dir);
    for (let step = 0; step < 2; step++) {
      const dec: Decision = decide({ now: d.now(), localOffsetMin: d.localOffsetMin?.() ?? 0, mainSha, status: s, nightly, nightlyStartedAt: nightly === 'pending' ? readNightlyStart(d.dir) : null, optIn: true });
      const force = o.force === true && dec.action !== 'collect' && dec.action !== 'cancel-stale';
      if (dec.action === 'skip' && !force) {
        d.out(`pc-gate: skip (${dec.reason})\n`);
        break;
      }
      if (collectOnly && dec.action !== 'collect' && dec.action !== 'cancel-stale') {
        d.out(`pc-gate: ${dec.action} not run under load; ${loadSkipLine(load ?? 0)}\n`);
        break;
      }
      if (dec.action === 'collect') {
        s = await collect(d, s);
        writeStored(d.dir, s);
        if (s.state === 'pending') {
          const note = behindMainNote(s, mainSha, d.now());
          if (note) d.out(note);
          break;
        }
      } else if (dec.action === 'cancel-stale') {
        if (s.rawId) {
          // Never cancel a job that is executing or already finished: collect a finished one, leave a running one alone until RUNNING_CANCEL_MS after it started.
          let rc: number | undefined;
          let isQueued = false; // set from the server state below
          let srv: 'queued' | 'running' | 'final' | 'missing' | undefined;
          try {
            rc = await d.queue.poll(s.rawId);
            if (rc === undefined && d.queue.state) srv = await d.queue.state(s.rawId);
            else if (rc === undefined) srv = (await d.queue.queued?.(s.rawId)) === true ? 'queued' : 'running';
          } catch (e) {
            d.out(`pc-gate: superseded check failed, job stays pending (${errText(e)})\n`);
            break;
          }
          if (rc !== undefined) {
            s = await collect(d, s);
            writeStored(d.dir, s);
            o = { force: false };
            continue;
          }
          // Trust the server state: only `queued` is cancelled at once; `running` counts its cap from its first sighting; a job the server no longer lists is not cancelled, just recorded not-run.
          let runMs = d.now().getTime() - (s.pendingSince ?? 0);
          if (srv === 'queued') isQueued = true;
          else if (srv === 'running') {
            const since = s.runningSince ?? d.now().getTime();
            s = { ...s, runningSince: since };
            writeStored(d.dir, s);
            runMs = d.now().getTime() - since;
          }
          if (srv === 'final') {
            s = await collect(d, s);
            writeStored(d.dir, s);
            o = { force: false };
            continue;
          }
          if (srv === 'missing') {
            s = { ...expireStale(s, d.now(), { rollover: dec.slotRollover === true }), failure: s.failure, rawId: null, jobId: null, runningSince: null, updatedAt: d.now().toISOString() };
            recordRun(d, s, noJobId(s), dec.reason);
            recordNotRunEvidence(d, s, noJobId(s));
            d.out(`pc-gate: ${dec.reason}: server no longer lists the job, recorded not-run\n`);
            writeStored(d.dir, s);
            o = { force: false };
            continue;
          }
          if (collectOnly) {
            d.out(`pc-gate: pending job not finished; cancel skipped under load (${loadSkipLine(load ?? 0)})\n`);
            break;
          }
          if (!mayCancelPending(isQueued, runMs)) {
            d.out(`pc-gate: pending job is already executing: left to finish (cancelled only past ${String(RUNNING_CANCEL_MS / 60_000)} min)\n`);
            break;
          }
        }
        if (collectOnly) {
          d.out(`pc-gate: ${dec.reason}: cancel skipped under load (${loadSkipLine(load ?? 0)})\n`);
          break;
        }
        let unreachable = false;
        try {
          if (s.rawId) await d.queue.cancel(s.rawId);
        } catch (e) {
          d.out(`pc-gate: cancel failed (${errText(e)})\n`);
          unreachable = isUnreachableError(errText(e));
        }
        if (unreachable) {
          s = { ...markUnreachable(s, d.now(), s.jobId ?? s.rawId), failure: s.failure, rawId: null, jobId: null, updatedAt: d.now().toISOString() };
          recordRun(d, s, noJobId(s), 'cancel failed, PC unreachable');
          d.out(`pc-gate: ${dec.reason}: cancel failed, PC unreachable, recorded unreachable (job may still exist)\n`);
          writeStored(d.dir, s);
          break; // the PC is down: do not submit another job this tick
        }
        s = { ...expireStale(s, d.now(), { rollover: dec.slotRollover === true }), failure: s.failure, rawId: null, jobId: null, runningSince: null, updatedAt: d.now().toISOString() };
        recordRun(d, s, noJobId(s), dec.reason);
        recordNotRunEvidence(d, s, noJobId(s));
        d.out(`pc-gate: ${dec.reason}: cancelled, recorded not-run\n`);
        writeStored(d.dir, s);
      } else {
        s = await submitJob(d, s, mainSha, dec.action === 'run' ? dec.priority : undefined);
        writeStored(d.dir, s);
        break;
      }
      o = { force: false };
    }
    emitNotices(d, s);
    return 0;
  } finally {
    releaseLease(held.lease);
  }
}

export async function status(d: Deps): Promise<number> {
  const st = readStored(d.dir);
  let head: string | undefined;
  try {
    head = d.mainSha();
  } catch {
    head = undefined;
  }
  const stale0 = freshSubmitHint(st, head) !== null || tickStale(d.now(), st, d.localOffsetMin?.() ?? 0) !== null;
  const down = await downLine(d);
  if (down) d.out(`pc-gate: PC down (same verdict as pc:probe): ${down}\n`);
  if (!down && (st.state === 'pending' || st.state === 'unreachable' || stale0)) {
    let probe: boolean | undefined;
    let why: string | null = null;
    try {
      probe = await withTimeout(d.queue.ready(), d.probeTimeoutMs ?? STATUS_PROBE_TIMEOUT_MS);
      if (probe === undefined) why = 'timed out';
    } catch { probe = false; why = 'failed'; }
    d.out(`${probeLine(st, stale0, probe) ?? ''}\n`);
    if (why !== null) {
      // status-fallback: the pending job could not be read; show the last cached state with its age instead.
      const at = Date.parse(st.updatedAt);
      const age = Number.isNaN(at) ? 'unknown age' : `${String(Math.round((d.now().getTime() - at) / 60_000))} min old`;
      d.out(`pc-gate: status fallback: PC probe ${why}; last cached state (${age}): ${describe(st, head)}\n`);
      logFb(d, { id: 'status-fallback', trigger: `probe ${why}`, outcome: `printed cached state (${age})` });
    }
  }
  const unr = unreachableLine(st, d.localOffsetMin?.() ?? 0);
  if (unr) d.out(`${unr}\n`);
  const bad = unreadableLine(st);
  if (bad) d.out(`${bad}\n`);
  d.out(`${describe(st, head)}\n`);
  if (st.sentPriority) d.out(`pc-gate: last submit priority ${st.sentPriority}, queue place ${st.queuePlace ?? 'unknown'}\n`);
  for (const l of detailLines(st)) d.out(`${l}\n`);
  const ok = passesOnMain(st, head, d.isAncestor);
  if (ok) d.out(`pc-gate: already passes on main ${ok.slice(0, 7)} (a later green run contains the failed sha ${(st.sha ?? '').slice(0, 7)}); the red above is not live\n`);
  // PC down: "start fresh" and "no tick" hints would send the reader to a submit that cannot run; the down line above is the answer.
  const fresh = down ? null : freshSubmitHint(st, head);
  if (fresh) d.out(`${fresh}\n`);
  const stale = down ? null : tickStale(d.now(), st, d.localOffsetMin?.() ?? 0);
  if (stale) d.out(`${stale}\n`);
  return 0;
}

export async function main(argv: readonly string[], d: Deps): Promise<number> {
  const args = argv.filter((a) => a !== '--');
  const cmd = args[0];
  if (cmd === 'status') return await status(d);
  if (cmd === 'tick' || cmd === 'submit') {
    // The lease holder dies with the process, so the next tick reclaims a dead-pid lease at once.
    const ms = tickMaxMs(d.env);
    const timer = setTimeout(() => {
      try { d.out(`pc-gate: WATCHDOG exit after ${ms} ms\n`); emitStalledAlarms(d, ms); } finally { (d.exit ?? process.exit)(WATCHDOG_EXIT_CODE); }
    }, ms);
    timer.unref();
    try {
      return cmd === 'tick' ? await tick(d) : await tick(d, { force: args.includes('--force') });
    } finally {
      clearTimeout(timer);
    }
  }
  d.out('usage: pc-gate.ts <tick|status|submit [--force]>\n');
  return 2;
}


/** `repoOverride` is a test seam (a fixture repo); production passes nothing. */
export function realDeps(repoOverride?: string): Deps {
  const repo = repoOverride ?? resolve(import.meta.dirname, '../..');
  const common = git(repo, ['rev-parse', '--path-format=absolute', '--git-common-dir']);
  const dir = join(common, 'tte-gate');
  const log = join(dir, 'pc-gate.log');
  mkdirSync(dir, { recursive: true });
  return {
    env: process.env,
    repo,
    dir,
    now: () => new Date(),
    exit: (c) => process.exit(c),
    localOffsetMin: () => osOffsetMin(osLocalMinutes(), new Date()),
    mainSha: () => git(repo, ['rev-parse', 'main']),
    gateFacts: () => {
      const log = readMainLogChecked(repo);
      return log.ok ? { mainLog: log.log, verdicts: ledgerVerdicts(readLedger(join(dir, LEDGER_FILE))) } : { error: log.error };
    },
    treeOf: (sha) => git(repo, ['rev-parse', `${sha}^{tree}`]),
    isAncestor: (a, b) => spawnSync('git', ['merge-base', '--is-ancestor', a, b], { cwd: repo }).status === 0,
    prepare: realPrepare(repo, { reserved: true }),
    queue: realQueue(process.env, repo),
    optIn: () => existsSync(join(repo, '.claude', 'pc-gate.on')),
    load1: () => loadavg()[0] ?? 0,
    pcDown: async () => {
      const dd = realDownDeps(repo);
      return dd ? (await checkPcDown(dd))?.line : undefined;
    },
    newId: () => newId('unit'),
    fallback: (e) => { logFallback(process.env, e); },
    rerun: (sha) => realRerun(repo, sha),
    out: (s) => {
      const t = redact(s).replace(/^pc-gate:/gm, `${new Date().toISOString()} pc-gate:`);
      process.stdout.write(t);
      appendFileSync(log, t);
    },
  };
}

if (process.argv[1]?.endsWith('pc-gate.ts')) {
  main(process.argv.slice(2), realDeps()).then((c) => process.exit(c), (e: unknown) => {
    process.stderr.write(`pc-gate: ${errText(e)}\n`);
    process.exit(0);
  });
}
