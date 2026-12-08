import { describe, expect, it } from 'vitest';
import { FLOOR_VEIL_ALPHA, floorVeilColor } from './terrain-tiles';
import { WARN_OUTLINE } from './hazard-look';

// arena-floor-contrast-air-water: (a) darker, less saturated water and air floor tones, (b) firmer telegraph borders on water and air.
// OLD_* are the values before this change (the veil was the stage edge colour; the outline was 6 / 0.5 / 3 / 1 water, 6 / 0.25 / 2 / 0.3 gale).
const OLD_VEIL: Readonly<Record<number, number>> = { 2: 0x2d4952, 4: 0x3b425a };
const OLD_OUTLINE: Readonly<Record<number, readonly number[]>> = { 2: [6, 0.5, 3, 1], 4: [6, 0.25, 3, 0.6] }; // gale: main's GALE_WARN look (arena-floor-air-echo-contrast), the baseline for this change

const hsv = (c: number): { s: number; v: number } => {
  const r = (c >> 16) & 255, g = (c >> 8) & 255, b = c & 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
  return { s: mx === 0 ? 0 : (mx - mn) / mx, v: mx / 255 };
};
const lum = (c: number): number => 0.2126 * ((c >> 16) & 255) + 0.7152 * ((c >> 8) & 255) + 0.0722 * (c & 255);

describe('air and water floor contrast', () => {
  for (const stage of [2, 4]) {
    it(`stage ${String(stage)} veil is darker and less saturated than before, and is applied`, () => {
      const now = floorVeilColor(stage);
      const old = OLD_VEIL[stage] ?? 0;
      expect(lum(now)).toBeLessThan(lum(old));
      expect(hsv(now).s).toBeLessThan(hsv(old).s);
      expect(FLOOR_VEIL_ALPHA[stage - 1]).toBeGreaterThanOrEqual(stage === 4 ? 0.6 : 0.3);
    });
    it(`kind ${String(stage)} telegraph border is wider and firmer than before`, () => {
      const [uw, ua, lw, la] = WARN_OUTLINE[stage] ?? [0, 0, 0, 0];
      const [ouw, oua, olw, ola] = OLD_OUTLINE[stage] ?? [0, 0, 0, 0];
      expect(uw).toBeGreaterThan(ouw ?? 0);
      expect(ua).toBeGreaterThan(oua ?? 0);
      expect(la).toBeGreaterThanOrEqual(ola ?? 0);
      expect(lw).toBeGreaterThanOrEqual(olw ?? 0);
      if (stage === 4) {
        expect(lw).toBeGreaterThanOrEqual(3);
        expect(la).toBeGreaterThanOrEqual(0.6);
      }
      expect(uw + lw).toBeGreaterThan((ouw ?? 0) + (olw ?? 0));
    });
  }
  it('fire and earth outlines are unchanged', () => {
    expect(WARN_OUTLINE[1]).toEqual([6, 0.5, 3, 1]);
    expect(WARN_OUTLINE[3]).toEqual([6, 0.5, 3, 1]);
  });
});
