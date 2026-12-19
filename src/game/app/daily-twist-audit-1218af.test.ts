import { describe, expect, it } from 'vitest';
import { DAILY_TWISTS, dailyTwist } from './daily-twist';

describe('daily-twist audit', () => {
  it('pins the fixed twist table exactly', () => {
    expect(DAILY_TWISTS.map((t) => [t.id, t.label, t.level, t.handicap])).toEqual([
      ['tougher-foe', 'Twist: tougher foe', 'hard', 'even'],
      ['gentle-foe', 'Twist: gentle foe', 'easy', 'even'],
      ['underdog', 'Twist: foe has the edge, but is easy', 'easy', 'enemy-up'],
      ['big-edge', 'Twist: you have the edge, foe is tough', 'hard', 'player-up'],
      ['fair-fight', 'Twist: fair fight', 'normal', 'even'],
    ]);
  });
  it('pins the date to twist mapping', () => {
    const got = ['2026-12-18', '2027-01-01', '2027-03-05', '2026-12-19', '2026-12-20', '2026-12-21'].map((d) => dailyTwist(d).id);
    expect(got).toEqual(['fair-fight', 'tougher-foe', 'big-edge', 'big-edge', 'underdog', 'big-edge']);
  });
  it('returns the table entry itself and rejects bad dates', () => {
    expect(dailyTwist('2026-12-18')).toBe(DAILY_TWISTS[4]);
    expect(() => dailyTwist('2026-13-01')).toThrow();
  });
});
