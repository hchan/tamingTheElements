import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { SHAFTS, SHAFT_ALPHA, mountEarthLight, shaftAlpha, shaftX } from './earth-light';

describe('earth-light helpers', () => {
  it('spreads shafts left to right inside the width', () => {
    const xs = Array.from({ length: SHAFTS }, (_, i) => shaftX(i, 1000));
    expect([...xs].sort((a, b) => a - b)).toEqual(xs);
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...xs)).toBeLessThanOrEqual(1000);
  });
  it('breathes within bounds, and is fixed and lower when motion is reduced', () => {
    let lo = Infinity;
    for (let ms = 0; ms < 20000; ms += 250) {
      const a = shaftAlpha(2, ms, false);
      lo = Math.min(lo, a);
      expect(a).toBeLessThanOrEqual(SHAFT_ALPHA);
    }
    expect(lo).toBeCloseTo(0.1892149, 6);
    expect(shaftAlpha(2, 0, true)).toBe(SHAFT_ALPHA * 0.75);
    expect(shaftAlpha(2, 9999, true)).toBe(SHAFT_ALPHA * 0.75);
  });
});

interface FakeImg { visible: boolean; alpha: number; destroyed: boolean; blend?: string; depth?: number }

/** A scene stub: scene.add.image makes recording images, scene.textures tracks created canvas keys. */
function fakeScene(): { scene: Phaser.Scene; imgs: FakeImg[]; keys: string[]; canvases: string[] } {
  const imgs: FakeImg[] = [];
  const keys: string[] = [];
  const canvases: string[] = [];
  const image = (): unknown => {
    const o: FakeImg = { visible: true, alpha: 1, destroyed: false };
    imgs.push(o);
    const chain: unknown = new Proxy(o, {
      get: (t, k: string) => {
        if (k === 'setVisible') return (v: boolean) => ((t.visible = v), chain);
        if (k === 'setAlpha') return (a: number) => ((t.alpha = a), chain);
        if (k === 'setBlendMode') return (b: string) => ((t.blend = b), chain);
        if (k === 'setDepth') return (d: number) => ((t.depth = d), chain);
        if (k === 'destroy') return () => { t.destroyed = true; };
        if (k in t) return (t as unknown as Record<string, unknown>)[k];
        return () => chain;
      },
    });
    return chain;
  };
  const ctx = new Proxy({}, { get: () => () => ({ addColorStop: () => undefined }) });
  const textures = {
    exists: (k: string) => keys.includes(k),
    createCanvas: (k: string) => {
      keys.push(k);
      canvases.push(k);
      return { getContext: () => ctx, refresh: () => undefined };
    },
  };
  return { scene: { add: { image }, textures } as unknown as Phaser.Scene, imgs, keys, canvases };
}

describe('mountEarthLight', () => {
  it('creates nothing until the earth stage is shown', () => {
    const f = fakeScene();
    const el = mountEarthLight(f.scene);
    el.update(0, 1, 0, false, false);
    el.update(3, 1, 0, false, true);
    expect(f.imgs).toHaveLength(0);
    expect(f.canvases).toHaveLength(0);
    expect(el.visible()).toBe(0);
  });

  it('builds the wash, shafts and two textures once, then reuses them', () => {
    const f = fakeScene();
    const el = mountEarthLight(f.scene);
    el.update(3, 1, 0, false, false);
    el.update(3, 1, 100, false, false);
    expect(f.imgs).toHaveLength(SHAFTS + 1);
    expect(f.canvases.sort()).toEqual(['earth-light:shaft', 'earth-light:wash']);
    expect(f.imgs.every((i) => i.blend === 'ADD')).toBe(true);
    expect(el.visible()).toBe(SHAFTS);
    expect(f.imgs.every((i) => i.visible)).toBe(true);
  });

  it('redraws alpha every frame, scaled by the fade alpha, and still holds fixed', () => {
    const f = fakeScene();
    const el = mountEarthLight(f.scene);
    el.update(3, 0.5, 1000, false, false);
    expect(f.imgs[0]?.alpha).toBeCloseTo(0.13 * 0.5);
    expect(f.imgs[1]?.alpha).toBeCloseTo(shaftAlpha(0, 1000, false) * 0.5);
    el.update(3, 1, 3000, false, false);
    expect(f.imgs[1]?.alpha).toBeCloseTo(shaftAlpha(0, 3000, false));
    el.update(3, 1, 4000, true, false);
    expect(f.imgs[1]?.alpha).toBeCloseTo(SHAFT_ALPHA * 0.75);
    el.update(3, 1, 9999, true, false);
    expect(f.imgs[1]?.alpha).toBeCloseTo(SHAFT_ALPHA * 0.75);
  });

  it('hides on another stage or under high contrast, and shows again', () => {
    const f = fakeScene();
    const el = mountEarthLight(f.scene);
    el.update(3, 1, 0, false, false);
    el.update(2, 1, 0, false, false);
    expect(el.visible()).toBe(0);
    expect(f.imgs.some((i) => i.visible)).toBe(false);
    el.update(3, 1, 0, false, true);
    expect(f.imgs.some((i) => i.visible)).toBe(false);
    el.update(3, 1, 0, false, false);
    expect(el.visible()).toBe(SHAFTS);
    expect(f.imgs).toHaveLength(SHAFTS + 1);
  });

  it('destroy removes every image and later hidden updates are safe', () => {
    const f = fakeScene();
    const el = mountEarthLight(f.scene);
    el.update(3, 1, 0, false, false);
    el.destroy();
    expect(f.imgs.every((i) => i.destroyed)).toBe(true);
    el.update(2, 1, 0, false, false);
    expect(el.visible()).toBe(0);
    el.destroy();
  });
});
