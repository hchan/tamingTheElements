import { describe, expect, it } from 'vitest';
import {
  BONUS_ELEMENTS,
  BONUS_STAGE_TICKS,
  BONUS_TARGETS,
  bonusElementFor,
  bonusStageDone,
  bonusStageDue,
  bonusStageSmash,
  bonusStageStart,
  bonusStageTick,
  bonusTier,
  bonusTierLabel,
  bonusTotalTargets,
} from './bonus-stage-model';

// Mutation audit 1218cf. Equivalent mutants: dropping Number.isInteger in bonusStageDue (non-integers, NaN and Infinity already fail
// tourWins % 3 === 0 or tourWins > 0); the `?? 'ice'` fallback in bonusElementFor is unreachable (index is always in
// range).
describe('bonus-stage-model mutation audit', () => {
  it('stage lasts 20 s of ticks', () => { expect(BONUS_STAGE_TICKS).toBe(1000); });

  it('due on every third win only', () => {
    expect([0, 1, 2, 3, 4, 6, 9].map(bonusStageDue)).toEqual([false, false, false, true, false, true, true]);
    expect(bonusStageDue(-3)).toBe(false);
    expect(bonusStageDue(1.5)).toBe(false);
    expect(bonusStageDue(Number.NaN)).toBe(false);
  });

  it('element cycles Ice, Earth, Fire, Air', () => {
    expect([3, 6, 9, 12, 15, 18].map(bonusElementFor)).toEqual(['ice', 'earth', 'fire', 'air', 'ice', 'earth']);
    expect(bonusElementFor(0)).toBe('ice');
    expect(bonusElementFor(4)).toBe('ice');
    expect(bonusElementFor(6)).toBe('earth');
    expect(BONUS_ELEMENTS).toEqual(['ice', 'earth', 'fire', 'air']);
  });

  it('start state and target totals', () => {
    expect(bonusStageStart('fire')).toEqual({ element: 'fire', ticksLeft: 1000, score: 0, smashed: 0 });
    expect(BONUS_ELEMENTS.map(bonusTotalTargets)).toEqual([10, 10, 10, 10]);
    expect(BONUS_TARGETS.earth).toEqual([{ kind: 'barrel', count: 6 }, { kind: 'crystal', count: 4 }]);
    expect(BONUS_TARGETS.ice[0]).toEqual({ kind: 'crystal', count: 6 });
  });

  it('tick counts down by exactly one and stops at done', () => {
    const s = bonusStageStart('ice');
    expect(bonusStageTick(s).ticksLeft).toBe(999);
    const last = { ...s, ticksLeft: 1 };
    expect(bonusStageDone(last)).toBe(false);
    const end = bonusStageTick(last);
    expect(end.ticksLeft).toBe(0);
    expect(bonusStageDone(end)).toBe(true);
    expect(bonusStageTick(end)).toBe(end);
  });

  it('smash scores 100 per barrel and 250 per crystal, ignored once done', () => {
    let s = bonusStageStart('ice');
    s = bonusStageSmash(s, 'barrel');
    expect([s.score, s.smashed]).toEqual([100, 1]);
    s = bonusStageSmash(s, 'crystal');
    expect([s.score, s.smashed]).toEqual([350, 2]);
    const done = { ...s, ticksLeft: 0 };
    expect(bonusStageSmash(done, 'crystal')).toBe(done);
  });

  it('done when every target smashed, not before', () => {
    const s = bonusStageStart('air');
    expect(bonusStageDone({ ...s, smashed: 9 })).toBe(false);
    expect(bonusStageDone({ ...s, smashed: 10 })).toBe(true);
    const full = { ...s, smashed: 10 };
    expect(bonusStageSmash(full, 'barrel')).toBe(full);
  });

  it('tiers have exact thresholds', () => {
    expect([0, 499, 500, 999, 1000, 1499, 1500, 9999].map(bonusTier)).toEqual(['none', 'none', 'bronze', 'bronze', 'silver', 'silver', 'gold', 'gold']);
  });

  it('tier labels', () => {
    expect((['none', 'bronze', 'silver', 'gold'] as const).map(bonusTierLabel)).toEqual(['No reward', 'Bronze', 'Silver', 'Gold']);
  });
});
