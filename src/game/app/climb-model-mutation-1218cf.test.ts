import { describe, expect, it } from 'vitest';
import { CLIMB_RUNGS, climbFloor, climbFoes, climbMove, climbSeason, climbShareLine, climbTier } from './climb-model';

// Mutation audit 1218cf. Equivalent mutant: climbMove's inner Math.min(CLIMB_RUNGS, r + 1) cap is redundant with the
// clamp of r only when r < 20; at r = 20 the cap is what stops the win, and that is pinned below.
describe('climb-model mutation audit', () => {
  it('has 20 rungs', () => { expect(CLIMB_RUNGS).toBe(20); });

  it('tiers split at 6/7 and 14/15', () => {
    expect([1, 6, 7, 14, 15, 20].map(climbTier)).toEqual(['easy', 'easy', 'normal', 'normal', 'hard', 'hard']);
  });

  it('floors are the first rung of each tier, with exact edges', () => {
    expect([1, 6, 7, 14, 15, 20].map(climbFloor)).toEqual([1, 1, 7, 7, 15, 15]);
  });

  it('win goes up one and is capped at the top', () => {
    expect(climbMove(5, true)).toBe(6);
    expect(climbMove(19, true)).toBe(20);
    expect(climbMove(20, true)).toBe(20);
  });

  it('loss goes down one but not below the tier floor', () => {
    expect(climbMove(10, false)).toBe(9);
    expect(climbMove(7, false)).toBe(7);
    expect(climbMove(8, false)).toBe(7);
    expect(climbMove(15, false)).toBe(15);
    expect(climbMove(16, false)).toBe(15);
    expect(climbMove(1, false)).toBe(1);
    expect(climbMove(2, false)).toBe(1);
  });

  it('clamps and floors out-of-range rungs', () => {
    expect(climbMove(0, true)).toBe(2);
    expect(climbMove(-5, false)).toBe(1);
    expect(climbMove(99, false)).toBe(19);
    expect(climbMove(99, true)).toBe(20);
    expect(climbMove(3.9, true)).toBe(4);
    expect(climbMove(8.9, false)).toBe(7);
  });

  it('season id from a date, undefined for text', () => {
    expect(climbSeason('2026-11-05')).toBe('2026-S4');
    expect(climbSeason('2026-01-31')).toBe('2026-S1');
    expect(climbSeason('nope')).toBeUndefined();
  });

  it('foes are fixed per season, 20 long, no mirror, no repeat', () => {
    const foes = climbFoes('2026-S4', [0, 1, 2, 3, 4, 5], 2);
    expect(foes).toEqual([3, 0, 5, 4, 3, 0, 5, 0, 5, 3, 5, 3, 5, 1, 4, 5, 0, 3, 1, 4]);
    expect(foes).toHaveLength(CLIMB_RUNGS);
    expect(climbFoes('2026-S4', [0, 1, 2, 3, 4, 5], 2)).toEqual(foes);
    expect(climbFoes('2026-S1', [0, 1, 2, 3, 4, 5], 2)).not.toEqual(foes);
  });

  it('share line', () => {
    expect(climbShareLine('2026-S4', 12)).toBe('Ladder 2026-S4: rung 12 of 20');
  });
});
