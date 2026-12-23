import { describe, expect, it } from 'vitest';
import { METER_BAR, SUPER_COST } from './arcade';
import {
  DELAYED_HYPER_COST,
  DELAYED_HYPER_ENABLED,
  DELAYED_HYPER_WINDOW_TICKS,
  delayedHyperAllowed,
} from './arcade-delayed-hyper';

const ok = { meter: METER_BAR, superActive: true, ticksSinceLinkStart: 10, hasLivingBench: true, duringAssist: false };

describe('delayed hyper data', () => {
  it('is live: the flag is on (SIM_VERSION 174)', () => {
    expect(DELAYED_HYPER_ENABLED).toBe(true);
  });

  it('charges a flat one bar per link (D2) and uses a whole-tick window', () => {
    expect(DELAYED_HYPER_COST).toBe(SUPER_COST);
    expect(DELAYED_HYPER_COST).toBe(METER_BAR);
    expect(Number.isInteger(DELAYED_HYPER_WINDOW_TICKS)).toBe(true);
    expect(DELAYED_HYPER_WINDOW_TICKS).toBeGreaterThan(0);
  });
});

describe('delayedHyperAllowed', () => {
  it('allows with a super running, a living bench and one bar', () => {
    expect(delayedHyperAllowed(ok)).toBe(true);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: 0 })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: DELAYED_HYPER_WINDOW_TICKS })).toBe(true);
  });

  it('refuses when no super is active, no bench, or during an assist', () => {
    expect(delayedHyperAllowed({ ...ok, superActive: false })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, hasLivingBench: false })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, duringAssist: true })).toBe(false);
  });

  it('refuses when the meter is short of one bar', () => {
    expect(delayedHyperAllowed({ ...ok, meter: DELAYED_HYPER_COST - 1 })).toBe(false);
  });

  it('refuses outside the window (and while the link is still frozen)', () => {
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: DELAYED_HYPER_WINDOW_TICKS + 1 })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: -1 })).toBe(false);
  });
});
