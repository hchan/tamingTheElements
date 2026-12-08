// Decides whether a lost nightly e2e run is automatically resubmitted (at most once per night, only when the PC is up). Pure logic.
import { deadlineFor } from './nightly-fix-logic-schedule';
import type { NightlyStatus } from './nightly-status';

/** Router exit for a PC job that died before it wrote a report ("PC job lost", e2e-result.ts 93). */
export const JOB_LOST_EXIT = 93;
/** At most this many automatic resubmits per night. */
export const MAX_RESUBMITS_PER_NIGHT = 1;
/** Time a full e2e run needs; a resubmit that cannot finish this long before the hard stop is skipped. */
export const FULL_RUN_MS = 2.5 * 3600_000;

export interface ResubmitInput {
  /** Newest nightly status (the lost run), or undefined when none was readable. */
  readonly status: NightlyStatus | undefined;
  /** `pnpm pc:probe` verdict, injected by the caller. */
  readonly probeUp: boolean;
  /** Resubmits already made for this night (from the night's own marker/ledger). */
  readonly priorResubmits: number;
  readonly now: Date;
  readonly localOffsetMin?: number;
}

export interface ResubmitDecision {
  readonly resubmit: boolean;
  /** Always set: every decision, skip or go, is recorded with its cause. */
  readonly reason: string;
}

/** A lost job (infra), not a red run and not a precheck failure. */
export const isJobLost = (s: NightlyStatus | undefined): boolean => s?.state === 'not-run' && (s.exit === JOB_LOST_EXIT || /PC job lost/i.test(s.reason));

/** Pure: resubmit once when the PC job was lost and the PC is back, never after the night's hard stop (07:00; 22:00 for a daytime run). */
export function decideResubmit(i: ResubmitInput): ResubmitDecision {
  const no = (reason: string): ResubmitDecision => ({ resubmit: false, reason });
  const s = i.status;
  if (!s) return no('skip resubmit: no readable nightly status');
  if (!isJobLost(s)) return no(`skip resubmit: run is ${s.state} (exit ${String(s.exit)}), not a lost job`);
  if (i.priorResubmits >= MAX_RESUBMITS_PER_NIGHT) return no(`skip resubmit: already resubmitted ${String(i.priorResubmits)} time(s) this night`);
  const start = new Date(s.startedAt);
  if (!Number.isFinite(start.getTime())) return no('skip resubmit: status has no valid startedAt');
  const stop = deadlineFor(start, i.localOffsetMin ?? 0);
  if (i.now.getTime() >= stop.getTime()) return no(`skip resubmit: past the hard stop ${stop.toISOString()}`);
  if (i.now.getTime() + FULL_RUN_MS > stop.getTime()) return no(`skip resubmit: margin too small, a full run (~2.5 h) cannot finish before the hard stop ${stop.toISOString()}`);
  if (!i.probeUp) return no('skip resubmit: PC probe is down');
  return { resubmit: true, reason: `resubmit: PC job lost (exit ${String(s.exit)}), PC probe up, before hard stop ${stop.toISOString()}` };
}
