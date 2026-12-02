/** Pure decision logic for the PC gate (plan S10; tick every 300 s via launchd, gate:commit at most once per clock hour). No IO, no clock reads: `now` is passed in (local time). */
import { classify } from './risk-paths';
import { SKIPPED_EXIT, SKIP_BUILD_FAILED } from './gate-pure';
import { clockStepLines } from './clock-step';

export const STALE_PENDING_MS = 60 * 60_000;
/** A running job is never cancelled before it has run this long (ms since its start, first seen running; since submit when the server cannot say); only a job the server still shows `queued` is cancelled once stale. */
export const RUNNING_CANCEL_MS = 45 * 60_000;
/** Whether a stale or superseded pending job may be cancelled: a queued one always, a running one only past RUNNING_CANCEL_MS. */
export const mayCancelPending = (queued: boolean, ageMs: number): boolean => queued || ageMs > RUNNING_CANCEL_MS;
/** A pending job whose sha is no longer main is superseded (cancelled, fresh run on main) once this old. */
export const SUPERSEDE_PENDING_MS = 30 * 60_000;
/**
 * Clock-hour cadence (owner 2026-12-01): a new gate:commit may be submitted only when the last submission is before the start of the
 * current LOCAL clock hour AND at least this long ago. At most one per hour; a missed hour is caught up by one run, never two.
 * A red, not-run or unreachable state bypasses it.
 */
export const GATE_MIN_GAP_MS = 30 * 60_000;
export const RED_FREEZE_REASON = 'red on main';
/** Ticks run every 300 s via launchd; no tick for 60 min outside the night window counts as stale. */
export const TICK_STALE_MS = 2 * 30 * 60_000;
export const NOT_RUN_REPORT_STREAK = 3;
export const HISTORY_CAP = 200;
/** PC e2e lane is reserved for the nightly from 22:30 (inclusive) until 07:00 (exclusive), local time. */
export const WINDOW_START_MIN = 22 * 60 + 30;
export const WINDOW_END_MIN = 7 * 60;

export type GateState = 'pending' | 'pass' | 'red' | 'not-run' | 'unreachable';
export type PcGateStatus = {
  sha: string | null; // last submitted / tested sha
  state: GateState | null;
  pendingSince: number | null; // epoch ms the pending job was submitted
  /** Epoch ms a tick first saw the pending job `running` on the server; the running cap counts from here, not from the submit. */
  runningSince?: number | null;
  failed: string[]; // failing files (or steps) of the last red
  lastGreenSha: string | null;
  firstRedSha: string | null;
  redSince: number | null; // epoch ms of the first red in the current red streak
  notRunStreak: number;
  /** Epoch ms the PC first failed a cancel as unreachable (state 'unreachable'); the job may still exist on the PC. */
  unreachableSince?: number | null;
  /** Id of the job whose cancel failed; its fate is unknown. */
  unreachableJob?: string | null;
  /** Epoch ms of the last submission (set by `submitted`); drives GATE_MIN_GAP_MS. */
  lastSubmitAt?: number | null;
  /** Job id of a submit in flight or failed after the queue may have accepted it; the next submit adopts `raw-<id>` instead of stacking a second job. */
  attemptId?: string | null;
  attemptSha?: string | null;
  freeze: { on: boolean; reason: string };
};
export type NightlyState = 'pending' | 'idle';
/** By day a nightly run pending longer than this (slo.json maxRunH) no longer makes the gate skip: a daytime nightly retry blocks at most one slot (owner 2026-12-01). */
export const NIGHTLY_MAX_RUN_MS = 3 * 3_600_000;
/** An overnight nightly still pending after 07:00 blocks the hourly gate for at most this long after 07:00 (owner 2026-12-01: the hourly gate comes first by day). */
export const NIGHTLY_DAY_GRACE_MS = 60 * 60_000;

/** True when a pending nightly still blocks the (daytime) hourly gate: only an overnight one (started before today's 07:00 local), and only until 07:00 + NIGHTLY_DAY_GRACE_MS; one started after 07:00 never blocks. Unknown start blocks (cannot tell). */
export function nightlyBlocksDay(now: Date, startedAt: number | null | undefined, localOffsetMin = 0): boolean {
  if (startedAt == null) return true;
  const l = shiftLocal(now, localOffsetMin);
  const dayEnd = new Date(l.getFullYear(), l.getMonth(), l.getDate(), WINDOW_END_MIN / 60).getTime() - localOffsetMin * 60_000;
  if (startedAt >= dayEnd) return false;
  return now.getTime() < dayEnd + NIGHTLY_DAY_GRACE_MS;
}
export type Decision =
  /** `priority: 'high'` marks a re-gate after main moved past an open red (idea pc-gate-regate-after-fix). */
  | { action: 'run'; reason: string; risk?: 'risky' | 'safe'; priority?: 'high' }
  | { action: 'collect'; reason: string }
  /** `superseded`: the sha is no longer main; the IO shell polls first and cancels only a job still queued (or past the 60 min limit). */
  | { action: 'cancel-stale'; reason: string; superseded?: boolean; slotRollover?: boolean }
  | { action: 'skip'; reason: string };

export const EMPTY_STATUS: PcGateStatus = {
  sha: null, state: null, pendingSince: null, failed: [], lastGreenSha: null,
  firstRedSha: null, redSince: null, notRunStreak: 0, freeze: { on: false, reason: '' },
};

/**
 * Node's bundled ICU can put local time 1 h behind the OS (Vancouver, 2026-12-01). `localOffsetMin` is the OS-minus-Node
 * shift, injected by the caller (see `osOffsetMin`); this module stays pure. Returns a Date whose Node-local fields read OS local time.
 */
export const shiftLocal = (t: Date, localOffsetMin: number): Date => (localOffsetMin === 0 ? t : new Date(t.getTime() + localOffsetMin * 60_000));

/** OS local minutes since midnight minus Node's own for `now`, folded into [-720, 720). */
export function osOffsetMin(osMinutes: number, now: Date): number {
  const d = (osMinutes - (now.getHours() * 60 + now.getMinutes()) + 2880) % 1440;
  return d >= 720 ? d - 1440 : d;
}

/** True inside the nightly window 22:30-07:00 (22:29 is out, 22:30 in, 06:59 in, 07:00 out). */
export function inNightlyWindow(now: Date, localOffsetMin = 0): boolean {
  const l = shiftLocal(now, localOffsetMin);
  const m = l.getHours() * 60 + l.getMinutes();
  return m >= WINDOW_START_MIN || m < WINDOW_END_MIN;
}

/** Epoch ms of the start of the current local clock hour. */
export function hourStartMs(now: Date, localOffsetMin = 0): number {
  const l = shiftLocal(now, localOffsetMin);
  return new Date(l.getFullYear(), l.getMonth(), l.getDate(), l.getHours()).getTime() - localOffsetMin * 60_000;
}

/** STALE alarm line, or null. `updatedAt` is the ISO stamp of the last status write. No alarm inside the nightly window. */
export function tickStale(now: Date, status: PcGateStatus & { updatedAt?: string }, localOffsetMin = 0): string | null {
  if (inNightlyWindow(now, localOffsetMin)) return null;
  const nowMs = now.getTime();
  if (status.state === 'pending' && status.pendingSince !== null && nowMs - status.pendingSince > STALE_PENDING_MS) {
    return `STALE: job pending for ${String(Math.round((nowMs - status.pendingSince) / 60_000))} min`;
  }
  const last = status.updatedAt ? Date.parse(status.updatedAt) : NaN;
  if (Number.isNaN(last) || nowMs - last <= TICK_STALE_MS) return null;
  return `STALE: no tick for ${String(Math.round((nowMs - last) / 60_000))} min`;
}

/** Tick note for a pending job whose sha is not main: says why it is not resubmitted yet (null when it is on main or not pending). */
export function behindMainNote(status: PcGateStatus, mainSha: string, now: Date): string | null {
  if (status.state !== 'pending' || status.sha === null || status.sha === mainSha) return null;
  const age = status.pendingSince === null ? 0 : now.getTime() - status.pendingSince;
  const left = Math.max(0, Math.ceil((SUPERSEDE_PENDING_MS - age) / 60_000));
  const when = left > 0 ? `a still-queued job is cancelled and resubmitted on main in ${String(left)} min` : 'a still-queued job is cancelled and resubmitted on main now';
  return `pc-gate: pending job is on ${status.sha.slice(0, 7)}, main is ${mainSha.slice(0, 7)}: ${when}; a job already executing is never cancelled (45 min run limit)\n`;
}

export type DecideInput = {
  now: Date;
  /** OS-minus-Node local shift in minutes (default 0), see `shiftLocal`. */
  localOffsetMin?: number;
  mainSha: string;
  status: PcGateStatus;
  nightly: NightlyState;
  /** Epoch ms the pending nightly run started (nightly-status.json startedAt); unknown means it still blocks. */
  nightlyStartedAt?: number | null;
  optIn: boolean;
  /** Optional: files changed between the last tested sha and mainSha, only to annotate the run reason. */
  changedPaths?: readonly string[];
};

/** An open red: a red streak is recorded (it persists through not-runs and unreachable). */
export const hasOpenRed = (s: PcGateStatus): boolean => s.redSince !== null && s.firstRedSha !== null;

/** Order matters: opt-in, window, nightly, pending (collect / stale), unchanged sha, then run. */
export function decide(i: DecideInput): Decision {
  if (!i.optIn) return { action: 'skip', reason: 'opt-out: .claude/pc-gate.on absent' };
  const nowMs = i.now.getTime();
  const { status } = i;
  // A pending job is always collected or expired, even inside the window, so it never lingers.
  if (status.state === 'pending') {
    const age = status.pendingSince === null ? Infinity : nowMs - status.pendingSince;
    if (age > STALE_PENDING_MS) return { action: 'cancel-stale', reason: `pending older than ${STALE_PENDING_MS / 60_000} min` };
    if (status.sha !== null && status.sha !== i.mainSha && age > SUPERSEDE_PENDING_MS) return { action: 'cancel-stale', superseded: true, reason: `superseded: pending sha is not main and older than ${SUPERSEDE_PENDING_MS / 60_000} min` };
    // Slot rollover (owner 2026-12-01: missing one hour is OK, the next must run): a job submitted in an earlier clock hour is still
    // pending when a new daytime slot starts. The IO shell cancels it only if still queued (never an executing one) and resubmits on main.
    if (status.pendingSince !== null && i.nightly !== 'pending' && !inNightlyWindow(i.now, i.localOffsetMin ?? 0) && status.pendingSince < hourStartMs(i.now, i.localOffsetMin ?? 0)) {
      return { action: 'cancel-stale', slotRollover: true, reason: 'next hourly slot started: a still-queued job is cancelled and resubmitted on main at top priority' };
    }
    return { action: 'collect', reason: 'job in flight: collect, do not submit another' };
  }
  if (inNightlyWindow(i.now, i.localOffsetMin ?? 0)) return { action: 'skip', reason: 'nightly window 22:30-07:00' };
  if (i.nightly === 'pending' && nightlyBlocksDay(i.now, i.nightlyStartedAt, i.localOffsetMin ?? 0) && !(i.nightlyStartedAt != null && nowMs - i.nightlyStartedAt > NIGHTLY_MAX_RUN_MS)) return { action: 'skip', reason: 'nightly run pending' };
  if (status.sha === i.mainSha && status.state !== 'not-run' && status.state !== 'unreachable') return { action: 'skip', reason: 'main sha already tested' };
  // Open red and main moved past the last tested sha: re-gate now at high priority, once per new main sha (the unchanged-sha skip above), ignoring the hourly gap.
  if (hasOpenRed(status) && status.sha !== i.mainSha) {
    const reRisk = i.changedPaths ? classify(i.changedPaths).risk : undefined;
    return { action: 'run', reason: 're-gate: main moved past an open red', priority: 'high', ...(reRisk ? { risk: reRisk } : {}) };
  }
  const gapBypass = status.state === 'red' || status.state === 'not-run' || status.state === 'unreachable';
  if (!gapBypass && status.lastSubmitAt != null) {
    const off = i.localOffsetMin ?? 0;
    const l = shiftLocal(i.now, off);
    const hourStart = new Date(l.getFullYear(), l.getMonth(), l.getDate(), l.getHours()).getTime() - off * 60_000;
    if (status.lastSubmitAt >= hourStart) return { action: 'skip', reason: 'a gate was already submitted this clock hour' };
    if (nowMs - status.lastSubmitAt < GATE_MIN_GAP_MS) return { action: 'skip', reason: `last gate ran under ${GATE_MIN_GAP_MS / 60_000} min ago` };
  }
  const risk = i.changedPaths ? classify(i.changedPaths).risk : undefined;
  return { action: 'run', reason: status.state === 'not-run' ? 'retry after not-run' : status.state === 'unreachable' ? 'retry after unreachable' : 'new main sha', ...(risk ? { risk } : {}) };
}

export type FinishInput = {
  now: Date;
  sha: string;
  /** Gate exit code. 93/94/97 (and any other non-0/1) are not-run, never a verdict. */
  rc: number;
  failed?: readonly string[];
};
export const NOT_RUN_RCS: readonly number[] = [93, 94, 97];

/** Any red verdict freezes at once (first red); a pass lifts it. */
function freezeFor(s: { state: GateState }): PcGateStatus['freeze'] {
  return s.state === 'red' ? { on: true, reason: RED_FREEZE_REASON } : { on: false, reason: '' };
}

/** Fold a finished job into the status. Red -> green sets lastGreenSha; not-run keeps the verdict and bumps the streak. */
export function finish(prev: PcGateStatus, f: FinishInput): PcGateStatus {
  const nowMs = f.now.getTime();
  const base = { ...prev, sha: f.sha, pendingSince: null, runningSince: null, unreachableSince: null, unreachableJob: null };
  if (f.rc !== 0 && f.rc !== 1) {
    // `submitted` leaves state 'pending': derive the verdict being kept from redSince / lastGreenSha, as expireStale does.
    const kept = prev.state === 'red' || (prev.state === 'pending' && prev.redSince !== null) ? 'red' : prev.state === 'pass' || (prev.state === 'pending' && prev.lastGreenSha) ? 'pass' : null;
    const next: PcGateStatus = { ...base, state: 'not-run', notRunStreak: prev.notRunStreak + 1, failed: prev.failed };
    // A red that persists through not-runs keeps its freeze.
    if (kept === 'red') next.freeze = freezeFor({ state: 'red' });
    else if (kept === 'pass') next.freeze = { on: false, reason: '' };
    else next.freeze = prev.freeze;
    return next;
  }
  if (f.rc === 0) {
    return { ...base, state: 'pass', failed: [], lastGreenSha: f.sha, firstRedSha: null, redSince: null, notRunStreak: 0, freeze: { on: false, reason: '' } };
  }
  const continuing = prev.redSince !== null && prev.firstRedSha !== null;
  const failed = [...(f.failed ?? [])];
  const redSince = continuing ? prev.redSince : nowMs;
  return {
    ...base, state: 'red', failed, notRunStreak: 0,
    firstRedSha: continuing ? prev.firstRedSha : f.sha, redSince,
    freeze: freezeFor({ state: 'red' }),
  };
}

/** Mark a new submission pending. */
export function submitted(prev: PcGateStatus, sha: string, now: Date): PcGateStatus {
  return { ...prev, sha, state: 'pending', pendingSince: now.getTime(), runningSince: null, lastSubmitAt: now.getTime() };
}

/** A stale pending job was cancelled: record not-run (no verdict). */
export function expireStale(prev: PcGateStatus, now: Date, opts: { rollover?: boolean } = {}): PcGateStatus {
  const next = finish({ ...prev, state: prev.redSince !== null ? 'red' : prev.lastGreenSha ? 'pass' : null }, { now, sha: prev.sha ?? '', rc: 94 });
  // A slot-rollover cancel is the gate's own scheduling, not a PC failure: it must not count toward the not-run streak.
  return opts.rollover ? { ...next, notRunStreak: prev.notRunStreak } : next;
}

/**
 * A stale pending job could not be cancelled because the PC is unreachable: its fate is unknown, so this is NOT a not-run.
 * The verdict, freeze and notRunStreak stay as they were; the pending marker is cleared so the next tick retries.
 */
export function markUnreachable(prev: PcGateStatus, now: Date, jobId: string | null): PcGateStatus {
  // No verdict arrived, so a red streak still freezes.
  const freeze = prev.redSince !== null ? freezeFor({ state: 'red' }) : prev.freeze;
  return { ...prev, freeze, state: 'unreachable', pendingSince: null, unreachableSince: prev.unreachableSince ?? now.getTime(), unreachableJob: jobId };
}

/** True when a cancel failure means the PC could not be reached (ssh failed, exit 94), so the job may still exist. */
export function isUnreachableError(msg: string): boolean {
  return /unreachable|ssh failed/i.test(msg);
}

/** `status` line for an unreachable record, or null. */
export function unreachableLine(s: PcGateStatus, localOffsetMin = 0): string | null {
  if (s.state !== 'unreachable' || s.unreachableSince == null) return null;
  const t = shiftLocal(new Date(s.unreachableSince), localOffsetMin);
  const hh = `${String(t.getHours()).padStart(2, '0')}:${String(t.getMinutes()).padStart(2, '0')}`;
  return `pc-gate: PC unreachable since ${hh}, last job ${s.unreachableJob ?? '?'} unknown`;
}

/** First line of `status` while pending, stale or unreachable: the last probe result; null otherwise. probe undefined = not probed. */
export function probeLine(s: PcGateStatus, stale: boolean, probe: boolean | undefined): string | null {
  if (s.state !== 'pending' && s.state !== 'unreachable' && !stale) return null;
  return `pc-gate: PC ${probe === undefined ? 'probe unavailable' : probe ? 'up' : 'down'}`;
}

/** True when the streak should appear in the 09:00 report. */
export function needsReportLine(s: PcGateStatus): boolean {
  return s.notRunStreak >= NOT_RUN_REPORT_STREAK;
}

export function appendHistory<T>(history: readonly T[], entry: T): T[] {
  return [...history, entry].slice(-HISTORY_CAP);
}

/** Max lines of failure detail and of raw log tail kept in the status (idea pc-gate-status-failure-detail). */
export const FAILURE_DETAIL_MAX = 10;
export const LOG_TAIL_LINES = 40;
const DETAIL_LINE_MAX = 200;
// eslint-disable-next-line no-control-regex -- matches the ESC byte of ANSI colour codes
const ANSI = /\u001b\[[0-9;]*m/g;
const DETAIL_PATTERNS: readonly RegExp[] = [
  /^\s*\/?[\w@./-]+\.\w+:\d+:\d+\s+(?:error|warning)\b/, // eslint (unix formatter)
  /^\s*\d+:\d+\s+error\s+/, // eslint (stylish, line under a file header)
  /\berror TS\d+:/, // tsc
  /^\s*(?:FAIL|×|✗)\s+\S/, // vitest
  /^\s*(?:AssertionError|Error):\s*\S/, // vitest/playwright assertion line
  /^\s*\d+\)\s+\[[\w-]+\]\s+›\s+\S/, // playwright failure heading
  /^(?:FAILED|FLAKY)\s+\S+:\d+\s/, // router end-of-run summary (e2e-report.ts renderFailureSummary): spec file:line and title
  /^RUN ENDED WITHOUT A REPORTER SUMMARY/, // the same summary when the run died before the reporter finished
];
const clean = (raw: string): string => raw.replace(ANSI, '').trimEnd();

/**
 * Pure: the first failing lines (lint file:line, tsc errors, vitest FAIL names, playwright failure headings) from a job
 * log, ANSI stripped, trimmed, redacted, de-duplicated, at most `max` lines. Empty when nothing matches.
 */
export function parseFailureDetail(log: string, redactFn: (s: string) => string, max = FAILURE_DETAIL_MAX): string[] {
  const out: string[] = [];
  let header = '';
  let afterError = false;
  for (const raw of log.split('\n')) {
    const line = clean(raw);
    // First error line under a summary entry's "  error:" label (renderFailureSummary), so the cause is stored, not only the spec.
    if (afterError && line.trim() && !/^\s*(?:none recorded)?$/.test(line)) {
      afterError = false;
      const t = redactFn(line.trim()).slice(0, DETAIL_LINE_MAX);
      if (!out.includes(t)) out.push(`error: ${t}`);
      if (out.length >= max) break;
      continue;
    }
    if (/^ {2}error:$/.test(line)) {
      afterError = true;
      continue;
    }
    if (/^\/?[\w@./-]+\.\w+$/.test(line)) { header = line; continue; }
    if (!DETAIL_PATTERNS.some((p) => p.test(line))) continue;
    const shown = /^\s*\d+:\d+\s+error/.test(line) && header ? `${header}:${line.trim()}` : line.trim();
    const t = redactFn(shown).slice(0, DETAIL_LINE_MAX);
    if (!out.includes(t)) out.push(t);
    if (out.length >= max) break;
  }
  return out;
}

/** The last `n` non-empty log lines, ANSI stripped and redacted. */
export function logTail(log: string, redactFn: (s: string) => string, n = LOG_TAIL_LINES): string[] {
  return log.split('\n').map(clean).filter((l) => l.trim() !== '').slice(-n).map((l) => redactFn(l).slice(0, DETAIL_LINE_MAX));
}

export const CAUSE_NO_VITEST_SUMMARY = 'log ended without a vitest summary';

/** A vitest run started (RUN header or test-file progress) but no `Test Files` summary line followed: the job died or was cut off mid-run. */
export function logCause(log: string): string | null {
  const text = log.replace(ANSI, '');
  const started = /^\s*RUN\s+v\d/m.test(text) || /^\s*(?:✓|×|❯)\s+\S+\.test\.ts/m.test(text);
  return started && !/^\s*Test Files\s/m.test(text) ? CAUSE_NO_VITEST_SUMMARY : null;
}

/** One stage of a gate run as recorded in gate-summary.json (per-stage timing, exit code, first error). */
export type StageInfo = { name: string; ok: boolean; exit: number; sec: number; firstError: string; failingFiles: string[] };
export type SummaryInfo = { complete: boolean; running: string[]; stages: StageInfo[]; freeRamMb: number; freeDiskGb: number };

/** Parse a fetched gate-summary.json; null when absent or unreadable. Older summaries (no `complete`) count as complete. */
export function parseSummary(text: string): SummaryInfo | null {
  try {
    const j = JSON.parse(text) as { complete?: unknown; running?: unknown; steps?: unknown; freeRamMb?: unknown; freeDiskGb?: unknown };
    if (!Array.isArray(j.steps)) return null;
    const num = (v: unknown, d: number): number => (typeof v === 'number' ? v : d);
    const stages = (j.steps as Record<string, unknown>[]).map((st) => ({
      name: String(st['name'] ?? '?'), ok: st['ok'] === true, exit: num(st['exit'], st['ok'] === true ? 0 : 1), sec: num(st['sec'], 0),
      firstError: typeof st['firstError'] === 'string' ? st['firstError'] : '',
      failingFiles: Array.isArray(st['failingFiles']) ? (st['failingFiles'] as unknown[]).map(String) : [],
    }));
    return { complete: j.complete !== false, running: Array.isArray(j.running) ? j.running.map(String) : [], stages, freeRamMb: num(j.freeRamMb, -1), freeDiskGb: num(j.freeDiskGb, -1) };
  } catch {
    return null;
  }
}

export const CAUSE_DIED_BEFORE_SUMMARY = 'died before summary';
export const NO_TEST_LINES = 'log has no test lines: the run likely died before vitest printed';
export const EMPTY_LOG_TAIL_LINES = 20;
const EXIT_HINT: Record<number, string> = { 124: 'timeout (hard limit)', 137: 'SIGKILL', 143: 'SIGTERM (cancelled or killed)', 93: 'killed for low memory', 95: 'PC busy', 97: 'PC disk low' };

export type FailureInfo = {
  detail: string[]; tail: string[]; cause: string | null; stage: string | null; exitCode: number; rawId: string | null;
  /** Per-stage timing lines ("lint ok 12.3 s"), from gate-summary.json; absent when none was fetched. */
  stages?: string[];
  /** Free RAM/disk and exit-code hint when the run died before a final summary. */
  died?: string | null;
  /** Sha the failing job tested (absent in statuses written before the label existed). */
  sha?: string | null;
  /** Last lines of the failing stage's own output (or NO_STAGE_OUTPUT); absent in older statuses. */
  stageTail?: string[];
  /** `log ended without summary after <last line>` + exit code and elapsed seconds, when no failing-test or summary line was found. */
  noSummary?: string;
  /** `clock stepped back|forward N s during <stage>` lines from the job log (a step explains a false red). */
  clock?: string[];
};

export const NEVER_STARTED_STAGE = 'none (never started)';

/**
 * Pure: when rc is 95 and the log holds the job guard's `PC busy: ...` line, a cause naming the guard, its load/RAM reading and
 * how long it waited (from the `job end rc=95 after Ns` line). Null for any other log.
 */
export function busyGuardCause(log: string, rc: number): string | null {
  if (rc !== 95) return null;
  const text = log.replace(ANSI, '');
  const m = /^PC busy: (load \d+, MemAvailable \d+ kB|lock wait timed out)/m.exec(text);
  if (!m) return null;
  const after = /job end rc=95 after (\d+)s/.exec(text);
  return `never started: PC busy (${m[1] ?? ''}), gave up${after ? ` after ${after[1] ?? ''} s` : ''}; no stage ran`;
}

export const STAGE_TAIL_LINES = 20;
export const NO_STAGE_OUTPUT = 'log has no stage output';

/**
 * Pure: the last `n` lines of one stage's output from a gate job log (gate.ts prints each line as `[stage] text`),
 * ANSI stripped, redacted, prefix removed. The fallback line when the log has none (cut before the stage ran).
 */
export function stageOutputTail(log: string, stage: string | null, redactFn: (s: string) => string = (s) => s, n = STAGE_TAIL_LINES): string[] {
  if (!stage) return [NO_STAGE_OUTPUT];
  const prefix = `[${stage}] `;
  const lines: string[] = [];
  for (const raw of log.split('\n')) {
    const l = clean(raw);
    if (l.startsWith(prefix)) lines.push(redactFn(l.slice(prefix.length)));
  }
  return lines.length > 0 ? lines.slice(-n) : [NO_STAGE_OUTPUT];
}

const stageLine = (s: StageInfo): string => (s.exit === SKIPPED_EXIT && !s.ok ? `${s.name} ${SKIP_BUILD_FAILED}` : `${s.name} ${s.ok ? 'ok' : `FAIL exit ${String(s.exit)}`} ${String(s.sec)} s`);

/** Everything the status stores about a red job: parsed detail, last 40 log lines, a named cause, the stage, exit code and raw job id. */
export function analyzeFailure(log: string, rc: number, stage: string | null, rawId: string | null, redactFn: (s: string) => string, summary: SummaryInfo | null = null): FailureInfo {
  const detail = parseFailureDetail(log, redactFn);
  const tail = logTail(log, redactFn);
  const info: FailureInfo = { detail, tail, cause: logCause(log), stage, exitCode: rc, rawId };
  info.stageTail = stageOutputTail(log, stage, redactFn);
  const clock = clockStepLines(log.replace(ANSI, ''));
  if (clock.length > 0) info.clock = clock;
  if (detail.length === 0 && !/^\s*Test Files\s/m.test(log.replace(ANSI, ''))) {
    const sec = summary ? (summary.stages.find((st) => st.name === stage)?.sec ?? summary.stages.reduce((a, st) => a + st.sec, 0)) : null;
    info.noSummary = `log ended without summary after ${tail[tail.length - 1] ?? '(empty log)'}; exit ${String(rc)}, elapsed ${sec === null ? '?' : String(sec)} s`;
  }
  if (summary) {
    info.stages = summary.stages.map(stageLine);
    for (const st of summary.stages) if (!st.ok && st.firstError) {
      const t = `${st.name}: ${redactFn(st.firstError)}`;
      if (!info.detail.includes(t) && info.detail.length < FAILURE_DETAIL_MAX) info.detail.push(t);
    }
    if (!summary.complete) {
      info.stage = summary.running[0] ?? info.stage;
      info.cause = `${CAUSE_DIED_BEFORE_SUMMARY} (running: ${summary.running.join('+') || '?'})`;
    }
  } else if (rc !== 0 && detail.length === 0 && !/^\s*Test Files\s/m.test(log)) {
    info.cause = info.cause ?? `${CAUSE_DIED_BEFORE_SUMMARY} (no gate-summary.json fetched)`;
  }
  const busy = busyGuardCause(log, rc);
  if (busy) {
    // The PC job's own guard (pc-job.ts) gave up before any stage ran: not a crash, so no "died" cause and no stage.
    info.cause = busy;
    info.stage = NEVER_STARTED_STAGE;
    info.noSummary = undefined;
    info.stageTail = undefined;
    info.died = null;
  }
  if (info.cause?.startsWith(CAUSE_DIED_BEFORE_SUMMARY)) {
    const bits = [EXIT_HINT[rc] ?? `exit ${String(rc)}`];
    if (summary && summary.freeRamMb >= 0) bits.push(`free RAM ${String(summary.freeRamMb)} MB`);
    if (summary && summary.freeDiskGb >= 0) bits.push(`free disk ${String(summary.freeDiskGb)} GB`);
    info.died = bits.join(', ');
  }
  return info;
}

/** Lines `pc:gate status`/coord:show print for a red: stage, exit code, cause, timing, parsed detail (or the log tail when none), then the log command. */
export function failureLines(info: FailureInfo | null): string[] {
  if (!info) return [];
  const head = `stage ${info.stage ?? '?'} exit ${String(info.exitCode)}${info.cause ? `: ${info.cause}` : ''}`;
  const out = [head];
  if (info.died) out.push(`  ${info.died}`);
  if (info.clock) out.push(...info.clock.map((l) => `  ${l}`));
  if (info.stages && info.stages.length > 0) {
    out.push(`  stages: ${info.stages.join('; ')}`);
    const bad = info.stages.filter((l) => l.split(' ')[1] !== 'ok').map((l) => l.split(' ')[0] ?? l);
    if (bad.length > 0) out.push(`  failed stages (${String(bad.length)}): ${bad.join(', ')}`);
  }
  out.push(...info.detail.map((l) => `  ${l}`));
  if (info.noSummary) out.push(`  ${info.noSummary}`);
  if (info.detail.length === 0) {
    out.push(`  ${NO_TEST_LINES}`);
    const t = info.tail.slice(-EMPTY_LOG_TAIL_LINES);
    out.push(...(t.length > 0 ? t.map((l) => `  | ${l}`) : ['  | (log is empty)']));
  }
  if (info.stageTail && info.stageTail.length > 0) out.push(`  ${info.stage ?? '?'} output:`, ...info.stageTail.map((l) => `  > ${l}`));
  if (info.rawId) out.push(`  full log: pnpm gpu:log ${info.rawId}`);
  return out;
}

/** Label above a failure list: which job and sha it came from, so an old run's reds are not read as the pending sha's. */
export function failureLabel(info: FailureInfo | null): string | null {
  if (!info) return null;
  return `failures from ${info.rawId ?? '?'} on ${info.sha ? info.sha.slice(0, 7) : '?'}`;
}

/** Separate line for a job still in flight: its raw id and sha; null when nothing is pending. */
export function pendingLine(s: { state: GateState | null; sha: string | null }, rawId: string | null): string | null {
  return s.state === 'pending' ? `pending job ${rawId ?? '?'} on ${s.sha ? s.sha.slice(0, 7) : '?'}` : null;
}
