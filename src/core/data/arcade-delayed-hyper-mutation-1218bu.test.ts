import { describe, expect, it } from 'vitest';
import { SUPER_COST } from './arcade';
import {
  DELAYED_HYPER_COST,
  DELAYED_HYPER_ENABLED,
  DELAYED_HYPER_WINDOW_TICKS,
  delayedHyperAllowed,
  type DelayedHyperContext,
} from './arcade-delayed-hyper';

const ok: DelayedHyperContext = {
  meter: 1000,
  superActive: true,
  ticksSinceLinkStart: 10,
  hasLivingBench: true,
  duringAssist: false,
};

describe('delayed hyper mutation kills (1218bu)', () => {
  it('pins exact constants', () => {
    expect(DELAYED_HYPER_ENABLED).toBe(false);
    expect(DELAYED_HYPER_COST).toBe(1000);
    expect(DELAYED_HYPER_COST).toBe(SUPER_COST);
    expect(DELAYED_HYPER_WINDOW_TICKS).toBe(50);
  });
  it('meter boundary: exactly the cost passes, one below fails, more passes', () => {
    expect(delayedHyperAllowed({ ...ok, meter: 1000 })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, meter: 999 })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, meter: 3000 })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, meter: 0 })).toBe(false);
  });
  it('window boundaries are inclusive at 0 and 50', () => {
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: -1 })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: 0 })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: 1 })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: 49 })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: 50 })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: 51 })).toBe(false);
  });
  it('each boolean gate alone refuses', () => {
    expect(delayedHyperAllowed({ ...ok, superActive: false })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, duringAssist: true })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, hasLivingBench: false })).toBe(false);
  });
  it('all gates failing together still refuses', () => {
    expect(
      delayedHyperAllowed({ meter: 0, superActive: false, ticksSinceLinkStart: -5, hasLivingBench: false, duringAssist: true }),
    ).toBe(false);
  });
});
