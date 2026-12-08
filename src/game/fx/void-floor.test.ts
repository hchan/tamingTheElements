import { describe, expect, it } from 'vitest';
import { VOID_FLOOR_BANDS, voidFloorBands, voidPoolAlpha, voidPoolRings } from './void-floor';

describe('void floor geometry', () => {
  it('bands tile the floor from the wall to the bottom without gaps and darken', () => {
    const bands = voidFloorBands(184, 720);
    expect(bands).toHaveLength(VOID_FLOOR_BANDS);
    let y = 184;
    for (const b of bands) { expect(b.y).toBe(y); expect(b.h).toBeGreaterThan(0); y += b.h; }
    expect(y).toBe(720);
    const lum = (c: number): number => (c >> 16) + ((c >> 8) & 255) + (c & 255);
    expect(lum(bands[0]?.color ?? 0)).toBeGreaterThan(lum(bands[bands.length - 1]?.color ?? 0));
  });
  it('band colours pin the shared mix: first is the top violet, last the bottom, band 5 a fixed blend', () => {
    const bands = voidFloorBands(184, 720);
    expect(bands[0]?.color).toBe(0x120a22);
    expect(bands[5]?.color).toBe(0x0c0717);
    expect(bands[VOID_FLOOR_BANDS - 1]?.color).toBe(0x05030a);
  });
  it('pool rings nest from widest and faintest to the bright core', () => {
    const rings = voidPoolRings(1920);
    rings.slice(1).forEach((r, i) => {
      expect(r.rx).toBeLessThan(rings[i]?.rx ?? 0);
      expect(r.alpha).toBeGreaterThan(rings[i]?.alpha ?? 1);
    });
  });
  it('the pool breathes within 0.8 to 1 and holds still under reduced motion', () => {
    for (let ms = 0; ms < 5000; ms += 97) expect(voidPoolAlpha(ms, false)).toBeGreaterThanOrEqual(0.8);
    expect(voidPoolAlpha(1234, true)).toBe(1);
  });
});
