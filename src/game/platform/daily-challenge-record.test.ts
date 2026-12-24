import { describe, expect, it } from 'vitest';
import { dailyBest, isDailyDate, recordDailyResult } from './daily-challenge-record';

function memStore(): Pick<Storage, 'getItem' | 'setItem'> & { data: Map<string, string> } {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v) };
}

const D = '2026-12-10';

describe('daily challenge best record', () => {
  it('is undefined on an empty store', () => {
    expect(dailyBest(D, memStore())).toBeUndefined();
  });

  it('stores the first record', () => {
    const s = memStore();
    recordDailyResult(D, { won: true, timeSec: 80 }, s);
    expect(dailyBest(D, s)).toEqual({ won: true, timeSec: 80 });
    expect(dailyBest('2026-12-11', s)).toBeUndefined();
  });

  it('replaces a worse time with a better one', () => {
    const s = memStore();
    recordDailyResult(D, { won: true, timeSec: 80 }, s);
    recordDailyResult(D, { won: true, timeSec: 60 }, s);
    expect(dailyBest(D, s)).toEqual({ won: true, timeSec: 60 });
  });

  it('keeps a worse time out', () => {
    const s = memStore();
    recordDailyResult(D, { won: true, timeSec: 60 }, s);
    recordDailyResult(D, { won: true, timeSec: 90 }, s);
    expect(dailyBest(D, s)).toEqual({ won: true, timeSec: 60 });
  });

  it('lets a win beat a faster loss, and a loss never beat a win', () => {
    const s = memStore();
    recordDailyResult(D, { won: false, timeSec: 10 }, s);
    recordDailyResult(D, { won: true, timeSec: 120 }, s);
    expect(dailyBest(D, s)).toEqual({ won: true, timeSec: 120 });
    recordDailyResult(D, { won: false, timeSec: 5 }, s);
    expect(dailyBest(D, s)).toEqual({ won: true, timeSec: 120 });
  });

  it('keeps the defeat that lasted longer, and any win over it', () => {
    const s = memStore();
    recordDailyResult(D, { won: false, timeSec: 40 }, s);
    recordDailyResult(D, { won: false, timeSec: 10 }, s);
    expect(dailyBest(D, s)).toEqual({ won: false, timeSec: 40 });
    recordDailyResult(D, { won: false, timeSec: 55 }, s);
    expect(dailyBest(D, s)).toEqual({ won: false, timeSec: 55 });
    recordDailyResult(D, { won: true, timeSec: 99 }, s);
    expect(dailyBest(D, s)).toEqual({ won: true, timeSec: 99 });
  });

  it('gives undefined on bad JSON and recovers on the next record', () => {
    const s = memStore();
    s.data.set('tte.dailyChallengeBest', '{not json');
    expect(dailyBest(D, s)).toBeUndefined();
    recordDailyResult(D, { won: true, timeSec: 70 }, s);
    expect(dailyBest(D, s)).toEqual({ won: true, timeSec: 70 });
  });

  it('does not throw when setItem throws', () => {
    const s = {
      getItem: () => null,
      setItem: () => {
        throw new Error('quota');
      },
    };
    expect(() => { recordDailyResult(D, { won: true, timeSec: 70 }, s); }).not.toThrow();
    expect(dailyBest(D, s)).toBeUndefined();
  });

  it('rejects a malformed date without throwing or storing', () => {
    const s = memStore();
    expect(() => { recordDailyResult('12/10/2026', { won: true, timeSec: 70 }, s); }).not.toThrow();
    recordDailyResult('2026-13-01', { won: true, timeSec: 70 }, s);
    expect(s.data.size).toBe(0);
    expect(dailyBest('nope', s)).toBeUndefined();
  });
});

describe('calendar-valid daily dates', () => {
  it('isDailyDate follows days per month and the Gregorian leap rule', () => {
    for (const d of ['2024-02-29', '2000-02-29', '2026-12-31']) expect(isDailyDate(d)).toBe(true);
    for (const d of ['2025-02-29', '1900-02-29', '2026-02-30', '2026-04-31', '2026-13-01', 'x']) {
      expect(isDailyDate(d)).toBe(false);
    }
  });

  it('stores nothing for an impossible date or a negative time', () => {
    const s = memStore();
    recordDailyResult('2026-02-30', { won: true, timeSec: 5 }, s);
    recordDailyResult(D, { won: true, timeSec: -1 }, s);
    expect(s.data.size).toBe(0);
  });

  it('rejects day 00, ignores a stored non-finite time, and does not rewrite an equal result', () => {
    expect(isDailyDate('2026-01-00')).toBe(false);
    const s = memStore();
    s.data.set('tte.dailyChallengeBest', '{"2026-12-10":{"won":true,"timeSec":1e999}}');
    expect(dailyBest(D, s)).toBeUndefined();
    recordDailyResult(D, { won: true, timeSec: 80 }, s);
    let writes = 0;
    const counting = { getItem: (k: string) => s.getItem(k), setItem: () => { writes += 1; } };
    recordDailyResult(D, { won: true, timeSec: 80 }, counting);
    expect(writes).toBe(0);
  });
});
