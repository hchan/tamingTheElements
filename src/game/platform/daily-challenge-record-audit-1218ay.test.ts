import { describe, expect, it } from 'vitest';
import { dailyBest, isDailyDate, recordDailyResult } from './daily-challenge-record';

const KEY = 'tte.dailyChallengeBest';
const mem = (init?: string) => {
  const data = new Map<string, string>(init === undefined ? [] : [[KEY, init]]);
  return { data, getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => { data.set(k, v); } };
};

describe('daily challenge record audit', () => {
  it('isDailyDate checks calendar edges exactly', () => {
    for (const ok of ['2024-02-29', '2000-02-29', '2026-12-31', '2026-01-01', '2026-04-30', '2026-02-28', '2026-01-31']) expect(isDailyDate(ok)).toBe(true);
    for (const bad of ['2026-02-29', '1900-02-29', '2026-04-31', '2026-06-31', '2026-00-10', '2026-13-01', '2026-01-00', '2026-1-01', '2026-01-011', 'x2026-01-01', '']) expect(isDailyDate(bad)).toBe(false);
  });
  it('a win beats a loss at any time; wins by strictly lower time, defeats by longer; ties keep the old record', () => {
    const s = mem();
    const d = '2026-05-05';
    recordDailyResult(d, { won: false, timeSec: 10 }, s);
    recordDailyResult(d, { won: false, timeSec: 20 }, s);
    expect(dailyBest(d, s)).toEqual({ won: false, timeSec: 20 });
    recordDailyResult(d, { won: true, timeSec: 500 }, s);
    expect(dailyBest(d, s)).toEqual({ won: true, timeSec: 500 });
    recordDailyResult(d, { won: false, timeSec: 1 }, s);
    expect(dailyBest(d, s)).toEqual({ won: true, timeSec: 500 });
    s.data.set(KEY, JSON.stringify({ [d]: { won: true, timeSec: 500 }, keep: 1 }));
    recordDailyResult(d, { won: true, timeSec: 500 }, s);
    recordDailyResult(d, { won: true, timeSec: 501 }, s);
    expect(s.data.get(KEY)).toBe(JSON.stringify({ [d]: { won: true, timeSec: 500 }, keep: 1 }));
    recordDailyResult(d, { won: true, timeSec: 499 }, s);
    expect(dailyBest(d, s)).toEqual({ won: true, timeSec: 499 });
  });
  it('rejects invalid dates and results without writing; zero time is valid', () => {
    const s = mem();
    recordDailyResult('2026-02-30', { won: true, timeSec: 5 }, s);
    recordDailyResult('2026-02-01', { won: true, timeSec: -1 }, s);
    recordDailyResult('2026-02-01', { won: true, timeSec: Number.NaN }, s);
    recordDailyResult('2026-02-01', { won: true, timeSec: Infinity }, s);
    recordDailyResult('2026-02-01', { won: 1 as unknown as boolean, timeSec: 5 }, s);
    expect(s.data.size).toBe(0);
    recordDailyResult('2026-02-01', { won: true, timeSec: 0 }, s);
    expect(dailyBest('2026-02-01', s)).toEqual({ won: true, timeSec: 0 });
    expect(dailyBest('2026-02-30', s)).toBeUndefined();
  });
  it('read drops bad entries and extra fields, tolerates junk, keeps other dates', () => {
    const s = mem(JSON.stringify({ '2026-01-01': { won: true, timeSec: 3, extra: 1 }, '2026-01-02': { won: 'y', timeSec: 3 }, '2026-01-03': { won: true, timeSec: -2 }, '2026-01-04': null }));
    expect(dailyBest('2026-01-01', s)).toEqual({ won: true, timeSec: 3 });
    expect(dailyBest('2026-01-02', s)).toBeUndefined();
    expect(dailyBest('2026-01-03', s)).toBeUndefined();
    recordDailyResult('2026-01-05', { won: false, timeSec: 9 }, s);
    expect(JSON.parse(s.data.get(KEY) as string)).toEqual({ '2026-01-01': { won: true, timeSec: 3 }, '2026-01-05': { won: false, timeSec: 9 } });
    for (const junk of ['[]', 'null', '7', '{bad']) expect(dailyBest('2026-01-01', mem(junk))).toBeUndefined();
    expect(dailyBest('2026-01-01', undefined)).toBeUndefined();
    expect(() => { recordDailyResult('2026-01-01', { won: true, timeSec: 1 }, { getItem: () => null, setItem: () => { throw new Error('full'); } }); }).not.toThrow();
  });
});
