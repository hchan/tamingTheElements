import { describe, expect, it } from 'vitest';
import { SNAPBACK_COST, SNAPBACK_RECOVERY_TICKS, snapbackAllowed } from './arcade-snapback';

const ok = { meter: 1000, victimInSuper: false, victimInvuln: false, victimHasLivingBench: true };

describe('snapback exact values (audit 1218ah)', () => {
  it('pins cost and recovery', () => {
    expect(SNAPBACK_COST).toBe(1000);
    expect(SNAPBACK_RECOVERY_TICKS).toBe(60);
  });
  it('meter boundaries are exact: 999 refused, 1000 and 3000 allowed, 3001 refused', () => {
    expect(snapbackAllowed({ ...ok, meter: 999 })).toBe(false);
    expect(snapbackAllowed(ok)).toBe(true);
    expect(snapbackAllowed({ ...ok, meter: 3000 })).toBe(true);
    expect(snapbackAllowed({ ...ok, meter: 3001 })).toBe(false);
  });
});
