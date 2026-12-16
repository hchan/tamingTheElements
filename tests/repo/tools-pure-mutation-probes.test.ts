// Cases added after mutating tools/sim pure helpers (mutation-probe-tools-gen-1216): each survived the sibling tests.
import { describe, expect, it } from 'vitest';
import { percentile, summariseDamage } from '../../tools/sim/fun-metrics-helpers';
import { simFlagOverrideLabel, parseSimFlagOverride } from '../../tools/sim/sim-flag-override';

describe('tools pure helpers: mutation survivors', () => {
  it('percentile at p = 1 clamps to the last element', () => {
    expect(percentile([5, 1, 3], 1)).toBe(5);
  });
  it('summariseDamage handles uneven shares and an all-zero total', () => {
    const s = summariseDamage({ a: 75, b: 25 });
    expect(s.diversity).toBe(1.6);
    expect(s.topSourceShare).toBe(0.75);
    expect(summariseDamage({ a: 0, b: 0 })).toEqual({ damageByAbility: { a: 0, b: 0 }, diversity: 0, topSourceShare: 0 });
  });
  it('parseSimFlagOverride accepts =on and =1 as true', () => {
    expect(parseSimFlagOverride('withSummons=on, withOverTime=1')).toEqual({ withSummons: true, withOverTime: true });
  });
  it('simFlagOverrideLabel normalizes to name=1|0 in parse order', () => {
    expect(simFlagOverrideLabel(undefined)).toBeUndefined();
    expect(simFlagOverrideLabel(' ')).toBeUndefined();
    expect(simFlagOverrideLabel('withSummons=off,withOverTime')).toBe('withSummons=0,withOverTime=1');
  });
});
