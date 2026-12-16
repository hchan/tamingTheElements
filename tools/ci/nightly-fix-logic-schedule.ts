// Nightly fix loop, limits, deadlines, retry and spend. Pure move out of nightly-fix-logic.ts (which re-exports it); no fs, git, clock or claude here.
import { isStale, type NightlyStatus } from './nightly-status';
import { shiftLocal } from './pc-gate-logic';

/** Per-round claude budget (USD, passed as --max-budget-usd). There is no round-count cap: the loop runs until green, the 07:00 stop, no progress or this night cap. */
export const ROUND_BUDGET_USD = 5;
/** Per-night spend cap (USD): the worst case of every started claude round (rounds started x ROUND_BUDGET_USD) may not exceed it; the one place to tune the night's cost. */
export const NIGHT_SPEND_CAP_USD = 150;
/** One failure may use at most this share of the night cap (a third), so one stuck P0 cannot burn every round. */
export const PER_FAILURE_SPEND_CAP_USD = NIGHT_SPEND_CAP_USD / 3;
export const ROUND_TIMEOUT_MS = 25 * 60_000;
export const RERUN_TIMEOUT_MS = 40 * 60_000;
/** The one re-submit of a classification retry that was queued and never started (nightly-retry-queue-starved-resubmit). */
export const RESUBMIT_TIMEOUT_MS = 20 * 60_000;
export const GATE_TIMEOUT_MS = 90 * 60_000;
/** Absolute cap of one run; the real stop is `deadlineFor` (07:00 for a night run, 22:00 for a manual daytime run). */
export const MAX_RUN_MS = 6 * 3600_000;
export const STOP_HOUR = 22;
/** Local hour of the hard stop for a run that starts after midnight (the owner's morning; nothing starts after it that cannot finish). */
export const MORNING_STOP_HOUR = 7;
/** Full re-runs after fixing (fix, full e2e on the fixed tree, collect, fix again): at most this many. */
export const MAX_FULL_CYCLES = 2;
/** Estimate of a full PC run plus collect; a full re-run is only started when this much time is left (an estimate: tune after the first real night). */
export const FULL_RUN_MS = 90 * 60_000;
/** A fix round (claude plus the spec re-run) is only started when this much time is left. */
/** Budget for gate:commit after a verify run or a full run (its hard cap is GATE_TIMEOUT_MS, but it normally takes far less). */
export const GATE_ESTIMATE_MS = 15 * 60_000;
/** Time kept free after the last gate for integrating into main and pushing. */
export const LAND_MARGIN_MS = 5 * 60_000;
export const MIN_ROUND_MS = 20 * 60_000;
/** The per-spec re-run that follows a claude round needs at least this much time too (its timeout is capped at the deadline anyway). */
export const MIN_RERUN_MS = 15 * 60_000;
/** Collect retry: the 02:00 run waits this long between tries while the 23:00 run is unfinished, until the cutoff (04:30). */
export const RETRY_WAIT_MS = 20 * 60_000;
export const RETRY_CUTOFF = { hour: 4, minute: 30 } as const;
/** Router exits recorded by collect that mean the PC job is not finished or not reachable yet (94 unreachable, 95 busy). */
export const RETRY_EXITS: readonly number[] = [94, 95];
/** Above the worst-case run (4 h of rounds plus the merge re-runs and gate:commit), so a live run is never taken over. */
export const LOCK_STALE_MS = 12 * 3600_000;
/** Router exits after which the loop stops and reports (89 no runner, 94 unreachable, 95 busy, 96 refused). */
export const STOP_EXITS: readonly number[] = [89, 94, 95, 96];

// ---- when and how often ----
export const shouldRun = (s: NightlyStatus | undefined): boolean => s?.state === 'red' && s.unrecorded.length > 0;
/** A status is usable when it is not stale and (for collect-and-fix) was finished by this run's collect. */
export function statusUsable(s: NightlyStatus, nowMs: number, notBefore?: string): boolean {
  if (isStale(s, nowMs)) return false;
  return notBefore === undefined || Date.parse(s.finishedAt) >= Date.parse(notBefore);
}
/** The full run's submit slot (23:00 local). */
export const NIGHT_SLOT_HOUR = 23;
/** The latest 23:00 local at or before `jobStart`: the start of "this night" for a job that began then (02:00 maps to 23:00 the evening before). */
export function nightStartFor(jobStart: Date, localOffsetMin = 0): Date {
  const l = shiftLocal(jobStart, localOffsetMin);
  const c = new Date(l);
  c.setHours(NIGHT_SLOT_HOUR, 0, 0, 0);
  if (c.getTime() > l.getTime()) c.setDate(c.getDate() - 1);
  return new Date(c.getTime() - localOffsetMin * 60_000);
}
/** Not stale, and the full run belongs to this night: it started or finished at or after the previous 23:00 slot. An earlier night's status is refused. The run may finish before the job began (23:00 start, about 00:30 end, job at 02:00). */
export function statusIsThisNights(s: NightlyStatus, nowMs: number, jobStart: Date, localOffsetMin = 0): boolean {
  if (isStale(s, nowMs)) return false;
  const slot = nightStartFor(jobStart, localOffsetMin).getTime();
  return Date.parse(s.startedAt) >= slot || Date.parse(s.finishedAt) >= slot;
}
/** Hard stop for a run that began at `start`: 07:00 same morning for a night run, 22:00 for a daytime run (keeps the PC free for the 23:00 full run), 07:00 the next morning for a run that starts at or after 22:00 (a 23:00-started job is not hard-stopped at once; MAX_RUN_MS still caps it). */
export function deadlineFor(start: Date, localOffsetMin = 0): Date {
  const l = shiftLocal(start, localOffsetMin);
  const d = new Date(l);
  if (l.getHours() < MORNING_STOP_HOUR) d.setHours(MORNING_STOP_HOUR, 0, 0, 0);
  else if (l.getHours() < STOP_HOUR) d.setHours(STOP_HOUR, 0, 0, 0);
  else {
    d.setDate(d.getDate() + 1);
    d.setHours(MORNING_STOP_HOUR, 0, 0, 0);
  }
  return new Date(d.getTime() - localOffsetMin * 60_000);
}
export const deadlineReached = (startMs: number, now: Date, localOffsetMin = 0): boolean => now.getTime() - startMs >= MAX_RUN_MS || now.getTime() >= deadlineFor(new Date(startMs), localOffsetMin).getTime();
const left = (now: Date, startMs: number, localOffsetMin: number): number => deadlineFor(new Date(startMs), localOffsetMin).getTime() - now.getTime();
/** A round is a claude call plus the spec re-run: both must fit before the deadline. */
export const canStartRound = (startMs: number, now: Date, localOffsetMin = 0): boolean => left(now, startMs, localOffsetMin) >= MIN_ROUND_MS + MIN_RERUN_MS;
/** The full run plus the gate that follows it must both fit before the deadline. */
export const canStartFullRun = (startMs: number, now: Date, localOffsetMin = 0): boolean => left(now, startMs, localOffsetMin) >= FULL_RUN_MS + GATE_ESTIMATE_MS;
/** A verify round needs the same-spec run, the gate:commit and the landing margin before the deadline. */
export const canStartVerify = (startMs: number, now: Date, localOffsetMin = 0): boolean => left(now, startMs, localOffsetMin) >= RERUN_TIMEOUT_MS + GATE_ESTIMATE_MS + LAND_MARGIN_MS;
/** A child timeout never runs past the deadline (so nothing is left running after 07:00). */
export const capTimeout = (ms: number, startMs: number, now: Date, localOffsetMin = 0): number => Math.max(1000, Math.min(ms, left(now, startMs, localOffsetMin)));

/** Collect found the 23:00 run unfinished (still pending, or the PC busy/unreachable): wait and retry instead of skipping the night. */
export const collectUnfinished = (s: NightlyStatus | undefined): boolean => s?.state === 'pending' || (s?.state === 'not-run' && s.exit !== null && RETRY_EXITS.includes(s.exit));
/** Retry only while the next try still starts by min(04:30 of the night the run began, a round's length before the hard stop). */
export function retryAllowed(s: NightlyStatus | undefined, start: Date, now: Date, localOffsetMin = 0): boolean {
  const l = shiftLocal(start, localOffsetMin);
  const cutoffL = new Date(l);
  cutoffL.setHours(RETRY_CUTOFF.hour, RETRY_CUTOFF.minute, 0, 0);
  if (l.getHours() >= MORNING_STOP_HOUR) cutoffL.setDate(cutoffL.getDate() + 1);
  const cutoff = cutoffL.getTime() - localOffsetMin * 60_000;
  const limit = Math.min(cutoff, deadlineFor(start, localOffsetMin).getTime() - MIN_ROUND_MS - MIN_RERUN_MS);
  return collectUnfinished(s) && now.getTime() + RETRY_WAIT_MS <= limit;
}

/** Another claude round may start only while its worst case still fits the night cap. */
export const spendAllowed = (roundsStarted: number): boolean => (roundsStarted + 1) * ROUND_BUDGET_USD <= NIGHT_SPEND_CAP_USD;
/** The same, for one failure's own share of the night cap. */
export const failureSpendAllowed = (failureRounds: number): boolean => (failureRounds + 1) * ROUND_BUDGET_USD <= PER_FAILURE_SPEND_CAP_USD;

/** Local calendar day (YYYY-MM-DD): the key of a night's branches and spend count (a night run starts after midnight, so this is the morning's date). */
export const localDay = (d: Date, localOffsetMin = 0): string => {
  const l = shiftLocal(d, localOffsetMin);
  return `${String(l.getFullYear())}-${String(l.getMonth() + 1).padStart(2, '0')}-${String(l.getDate()).padStart(2, '0')}`;
};
