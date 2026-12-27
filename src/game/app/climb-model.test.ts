import { describe, expect, it } from 'vitest';
import { CLIMB_RUNGS, climbFloor, climbFoes, climbMove, climbSeason, climbShareLine, climbTier, climbYouUp } from './climb-model';

describe('climb model', () => {
  it('has tiers easy 1-6, normal 7-14, hard 15-20', () => {
    const tiers = Array.from({ length: CLIMB_RUNGS }, (_, i) => climbTier(i + 1));
    expect(tiers.filter((t) => t === 'easy')).toHaveLength(6);
    expect(tiers.filter((t) => t === 'normal')).toHaveLength(8);
    expect(tiers.filter((t) => t === 'hard')).toHaveLength(6);
    expect([climbTier(6), climbTier(7), climbTier(14), climbTier(15)]).toEqual(['easy', 'normal', 'normal', 'hard']);
  });
  it('gives the player the edge on the first two Normal rungs only', () => {
    const rungs = Array.from({ length: CLIMB_RUNGS }, (_, i) => i + 1);
    expect(rungs.filter(climbYouUp)).toEqual([7, 8]);
  });
  it('floors are 1, 7 and 15 (the first rung of each tier)', () => {
    expect([1, 6, 7, 14, 15, 20].map(climbFloor)).toEqual([1, 1, 7, 7, 15, 15]);
  });
  it('a win goes up one and caps at the top', () => {
    expect(climbMove(5, true)).toBe(6);
    expect(climbMove(6, true)).toBe(7);
    expect(climbMove(20, true)).toBe(20);
  });
  it('a loss goes down one but never below the tier floor', () => {
    expect(climbMove(12, false)).toBe(11);
    expect(climbMove(7, false)).toBe(7);
    expect(climbMove(15, false)).toBe(15);
    expect(climbMove(16, false)).toBe(15);
    expect(climbMove(1, false)).toBe(1);
    expect(climbMove(3, false)).toBe(2);
  });
  it('foes are fixed per season, differ across seasons, and avoid the player and repeats', () => {
    const pool = [0, 1, 2, 3, 4, 5, 6, 7];
    const a = climbFoes('2026-S4', pool, 2);
    expect(a).toHaveLength(CLIMB_RUNGS);
    expect(climbFoes('2026-S4', pool, 2)).toEqual(a);
    expect(climbFoes('2027-S1', pool, 2)).not.toEqual(a);
    expect(a).not.toContain(2);
    a.forEach((f, i) => { expect(f).not.toBe(a[i - 1]); });
  });
  it('season id and share line', () => {
    expect(climbSeason('2026-12-16')).toBe('2026-S4');
    expect(climbSeason('nope')).toBeUndefined();
    expect(climbShareLine('2026-S4', 12)).toBe('Ladder 2026-S4: rung 12 of 20');
  });
});
