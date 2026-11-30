import { describe, expect, it } from 'vitest';
import { CC_LINE_STRIDE, CC_TIER_CAPS, CcLineKind, addOrbit, ccParts, makeCcOut } from './cc-fx-parts';

const BOX = { x: 100, y: 100, w: 60, h: 90 };
const orbit = (n: number, t: number, cap = 24, out = makeCcOut()) => {
  addOrbit(out, cap, 0, 0, 50, 10, 4, n, t, 10, 1, 'mote', 0xffffff);
  return out;
};

describe('addOrbit', () => {
  it('writes n parts, splitting near (front) and far (behind) halves', () => {
    const out = orbit(6, 0);
    expect(out.nParts).toBe(6);
    const parts = out.parts.slice(0, 6);
    expect(parts.filter((p) => p.front)).toHaveLength(3);
    expect(parts.filter((p) => p.behind)).toHaveLength(3);
    for (const p of parts) expect(p.front).not.toBe(p.behind);
  });

  it('near parts are lower, bigger and brighter than far parts', () => {
    const parts = orbit(8, 0).parts.slice(0, 8);
    const near = parts.filter((p) => p.front);
    const far = parts.filter((p) => p.behind);
    expect(Math.min(...near.map((p) => p.y))).toBeGreaterThan(Math.max(...far.map((p) => p.y)) - 1e-6);
    expect(Math.min(...near.map((p) => p.size))).toBeGreaterThan(Math.max(...far.map((p) => p.size)) - 2);
    for (const p of parts) {
      expect(p.size).toBeGreaterThanOrEqual(10 * 0.85 - 1e-6);
      expect(p.size).toBeLessThanOrEqual(10 * 1.1 + 1e-6);
      expect(p.alpha).toBeGreaterThanOrEqual(0.65 - 1e-6);
      expect(p.alpha).toBeLessThanOrEqual(1 + 1e-6);
    }
    expect(Math.max(...near.map((p) => p.alpha))).toBeGreaterThan(Math.max(...far.map((p) => p.alpha)));
    // the full swing is used: far-most parts are small and dim, near-most big and bright
    expect(Math.min(...parts.map((p) => p.size))).toBeLessThan(9.5);
    expect(Math.max(...parts.map((p) => p.size))).toBeGreaterThan(10.5);
    expect(Math.min(...parts.map((p) => p.alpha))).toBeLessThan(0.75);
  });

  it('stays inside the ellipse extent and is periodic in t', () => {
    const a = orbit(5, 0.3).parts.slice(0, 5);
    const b = orbit(5, 1.3).parts.slice(0, 5);
    a.forEach((p, i) => {
      expect(Math.abs(p.x)).toBeLessThanOrEqual(50 + 1e-6);
      expect((b[i] as typeof p).x).toBeCloseTo(p.x, 4);
      expect((b[i] as typeof p).y).toBeCloseTo(p.y, 4);
    });
  });

  it('moves with t', () => {
    expect(orbit(4, 0).parts[0]?.x).not.toBeCloseTo(orbit(4, 0.1).parts[0]?.x as number, 3);
  });

  it('respects the cap and the buffer length', () => {
    expect(orbit(10, 0, 3).nParts).toBe(3);
    expect(orbit(10, 0, 24, makeCcOut(2, 0)).nParts).toBe(2);
  });
});

describe('CC_LINE_STRIDE', () => {
  it('is 6 (x1, y1, x2, y2, alpha, kind) and sizes the line buffer', () => {
    expect(CC_LINE_STRIDE).toBe(6);
    expect(makeCcOut(1, 5).lines.length).toBe(5 * CC_LINE_STRIDE);
  });

  it('lays each segment out at nSegs * stride with kind in the last slot', () => {
    const out = makeCcOut();
    ccParts('silenced', BOX, 0, 0, false, 'full', 0, out);
    expect(out.nSegs).toBeGreaterThan(2);
    const cx = BOX.x + BOX.w / 2;
    // the last segment is the single gyre slash (alpha 1)
    const o = (out.nSegs - 1) * CC_LINE_STRIDE;
    expect(out.lines[o + 4]).toBe(1);
    expect(out.lines[o + 5]).toBe(CcLineKind.gyre);
    expect(out.lines[o]).toBeLessThan(cx);
    expect(out.lines[o + 2]).toBeGreaterThan(cx);
    // the slashes just before it are scuffs
    expect(out.lines[o - CC_LINE_STRIDE + 5]).toBe(CcLineKind.scuff);
  });

  it('stops adding segments at the line buffer end', () => {
    const out = makeCcOut(4, 3);
    ccParts('downed', BOX, 0, 0, false, 'full', 0, out);
    expect(out.nSegs).toBe(3);
  });

  it('min tier has no segments', () => {
    expect(CC_TIER_CAPS.min.segs).toBe(0);
    const out = makeCcOut();
    ccParts('silenced', BOX, 0, 0, false, 'min', 0, out);
    expect(out.nSegs).toBe(0);
  });
});
