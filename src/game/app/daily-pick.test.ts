import { describe, expect, it } from 'vitest';
import { STAGE_CHOICES } from './arcade-pick';
import { dailyChallenge } from './daily-challenge';
import { dailyPick, todayUtc } from './daily-pick';

const dates = Array.from({ length: 120 }, (_, i) => `2026-${String(1 + (i % 12)).padStart(2, '0')}-${String(1 + (i % 28)).padStart(2, '0')}`);

describe('dailyPick', () => {
  it('is stable for a date', () => {
    expect(dailyPick('2026-12-14')).toEqual(dailyPick('2026-12-14'));
  });
  it('uses different seeds for different dates', () => {
    expect(dailyChallenge('2026-12-14').seed).not.toBe(dailyChallenge('2026-12-15').seed);
  });
  it('never picks the player as the enemy and always a known stage', () => {
    for (const d of dates) {
      const p = dailyPick(d);
      expect(p.enemy).not.toBe(p.player);
      expect(STAGE_CHOICES).toContain(p.stage);
    }
  });
  it('varies across dates', () => {
    expect(new Set(dates.map((d) => JSON.stringify(dailyPick(d)))).size).toBeGreaterThan(5);
  });
  it('throws on a bad date', () => {
    expect(() => dailyPick('2026-02-30')).toThrow();
    expect(() => dailyPick('nope')).toThrow();
  });
});

describe('todayUtc', () => {
  it('formats the UTC date', () => {
    expect(todayUtc(0)).toBe('1970-01-01');
    expect(todayUtc(Date.UTC(2026, 11, 14, 23, 59, 59))).toBe('2026-12-14');
  });
});
