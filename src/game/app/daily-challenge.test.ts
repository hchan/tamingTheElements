import { describe, expect, it } from 'vitest';
import { dailyChallenge, dailyShareLine } from './daily-challenge';

describe('dailyChallenge', () => {
  it('gives the same seed for the same date', () => {
    expect(dailyChallenge('2026-12-10')).toEqual(dailyChallenge('2026-12-10'));
  });
  it('gives different seeds for adjacent dates', () => {
    expect(dailyChallenge('2026-12-10').seed).not.toBe(dailyChallenge('2026-12-11').seed);
  });
  it('throws on a bad date', () => {
    for (const bad of ['', '2026-1-1', '20261210', '2026-13-01', '2026-12-00', 'abc']) {
      expect(() => dailyChallenge(bad)).toThrow();
    }
  });
  it('pins one seed', () => {
    expect(dailyChallenge('2026-12-10').seed).toBe(PINNED);
  });
  it('share line has no banned word', () => {
    const { label } = dailyChallenge('2026-12-10');
    for (const r of [{ won: true, timeSec: 41.6 }, { won: false, timeSec: 9 }]) {
      expect(dailyShareLine(label, r)).not.toMatch(/classic|arcade|ruleset|capture/i);
    }
    expect(dailyShareLine(label, { won: true, timeSec: 41.6 })).toBe('Daily Challenge 2026-12-10: Victory in 42s');
  });
});
const PINNED = 3256950789;

describe('dailyChallenge calendar dates', () => {
  it('throws on an impossible calendar date', () => {
    expect(() => dailyChallenge('2026-02-30')).toThrow('month or day out of range');
  });
});
