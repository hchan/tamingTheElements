import { describe, expect, it } from 'vitest';
import { pickDaySubset, runsToday, utcDay } from '../e2e/support/day-subset';

const ITEMS = ['a', 'b', 'c', 'd', 'e', 'f', 'g'];

describe('e2e day subset picker', () => {
  it('gives the same subset for the same day and a different one on the next', () => {
    const o = { day: 20_000, slots: 4, full: false };
    expect(pickDaySubset(ITEMS, o)).toEqual(pickDaySubset(ITEMS, o));
    expect(pickDaySubset(ITEMS, o)).not.toEqual(pickDaySubset(ITEMS, { ...o, day: 20_001 }));
  });
  it('covers every item within `slots` consecutive days, about a quarter per day', () => {
    const seen = new Set<string>();
    for (let d = 20_000; d < 20_004; d++) {
      const day = pickDaySubset(ITEMS, { day: d, slots: 4, full: false });
      expect(day.length).toBeLessThanOrEqual(2);
      day.forEach((x) => seen.add(x));
    }
    expect([...seen].sort()).toEqual(ITEMS);
  });
  it('always runs pinned items', () => {
    for (let d = 20_000; d < 20_004; d++) expect(runsToday(3, { day: d, slots: 4, full: false, pinned: [3] })).toBe(true);
  });
  it('runs everything when full', () => {
    expect(pickDaySubset(ITEMS, { day: 5, slots: 4, full: true })).toEqual(ITEMS);
  });
  it('maps a timestamp to its UTC day', () => {
    expect(utcDay(86_400_000 * 3 + 5)).toBe(3);
  });
});
