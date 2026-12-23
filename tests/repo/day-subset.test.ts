import { describe, expect, it } from 'vitest';
import { MS_PER_DAY, pickDaySubset, responsiveFull } from '../e2e/support/day-subset';
import { WIDE_VIEWPORTS, SMOKE_VIEWPORTS } from '../e2e/support/responsive-viewports';
import { responsiveWideViewports } from '../e2e/support/responsive-wide-pick';

const items = ['a', 'b', 'c', 'd', 'e', 'f'];
const day = (n: number) => n * MS_PER_DAY + 12_345;

describe('pickDaySubset', () => {
  it('is stable within a UTC day', () => {
    expect(pickDaySubset(items, { nowMs: day(5), perDay: 2 })).toEqual(
      pickDaySubset(items, { nowMs: day(5) + MS_PER_DAY - 20_000, perDay: 2 }),
    );
  });
  it('covers every item within ceil(n/perDay) days and runs perDay a day', () => {
    const seen = new Set<string>();
    for (let d = 100; d < 103; d++) {
      const s = pickDaySubset(items, { nowMs: day(d), perDay: 2 });
      expect(s).toHaveLength(2);
      s.forEach((x) => seen.add(x));
    }
    expect([...seen].sort()).toEqual(items);
  });
  it('always keeps pinned items', () => {
    for (let d = 0; d < 6; d++) {
      const s = pickDaySubset(items, { nowMs: day(d), perDay: 2, pinned: (i) => i === 'a' });
      expect(s).toContain('a');
    }
  });
  it('full returns everything', () => {
    expect(pickDaySubset(items, { nowMs: day(1), perDay: 2, full: true })).toEqual(items);
  });
  it('responsiveFull reads the flag and SHOT_DIR', () => {
    expect(responsiveFull({})).toBe(false);
    expect(responsiveFull({ TTE_E2E_RESPONSIVE_FULL: '1' })).toBe(true);
    expect(responsiveFull({ SHOT_DIR: '/x' })).toBe(true);
  });
});

describe('responsive-wide viewports', () => {
  it('rotates two of the six wide widths a day and covers all in 3 days', () => {
    const seen = new Set<string>();
    for (let d = 200; d < 203; d++) {
      const s = responsiveWideViewports(day(d), {});
      expect(s).toHaveLength(2);
      s.forEach((v) => seen.add(v.name));
    }
    expect([...seen].sort()).toEqual(WIDE_VIEWPORTS.map((v) => v.name).sort());
    expect(responsiveWideViewports(day(200), { TTE_E2E_RESPONSIVE_FULL: '1' })).toEqual(WIDE_VIEWPORTS);
  });
  it('the pinned smoke widths stay in the P1 spec', () => {
    expect(SMOKE_VIEWPORTS.map((v) => v.w)).toEqual([800, 1280]);
  });
});
