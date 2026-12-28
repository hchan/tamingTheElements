import { describe, expect, it } from 'vitest';
import { climbRung, recordClimbRung } from './climb-record';

const mem = (init?: string) => {
  const m = new Map<string, string>(init === undefined ? [] : [['tte.climb', init]]);
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), m };
};

describe('climb record', () => {
  it('defaults to rung 1 and stores under its own key', () => {
    const s = mem();
    expect(climbRung('2026-S4', s)).toBe(1);
    recordClimbRung('2026-S4', 9, s);
    expect(climbRung('2026-S4', s)).toBe(9);
    expect([...s.m.keys()]).toEqual(['tte.climb']);
  });
  it('starts each season at the bottom and keeps the earlier one, for a clock that was wrong', () => {
    const s = mem();
    recordClimbRung('2026-S4', 9, s);
    expect(climbRung('2027-S1', s)).toBe(1);
    recordClimbRung('2027-S1', 2, s);
    expect(climbRung('2027-S1', s)).toBe(2);
    expect(climbRung('2026-S4', s)).toBe(9);
    recordClimbRung('2026-S4', 10, s);
    expect(climbRung('2027-S1', s)).toBe(2);
  });
  it('keeps only the four seasons written last, and skips a broken older one', () => {
    const s = mem();
    for (const [i, season] of ['2026-S1', '2026-S2', '2026-S3', '2026-S4', '2027-S1'].entries()) recordClimbRung(season, i + 2, s);
    expect(climbRung('2026-S1', s)).toBe(1);
    expect(climbRung('2026-S2', s)).toBe(3);
    const bad = mem(JSON.stringify({ season: '2026-S4', rung: 5, others: [null, { season: '2026-S3', rung: 99 }, { season: '2026-S2', rung: 7 }] }));
    expect(['2026-S4', '2026-S3', '2026-S2'].map((season) => climbRung(season, bad))).toEqual([5, 1, 7]);
  });
  it('ignores bad input and corrupt storage', () => {
    const s = mem('{oops');
    expect(climbRung('2026-S4', s)).toBe(1);
    recordClimbRung('2026-S4', 0, s);
    recordClimbRung('2026-S4', 2.5, s);
    expect(s.m.get('tte.climb')).toBe('{oops');
    expect(climbRung('2026-S4', undefined)).toBe(1);
  });
});
