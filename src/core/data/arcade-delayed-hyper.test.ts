import { describe, expect, it } from 'vitest';
import { METER_BAR, METER_MAX } from './arcade';
import {
  DELAYED_HYPER_COST_BY_LEVEL,
  DELAYED_HYPER_ENABLED,
  DELAYED_HYPER_WINDOW_TICKS,
  delayedHyperAllowed,
  delayedHyperCost,
} from './arcade-delayed-hyper';

const ok = {
  level: 1,
  meter: METER_BAR,
  superActive: true,
  ticksSinceSuperStart: 10,
  hasLivingBench: true,
  duringAssist: false,
};

describe('delayed hyper data', () => {
  it('is dark: the flag is off', () => {
    expect(DELAYED_HYPER_ENABLED).toBe(false);
  });

  it('uses whole numbers, rising per level, within the meter range', () => {
    expect(DELAYED_HYPER_COST_BY_LEVEL).toHaveLength(3);
    DELAYED_HYPER_COST_BY_LEVEL.forEach((v, i) => {
      expect(Number.isInteger(v)).toBe(true);
      expect(v % METER_BAR).toBe(0);
      expect(v).toBeLessThanOrEqual(METER_MAX);
      if (i > 0) expect(v).toBeGreaterThan(DELAYED_HYPER_COST_BY_LEVEL[i - 1] ?? 0);
    });
    expect(Number.isInteger(DELAYED_HYPER_WINDOW_TICKS)).toBe(true);
    expect(DELAYED_HYPER_WINDOW_TICKS).toBeGreaterThan(0);
  });
});

describe('delayedHyperAllowed', () => {
  it('allows with a super running, a living bench and enough meter', () => {
    expect(delayedHyperAllowed(ok)).toBe(true);
    expect(delayedHyperAllowed({ ...ok, level: 3, meter: METER_MAX })).toBe(true);
    expect(delayedHyperAllowed({ ...ok, ticksSinceSuperStart: DELAYED_HYPER_WINDOW_TICKS })).toBe(true);
  });

  it('refuses when no super is active', () => {
    expect(delayedHyperAllowed({ ...ok, superActive: false })).toBe(false);
  });

  it('refuses with no living bench hero', () => {
    expect(delayedHyperAllowed({ ...ok, hasLivingBench: false })).toBe(false);
  });

  it('refuses during an assist', () => {
    expect(delayedHyperAllowed({ ...ok, duringAssist: true })).toBe(false);
  });

  it('refuses when the meter is short of the level cost', () => {
    expect(delayedHyperAllowed({ ...ok, meter: METER_BAR - 1 })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, level: 2, meter: METER_BAR * 2 - 1 })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, level: 3, meter: METER_BAR * 3 - 1 })).toBe(false);
  });

  it('refuses outside the chain window', () => {
    expect(delayedHyperAllowed({ ...ok, ticksSinceSuperStart: DELAYED_HYPER_WINDOW_TICKS + 1 })).toBe(false);
    expect(delayedHyperAllowed({ ...ok, ticksSinceSuperStart: -1 })).toBe(false);
  });

  it('refuses an unknown level', () => {
    expect(delayedHyperCost(0)).toBe(Infinity);
    expect(delayedHyperAllowed({ ...ok, level: 4, meter: METER_MAX })).toBe(false);
  });
});
