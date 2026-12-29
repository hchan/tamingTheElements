/** Pure decision logic for the PC gate (plan S10; tick every 300 s via launchd, gate:commit at most once per clock hour). No IO, no clock reads: `now` is passed in (local time). */
import { TEARDOWN_HANG_EXIT } from './e2e-result';
import { classify } from './risk-paths';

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
const TICK_STALE_MS = 2 * 30 * 60_000;
const NOT_RUN_REPORT_STREAK = 3;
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
/** Local hour from which an open red may be re-gated inside the nightly window (nightly e2e idle only). */
const REGATE_IN_WINDOW_FROM_H = 1;
/** By day a nightly run pending longer than this (slo.json maxRunH) no longer makes the gate skip: a daytime nightly retry blocks at most one slot (owner 2026-12-01). */
const NIGHTLY_MAX_RUN_MS = 3 * 3_600_000;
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

/** Skip line for the nightly window with the resume time, e.g. `nightly window 22:30-07:00; resumes 07:00 MST in 22 min`. Outside the window it returns the plain reason. */
export function nightlyWindowSkipReason(now: Date, tzLabel = '', localOffsetMin = 0): string {
  const base = 'nightly window 22:30-07:00';
  if (!inNightlyWindow(now, localOffsetMin)) return base;
  const l = shiftLocal(now, localOffsetMin);
  const m = l.getHours() * 60 + l.getMinutes();
  const left = (WINDOW_END_MIN - m + 1440) % 1440;
  const hh = String(Math.floor(WINDOW_END_MIN / 60)).padStart(2, '0');
  const mm = String(WINDOW_END_MIN % 60).padStart(2, '0');
  return `${base}; resumes ${hh}:${mm}${tzLabel ? ` ${tzLabel}` : ''} in ${left} min`;
}

/** Epoch ms of the start of the current local clock hour. */
export function hourStartMs(now: Date, localOffsetMin = 0): number {
  const l = shiftLocal(now, localOffsetMin);
  return new Date(l.getFullYear(), l.getMonth(), l.getDate(), l.getHours()).getTime() - localOffsetMin * 60_000;
}

/**
 * STALE alarm line, or null. `updatedAt` is the ISO stamp of the last status write, `lastTickAt` of the last completed tick
 * (a tick need not write the status); the newer one counts. No alarm inside the nightly window.
 */
export function tickStale(now: Date, status: PcGateStatus & { updatedAt?: string; lastTickAt?: string }, localOffsetMin = 0): string | null {
  if (inNightlyWindow(now, localOffsetMin)) return null;
  const nowMs = now.getTime();
  if (status.state === 'pending' && status.pendingSince !== null && nowMs - status.pendingSince > STALE_PENDING_MS) {
    return `STALE: job pending for ${String(Math.round((nowMs - status.pendingSince) / 60_000))} min`;
  }
  const stamps = [status.updatedAt, status.lastTickAt].map((t) => (t ? Date.parse(t) : NaN)).filter((t) => !Number.isNaN(t));
  if (stamps.length === 0) return null;
  const last = Math.max(...stamps);
  if (nowMs - last <= TICK_STALE_MS) return null;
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
  /** True while a merge on main still has no tests/repo verdict (repo-unverified.ts): it skips the hourly limit, nothing else. */
  unverified?: boolean;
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
  if (inNightlyWindow(i.now, i.localOffsetMin ?? 0)) {
    // Owner option (a), idea pc-gate-freeze-holds-all-night: one high-priority re-gate of an open red may run late in the window,
    // only once the nightly e2e is no longer on the PC (idle) and the 23:00 start is well past, so it never delays the nightly.
    const l = shiftLocal(i.now, i.localOffsetMin ?? 0);
    const late = l.getHours() >= REGATE_IN_WINDOW_FROM_H && l.getHours() < 7;
    if (!(late && i.nightly === 'idle' && hasOpenRed(status) && status.sha !== i.mainSha)) return { action: 'skip', reason: 'nightly window 22:30-07:00' };
    const reRisk = i.changedPaths ? classify(i.changedPaths).risk : undefined;
    return { action: 'run', reason: 're-gate: main moved past an open red (inside the nightly window, nightly idle)', priority: 'high', ...(reRisk ? { risk: reRisk } : {}) };
  }
  if (i.nightly === 'pending' && nightlyBlocksDay(i.now, i.nightlyStartedAt, i.localOffsetMin ?? 0) && !(i.nightlyStartedAt != null && nowMs - i.nightlyStartedAt > NIGHTLY_MAX_RUN_MS)) return { action: 'skip', reason: 'nightly run pending' };
  if (status.sha === i.mainSha && status.state !== 'not-run' && status.state !== 'unreachable') return { action: 'skip', reason: 'main sha already tested' };
  // Open red and main moved past the last tested sha: re-gate now at high priority, once per new main sha (the unchanged-sha skip above), ignoring the hourly gap.
  if (hasOpenRed(status) && status.sha !== i.mainSha) {
    const reRisk = i.changedPaths ? classify(i.changedPaths).risk : undefined;
    return { action: 'run', reason: 're-gate: main moved past an open red', priority: 'high', ...(reRisk ? { risk: reRisk } : {}) };
  }
  const gapBypass = status.state === 'red' || status.state === 'not-run' || status.state === 'unreachable' || i.unverified === true;
  if (!gapBypass && status.lastSubmitAt != null) {
    const off = i.localOffsetMin ?? 0;
    const l = shiftLocal(i.now, off);
    const hourStart = new Date(l.getFullYear(), l.getMonth(), l.getDate(), l.getHours()).getTime() - off * 60_000;
    if (status.lastSubmitAt >= hourStart) return { action: 'skip', reason: 'a gate was already submitted this clock hour' };
    if (nowMs - status.lastSubmitAt < GATE_MIN_GAP_MS) return { action: 'skip', reason: `last gate ran under ${GATE_MIN_GAP_MS / 60_000} min ago` };
  }
  const risk = i.changedPaths ? classify(i.changedPaths).risk : undefined;
  return { action: 'run', reason: status.state === 'not-run' ? 'retry after not-run' : status.state === 'unreachable' ? 'retry after unreachable' : i.unverified ? 'unverified merge on main' : 'new main sha', ...(risk ? { risk } : {}) };
}

export type FinishInput = {
  now: Date;
  sha: string;
  /** Gate exit code. 93/94/97/125 (and any other non-0/1) are not-run, never a verdict. */
  rc: number;
  failed?: readonly string[];
};
export const NOT_RUN_RCS: readonly number[] = [93, 94, 97, TEARDOWN_HANG_EXIT];

/** The PC job guard gave up on the lane lock, load or RAM wait before any check ran (pc-job.ts `fail 95`). */
export const EXIT_PC_BUSY = 95;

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

export * from './pc-gate-failure';

/** Separate line for a job still in flight: its raw id and sha; null when nothing is pending. */
export function pendingLine(s: { state: GateState | null; sha: string | null }, rawId: string | null): string | null {
  return s.state === 'pending' ? `pending job ${rawId ?? '?'} on ${s.sha ? s.sha.slice(0, 7) : '?'}` : null;
}
