import { describe, expect, it } from 'vitest';
import {
  BONUS_STAGE_TICKS, BONUS_TARGETS, bonusElementFor, bonusStageDone, bonusStageSmash, bonusStageStart, bonusStageTick,
  bonusStageDue, bonusTier, bonusTierLabel, bonusTotalTargets,
} from './bonus-stage-model';

describe('bonus-stage-model audit', () => {
  it('pins due wins, element cycle and stage length', () => {
    expect([0, 1, 2, 3, 4, 6, 9, -3].map(bonusStageDue)).toEqual([false, false, false, true, false, true, true, false]);
    expect(bonusStageDue(1.5)).toBe(false);
    expect([3, 6, 9, 12, 15, 0, 1].map(bonusElementFor)).toEqual(['ice', 'earth', 'fire', 'air', 'ice', 'ice', 'ice']);
    expect(BONUS_STAGE_TICKS).toBe(1000);
  });
  it('pins start state and target totals', () => {
    expect(bonusStageStart('fire')).toEqual({ element: 'fire', ticksLeft: 1000, score: 0, smashed: 0 });
    expect((['ice', 'earth', 'fire', 'air'] as const).map(bonusTotalTargets)).toEqual([10, 10, 10, 10]);
    expect(BONUS_TARGETS.ice[0]).toEqual({ kind: 'crystal', count: 6 });
  });
  it('ticks down by one and stops when done', () => {
    const s = bonusStageTick(bonusStageStart('ice'));
    expect(s.ticksLeft).toBe(999);
    const e = { ...s, ticksLeft: 0 };
    expect(bonusStageDone(e)).toBe(true);
    expect(bonusStageDone({ ...s, ticksLeft: 1 })).toBe(false);
    expect(bonusStageTick(e)).toBe(e);
  });
  it('scores 100 per barrel, 250 per crystal, ends when all smashed', () => {
    let s = bonusStageStart('earth');
    s = bonusStageSmash(s, 'barrel');
    s = bonusStageSmash(s, 'crystal');
    expect(s).toMatchObject({ score: 350, smashed: 2 });
    const all = { ...s, smashed: 10 };
    expect(bonusStageDone(all)).toBe(true);
    expect(bonusStageDone({ ...s, smashed: 9 })).toBe(false);
    expect(bonusStageSmash(all, 'crystal')).toBe(all);
  });
  it('pins tier boundaries and labels', () => {
    expect([0, 499, 500, 999, 1000, 1499, 1500, 5000].map(bonusTier)).toEqual(['none', 'none', 'bronze', 'bronze', 'silver', 'silver', 'gold', 'gold']);
    expect((['none', 'bronze', 'silver', 'gold'] as const).map(bonusTierLabel)).toEqual(['No reward', 'Bronze', 'Silver', 'Gold']);
  });
});
