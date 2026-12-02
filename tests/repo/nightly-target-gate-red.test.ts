import { describe, expect, it } from 'vitest';
import { chooseTarget } from '../../tools/ci/nightly-target';

const TIP = 'a'.repeat(40);
const GREEN = 'c'.repeat(40);
const RED = 'd'.repeat(40);
const fresh = { tip: TIP, lastGreen: GREEN, lastGreenAgeMs: 3_600_000, commitsBehind: 5, isAncestor: true };

describe('chooseTarget with the PC gate red (nightly-target-last-green-when-red)', () => {
  it('gate red + green 9 h old on main: that green, no precheck, age logged', () => {
    const r = chooseTarget({ ...fresh, lastGreenAgeMs: 9 * 3_600_000, gateRedSha: RED });
    expect(r).toMatchObject({ sha: GREEN, source: 'last-green', precheck: false });
    expect(r.reason).toBe('last PC green ccccccc (age 9.0 h) because gate red at ddddddd');
  });
  it('gate red + no green on main: tip with precheck', () => {
    expect(chooseTarget({ tip: TIP, gateRedSha: RED })).toMatchObject({ sha: TIP, source: 'tip', precheck: true });
    expect(chooseTarget({ ...fresh, isAncestor: false, gateRedSha: RED })).toMatchObject({ sha: TIP, precheck: true });
  });
  it('gate green: a 9 h old green is still stale (unchanged)', () => {
    expect(chooseTarget({ ...fresh, lastGreenAgeMs: 9 * 3_600_000 })).toMatchObject({ sha: TIP, precheck: true });
  });
});
