import { describe, expect, it } from 'vitest';
import { fireBlastFxStrength, trailFade, impactFade, FADE_FLOOR } from '../fx/fire-blast-fade';
import { clamp01 } from './clamp01';
import { displayScaleOf } from './display-scale';
import {
  arcadeHeroScale, wallTuck, visualBox, clampSpanX, wallSettleX, bodyAnchor, ARCADE_HERO_SCALE, ARCADE_HERO_MIN_SCALE,
} from './hero-scale';

/** Mutation probes (mutation-probe-views-fx-3-1216): exact values and boundaries the sibling tests only check by direction. */
describe('fire blast fade exact values', () => {
  it('strength is alpha per mille clamped to the floor and 1', () => {
    expect(fireBlastFxStrength(undefined)).toBe(1);
    expect(fireBlastFxStrength(Number.NaN)).toBe(1);
    expect(fireBlastFxStrength(Infinity)).toBe(1);
    expect(fireBlastFxStrength(1000)).toBe(1);
    expect(fireBlastFxStrength(5000)).toBe(1);
    expect(fireBlastFxStrength(600)).toBe(0.6);
    expect(fireBlastFxStrength(350)).toBe(FADE_FLOOR);
    expect(fireBlastFxStrength(100)).toBe(FADE_FLOOR);
    expect(FADE_FLOOR).toBe(0.35);
  });
  it('trail and impact multipliers are exact at 0, half and 1', () => {
    expect(trailFade(1)).toEqual({ alpha: 1, size: 1 });
    expect(trailFade(0.5)).toEqual({ alpha: 0.5, size: 0.8 });
    expect(trailFade(0)).toEqual({ alpha: 0, size: 0.6 });
    expect(impactFade(1)).toEqual({ count: 1, size: 1, alpha: 1 });
    expect(impactFade(0.5)).toEqual({ count: 0.7, size: 0.8, alpha: 0.5 });
    expect(impactFade(0)).toEqual({ count: 0.4, size: 0.6, alpha: 0 });
  });
});

describe('clamp01 and display scale', () => {
  it('clamps at both ends and passes the ends through', () => {
    expect([-0.5, 0, 0.25, 1, 1.5].map(clamp01)).toEqual([0, 0, 0.25, 1, 1]);
  });
  it('lists zephra and wispera and falls back to 1 (also for inherited keys)', () => {
    expect(displayScaleOf('zephra')).toBe(1.15);
    expect(displayScaleOf('wispera')).toBe(1.5);
    expect(displayScaleOf('fiara')).toBe(1);
    expect(displayScaleOf('toString')).toBe(1);
  });
});

describe('hero scale exact values', () => {
  it('arcade scale is 2 for a normal box, shrinks to 200 / h and floors at 1.25', () => {
    expect(arcadeHeroScale(0)).toBe(ARCADE_HERO_SCALE);
    expect(arcadeHeroScale(-5)).toBe(ARCADE_HERO_SCALE);
    expect(arcadeHeroScale(80)).toBe(2);
    expect(arcadeHeroScale(100)).toBe(2);
    expect(arcadeHeroScale(125)).toBe(1.6);
    expect(arcadeHeroScale(160)).toBe(1.25);
    expect(arcadeHeroScale(400)).toBe(ARCADE_HERO_MIN_SCALE);
  });
  it('wallTuck keeps the span inside the world and leaves a too-wide box alone', () => {
    expect(wallTuck(-10, 50, 300)).toBe(0);
    expect(wallTuck(280, 50, 300)).toBe(250);
    expect(wallTuck(100, 50, 300)).toBe(100);
    expect(wallTuck(5, 300, 300)).toBe(5);
    expect(wallTuck(5, 299, 300)).toBe(1);
  });
  it('visualBox grows about the feet centre and tucks only with a world width', () => {
    const out = { x: 0, y: 0, w: 0, h: 0 };
    expect(visualBox(100, 200, 40, 80, 2, out)).toEqual({ x: 80, y: 120, w: 80, h: 160 });
    expect(visualBox(0, 200, 40, 80, 2, out, 300)).toEqual({ x: 0, y: 120, w: 80, h: 160 });
    expect(visualBox(100, 200, 40, 80, 1, out, 300)).toEqual({ x: 100, y: 200, w: 40, h: 80 });
  });
  it('clampSpanX shifts inward from either wall and gives up on a wide span', () => {
    expect(clampSpanX(-5, 20, 0, 100)).toBe(5);
    expect(clampSpanX(90, 110, 0, 100)).toBe(-10);
    expect(clampSpanX(10, 20, 0, 100)).toBe(0);
    expect(clampSpanX(0, 100, 0, 100)).toBe(0);
    expect(clampSpanX(-5, 90, 0, 100)).toBe(5);
  });
  it('wallSettleX pulls outward by the gap minus the sim distance, on each side', () => {
    expect(wallSettleX(0, 90, 0, 100, 0, 100)).toBe(10);
    expect(wallSettleX(0, 90, 0, 100, 0, 95)).toBe(5);
    expect(wallSettleX(0, 90, 0, 100, 0, 90)).toBe(0);
    expect(wallSettleX(10, 100, 0, 100, 0, 150)).toBe(-10);
    expect(wallSettleX(10, 100, 0, 100, 0, 110)).toBe(-10);
    expect(wallSettleX(10, 100, 0, 100, 5, 110)).toBe(-5);
    expect(wallSettleX(10, 100, 0, 100, -20, 110)).toBe(-10);
    expect(wallSettleX(0, 100, 0, 100, 0, 50)).toBe(0);
    expect(wallSettleX(-3, 50, 0, 100, 0, 50)).toBe(3);
  });
  it('bodyAnchor is the box centre at k = 1 and the grown box centre at k = 2', () => {
    const out = { x: 0, y: 0, size: 0, top: 0 };
    expect(bodyAnchor(100, 200, 40, 80, 1, out)).toEqual({ x: 120, y: 240, size: 40, top: 200 });
    expect(bodyAnchor(100, 200, 40, 80, 2, out)).toEqual({ x: 120, y: 200, size: 80, top: 120 });
    expect(bodyAnchor(0, 200, 40, 80, 2, out, 300)).toEqual({ x: 40, y: 200, size: 80, top: 120 });
  });
});
