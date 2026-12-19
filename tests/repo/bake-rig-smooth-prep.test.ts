import { describe, expect, it } from 'vitest';
import { deformAt, hashQ, liveCells, noiseQ, PM_FULL, premultiplied } from '../../tools/assets/bake-rig-smooth-prep';
import { Q } from '../../tools/assets/bake-rig-math';
import type { Image } from '../../tools/assets/png-lite';

const img = (w: number, h: number, px: (i: number) => [number, number, number, number]): Image => {
  const data = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(px(i), i * 4);
  return { width: w, height: h, data };
};
const samp = { f: 3, k: 4, r: 0, j: 0, j1: 1 } as unknown as Parameters<typeof deformAt>[3];

describe('bake-rig-smooth-prep', () => {
  it('premultiplies rgb by alpha and scales alpha to 0..65025, cached per image', () => {
    const i = img(1, 2, (n) => (n === 0 ? [10, 20, 30, 255] : [10, 20, 30, 2]));
    const pm = premultiplied(i);
    expect([...pm]).toEqual([2550, 5100, 7650, PM_FULL, 20, 40, 60, 510]);
    expect(premultiplied(i)).toBe(pm);
  });

  it('liveCells flags only cells touching alpha (with a 1 px margin)', () => {
    const i = img(8, 8, (n) => (n === 0 ? [1, 1, 1, 255] : [0, 0, 0, 0]));
    const live = liveCells(i, 4, 3, 3);
    expect([...live]).toEqual([1, 0, 0, 0, 0, 0, 0, 0, 0]);
    expect(liveCells(i, 4, 3, 3)).toBe(live);
  });

  it('hashQ is deterministic and within [-Q, Q)', () => {
    // Pinned outputs (recorded from the current mixing); a changed constant or shift must turn this red.
    expect(hashQ(0, 0, 0, 0)).toBe(-65536);
    expect(hashQ(1, 2, 3, 4)).toBe(-35310);
    expect(hashQ(2, 2, 3, 4)).toBe(-61748);
    expect(hashQ(-5, 7, 11, 42)).toBe(-40682);
    expect(hashQ(100, 200, 3, 9)).toBe(23757);
    for (let k = 0; k < 50; k++) {
      const h = hashQ(k, k * 7, k * 13, 9);
      expect(h).toBeGreaterThanOrEqual(-Q);
      expect(h).toBeLessThan(Q);
    }
  });

  it('noiseQ equals the lattice hash on grid points and stays bounded between', () => {
    const n = { cellPx: 8, seed: 5, ampPx: 1 } as Parameters<typeof noiseQ>[3];
    expect(noiseQ(16, 8, 2, n)).toBe(hashQ(2, 1, 2, 5));
    const v = noiseQ(11, 5, 2, n);
    expect(Math.abs(v)).toBeLessThanOrEqual(Q);
  });

  it('deformAt is zero without deformers and applies the wave offset on the perpendicular axis', () => {
    expect(deformAt(undefined, 5, 5, samp)).toEqual([0, 0]);
    const [ox, oy] = deformAt({ wave: { axis: 'x', ampPx: 2, wavelengthPx: 360, phasePerFrame: 0 } }, 0, 90, samp);
    expect(ox).toBe(2 * Q);
    expect(oy).toBe(0);
  });
});
