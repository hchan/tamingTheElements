import { describe, expect, it } from 'vitest';
import { dailyBestLine, saveDailyResult } from './daily-best-line';

function fakeStore(): Pick<Storage, 'getItem' | 'setItem'> {
  const m = new Map<string, string>();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => void m.set(k, v) };
}

describe('daily best line', () => {
  const d = '2026-12-10';
  it('says no result when empty', () => {
    expect(dailyBestLine(d, fakeStore())).toBe('No result yet today.');
  });
  it('a loss then a win gives the Victory line', () => {
    const s = fakeStore();
    expect(saveDailyResult(d, { won: false, timeSec: 30 }, s)).toBe('Daily Challenge 2026-12-10: Defeat in 30s');
    expect(saveDailyResult(d, { won: true, timeSec: 50 }, s)).toBe('Daily Challenge 2026-12-10: Victory in 50s');
    expect(dailyBestLine(d, s)).toBe('Daily Challenge 2026-12-10: Victory in 50s');
  });
  it('a slower win does not replace a faster one', () => {
    const s = fakeStore();
    saveDailyResult(d, { won: true, timeSec: 40 }, s);
    expect(saveDailyResult(d, { won: true, timeSec: 70 }, s)).toBe('Daily Challenge 2026-12-10: Victory in 40s');
  });
  it('returns undefined on a bad date', () => {
    const s = fakeStore();
    expect(dailyBestLine('nope', s)).toBeUndefined();
    expect(saveDailyResult('2026-13-01', { won: true, timeSec: 1 }, s)).toBeUndefined();
  });
});
