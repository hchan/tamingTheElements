/**
 * Pure SLO evaluator (plan gate-miss-process, T1). Reads no files and no clock: the CLI (slo-check.ts) feeds in facts.
 * One measured fact per stage: how many consecutive slots were missed. Thresholds come from tools/ci/slo.json (warn 1, breach 2, escalate 3).
 * Gate slots are OS-local clock hours (07:00-22:00 starts); `localOffsetMin` is the OS-minus-Node shift (`osOffsetMin`).
 */
import { hourStartMs, inNightlyWindow, shiftLocal } from './pc-gate-logic';
import { HOUR_MS } from './time-units';

export type Level = 'ok' | 'warn' | 'breach' | 'escalate';
const EXIT_OK = 0;
const EXIT_WARN = 30;
export const EXIT_BREACH = 31;
export const EXIT_ESCALATE = 32;
/** How many clock hours back gate slots are looked at. */
const LOOKBACK_H = 72;

export interface SloRow { stage: string; cadence: string; servedBy: string; owner: string; warn: number; breach: number; escalate: number; next: string }
export interface SloParams { maxRunH: number; stuckMin: number; mergeLockMin: number; slotFirstHour: number; slotLastHour: number; restDay: number; restHour: number; restWaitH: number; deployMissingMin: number; deployStuckMin: number }
export interface SloTable { params: SloParams; rows: SloRow[] }

export interface MainCommit { sha: string; ms: number }
export interface SloFacts {
  nowMs: number;
  localOffsetMin: number;
  /** Commits on main, any order. */
  mainLog: readonly MainCommit[];
  /** Finished gate:commit verdicts; only pass and red count (not-run, pending and queued never serve a slot). */
  verdicts: readonly { sha: string; endedMs: number; verdict: string }[];
  nightly?: { state: string; startedMs: number } | undefined;
  /** Consecutive newest full-e2e nightly runs that ended not-run (0 or undefined = none). */
  nightlyNotRunStreak?: number | undefined;
  /** Finish time of the newest passing nightly (full or important tier; pass or known-red-only); undefined = none recorded or unknown. */
  lastNightlyPassMs?: number | undefined;
  /** Nights since origin/main last moved (floor of hours / 24, at least 1); only read when diagnose says NOT PUSHED. */
  unpushedNights?: number | undefined;
  /** Exit code of `pnpm nightly:diagnose`; undefined = not checked. */
  diagnoseExit?: number | undefined;
  /** Weekly rest run (tte-gate/rest/nightly-status.json); undefined = no status file. */
  rest?: { state: string; startedMs: number; reason?: string; rawId?: string } | undefined;
  /** Age in ms of a live merge lock; undefined = free. */
  mergeLockHeldMs?: number | undefined;
  /** Lane snapshot (tte-gate/lane-state.json, written by pc:probe); undefined = no snapshot yet. */
  lanes?: { stuck: readonly { lane: string; sinceMs: number; reason: string }[]; gatePlaceSinceMs?: number | undefined } | undefined;
  /** Red detector (tte-gate/detect-runs.json): newest run time (undefined = file missing or unreadable) and the age past which it is stale; undefined = not checked. */
  detect?: { lastRunMs: number | undefined; maxAgeMs: number } | undefined;
  /** Pages deploy runs of the commit on origin/main; undefined = not checked. */
  deploy?: DeployFacts | undefined;
}
/** One ci.yml run; `startedMs` is the start of the latest attempt (a rerun moves it). */
export interface DeployRun { id: number; status: string; conclusion: string; createdMs: number; startedMs: number }
/** `unknown` = why the state could not be read; `pushedMs` = when origin/main got `sha` (undefined = unreadable). */
export type DeployFacts = { unknown: string } | { sha: string; runs: readonly DeployRun[]; pushedMs: number | undefined };
export interface Ack { missed: number; note: string; at: string; /** origin/main sha when acked (ahead and deploy stages) */ origin?: string }
export interface Finding { stage: string; missed: number; level: Level; cause: string; next: string; acked: boolean }

export const levelFor = (missed: number, r: Pick<SloRow, 'warn' | 'breach' | 'escalate'>): Level =>
  missed >= r.escalate ? 'escalate' : missed >= r.breach ? 'breach' : missed >= r.warn ? 'warn' : 'ok';

const pad = (n: number): string => String(n).padStart(2, '0');
/** Newest main commit at or before `ms`. */
const mainAt = (log: readonly MainCommit[], ms: number): string | undefined =>
  log.filter((c) => c.ms <= ms).sort((a, b) => b.ms - a.ms)[0]?.sha;

export interface SlotMiss { slotMs: number; label: string; owed: string }
/**
 * Consecutive missed gate slots ending at the newest closed slot (a slot closes one hour after its start). A slot is owed when main at its
 * start differs from the sha of the newest pass/red verdict before it; only a pass/red verdict that ended inside the slot serves it.
 * A served or not-owed slot ends the streak; night hours have no slots and do not break it. Newest first.
 */
export function gateMisses(f: SloFacts, p: SloParams): SlotMiss[] {
  const pr = f.verdicts.filter((v) => v.verdict === 'pass' || v.verdict === 'red');
  const top = hourStartMs(new Date(f.nowMs), f.localOffsetMin);
  const out: SlotMiss[] = [];
  for (let k = 0; k < LOOKBACK_H; k++) {
    const s = top - k * HOUR_MS;
    if (s + HOUR_MS > f.nowMs) continue;
    const l = shiftLocal(new Date(s), f.localOffsetMin);
    if (l.getHours() < p.slotFirstHour || l.getHours() > p.slotLastHour) continue;
    const owed = mainAt(f.mainLog, s);
    const last = [...pr].filter((v) => v.endedMs < s).sort((a, b) => b.endedMs - a.endedMs)[0];
    if (owed === undefined || last?.sha === owed) break;
    if (pr.some((v) => v.endedMs >= s && v.endedMs < s + HOUR_MS)) break;
    out.push({ slotMs: s, label: `${pad(l.getMonth() + 1)}-${pad(l.getDate())} ${pad(l.getHours())}:00`, owed });
  }
  return out;
}

function gateFinding(f: SloFacts, t: SloTable, row: SloRow): Finding {
  const m = gateMisses(f, t.params);
  const cause = m.length === 0 ? 'every owed slot served'
    : `${String(m.length)} slot(s) without a pass/red verdict (${m.map((x) => x.label).reverse().join(', ')}); main ${m[0]?.owed.slice(0, 9) ?? ''} owed`;
  return { stage: row.stage, missed: m.length, level: levelFor(m.length, row), cause, next: row.next, acked: false };
}

/** Nightly slots (07:00 local boundaries, the end of the nightly window) crossed since the last passing nightly. */
export function nightsWithoutPass(lastPassMs: number, nowMs: number, localOffsetMin: number): number {
  const day = 24 * HOUR_MS;
  const slot = (ms: number): number => Math.floor((ms + localOffsetMin * 60_000 - 7 * HOUR_MS) / day);
  return Math.max(0, slot(nowMs) - slot(lastPassMs));
}

function nightlyFinding(f: SloFacts, t: SloTable, row: SloRow): Finding {
  const n = f.nightly;
  const ageH = n && n.state === 'pending' ? (f.nowMs - n.startedMs) / HOUR_MS : 0;
  const late = n?.state === 'pending' && ageH > t.params.maxRunH && !inNightlyWindow(new Date(f.nowMs), f.localOffsetMin);
  const lateMissed = late ? 1 + Math.floor(ageH / 24) : 0;
  const notRun = Math.max(f.nightlyNotRunStreak ?? 0, n?.state === 'not-run' ? 1 : 0);
  const noPass = f.lastNightlyPassMs === undefined ? 0 : nightsWithoutPass(f.lastNightlyPassMs, f.nowMs, f.localOffsetMin);
  const missed = Math.max(lateMissed, notRun, noPass);
  const cause = lateMissed >= Math.max(notRun, noPass) && late ? `nightly pending ${ageH.toFixed(1)} h (limit ${String(t.params.maxRunH)} h by day, collect by 07:00)`
    : noPass >= notRun && noPass > 0 ? `nightly: ${String(noPass)} night(s) in a row without a passing run (last pass ${new Date(f.lastNightlyPassMs ?? 0).toISOString().slice(0, 10)})`
    : notRun > 0 ? `nightly not-run ${String(notRun)} night(s) in a row` : 'collected or within its window';
  return { stage: row.stage, missed, level: levelFor(missed, row), cause, next: row.next, acked: false };
}

function pushFinding(f: SloFacts, row: SloRow): Finding {
  const code = f.diagnoseExit;
  const notPushed = code === 20 || code === 21;
  const nights = Math.max(1, f.unpushedNights ?? 1);
  const missed = notPushed ? nights : code === 22 ? row.warn : 0;
  const cause = code === 20 ? `nightly:diagnose exit 20: ${String(nights)} night(s) NOT PUSHED`
    : code === 21 ? 'nightly:diagnose exit 21: night NOT PUSHED (brief already launched)'
      : code === 22 ? 'nightly:diagnose exit 22 or timed out: push state unknown (counts as a warn, never ok)' : code === undefined ? 'not checked' : 'night pushed or nothing to push';
  return { stage: row.stage, missed, level: levelFor(missed, row), cause, next: row.next, acked: false };
}

function mergeFinding(f: SloFacts, t: SloTable, row: SloRow): Finding {
  const min = f.mergeLockHeldMs === undefined ? 0 : f.mergeLockHeldMs / 60_000;
  const stuck = min > t.params.mergeLockMin;
  const missed = stuck ? row.breach : 0;
  const cause = stuck ? `merge lock held ${String(Math.round(min))} min (limit ${String(t.params.mergeLockMin)})` : 'merge lock free or young';
  return { stage: row.stage, missed, level: levelFor(missed, row), cause, next: row.next, acked: false };
}

/** A lane stuck (jobs queued, none running, or a RAM-floor hold) for stuckMin is a breach; a gate job at queue place > 1 for over 30 min warns. */
export const GATE_PLACE_WARN_MIN = 30;
function lanesFinding(f: SloFacts, t: SloTable, row: SloRow): Finding {
  const l = f.lanes;
  if (!l) return { stage: row.stage, missed: 0, level: 'ok', cause: 'unknown (no lane snapshot yet)', next: row.next, acked: false };
  const stuck = l.stuck.map((x) => ({ ...x, min: (f.nowMs - x.sinceMs) / 60_000 })).filter((x) => x.min >= t.params.stuckMin);
  const gateMin = l.gatePlaceSinceMs === undefined ? 0 : (f.nowMs - l.gatePlaceSinceMs) / 60_000;
  const missed = stuck.length > 0 ? row.breach : gateMin > GATE_PLACE_WARN_MIN ? row.warn : 0;
  const cause = stuck.length > 0 ? stuck.map((x) => `${x.lane} ${x.reason} for ${String(Math.round(x.min))} min (limit ${String(t.params.stuckMin)})`).join('; ')
    : missed > 0 ? `gate job behind other jobs (queue place > 1) for ${String(Math.round(gateMin))} min` : 'lanes moving';
  return { stage: row.stage, missed, level: levelFor(missed, row), cause, next: row.next, acked: false };
}

const WEEK_MS = 7 * 24 * HOUR_MS;
/**
 * The weekly rest run (Sunday restHour submit, collected same day). Judged at the newest slot whose restWaitH grace has passed: served when a
 * pass or red status started at or after the slot; otherwise (no status, pending, not-run, or an older run) it is a miss, one more per week behind.
 */
function restFinding(f: SloFacts, t: SloTable, row: SloRow): Finding {
  const p = t.params;
  let slot: number | undefined;
  for (let k = 0; k <= 15 * 24 && slot === undefined; k++) {
    const s = hourStartMs(new Date(f.nowMs), f.localOffsetMin) - k * HOUR_MS;
    const l = shiftLocal(new Date(s), f.localOffsetMin);
    if (l.getDay() === p.restDay && l.getHours() === p.restHour && s + p.restWaitH * HOUR_MS <= f.nowMs) slot = s;
  }
  const r = f.rest;
  if (slot === undefined) return { stage: row.stage, missed: 0, level: 'ok', cause: 'no rest slot owed yet', next: row.next, acked: false };
  const served = r !== undefined && r.startedMs >= slot && (r.state === 'pass' || r.state === 'red');
  const missed = served ? 0 : Math.max(1, r ? Math.ceil((slot - r.startedMs) / WEEK_MS) : 1);
  const cause = served ? 'weekly rest run collected'
    : !r ? 'MISSED weekly rest run: no rest status (job not installed or never ran)'
      : r.startedMs < slot ? 'MISSED weekly rest run: last rest status is older than the latest slot'
        : r.state === 'not-run' && r.rawId ? `MISSED weekly rest run: submitted as ${r.rawId} but the PC job did not finish (${r.reason ?? 'no reason recorded'}${r.reason === 'router exit 124' ? ': 124 = the wall-clock cap killed the run, the rest tier is too long for it' : ''}); that record is from the ${new Date(r.startedMs).toISOString().slice(0, 10)} slot, the next try is next week's slot`
        : r.state === 'not-run' ? `MISSED weekly rest run: not-run (submit did not run${r.reason ? `: ${r.reason}` : ''}); that record is from the ${new Date(r.startedMs).toISOString().slice(0, 10)} slot (a past week, not a fresh run on an old sha), the next try is next week's slot`
          : `MISSED weekly rest run: status ${r.state} ${String(p.restWaitH)} h after the slot (not collected)`;
  return { stage: row.stage, missed, level: levelFor(missed, row), cause, next: row.next, acked: false };
}

/** The red detector (`pnpm detect:tick`, every INTERVAL_S): a missing run store or a newest run older than maxAgeMs is a breach, so a silent detector is itself a red. */
function detectFinding(f: SloFacts, row: SloRow): Finding {
  const d = f.detect;
  if (!d) return { stage: row.stage, missed: 0, level: 'ok', cause: 'not checked', next: row.next, acked: false };
  const ageMs = d.lastRunMs === undefined ? undefined : f.nowMs - d.lastRunMs;
  const stale = ageMs !== undefined && ageMs > d.maxAgeMs;
  const missed = ageMs === undefined || stale ? row.breach : 0;
  const cause = ageMs === undefined ? 'MISSED detect:tick: no detect-runs.json (the detector never ran or its store is unreadable)'
    : stale ? `MISSED detect:tick: newest run ${String(Math.round(ageMs / 60_000))} min ago (limit ${String(Math.round(d.maxAgeMs / 60_000))} min)` : 'detect:tick ran recently';
  return { stage: row.stage, missed, level: levelFor(missed, row), cause, next: row.next, acked: false };
}

const GH = 'env -u GITHUB_TOKEN gh';
/**
 * The deploy of the commit on origin/main, judged on its newest run (gh reports the latest attempt, so a passed rerun is ok). Breach: it
 * finished as anything but success, is unfinished after deployStuckMin, or no run exists deployMissingMin after the push. Unreadable is a
 * warn, never ok. Reports only: the reruns are in `next` for the reader.
 */
function deployFinding(f: SloFacts, t: SloTable, row: SloRow): Finding {
  const out = (missed: number, cause: string, next: string = row.next): Finding => ({ stage: row.stage, missed, level: levelFor(missed, row), cause, next, acked: false });
  const unknown = (why: string): Finding => out(row.warn, `deploy: state unknown (${why}); counts as a warn, never ok`);
  const d = f.deploy;
  if (!d) return out(0, 'not checked');
  if ('unknown' in d) return unknown(d.unknown);
  const sha = d.sha.slice(0, 7);
  const minSince = (ms: number): number => Math.floor((f.nowMs - ms) / 60_000);
  const run = [...d.runs].sort((a, b) => b.createdMs - a.createdMs || b.id - a.id)[0];
  if (!run) {
    if (d.pushedMs === undefined) return unknown(`no deploy run for ${sha} and the push time cannot be read`);
    const min = minSince(d.pushedMs);
    return min < t.params.deployMissingMin ? out(0, `waiting for the deploy run of ${sha} (${String(min)} min after the push)`)
      : out(row.breach, `no deploy run for ${sha} ${String(min)} min after the push (limit ${String(t.params.deployMissingMin)})`, `${row.next} ; if none is listed: ${GH} workflow run ci.yml --ref main`);
  }
  const id = String(run.id);
  if (run.status !== 'completed') {
    const min = minSince(run.startedMs);
    return min <= t.params.deployStuckMin ? out(0, `deploy of ${sha} running (${run.status}, ${String(min)} min)`)
      : out(row.breach, `deploy run ${id} of ${sha} still ${run.status} after ${String(min)} min (limit ${String(t.params.deployStuckMin)})`, `${GH} run view ${id}`);
  }
  if (run.conclusion === 'success') return out(0, `deploy of ${sha} succeeded`);
  return out(row.breach, `deploy run ${id} of ${sha} finished ${run.conclusion || 'with no conclusion'}`, `${GH} run view ${id} --log-failed ; then ${GH} run rerun ${id} --failed`);
}

/** One finding per table row, acks not yet applied. */
export function evaluate(f: SloFacts, t: SloTable): Finding[] {
  return t.rows.map((row): Finding => {
    switch (row.stage) {
      case 'gate': return gateFinding(f, t, row);
      case 'nightly': return nightlyFinding(f, t, row);
      case 'push': return pushFinding(f, row);
      case 'deploy': return deployFinding(f, t, row);
      case 'merge': return mergeFinding(f, t, row);
      case 'lanes': return lanesFinding(f, t, row);
      case 'rest': return restFinding(f, t, row);
      case 'detect': return detectFinding(f, row);
      default: return { stage: row.stage, missed: 0, level: 'ok', cause: 'unknown stage', next: row.next, acked: false };
    }
  });
}

/** An ack covers the count it was made at; a higher count un-acks. */
export const isAcked = (missed: number, ack: Ack | undefined): boolean => ack !== undefined && missed > 0 && missed <= ack.missed;
/** A `deploy` ack is for one commit: a failed deploy of a later push is new. The `ahead` stage counts commits, so a blocked push grows it on every merge: its ack holds while origin/main is unchanged since the ack, and expires when origin/main moves. Other stages keep the count rule; a push-slot breach is its own stage and is not covered by an ahead ack. */
export const isAckedAt = (stage: string, missed: number, ack: Ack | undefined, originSha?: string): boolean =>
  stage === 'ahead' && ack?.origin !== undefined ? missed > 0 && originSha === ack.origin
    : stage === 'deploy' && ack?.origin !== undefined && originSha !== ack.origin ? false : isAcked(missed, ack);
export const applyAcks = (fs: readonly Finding[], acks: Readonly<Record<string, Ack>>, originSha?: string): Finding[] =>
  fs.map((x) => ({ ...x, acked: isAckedAt(x.stage, x.missed, acks[x.stage], originSha) }));

/** Exit code of the worst finding nobody has acked. */
export function exitCodeFor(fs: readonly Finding[]): number {
  const w = fs.filter((x) => !x.acked).map((x) => x.level);
  return w.includes('escalate') ? EXIT_ESCALATE : w.includes('breach') ? EXIT_BREACH : w.includes('warn') ? EXIT_WARN : EXIT_OK;
}

export const drillFinding = (): Finding => ({ stage: 'drill', missed: 2, level: 'breach', cause: 'drill: fake breach', next: 'pnpm slo:check --ack drill "done"', acked: false });
