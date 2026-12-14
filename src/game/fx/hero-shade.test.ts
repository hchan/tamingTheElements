import { describe, expect, it, vi } from 'vitest';
import type Phaser from 'phaser';
import { HeroShade, shadeFor } from './hero-shade';

function fakeScene(type: number): Phaser.Scene {
  return { sys: { game: { renderer: { type } } } } as unknown as Phaser.Scene;
}
function fakeImage() {
  const f = { active: false, colorMatrix: { reset: vi.fn(), brightness: vi.fn() } };
  const raw = { enableFilters: vi.fn(), filters: { internal: { addColorMatrix: vi.fn(() => f) } } };
  return { img: raw as unknown as Phaser.GameObjects.Image, raw, f };
}

describe('shadeFor', () => {
  it('is 1 at rest, brighter at depth 1, darker mid-flip, 1 when reduced', () => {
    expect(shadeFor(0, 1, false)).toBe(1);
    expect(shadeFor(1, 1, false)).toBeCloseTo(1.08, 5);
    expect(shadeFor(0, 0.2, false)).toBeCloseTo(0.75, 5);
    expect(shadeFor(0, 0.6, false)).toBeLessThan(1);
    expect(shadeFor(1, 0.2, true)).toBe(1);
  });
});

describe('HeroShade', () => {
  it('adds the filter once and keeps it off at rest', () => {
    const s = new HeroShade(fakeScene(2));
    const { img, raw, f } = fakeImage();
    s.apply(img, 0, 0, 1, false);
    expect(raw.enableFilters).not.toHaveBeenCalled();
    s.apply(img, 0, 1, 1, false);
    s.apply(img, 0, 0.5, 1, false);
    expect(raw.enableFilters).toHaveBeenCalledOnce();
    expect(f.active).toBe(true);
    s.apply(img, 0, 0, 1, false);
    expect(f.active).toBe(false);
    s.apply(img, 0, 1, 1, false);
    expect(raw.enableFilters).toHaveBeenCalledOnce();
    s.off(0);
    expect(f.active).toBe(false);
  });

  it('does nothing without a WebGL renderer', () => {
    const s = new HeroShade(fakeScene(1));
    const { img, raw } = fakeImage();
    s.apply(img, 0, 1, 0.2, false);
    expect(raw.enableFilters).not.toHaveBeenCalled();
  });
});
