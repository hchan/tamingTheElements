import { describe, expect, it } from 'vitest';
import { DAILY_TWISTS, dailyTwist } from './daily-twist';

const dates = (): string[] => {
  const out: string[] = [];
  for (let m = 1; m <= 12; m++) for (let d = 1; d <= 28; d++) out.push(`2027-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
  return out;
};

describe('dailyTwist', () => {
  it('is deterministic per date', () => {
    expect(dailyTwist('2026-12-17')).toEqual(dailyTwist('2026-12-17'));
  });
  it('has 4 to 6 twists with unique ids and labels', () => {
    expect(DAILY_TWISTS.length).toBeGreaterThanOrEqual(4);
    expect(DAILY_TWISTS.length).toBeLessThanOrEqual(6);
    expect(new Set(DAILY_TWISTS.map((t) => t.id)).size).toBe(DAILY_TWISTS.length);
    for (const t of DAILY_TWISTS) expect(t.label.startsWith('Twist: ')).toBe(true);
  });
  it('covers every twist over a year of dates', () => {
    expect(new Set(dates().map((d) => dailyTwist(d).id))).toEqual(new Set(DAILY_TWISTS.map((t) => t.id)));
  });
  it('never makes the fight unwinnable: an enemy edge only comes with an easy foe', () => {
    for (const t of DAILY_TWISTS) if (t.handicap === 'enemy-up') expect(t.level).toBe('easy');
  });
  it('throws on a malformed date', () => {
    expect(() => dailyTwist('nope')).toThrow();
  });
});
