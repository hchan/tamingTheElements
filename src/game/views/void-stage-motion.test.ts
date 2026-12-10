import { describe, expect, it } from 'vitest';
import { tri, voidMote, voidRing, type VoidMoteOut, type VoidRingOut } from './void-stage-motion';

const W = 1280;

describe('tri', () => {
  it('is a 0..1..0 triangle wave and returns 0 for non-finite input', () => {
    expect(tri(0)).toBe(0);
    expect(tri(0.25)).toBe(0.5);
    expect(tri(0.5)).toBe(1);
    expect(tri(NaN)).toBe(0);
    expect(tri(Infinity)).toBe(0);
  });
});

describe('voidMote', () => {
  it('is deterministic and stays in range', () => {
    const a: VoidMoteOut = { x: 0, y: 0, alpha: 0 };
    const b: VoidMoteOut = { x: 0, y: 0, alpha: 0 };
    for (let i = 0; i < 14; i++) {
      for (let t = 0; t < 4000; t += 37.5) {
        voidMote(i, t, W, a);
        voidMote(i, t, W, b);
        expect(b).toEqual(a);
        expect(a.x).toBeGreaterThanOrEqual(-8);
        expect(a.x).toBeLessThanOrEqual(W + 8);
        expect(a.alpha).toBeGreaterThanOrEqual(0);
        expect(a.alpha).toBeLessThanOrEqual(0.55);
      }
    }
  });

  it('returns the caller out object', () => {
    const out: VoidMoteOut = { x: 0, y: 0, alpha: 0 };
    expect(voidMote(3, 100, W, out)).toBe(out);
  });
});

describe('voidRing', () => {
  it('holds still at i*0.9 with fixed sizes when reduced', () => {
    const out: VoidRingOut = { size: 0, rotation: 0, alpha: 0 };
    voidRing(0, 999, 100, true, out);
    expect(out.rotation).toBe(0);
    expect(out.size).toBe(175);
    expect(out.alpha).toBe(0.55);
    voidRing(1, 999, 100, true, out);
    expect(out.rotation).toBeCloseTo(0.9, 12);
    expect(out.size).toBeCloseTo(120, 10);
    expect(out.alpha).toBe(0.4);
  });

  it('turns when not still, in opposite directions', () => {
    const a: VoidRingOut = { size: 0, rotation: 0, alpha: 0 };
    voidRing(0, 200, 100, false, a);
    expect(a.rotation).toBeCloseTo(200 * 0.0045, 10);
    voidRing(1, 200, 100, false, a);
    expect(a.rotation).toBeCloseTo(-1.6 * 200 * 0.0045 + 0.9, 10);
  });
});

describe('allocation', () => {
  it('allocates nothing per call when out is passed', () => {
    const m: VoidMoteOut = { x: 0, y: 0, alpha: 0 };
    const r: VoidRingOut = { size: 0, rotation: 0, alpha: 0 };
    for (let k = 0; k < 2000; k++) {
      // Same object back, same three fields: results are written into `out`, never a fresh object.
      expect(voidMote(k % 14, k, W, m)).toBe(m);
      expect(voidRing(k % 2, k, 100, false, r)).toBe(r);
    }
    expect(Object.keys(m)).toEqual(['x', 'y', 'alpha']);
    expect(Object.keys(r)).toEqual(['size', 'rotation', 'alpha']);
  });
});
