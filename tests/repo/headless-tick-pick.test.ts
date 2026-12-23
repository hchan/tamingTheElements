import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { pickCases, ROTATE_DAYS, utcDayNumber, wantsAll, type TickCase } from '../e2e/support/headless-tick-pick';

const cases: TickCase[] = ['a', 'b', 'c', 'd', 'e'].map((name) => ({ name }));

describe('headless-tick-pick', () => {
  it('runs every case at least once in any ROTATE_DAYS consecutive days', () => {
    for (let start = 0; start < 10; start++) {
      const seen = new Set<string>();
      for (let d = start; d < start + ROTATE_DAYS; d++) pickCases(cases, d, false).forEach((n) => seen.add(n));
      expect([...seen].sort()).toEqual(['a', 'b', 'c', 'd', 'e']);
    }
  });
  it('runs fewer than all cases on a day, so the spec is shorter', () => {
    for (let d = 0; d < 6; d++) expect(pickCases(cases, d, false).length).toBeLessThan(cases.length);
  });
  it('runs pinned cases every day and all cases when asked', () => {
    const pinned = [{ name: 'p', pinned: true }, ...cases];
    for (let d = 0; d < 6; d++) expect(pickCases(pinned, d, false)).toContain('p');
    expect(pickCases(cases, 0, true)).toHaveLength(cases.length);
  });
  it('is wired into the spec: every test is gated by the picker', () => {
    const src = readFileSync('tests/e2e/headless-fixed-tick-shots.spec.ts', 'utf8');
    expect(src).toContain("from './support/headless-tick-pick'");
    // Each `test(` line (the count tools/ci/e2e-durations.json srcTests records) follows its own `if (when(...))` line.
    expect(src.match(/^\s*if \(when\(.*\)\)\n\s*test\(/gm)).toHaveLength(4);
    expect(src.match(/^\s*test\(/gm)).toHaveLength(4);
  });
  it('derives the UTC day and the full-run switches', () => {
    expect(utcDayNumber(new Date('1970-01-02T23:59:59Z'))).toBe(1);
    expect(wantsAll({})).toBe(false);
    expect(wantsAll({ TTE_E2E_HEADLESS_TICK_FULL: '1' })).toBe(true);
    expect(wantsAll({ SHOT_DIR: '.scratch/x' })).toBe(true);
  });
});
