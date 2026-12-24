import { describe, expect, it } from 'vitest';
import type { BoardElement } from '../../core';
import type { DrawPoint } from './board-draw';
import { POWER_BANNER_MS, powerBannerFrame, powerBannerSide, powerBannerText } from './board-power-banner';

const els: BoardElement[] = ['fire', 'water', 'air', 'earth', 'fire', 'water'];
const points: DrawPoint[] = els.map((element, i) => ({ x: i, y: 0, element }));
const piece = (id: number, side: 0 | 1, x: number, hp = 10): never => ({ id, side, x, y: 0, hp, hero: { id: 'h' } }) as never;

describe('powerBannerSide', () => {
  it('shows for the side holding all six', () => {
    expect(powerBannerSide(points, points.map((p, i) => piece(i, 1, p.x)))).toBe(1);
    expect(powerBannerSide(points, points.map((p, i) => piece(i, 0, p.x)))).toBe(0);
  });
  it('is hidden at 5 of 6, split holds, dead holders and without points', () => {
    expect(powerBannerSide(points, points.slice(0, 5).map((p, i) => piece(i, 0, p.x)))).toBeUndefined();
    expect(powerBannerSide(points, points.map((p, i) => piece(i, i < 3 ? 0 : 1, p.x)))).toBeUndefined();
    expect(powerBannerSide(points, points.map((p, i) => piece(i, 0, p.x, i === 0 ? 0 : 10)))).toBeUndefined();
    expect(powerBannerSide(undefined, [])).toBeUndefined();
    expect(powerBannerSide(points.slice(0, 5), points.slice(0, 5).map((p, i) => piece(i, 0, p.x)))).toBeUndefined();
  });
});

describe('powerBannerFrame', () => {
  it('names the side without banned words', () => {
    expect(powerBannerText(0)).toBe('You hold every power point');
    expect(powerBannerText(1)).toBe('The computer holds every power point');
    expect(powerBannerText(1)).not.toMatch(/classic|arcade|ruleset|capture/i);
  });
  it('is solid, then fades, then ends', () => {
    const a = powerBannerFrame(0, 0, 800, 600, false);
    const b = powerBannerFrame(POWER_BANNER_MS - 250, 0, 800, 600, false);
    expect(a?.rect).toEqual({ x: 0, y: 200, w: 800, h: 75 });
    expect(b?.alpha).toBeLessThan(a?.alpha ?? 0);
    expect(powerBannerFrame(POWER_BANNER_MS, 0, 800, 600, false)).toBeUndefined();
    expect(powerBannerFrame(-1, 0, 800, 600, false)).toBeUndefined();
  });
  it('is static under reduced motion', () => {
    expect(powerBannerFrame(POWER_BANNER_MS - 100, 1, 800, 600, true)?.alpha).toBe(powerBannerFrame(0, 1, 800, 600, true)?.alpha);
  });
});
