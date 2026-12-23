import { describe, expect, it } from 'vitest';
import { DAY_MS, responsiveFull } from '../e2e/support/day-subset';
import { WIDE_VIEWPORTS, SMOKE_VIEWPORTS } from '../e2e/support/responsive-viewports';
import { responsiveWideViewports } from '../e2e/support/responsive-wide-pick';

const day = (n: number) => n * DAY_MS + 12_345;

describe('responsiveFull', () => {
  it('reads the flag and SHOT_DIR', () => {
    expect(responsiveFull({})).toBe(false);
    expect(responsiveFull({ TTE_E2E_RESPONSIVE_FULL: '1' })).toBe(true);
    expect(responsiveFull({ SHOT_DIR: '/x' })).toBe(true);
  });
});

describe('responsive-wide viewports', () => {
  it('is stable within a UTC day', () => {
    expect(responsiveWideViewports(day(5), {})).toEqual(
      responsiveWideViewports(day(5) + DAY_MS - 20_000, {}),
    );
  });
  it('rotates two of the six wide widths a day and covers all in 3 days', () => {
    const seen = new Set<string>();
    for (let d = 200; d < 203; d++) {
      const s = responsiveWideViewports(day(d), {});
      expect(s).toHaveLength(2);
      s.forEach((v) => seen.add(v.name));
    }
    expect([...seen].sort()).toEqual(WIDE_VIEWPORTS.map((v) => v.name).sort());
  });
  it('full (flag or SHOT_DIR) runs all six', () => {
    expect(responsiveWideViewports(day(200), { TTE_E2E_RESPONSIVE_FULL: '1' })).toEqual(WIDE_VIEWPORTS);
    expect(responsiveWideViewports(day(201), { SHOT_DIR: '/x' })).toEqual(WIDE_VIEWPORTS);
  });
  it('the pinned smoke widths stay in the P1 spec', () => {
    expect(SMOKE_VIEWPORTS.map((v) => v.w)).toEqual([800, 1280]);
  });
});
