/**
 * Push deadline decision (owner 2026-12-14: origin/main must move every 24 h; permanent fix after it sat 58 h unpushed). Pure: no git,
 * no files, no clock. `push-deadline.ts` gathers the facts and acts on the verdict, calling `decide` again after a re-verify run.
 * Order: kill switch, fix lock or tick lease, unknown age (RED), main not ahead (quiet), then by age:
 *   - under DEADLINE_AGE_H: only in the daytime window (07:00-22:30) a pre-run re-verify when the candidate has no evidence yet;
 *   - DEADLINE_AGE_H or more: evidence counts -> push; else re-verify with --deadline, then re-check; still nothing -> RED alarm.
 * Tests: tests/repo/push-deadline.test.ts.
 */

/** Age of origin/main (hours) at which the tick must push or alarm. Under the owner's 24 h bar, leaving time for a re-verify run. */
export const DEADLINE_AGE_H = 20;
/** Daytime pre-run window, local hours (07:00 to 22:30). */
export const DAY_START_H = 7;
export const DAY_END_H = 22.5;
/** The same alarm is repeated at most this often (the tick runs every 20 min). */
export const ALARM_REPEAT_MIN = 60;

export interface DeadlineInput {
  /** Hours since origin/main last moved; undefined when it could not be read. */
  readonly originAgeH: number | undefined;
  /** Local main has commits origin/main lacks. */
  readonly mainAhead: boolean;
  /** A live nightly-fix lock holds the night. */
  readonly fixLockLive: boolean;
  /** Another push-deadline tick holds the lease. */
  readonly tickLeaseHeld: boolean;
  /** `.claude/push-deadline.off` exists. */
  readonly killSwitch: boolean;
  /** Local time as fractional hours (22:30 = 22.5). */
  readonly hourLocal: number;
  /** Evidence reasons against pushing S (evidence.ts explain); [] means S counts. Ignored without a candidate. */
  readonly explainS: readonly string[];
  /** A pushable candidate S exists (PC green, on main, descends origin/main). */
  readonly haveCandidate: boolean;
  /** The re-verify run already happened in this tick (explainS is the re-check after it). */
  readonly reverifyTriedThisTick?: boolean;
  /** A daytime pre-run already ran for this candidate (not repeated every tick). */
  readonly preRunDone?: boolean;
}

export type DeadlineDecision =
  | { readonly action: 'off' }
  | { readonly action: 'skip'; readonly reason: string }
  | { readonly action: 'quiet' }
  | { readonly action: 'nothing' }
  | { readonly action: 'push' }
  | { readonly action: 'reverify'; readonly deadline: boolean }
  | { readonly action: 'alarm'; readonly message: string };

export const isDaytime = (hourLocal: number): boolean => hourLocal >= DAY_START_H && hourLocal < DAY_END_H;

export function decide(i: DeadlineInput): DeadlineDecision {
  if (i.killSwitch) return { action: 'off' };
  if (i.fixLockLive) return { action: 'skip', reason: 'nightly-fix lock is live: the fix loop holds the night' };
  if (i.tickLeaseHeld) return { action: 'skip', reason: 'another push-deadline tick holds the lease' };
  if (i.originAgeH === undefined) return { action: 'alarm', message: 'push-deadline RED: origin/main age unknown (cannot read the ref log or commit time)' };
  if (!i.mainAhead) return { action: 'quiet' };
  const evidenceOk = i.haveCandidate && i.explainS.length === 0;
  if (i.originAgeH < DEADLINE_AGE_H) {
    if (isDaytime(i.hourLocal) && i.haveCandidate && !evidenceOk && !i.preRunDone && !i.reverifyTriedThisTick) return { action: 'reverify', deadline: false };
    return { action: 'nothing' };
  }
  if (evidenceOk) return { action: 'push' };
  if (i.haveCandidate && !i.reverifyTriedThisTick) return { action: 'reverify', deadline: true };
  const why = i.haveCandidate ? i.explainS.join('; ') : 'no PC-green candidate on main ahead of origin/main';
  return { action: 'alarm', message: `push-deadline RED: origin/main ${String(Math.floor(i.originAgeH))}h old, no pushable evidence: ${why}` };
}

/** Repeat an alarm only after ALARM_REPEAT_MIN (a never-sent alarm is always due). */
export const alarmDue = (lastAlarmMs: number | undefined, nowMs: number): boolean => lastAlarmMs === undefined || nowMs - lastAlarmMs >= ALARM_REPEAT_MIN * 60_000;
