import { describe, it, expect } from 'vitest';
import { AURA_ALPHA, AURA_TINT, FOE_AURA_BOOST, FOE_AURA_TINT, FOE_SHADOW_TINT } from './character-view-parts';

type Rgb = readonly [number, number, number];
const rgb = (c: number): Rgb => [(c >> 16) & 255, (c >> 8) & 255, c & 255];
const luma = (c: number): number => {
  const [r, g, b] = rgb(c);
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
/** Euclidean RGB distance, 0..441. */
const dist = (a: number, b: number): number => {
  const [ar, ag, ab] = rgb(a);
  const [br, bg, bb] = rgb(b);
  return Math.sqrt((ar - br) ** 2 + (ag - bg) ** 2 + (ab - bb) ** 2);
};

describe('mirror readability: the two sides of a same-hero match are told apart (view only)', () => {
  it('the foe aura differs from the player aura by a minimum colour gap, with a red-dominant hue', () => {
    expect(dist(AURA_TINT, FOE_AURA_TINT)).toBeGreaterThanOrEqual(100);
    const [r, g, b] = rgb(FOE_AURA_TINT);
    expect(r).toBeGreaterThan(g * 3);
    expect(r).toBeGreaterThan(b * 2);
  });

  it('the foe aura is lighter than the player aura and drawn stronger', () => {
    expect(luma(FOE_AURA_TINT) - luma(AURA_TINT)).toBeGreaterThanOrEqual(20);
    expect(FOE_AURA_BOOST).toBeGreaterThanOrEqual(1.3);
    expect(AURA_ALPHA * FOE_AURA_BOOST).toBeLessThanOrEqual(1);
  });

  it('the foe ground shadow is not black (the player shadow is 0x000000)', () => {
    expect(dist(0x000000, FOE_SHADOW_TINT)).toBeGreaterThanOrEqual(50);
  });
});
