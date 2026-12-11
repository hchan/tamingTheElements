import { describe, expect, it } from 'vitest';
import {
  MAX_RUN_MS,
  MIN_RERUN_MS,
  MIN_ROUND_MS,
  NIGHT_SPEND_CAP_USD,
  PER_FAILURE_SPEND_CAP_USD,
  RETRY_WAIT_MS,
  ROUND_BUDGET_USD,
  canStartRound,
  capTimeout,
  collectUnfinished,
  deadlineFor,
  deadlineReached,
  failureSpendAllowed,
  retryAllowed,
  spendAllowed,
} from '../../tools/ci/nightly-fix-logic-schedule';
import type { NightlyStatus } from '../../tools/ci/nightly-status';

const at = (h: number, m = 0): Date => new Date(2026, 10, 29, h, m, 0, 0);
const st = (o: Record<string, unknown>): NightlyStatus => o as unknown as NightlyStatus;

describe('nightly-fix-logic-schedule', () => {
  it('deadlineFor: 07:00 for a night start, 22:00 for a day start, 07:00 next morning from 22:00', () => {
    expect(deadlineFor(at(2, 10)).getTime()).toBe(at(7).getTime());
    expect(deadlineFor(at(7)).getTime()).toBe(at(22).getTime());
    expect(deadlineFor(at(21, 59)).getTime()).toBe(at(22).getTime());
    const next7 = new Date(2026, 10, 30, 7, 0, 0, 0).getTime();
    expect(deadlineFor(at(22)).getTime()).toBe(next7);
    expect(deadlineFor(at(23)).getTime()).toBe(next7);
    expect(deadlineFor(at(23, 30)).getTime()).toBe(next7);
  });

  it('deadlineReached: by deadline or by max run length', () => {
    const s = at(2).getTime();
    expect(deadlineReached(s, at(6, 59))).toBe(false);
    expect(deadlineReached(s, at(7))).toBe(true);
    const day = at(8).getTime();
    expect(deadlineReached(day, new Date(day + MAX_RUN_MS - 1))).toBe(false);
    expect(deadlineReached(day, new Date(day + MAX_RUN_MS))).toBe(true);
  });

  it('canStartRound: needs round plus rerun time left', () => {
    const s = at(2).getTime();
    const need = MIN_ROUND_MS + MIN_RERUN_MS;
    expect(canStartRound(s, new Date(at(7).getTime() - need))).toBe(true);
    expect(canStartRound(s, new Date(at(7).getTime() - need + 1))).toBe(false);
  });

  it('capTimeout: min of request and time left, floor 1000 ms', () => {
    const s = at(2).getTime();
    expect(capTimeout(60_000, s, at(6))).toBe(60_000);
    expect(capTimeout(3 * 3600_000, s, at(6))).toBe(3600_000);
    expect(capTimeout(60_000, s, at(7))).toBe(1000);
    expect(capTimeout(60_000, s, at(8))).toBe(1000);
  });

  it('collectUnfinished: pending or not-run with exit 94/95 only', () => {
    expect(collectUnfinished(undefined)).toBe(false);
    expect(collectUnfinished(st({ state: 'pending' }))).toBe(true);
    expect(collectUnfinished(st({ state: 'not-run', exit: 94 }))).toBe(true);
    expect(collectUnfinished(st({ state: 'not-run', exit: 95 }))).toBe(true);
    expect(collectUnfinished(st({ state: 'not-run', exit: 96 }))).toBe(false);
    expect(collectUnfinished(st({ state: 'not-run', exit: null }))).toBe(false);
    expect(collectUnfinished(st({ state: 'red' }))).toBe(false);
  });

  it('retryAllowed: bounded by 04:30 and by round time before the hard stop', () => {
    const pending = st({ state: 'pending' });
    const start = at(2);
    expect(retryAllowed(pending, start, new Date(at(4, 30).getTime() - RETRY_WAIT_MS))).toBe(true);
    expect(retryAllowed(pending, start, new Date(at(4, 30).getTime() - RETRY_WAIT_MS + 1))).toBe(false);
    expect(retryAllowed(st({ state: 'red' }), start, at(2, 5))).toBe(false);
    expect(retryAllowed(undefined, start, at(2, 5))).toBe(false);
    // a start at or after 07:00 uses the next day's 04:30 cutoff, then the 22:00 deadline limit binds
    const day = at(8);
    const limit = at(22).getTime() - MIN_ROUND_MS - MIN_RERUN_MS;
    expect(retryAllowed(pending, day, new Date(limit - RETRY_WAIT_MS))).toBe(true);
    expect(retryAllowed(pending, day, new Date(limit - RETRY_WAIT_MS + 1))).toBe(false);
  });

  it('spendAllowed: worst case of the next round stays within the night cap', () => {
    const maxRounds = NIGHT_SPEND_CAP_USD / ROUND_BUDGET_USD;
    expect(spendAllowed(0)).toBe(true);
    expect(spendAllowed(maxRounds - 1)).toBe(true);
    expect(spendAllowed(maxRounds)).toBe(false);
  });

  it('failureSpendAllowed: one failure gets a third of the night cap', () => {
    const maxRounds = PER_FAILURE_SPEND_CAP_USD / ROUND_BUDGET_USD;
    expect(failureSpendAllowed(0)).toBe(true);
    expect(failureSpendAllowed(maxRounds - 1)).toBe(true);
    expect(failureSpendAllowed(maxRounds)).toBe(false);
  });
});
