import { describe, expect, it } from 'vitest';
import { DELAYED_HYPER_COST, DELAYED_HYPER_WINDOW_TICKS, delayedHyperAllowed } from './arcade-delayed-hyper';

const ok = { meter: 1000, superActive: true, ticksSinceLinkStart: 10, hasLivingBench: true, duringAssist: false };

describe('delayed hyper exact values (audit 1218aj)', () => {
  it('pins cost 1000 and window 50 ticks', () => {
    expect(DELAYED_HYPER_COST).toBe(1000);
    expect(DELAYED_HYPER_WINDOW_TICKS).toBe(50);
  });

  it('pins the meter, window and freeze boundaries', () => {
    expect(delayedHyperAllowed({ ...ok, meter: 999 })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, meter: 1000 })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: 50 })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: 51 })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: 0 })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, ticksSinceLinkStart: -1 })).toBe(false);
  });

  it('refuses each blocker even with the rest satisfied', () => {
    expect(delayedHyperAllowed({ ...ok, superActive: false })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, duringAssist: true })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, hasLivingBench: false })).toBe(false);
  });
});
