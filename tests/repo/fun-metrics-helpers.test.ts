import { describe, expect, it } from 'vitest';
import { TrapKind } from '../../src/core/data/arcade';
import { countTrapTrigger, percentile, r3, summariseDamage } from '../../tools/sim/fun-metrics-helpers';
import { percentile as reExported } from '../../tools/sim/fun-metrics';

describe('fun-metrics helpers', () => {
  it('percentile picks the sorted index and handles empty input', () => {
    expect(percentile([], 0.5)).toBe(0);
    expect(percentile([5, 1, 3], 0.5)).toBe(3);
    expect(percentile([5, 1, 3], 0.9)).toBe(5);
    expect(percentile([5, 1, 3], 0)).toBe(1);
  });

  it('fun-metrics re-exports percentile', () => {
    expect(reExported).toBe(percentile);
  });

  it('r3 rounds to three decimals', () => {
    expect(r3(1.23456)).toBe(1.235);
    expect(r3(2)).toBe(2);
  });

  it('countTrapTrigger splits hit, expiry (puddle vs other) and douse', () => {
    const c = { trapHits: 0, trapTimeouts: 0, trapPuddleDryups: 0, trapDouses: 0 };
    countTrapTrigger(c, 0, undefined);
    countTrapTrigger(c, 1, TrapKind.puddle);
    countTrapTrigger(c, 1, undefined);
    countTrapTrigger(c, 2, undefined);
    expect(c).toEqual({ trapHits: 1, trapTimeouts: 1, trapPuddleDryups: 1, trapDouses: 1 });
  });

  it('summariseDamage gives diversity and top share', () => {
    expect(summariseDamage({})).toEqual({ damageByAbility: {}, diversity: 0, topSourceShare: 0 });
    const s = summariseDamage({ a: 50, b: 50 });
    expect(s.diversity).toBe(2);
    expect(s.topSourceShare).toBe(0.5);
    expect(s.damageByAbility).toEqual({ a: 50, b: 50 });
  });
});
