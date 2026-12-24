import { describe, expect, it } from 'vitest';
import {
  BONUS_ELEMENTS, BONUS_STAGE_TICKS, BONUS_TARGETS, bonusElementFor, bonusStageDone, bonusStageDue, bonusStageSmash,
  bonusStageStart, bonusStageTick, bonusTier, bonusTierLabel, bonusTotalTargets,
} from './bonus-stage-model';

describe('bonus stage model', () => {
  it('is due after every third win', () => {
    expect([0, 1, 2, 3, 4, 6, 7, 9].map(bonusStageDue)).toEqual([false, false, false, true, false, true, false, true]);
    expect(bonusStageDue(-3)).toBe(false);
    expect(bonusStageDue(1.5)).toBe(false);
  });
  it('cycles elements', () => {
    expect([3, 6, 9, 12, 15].map(bonusElementFor)).toEqual(['ice', 'earth', 'fire', 'air', 'ice']);
  });
  it('every element has targets', () => {
    for (const e of BONUS_ELEMENTS) expect(BONUS_TARGETS[e].length, e).toBeGreaterThan(0);
  });
  it('times out in ticks', () => {
    let s = bonusStageStart('fire');
    for (let i = 0; i < BONUS_STAGE_TICKS; i++) s = bonusStageTick(s);
    expect(bonusStageDone(s)).toBe(true);
    expect(bonusStageSmash(s, 'barrel').score).toBe(0);
  });
  it('scores smashes and ends when all are smashed', () => {
    let s = bonusStageStart('earth');
    s = bonusStageSmash(s, 'crystal');
    expect(s.score).toBe(250);
    for (let i = 1; i < bonusTotalTargets('earth'); i++) s = bonusStageSmash(s, 'barrel');
    expect(bonusStageDone(s)).toBe(true);
  });
  it('a perfect clear earns Gold in every element', () => {
    for (const e of BONUS_ELEMENTS) {
      let s = bonusStageStart(e);
      for (const t of BONUS_TARGETS[e]) for (let i = 0; i < t.count; i++) s = bonusStageSmash(s, t.kind);
      expect(bonusStageDone(s), e).toBe(true);
      expect(bonusTier(s.score), e).toBe('gold');
    }
  });
  it('maps scores to bronze, silver and gold tiers with a label', () => {
    expect([0, 499, 500, 1000, 1500, 9999].map(bonusTier)).toEqual(['none', 'none', 'bronze', 'silver', 'gold', 'gold']);
    expect(bonusTierLabel('gold')).toBe('Gold');
  });
});
