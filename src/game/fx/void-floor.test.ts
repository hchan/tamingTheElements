import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { VOID_FLOOR_BANDS, mountVoidFloor, voidFloorBands, voidPoolAlpha, voidPoolRings } from './void-floor';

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

interface FakeGfx { depth: number; visible: boolean; alpha: number; destroyed: boolean; fills: string[] }

/** A scene stub whose `add.graphics()` hands out recording fakes in creation order (slab first, then pool). */
function fakeScene(): { scene: Phaser.Scene; made: FakeGfx[] } {
  const made: FakeGfx[] = [];
  const scene = {
    add: {
      graphics: () => {
        const g: FakeGfx = { depth: 0, visible: true, alpha: 1, destroyed: false, fills: [] };
        const chain: Record<string, unknown> = {
          setDepth: (d: number) => ((g.depth = d), chain),
          setVisible: (v: boolean) => ((g.visible = v), chain),
          setAlpha: (a: number) => ((g.alpha = a), chain),
          fillStyle: () => chain,
          fillRect: () => (g.fills.push('rect'), chain),
          fillEllipse: () => (g.fills.push('ellipse'), chain),
          destroy: () => { g.destroyed = true; },
        };
        made.push(g);
        return chain;
      },
    },
  } as unknown as Phaser.Scene;
  return { scene, made };
}

describe('mountVoidFloor', () => {
  it('builds nothing until first shown, and stays unbuilt while off', () => {
    const { scene, made } = fakeScene();
    const f = mountVoidFloor(scene, 1920, 720, 5);
    expect(made).toHaveLength(0);
    f.update(false, 1, 0, false);
    expect(made).toHaveLength(0);
    expect(f.visible).toBe(false);
  });
  it('builds once on the first on-update: slab and pool at depth and depth + 0.01, fully painted', () => {
    const { scene, made } = fakeScene();
    const f = mountVoidFloor(scene, 1920, 720, 5);
    f.update(true, 1, 0, false);
    f.update(true, 1, 100, false);
    expect(made).toHaveLength(2);
    expect(made[0]?.depth).toBe(5);
    expect(made[1]?.depth).toBeCloseTo(5.01);
    expect(made[0]?.fills.filter((k) => k === 'rect')).toHaveLength(VOID_FLOOR_BANDS + 1);
    expect(made[1]?.fills).toHaveLength(voidPoolRings(1920).length);
    expect(f.visible).toBe(true);
  });
  it('a frame only sets visibility and alpha: slab takes alpha, pool takes alpha times the breathing', () => {
    const { scene, made } = fakeScene();
    const f = mountVoidFloor(scene, 1920, 720, 5);
    f.update(true, 0.5, 1000, false);
    expect(made[0]?.alpha).toBe(0.5);
    expect(made[1]?.alpha).toBeCloseTo(0.5 * voidPoolAlpha(1000, false));
    f.update(true, 0.5, 1000, true);
    expect(made[1]?.alpha).toBe(0.5);
  });
  it('turning off hides both without destroying; turning on again reuses them', () => {
    const { scene, made } = fakeScene();
    const f = mountVoidFloor(scene, 1920, 720, 5);
    f.update(true, 1, 0, true);
    f.update(false, 1, 0, true);
    expect(made.map((g) => g.visible)).toEqual([false, false]);
    expect(made.some((g) => g.destroyed)).toBe(false);
    expect(f.visible).toBe(false);
    f.update(true, 1, 0, true);
    expect(made).toHaveLength(2);
    expect(made.map((g) => g.visible)).toEqual([true, true]);
  });
  it('destroy destroys both graphics, is safe twice, and a later show rebuilds', () => {
    const { scene, made } = fakeScene();
    const f = mountVoidFloor(scene, 1920, 720, 5);
    f.destroy();
    expect(made).toHaveLength(0);
    f.update(true, 1, 0, false);
    f.destroy();
    expect(made.map((g) => g.destroyed)).toEqual([true, true]);
    f.destroy();
    f.update(true, 1, 0, false);
    expect(made).toHaveLength(4);
  });
});
