import { describe, expect, it } from 'vitest';
import { ARCADE_HERO_MAX_H, ARCADE_HERO_MIN_SCALE, ARCADE_HERO_SCALE, HERO_IMAGE_NAME, arcadeHeroScale, visualBox, wallTuck } from './hero-scale';

describe('hero-scale literal values (audit 1218q)', () => {
  it('pins constants', () => {
    expect([ARCADE_HERO_SCALE, ARCADE_HERO_MAX_H, ARCADE_HERO_MIN_SCALE, HERO_IMAGE_NAME]).toEqual([2, 200, 1.25, 'tteHero']);
  });
  it('scale curve between the clamps', () => {
    expect([40, 80, 100, 125, 160, 200].map(arcadeHeroScale)).toEqual([2, 2, 2, 1.6, 1.25, 1.25]);
    expect(arcadeHeroScale(-5)).toBe(2);
  });
  it('wallTuck clamps into the world', () => {
    expect(wallTuck(-30, 160, 1000)).toBe(0);
    expect(wallTuck(900, 160, 1000)).toBe(840);
    expect(wallTuck(500, 160, 1000)).toBe(500);
    expect(wallTuck(-30, 1000, 1000)).toBe(-30);
  });
  it('visualBox grows about the feet centre, with optional wall tuck', () => {
    const o = { x: 0, y: 0, w: 0, h: 0 };
    expect(visualBox(100, 200, 40, 80, 2, o)).toEqual({ x: 80, y: 120, w: 80, h: 160 });
    expect(visualBox(0, 200, 40, 80, 2, o, 1000)).toEqual({ x: 0, y: 120, w: 80, h: 160 });
    expect(visualBox(990, 200, 40, 80, 2, o, 1000)).toEqual({ x: 920, y: 120, w: 80, h: 160 });
    expect(visualBox(10, 20, 30, 40, 1, o)).toEqual({ x: 10, y: 20, w: 30, h: 40 });
  });
});
