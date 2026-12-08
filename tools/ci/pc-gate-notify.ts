/** Formatter + dedupe for the PC gate notification queue (one line per state change; the coordinator watches the file with a Monitor). Pure except `emitUnreadableStatus`. */
import { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { hourStartMs, inNightlyWindow, type FailureInfo, type PcGateStatus } from './pc-gate-logic';
import { classify, type E2eResult } from './e2e-result';
import { classLabel, type RedClass } from './pc-gate-fallbacks';

export type NotifyInput = {
  now: Date;
  status: PcGateStatus & { failure?: FailureInfo | null; jobId?: string | null; redClass?: RedClass | null; e2e?: Pick<E2eResult, 'code' | 'failing'> | null };
  /** Key of the last line written (from the stored status); null when none yet. */
  lastKey: string | null;
  /** Path of the failing job's output log; shown as `log=`. */
  logPath: string | null;
};
export type Notice = { key: string; line: string };

/** A heartbeat line at most this often in every state (the line names the state), so a dead monitor shows as a missing heartbeat. Not part of the dedupe-per-state rule. */
export const HEARTBEAT_MIN = 4 * 60;
export const NOTIFY_FILE_ENV = 'TTE_GATE_NOTIFY_FILE';

/** Notification file: the env override, else `$HOME/claudetmp/pc-gate-notify.log`, else null (no HOME: no file written). */
export function notifyFile(env: Readonly<Record<string, string | undefined>>): string | null {
  if (env[NOTIFY_FILE_ENV]) return env[NOTIFY_FILE_ENV] ?? null;
  return env['HOME'] ? `${env['HOME']}/claudetmp/pc-gate-notify.log` : null;
}

/** Heartbeat line (any state, including red) when the last heartbeat is older than HEARTBEAT_MIN; null otherwise. */
export function heartbeat(now: Date, status: Pick<PcGateStatus, 'state' | 'sha'>, lastAt: number | null): string | null {
  if (lastAt !== null && now.getTime() - lastAt < HEARTBEAT_MIN * 60_000) return null;
  return `${now.toISOString()} pc-gate HEARTBEAT sha=${(status.sha ?? '-').slice(0, 7)} state=${status.state ?? 'never-run'}`;
}

/** First failing file:line or test/lint line of a red, never a bare "red". Falls back to the failing files or the log-tail hint. */
export function firstFailure(s: NotifyInput['status']): string {
  const d = s.failure?.detail.find((l) => l.trim() !== '');
  if (d) return d.trim().replace(/\s+/g, ' ').slice(0, 200);
  if (s.failed.length > 0) return s.failed.slice(0, 3).join(',');
  const t = s.failure?.tail.at(-1);
  return t ? `tail: ${t.trim().slice(0, 160)}` : 'no failure detail captured (see log)';
}

const LOC = /(?:[\w@.-]+\/)*[\w.-]+\.(?:tsx?|m?js|json|css):\d+/g;

/** `file:line (+N)` from the e2e failing list, else from the failure detail lines; null when no file:line is present. */
export function failingLocations(s: NotifyInput['status']): string | null {
  const locs = [...new Set([...(s.e2e?.failing ?? []), ...((s.failure?.detail ?? []) as unknown[]).flatMap((l) => (typeof l === 'string' ? l.match(LOC) ?? [] : []))])];
  const first = locs[0];
  return first === undefined ? null : `${first}${locs.length > 1 ? ` (+${String(locs.length - 1)})` : ''}`;
}

/** `run=<job id>` (job id, else the raw id) or ''; plus `e2e=<code> <name> <verdict> next: ...` when an e2e result is present. */
function runAndE2e(s: NotifyInput['status']): string {
  const id = s.jobId ?? s.failure?.rawId ?? null;
  const parts = id ? [`run=${id}`] : [];
  if (s.e2e) {
    const x = classify(s.e2e.code);
    parts.push(`e2e=${String(s.e2e.code)} ${x.name} ${x.verdict} next: ${x.coordNext}`);
  }
  return parts.length ? ` ${parts.join(' ')}` : '';
}

/** The queue line for a state change, or null when nothing changed since `lastKey` (dedupe on state + sha + stage) or nothing to say yet. */
export function notice(i: NotifyInput): Notice | null {
  const s = i.status;
  const sha = (s.sha ?? '?').slice(0, 7);
  const at = i.now.toISOString();
  const log = i.logPath ?? 'none';
  let key: string;
  let line: string;
  if (s.state === 'red') {
    const stage = s.failure?.stage ?? s.failed[0] ?? '?';
    key = `red:${s.failure?.sha ?? s.sha ?? '?'}:${stage}`;
    line = `${at} pc-gate RED sha=${(s.failure?.sha ?? s.sha ?? '?').slice(0, 7)} stage=${stage} ${failingLocations(s) ?? firstFailure(s)}${runAndE2e(s)}${s.redClass ? ` ${classLabel(s.redClass)}` : ''} log=${log}`;
  } else if (s.state === 'not-run' || s.state === 'unreachable') {
    key = `${s.state}:${s.sha ?? '?'}`;
    line = `${at} pc-gate RED sha=${sha} stage=not-run ${s.state === 'unreachable' ? 'PC unreachable, job fate unknown' : `not run (exit 93/94/97: PC busy, down, low disk, or stale/lost job), streak ${String(s.notRunStreak)}`} log=${log}`;
  } else if (s.state === 'pass') {
    if (i.lastKey === null || i.lastKey.startsWith('green:')) return null;
    key = `green:${s.sha ?? '?'}`;
    line = `${at} pc-gate GREEN sha=${sha}`;
  } else {
    return null;
  }
  return key === i.lastKey ? null : { key, line: line.replace(/[\r\n]+/g, ' ') };
}

/** Consecutive missed daytime slots at which the RED alarm line is written (owner 2026-12-01: missing 2 hours is VERY bad). */
export const MISSED_ALARM_SLOTS = 2;
/** RED alarm line for `missed` consecutive missed hourly slots (>= MISSED_ALARM_SLOTS), else null. */
export function missedLine(now: Date, missed: number, mainSha: string | null, lastSubmitAt: number | null): string | null {
  if (missed < MISSED_ALARM_SLOTS) return null;
  const last = lastSubmitAt === null ? 'never' : new Date(lastSubmitAt).toISOString();
  return `${now.toISOString()} pc-gate RED stage=missed pc-gate MISSED ${String(missed)} slots (hourly gate:commit not submitted), main=${(mainSha ?? '?').slice(0, 7)} last submit ${last}`;
}

/** Early alarms (owner 2026-12-01: the gate went silent for hours): thresholds of the `stage=stalled` line. */
export const STALLED_STREAK = 2;
export const STALLED_PENDING_MIN = 50;
export const STALLED_SLOT_MINUTE = 45;
/** An open red (redSince set) older than this many minutes writes a `stalled` line: a red that stays verified red is not "healthy" (owner 2026-12-01). */
export const STALLED_RED_MIN = 60;
export type StalledInput = {
  now: Date; localOffsetMin: number; mainSha: string | null;
  status: Pick<PcGateStatus, 'state' | 'sha' | 'notRunStreak' | 'pendingSince' | 'lastSubmitAt'> & Partial<Pick<PcGateStatus, 'redSince' | 'firstRedSha' | 'lastGreenSha' | 'failed'>>;
};
/** Conditions that make the gate stalled right now, each with a key unique per (slot, condition) so a slot writes each line once. Empty in the nightly window. */
export function stalledAlarms(i: StalledInput): { key: string; reason: string }[] {
  if (inNightlyWindow(i.now, i.localOffsetMin)) return [];
  const slot = hourStartMs(i.now, i.localOffsetMin);
  const s = i.status;
  const out: { key: string; reason: string }[] = [];
  if (s.notRunStreak >= STALLED_STREAK) out.push({ key: `${String(slot)}:streak`, reason: `${String(s.notRunStreak)} gate runs in a row did not run (notRunStreak)` });
  if (s.state === 'pending' && s.pendingSince != null) {
    const min = Math.floor((i.now.getTime() - s.pendingSince) / 60_000);
    if (min >= STALLED_PENDING_MIN) out.push({ key: `${String(slot)}:pending`, reason: `gate job pending ${String(min)} min (limit ${String(STALLED_PENDING_MIN)})` });
  }
  if (s.redSince != null && s.firstRedSha) {
    const min = Math.floor((i.now.getTime() - s.redSince) / 60_000);
    if (min >= STALLED_RED_MIN) {
      out.push({ key: `${String(slot)}:red-streak`, reason: `red for ${String(min)} min since ${s.firstRedSha.slice(0, 7)} (failed: ${(s.failed ?? []).join(',') || '?'}), last green ${(s.lastGreenSha ?? 'none').slice(0, 7)}, no fix landed` });
    }
  }
  const minute = Math.floor((i.now.getTime() - slot) / 60_000);
  const tested = s.state === 'pass' && s.sha !== null && s.sha === i.mainSha;
  if (minute >= STALLED_SLOT_MINUTE && !tested && (s.lastSubmitAt ?? 0) < slot) out.push({ key: `${String(slot)}:nosubmit`, reason: `no gate submitted this slot by :${String(minute)}` });
  return out;
}
/** No fresh verdict on a newer main for this many hours (job running or never collected while lastGreenSha lags main) writes a `RED stage=stale-verdict` line (owner 2026-12-02: 9 red files sat undetected for hours). */
export const STALE_VERDICT_HOURS = 3;
/**
 * Episode key (`main:lastGreen`) when the gate has had no verdict on main for STALE_VERDICT_HOURS, else null. The clock starts at the pending job's
 * submit (else the last submit); a pass or red on main's own sha is a verdict and ends the episode. Empty in the nightly window (no hourly gate runs then).
 */
export function staleVerdict(i: StalledInput): { key: string; reason: string } | null {
  const s = i.status;
  if (inNightlyWindow(i.now, i.localOffsetMin) || !i.mainSha) return null;
  if (s.lastGreenSha === i.mainSha || ((s.state === 'pass' || s.state === 'red') && s.sha === i.mainSha)) return null;
  const since = s.pendingSince ?? s.lastSubmitAt ?? null;
  if (since === null) return null;
  const min = Math.floor((i.now.getTime() - since) / 60_000);
  if (min < STALE_VERDICT_HOURS * 60) return null;
  const last = (s.lastGreenSha ?? 'none').slice(0, 7);
  return { key: `${i.mainSha}:${s.lastGreenSha ?? 'none'}`, reason: `no verdict on main ${i.mainSha.slice(0, 7)} for ${String(Math.floor(min / 60))} h (state ${s.state ?? 'never-run'}, last green ${last}); WATCHDOG stale` };
}
/** `RED stage=stalled <reason>` line. */
export const stalledLine = (now: Date, mainSha: string | null, reason: string): string => `${now.toISOString()} pc-gate RED sha=${(mainSha ?? '?').slice(0, 7)} stage=stalled ${reason}`;
/** `RED stage=watchdog` line for a tick that exited by the watchdog. */
export const watchdogLine = (now: Date, ms: number): string => `${now.toISOString()} pc-gate RED stage=watchdog tick exited by the watchdog after ${String(ms)} ms (hung PC or queue call)`;

export type SloFindingLite ={ stage: string; missed: number; level: string; cause?: string; acked?: boolean };
/**
 * `pc-gate SLO BREACH <stage> missed=N` lines for unacked breach or escalate findings of slo-status.json, deduped on `stage:count`
 * against the keys already written. Returns the lines and the full current key list (stored so a fixed or acked breach can fire again).
 */
export function sloBreachLines(now: Date, findings: readonly SloFindingLite[], seen: readonly string[]): { lines: string[]; keys: string[] } {
  const live = findings.filter((f) => (f.level === 'breach' || f.level === 'escalate') && f.acked !== true);
  const keys = live.map((f) => `${f.stage}:${String(f.missed)}`);
  const lines = live.filter((_, i) => !seen.includes(keys[i] ?? '')).map((f) => `${now.toISOString()} pc-gate SLO BREACH ${f.stage} missed=${String(f.missed)}${f.cause ? ` ${f.cause}` : ''}`.replace(/[\r\n]+/g, ' '));
  return { lines, keys };
}

/** `RED stage=unreadable` line: the gate status file is missing or does not parse, so no state line can be written from it. */
export const unreadableLine = (now: Date, file: string, error: string): string => `${now.toISOString()} pc-gate RED unreadable status ${file}: ${error}`.replace(/[\r\n]+/g, ' ');

/** Why `text` (the status file content, null when the read failed with `readError`) is not a usable status object; null when it is fine. */
export function statusProblem(text: string | null, readError: string | null): string | null {
  if (text === null) return readError ?? 'unreadable';
  try {
    const j: unknown = JSON.parse(text);
    if (j === null || typeof j !== 'object' || Array.isArray(j)) return 'not a JSON object';
    return typeof (j as { state?: unknown }).state === 'string' ? null : 'missing state';
  } catch (e) { return e instanceof Error ? e.message : String(e); }
}

/**
 * Write one `RED unreadable status <file>: <error>` line to `notifyPath` per state change: the last written problem is kept in
 * `<notifyPath>.unreadable` and removed once the status reads fine again, so a tick on a still-broken file stays silent. Never throws.
 */
export function emitUnreadableStatus(statusPath: string, notifyPath: string, now: Date): string | null {
  try {
    let text: string | null = null;
    let readError: string | null = null;
    // A file that does not exist yet is the normal never-run state (the heartbeat says so), not a corrupt one.
    if (!existsSync(statusPath)) return null;
    try { text = readFileSync(statusPath, 'utf8'); } catch (e) { readError = e instanceof Error ? e.message : String(e); }
    const problem = statusProblem(text, readError);
    const marker = `${notifyPath}.unreadable`;
    if (problem === null) { rmSync(marker, { force: true }); return null; }
    if (existsSync(marker) && readFileSync(marker, 'utf8') === problem) return null;
    const line = unreadableLine(now, statusPath, problem);
    try {
      mkdirSync(dirname(notifyPath), { recursive: true });
      appendFileSync(notifyPath, `${line}\n`);
      writeFileSync(marker, problem);
    } catch (e) {
      // The alert must not vanish with the failed write: say so on stderr, with the error code.
      const code = (e as { code?: unknown } | null)?.code;
      process.stderr.write(`${line} (notify write failed: ${typeof code === 'string' ? code : e instanceof Error ? e.message : String(e)})\n`);
      return null;
    }
    return line;
  } catch { return null; }
}
