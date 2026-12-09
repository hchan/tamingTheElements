import { describe, expect, it } from 'vitest';
import { MIN_RERUN_MS, MIN_ROUND_MS, RETRY_WAIT_MS, canStartRound, capTimeout, deadlineFor, deadlineReached, localDay, retryAllowed } from '../../tools/ci/nightly-fix-logic-schedule';
import { hhmm } from '../../tools/ci/nightly-fix-state';
import { schedule } from '../../tools/ci/nightly-sim';
import type { NightlyStatus } from '../../tools/ci/nightly-status';

// Pinned clock: `at` builds an instant from HOST-local fields; OFF=+60 means the OS clock reads one hour later than Node's,
// so every expectation differs from what the host-local getHours code gives (the Vancouver ICU drift of 2026-12-01).
const OFF = 60;
const at = (h: number, m = 0, day = 29): Date => new Date(2026, 10, day, h, m, 0, 0);
const busy = { state: 'pending' } as unknown as NightlyStatus;

describe('nightly-fix and nightly-sim honour the injected OS-minus-Node offset', () => {
  it('deadlineFor: a 02:30 OS-local start stops at 07:00 OS-local (06:00 host-local)', () => {
    expect(deadlineFor(at(1, 30), OFF).getTime()).toBe(at(6).getTime());
    expect(deadlineFor(at(6, 30), OFF).getTime()).toBe(at(21).getTime()); // 07:30 OS: daytime run, 22:00 OS
    expect(deadlineFor(at(21, 30), OFF).getTime()).toBe(at(6, 0, 30).getTime()); // 22:30 OS: next 07:00 OS
  });
  it('deadlineReached, canStartRound and capTimeout count to the OS-local stop', () => {
    const s = at(1, 30).getTime();
    expect(deadlineReached(s, at(5, 59), OFF)).toBe(false);
    expect(deadlineReached(s, at(6), OFF)).toBe(true);
    const need = MIN_ROUND_MS + MIN_RERUN_MS;
    expect(canStartRound(s, new Date(at(6).getTime() - need), OFF)).toBe(true);
    expect(canStartRound(s, new Date(at(6).getTime() - need + 1), OFF)).toBe(false);
    expect(capTimeout(25 * 60_000, s, at(5, 50), OFF)).toBe(10 * 60_000);
  });
  it('retryAllowed: the 04:30 cutoff is OS-local (03:30 host-local)', () => {
    const start = at(1, 30);
    expect(retryAllowed(busy, start, new Date(at(3, 30).getTime() - RETRY_WAIT_MS), OFF)).toBe(true);
    expect(retryAllowed(busy, start, new Date(at(3, 30).getTime() - RETRY_WAIT_MS + 1), OFF)).toBe(false);
  });
  it('localDay and hhmm read OS-local fields', () => {
    expect(localDay(at(23, 30), OFF)).toBe('2026-11-30');
    expect(hhmm(at(6), OFF)).toBe('07:00');
  });
  it('nightly-sim schedule prints OS-local cron fields', () => {
    expect(schedule(at(1, 0), 4, OFF)[0]).toMatch(/^4 2 29 11 \* /);
    expect(schedule(at(23, 50), 4, OFF)[2]).toMatch(/^2 1 30 11 \* /);
  });
});
