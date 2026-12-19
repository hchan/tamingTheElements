import { describe, expect, it } from 'vitest';
import { DAILY_TWISTS, dailyTwist } from './daily-twist';

// Mutation audit 1218cf. Equivalent mutants: none known; the `undefined` guard in dailyTwist is unreachable (modulo of a
// non-empty table) and is not mutated.
describe('daily-twist mutation audit', () => {
  it('table is exactly five twists with fixed ids, levels and handicaps', () => {
    expect(DAILY_TWISTS.map((t) => [t.id, t.level, t.handicap])).toEqual([
      ['tougher-foe', 'hard', 'even'],
      ['gentle-foe', 'easy', 'even'],
      ['underdog', 'easy', 'enemy-up'],
      ['big-edge', 'hard', 'player-up'],
      ['fair-fight', 'normal', 'even'],
    ]);
  });

  it('labels are exact', () => {
    expect(DAILY_TWISTS.map((t) => t.label)).toEqual([
      'Twist: tougher foe',
      'Twist: gentle foe',
      'Twist: foe has the edge, but is easy',
      'Twist: you have the edge, foe is tough',
      'Twist: fair fight',
    ]);
  });

  it('every twist stays winnable', () => {
    for (const t of DAILY_TWISTS) {
      if (t.handicap === 'enemy-up') expect(t.level).toBe('easy');
      if (t.level === 'hard') expect(['even', 'player-up']).toContain(t.handicap);
    }
  });

  it('picks the pinned twist for known dates (hash of "twist:<date>")', () => {
    const ids = ['2026-01-01', '2026-01-02', '2026-01-03', '2026-01-04', '2026-01-05', '2026-01-06', '2026-12-17'].map((d) => dailyTwist(d).id);
    expect(ids).toEqual(['tougher-foe', 'underdog', 'big-edge', 'big-edge', 'fair-fight', 'gentle-foe', 'gentle-foe']);
  });

  it('is stable and returns the table entry', () => {
    expect(dailyTwist('2026-01-05')).toBe(DAILY_TWISTS[4]);
    expect(dailyTwist('2026-01-05')).toBe(dailyTwist('2026-01-05'));
  });

  it('throws on malformed or impossible dates', () => {
    expect(() => dailyTwist('2026-1-1')).toThrow(/bad date/);
    expect(() => dailyTwist('2026-13-01')).toThrow(/bad date/);
    expect(() => dailyTwist('')).toThrow();
  });
});
