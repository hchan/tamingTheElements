import { describe, expect, it } from 'vitest';
import { abyssalPull } from '../fx/hyalia-zephra-abyssor-fx';
import { FX_DRAW_TWEAKS, PULL_TENDRIL_START_PX, applyFxTweak, headingOffset } from './fx-draw-tweaks';

describe('fx draw tweaks (view only)', () => {
  it('pins the table; emberBite is parked and stays as shipped', () => {
    expect(FX_DRAW_TWEAKS.cinderSpray).toMatchObject({ scale: 1.5, minAlpha: 1, alphaMul: 1, additive: true });
    expect(FX_DRAW_TWEAKS.abyssFlash).toMatchObject({ scale: 1.28, alphaMul: 0.9, additive: true });
    expect(FX_DRAW_TWEAKS.emberBite).toBeUndefined();
  });
  it('scales the drawn size and lifts the spray to full alpha', () => {
    expect(applyFxTweak('cinderSpray', 20, 20, 0.5)).toEqual({ w: 30, h: 30, alpha: 1, additive: true });
  });
  it('keeps abyssFlash fade (times 0.9) and leaves other sprites untouched', () => {
    expect(applyFxTweak('abyssFlash', 100, 100, 0.4)).toMatchObject({ w: 128, h: 128, alpha: 0.4 * 0.9 });
    expect(applyFxTweak('emberBite', 48, 34, 0.7)).toEqual({ w: 48, h: 34, alpha: 0.7, additive: false });
  });

  it('abyssalPull sprite is drawn 1.5x with a pale halo, above the caster (depth 400)', () => {
    expect(FX_DRAW_TWEAKS.abyssalPull).toMatchObject({ scale: 1.5, alphaMul: 0.95, additive: false, haloFill: 0xbff4f0, haloAlpha: 0.85, haloScale: 1.35, depth: 400 });
    expect(applyFxTweak('abyssalPull', 44, 44, 1)).toEqual({ w: 66, h: 66, alpha: 0.95, additive: false });
  });
  it('abyssalPull tendril starts away from the caster, tip unchanged', () => {
    const t = abyssalPull(0, 0, 0, 10, false);
    expect(t?.tendril[0]).toBeGreaterThanOrEqual(PULL_TENDRIL_START_PX);
    expect(abyssalPull(0, 0, 4, 10, false)?.tendril[0]).toBeLessThanOrEqual(-PULL_TENDRIL_START_PX);
    expect(t?.tip.x).toBe(abyssalPull(0, 0, 0, 10, false)?.tip.x);
  });

  it('forgeGore turns to the heading, sits 20 px ahead and is drawn 15% smaller', () => {
    expect(FX_DRAW_TWEAKS.forgeGore).toMatchObject({ scale: 0.85, headingRotate: true, forwardPx: 20 });
    expect(applyFxTweak('forgeGore', 70, 80, 1)).toMatchObject({ w: 59.5, h: 68 });
    expect(headingOffset(0, 20)).toEqual({ dx: 20, dy: 0 });
    expect(headingOffset(4, 20)).toEqual({ dx: -20, dy: 0 });
    expect(headingOffset(2, 20).dy).toBe(-20);
    expect(headingOffset(7, 20).dx).toBeCloseTo(14.14, 1);
    expect(headingOffset(7, 20).dy).toBeCloseTo(14.14, 1);
  });
});
