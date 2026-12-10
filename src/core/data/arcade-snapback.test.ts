import { describe, expect, it } from 'vitest';
import { METER_MAX } from './arcade';
import { SNAPBACK_COST, SNAPBACK_ENABLED, SNAPBACK_RECOVERY_TICKS, snapbackAllowed } from './arcade-snapback';

const ok = { meter: SNAPBACK_COST, victimInSuper: false, victimInvuln: false, victimHasLivingBench: true };

describe('snapback data', () => {
  it('is dark: the flag is off', () => {
    expect(SNAPBACK_ENABLED).toBe(false);
  });

  it('uses whole numbers within the meter range', () => {
    expect(Number.isInteger(SNAPBACK_COST)).toBe(true);
    expect(SNAPBACK_COST).toBeGreaterThan(0);
    expect(SNAPBACK_COST).toBeLessThanOrEqual(METER_MAX);
    expect(Number.isInteger(SNAPBACK_RECOVERY_TICKS)).toBe(true);
    expect(SNAPBACK_RECOVERY_TICKS).toBeGreaterThan(0);
  });
});

describe('snapbackAllowed', () => {
  it('allows with enough meter and a legal victim', () => {
    expect(snapbackAllowed(ok)).toBe(true);
    expect(snapbackAllowed({ ...ok, meter: METER_MAX })).toBe(true);
  });

  it('refuses when the meter is short of the cost', () => {
    expect(snapbackAllowed({ ...ok, meter: SNAPBACK_COST - 1 })).toBe(false);
  });

  it('refuses while the victim is in a super', () => {
    expect(snapbackAllowed({ ...ok, victimInSuper: true })).toBe(false);
  });

  it('refuses while the victim is invulnerable', () => {
    expect(snapbackAllowed({ ...ok, victimInvuln: true })).toBe(false);
  });

  it('refuses when the victim has no living bench hero', () => {
    expect(snapbackAllowed({ ...ok, victimHasLivingBench: false })).toBe(false);
  });
});
