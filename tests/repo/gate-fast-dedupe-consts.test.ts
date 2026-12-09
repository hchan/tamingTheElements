import { describe, expect, it } from 'vitest';
import { dedupeLoop, INFLIGHT_MAX_AGE_MS, INFLIGHT_POLL_MS, INFLIGHT_WAIT_MS } from '../../tools/ci/gate-fast-dedupe';

describe('gate-fast dedupe timing constants', () => {
  it('orders poll < wait < max age, all positive integers', () => {
    for (const v of [INFLIGHT_POLL_MS, INFLIGHT_WAIT_MS, INFLIGHT_MAX_AGE_MS]) {
      expect(Number.isInteger(v) && v > 0).toBe(true);
    }
    expect(INFLIGHT_POLL_MS).toBeLessThan(INFLIGHT_WAIT_MS);
    // A lock must outlive every waiter's wait, or a waiter could call a live holder's lock stale.
    expect(INFLIGHT_WAIT_MS).toBeLessThan(INFLIGHT_MAX_AGE_MS);
  });

  it('dedupeLoop runs only once the clock passes the wait', async () => {
    let t = 1_000;
    let sleeps = 0;
    const r = await dedupeLoop({
      lookup: () => undefined,
      claim: () => false,
      release: () => undefined,
      sleep: (ms) => {
        sleeps++;
        t += ms;
        return Promise.resolve();
      },
      now: () => t,
      log: () => undefined,
      pollMs: INFLIGHT_POLL_MS,
    });
    expect(r.kind).toBe('run');
    expect(t - 1_000).toBeGreaterThanOrEqual(INFLIGHT_WAIT_MS);
    expect(t - 1_000 - INFLIGHT_POLL_MS).toBeLessThan(INFLIGHT_WAIT_MS);
    expect(sleeps).toBe(Math.ceil(INFLIGHT_WAIT_MS / INFLIGHT_POLL_MS));
  });
});
