import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { DAY_MS, runsOnDay, utcDay } from '../e2e/support/day-subset';

// status-ring.spec.ts took 458 s; it now runs a UTC-day third of its cases (e2e-status-ring-rotate-1223).
const spec = readFileSync('tests/e2e/status-ring.spec.ts', 'utf8');
const cases = [...(/RING_CASES = \[([^\]]*)\]/.exec(spec)?.[1] ?? '').matchAll(/'([^']+)'/g)].map((m) => m[1] ?? '');
const parts = Number(/RING_PARTS = (\d+)/.exec(spec)?.[1]);

describe('status-ring day rotation', () => {
  it('gates every case on runCase and reads the FULL flag', () => {
    expect(cases.length).toBeGreaterThanOrEqual(6);
    expect(spec).toContain('TTE_E2E_STATUS_RING_FULL');
    for (const c of ['state', 'plates-lazy', 'water-slow']) expect(spec).toContain(`runCase('${c}')`);
    expect(spec).toContain('runCase(`tiles-${side}`)');
    expect(parts).toBeGreaterThanOrEqual(2);
  });

  it('picks the same subset on the same day and about a third of the cases', () => {
    const day = utcDay(Date.UTC(2026, 11, 23, 5));
    const pick = (): number[] => cases.map((_, i) => i).filter((i) => runsOnDay(i, day, parts, false));
    expect(pick()).toEqual(pick());
    expect(utcDay(Date.UTC(2026, 11, 23, 23) + 3_599_000)).toBe(day);
    expect(pick().length).toBeLessThanOrEqual(Math.ceil(cases.length / parts));
    expect(pick().length).toBeGreaterThan(0);
  });

  it('covers every case exactly once over the rotation period', () => {
    const base = utcDay(Date.UTC(2026, 11, 23));
    for (let start = base; start < base + 5; start++) {
      const hits = cases.map(() => 0);
      for (let d = start; d < start + parts; d++) cases.forEach((_, i) => { if (runsOnDay(i, d, parts, false)) hits[i] = (hits[i] ?? 0) + 1; });
      expect(hits).toEqual(cases.map(() => 1));
    }
    expect(utcDay(DAY_MS * 3)).toBe(3);
  });

  it('runs every case with the FULL flag', () => {
    for (let d = 0; d < parts; d++) expect(cases.every((_, i) => runsOnDay(i, d, parts, true))).toBe(true);
  });
});
