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
  it('resets when the season changes', () => {
    const s = mem();
    recordClimbRung('2026-S4', 9, s);
    expect(climbRung('2027-S1', s)).toBe(1);
    recordClimbRung('2027-S1', 2, s);
    expect(climbRung('2026-S4', s)).toBe(1);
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
