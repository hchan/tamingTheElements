import { describe, it, expect } from 'vitest';
import { AURA_ALPHA, AURA_TINT, FOE_AURA_BOOST, FOE_AURA_TINT, FOE_FLOOR_ALPHA, FOE_FLOOR_H, FOE_FLOOR_SCALE_W, FOE_FLOOR_TINT, FOE_PIP_ALPHA, FOE_PIP_SIZE, FOE_PIP_TINT, FOE_RIM_ALPHA, FOE_RIM_SCALE_H, FOE_RIM_SCALE_W, FOE_RIM_TINT, FOE_SHADOW_TINT, FOE_MARK_KEY, FOE_RING_KEY, TINT_FILL, TINT_MULTIPLY, foeCueTextures } from './character-view-parts';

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

  it('the foe rim and head pip are bright crimson, visible, and reach past the dark aura (1.3 x 1.22)', () => {
    for (const c of [FOE_RIM_TINT, FOE_PIP_TINT]) {
      const [r, g, b] = rgb(c);
      expect(r).toBeGreaterThanOrEqual(200);
      expect(r).toBeGreaterThan(g * 2);
      expect(r).toBeGreaterThan(b * 2);
    }
    expect(dist(FOE_RIM_TINT, AURA_TINT)).toBeGreaterThanOrEqual(200);
    expect(FOE_RIM_ALPHA).toBeGreaterThanOrEqual(0.6);
    expect(FOE_PIP_ALPHA).toBeGreaterThanOrEqual(0.8);
    expect(FOE_RIM_SCALE_W).toBeGreaterThan(1.3);
    expect(FOE_RIM_SCALE_H).toBeGreaterThan(1.22);
    expect(FOE_PIP_SIZE).toBeGreaterThanOrEqual(64);
    expect(FOE_RIM_ALPHA).toBeGreaterThanOrEqual(0.9);
    expect(FOE_RIM_SCALE_W).toBeGreaterThanOrEqual(1.8);
  });

  it('the foe floor ring is opaque crimson, wider than the body and thick enough to see', () => {
    const [r, g, b] = rgb(FOE_FLOOR_TINT);
    expect(r).toBeGreaterThanOrEqual(200);
    expect(r).toBeGreaterThan(g * 2);
    expect(r).toBeGreaterThan(b * 2);
    expect(FOE_FLOOR_ALPHA).toBeGreaterThanOrEqual(0.9);
    expect(FOE_FLOOR_SCALE_W).toBeGreaterThanOrEqual(1.4);
    expect(FOE_FLOOR_H).toBeGreaterThanOrEqual(28);
  });

  it('the foe cue uses its own crisp ring and chevron textures, and reports false without a canvas', () => {
    expect(FOE_RING_KEY).not.toBe(FOE_MARK_KEY);
    const scene = { textures: { exists: () => false, createCanvas: () => null } };
    expect(foeCueTextures(scene as never)).toBe(false);
  });
});

describe('Phaser tint mode constants', () => {
  it('match Phaser.TintModes MULTIPLY and FILL', () => {
    expect(TINT_MULTIPLY).toBe(0);
    expect(TINT_FILL).toBe(1);
  });
});
