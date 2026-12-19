import { describe, it, expect, vi } from 'vitest';
import {
  mothWingLobes, paintMothWing, MOTH_FILL_ALPHA, MOTH_RIM_ALPHA, MOTH_RIM_COLOR, MOTH_VEIN_COLOR,
  MOTH_WING_INNER, MOTH_WING_MID, MOTH_WING_OUTER,
} from './moth-wing';

vi.mock('phaser', () => ({ default: {} }));

const bounds = (pts: { x: number; y: number }[]) => ({
  minX: Math.min(...pts.map((p) => p.x)), maxX: Math.max(...pts.map((p) => p.x)),
  minY: Math.min(...pts.map((p) => p.y)), maxY: Math.max(...pts.map((p) => p.y)),
});

interface Rec { fills: { color: number; alpha: number; n: number }[]; strokes: { w: number; color: number; alpha: number; n: number; closed: boolean }[] }
function gfx(): { g: never; rec: Rec } {
  const rec: Rec = { fills: [], strokes: [] };
  let style = { color: 0, alpha: 0, w: 0 };
  const g = {
    fillStyle(color: number, alpha: number) { style = { ...style, color, alpha }; return g; },
    lineStyle(w: number, color: number, alpha: number) { style = { w, color, alpha }; return g; },
    fillPoints(p: unknown[]) { rec.fills.push({ color: style.color, alpha: style.alpha, n: p.length }); return g; },
    strokePoints(p: unknown[], closed: boolean) { rec.strokes.push({ w: style.w, color: style.color, alpha: style.alpha, n: p.length, closed }); return g; },
  };
  return { g: g as never, rec };
}

describe('mothWingLobes', () => {
  it('builds two 14-point lobes', () => {
    const { upper, lower } = mothWingLobes(0, 0, 1, 1, 1);
    expect(upper).toHaveLength(14);
    expect(lower).toHaveLength(14);
  });

  it('centres the upper lobe 13k outward and 10k*lift up, with radii 14k by 17k*lift', () => {
    const b = bounds(mothWingLobes(100, 200, 2, 1.5, 1).upper);
    expect((b.minX + b.maxX) / 2).toBeCloseTo(100 + 13 * 2, 6);
    expect(b.maxX - b.minX).toBeCloseTo(2 * 14 * 2, 6);
    expect(b.maxY - b.minY).toBeGreaterThan(2 * 17 * 2 * 1.5 * 0.95);
    expect((b.minY + b.maxY) / 2).toBeCloseTo(200 - 10 * 2 * 1.5, 0);
  });

  it('puts the smaller lower lobe below the body', () => {
    const b = bounds(mothWingLobes(0, 50, 1, 1, 1).lower);
    expect((b.minY + b.maxY) / 2).toBeCloseTo(60, 0);
    expect((b.minX + b.maxX) / 2).toBeCloseTo(9, 6);
    expect(b.maxX - b.minX).toBeCloseTo(16, 6);
  });

  it('mirrors across the body for side -1', () => {
    const r = mothWingLobes(0, 0, 1, 1, 1);
    const l = mothWingLobes(0, 0, 1, 1, -1);
    const br = bounds(r.upper);
    const bl = bounds(l.upper);
    expect(bl.minX).toBeCloseTo(-br.maxX, 9);
    expect(bl.maxX).toBeCloseTo(-br.minX, 9);
    expect(bl.minY).toBeCloseTo(br.minY, 9);
    expect(bl.maxY).toBeCloseTo(br.maxY, 9);
  });

  it('a larger flap lift raises and stretches only the upper lobe', () => {
    const a = mothWingLobes(0, 0, 1, 1, 1);
    const b = mothWingLobes(0, 0, 1, 2, 1);
    expect(bounds(b.upper).minY).toBeLessThan(bounds(a.upper).minY);
    expect(b.lower).toEqual(a.lower);
  });
});

describe('paintMothWing', () => {
  it('fills outer, mid and inner stacks outermost first on the under layer at 0.92 * alpha', () => {
    const u = gfx();
    const gl = gfx();
    paintMothWing(u.g, gl.g, 0, 0, 1, 1, 1, 0.5);
    expect(u.rec.fills.map((f) => f.color)).toEqual([
      MOTH_WING_OUTER, MOTH_WING_OUTER, MOTH_WING_MID, MOTH_WING_MID, MOTH_WING_INNER,
    ]);
    for (const f of u.rec.fills) {
      expect(f.alpha).toBeCloseTo(MOTH_FILL_ALPHA * 0.5, 9);
      expect(f.n).toBe(14);
    }
    expect(gl.rec.fills).toHaveLength(0);
  });

  it('draws three open 3-point dark veins at 0.75 * alpha', () => {
    const u = gfx();
    paintMothWing(u.g, gfx().g, 0, 0, 1, 1, 1, 0.8);
    expect(u.rec.strokes).toHaveLength(3);
    for (const s of u.rec.strokes) {
      expect(s).toMatchObject({ color: MOTH_VEIN_COLOR, n: 3, closed: false });
      expect(s.alpha).toBeCloseTo(0.6, 9);
    }
  });

  it('draws two closed cream rims on the glow layer, upper wider than lower, at 0.7 * alpha', () => {
    const gl = gfx();
    paintMothWing(gfx().g, gl.g, 0, 0, 1, 1, 1, 1);
    expect(gl.rec.strokes).toEqual([
      { w: 3, color: MOTH_RIM_COLOR, alpha: MOTH_RIM_ALPHA, n: 14, closed: true },
      { w: 2.4, color: MOTH_RIM_COLOR, alpha: MOTH_RIM_ALPHA, n: 14, closed: true },
    ]);
  });

  it('is fully transparent at alpha 0', () => {
    const u = gfx();
    const gl = gfx();
    paintMothWing(u.g, gl.g, 0, 0, 1, 1, 1, 0);
    expect([...u.rec.fills, ...u.rec.strokes, ...gl.rec.strokes].every((x) => x.alpha === 0)).toBe(true);
  });
});
