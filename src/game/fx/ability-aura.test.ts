import { describe, expect, it } from 'vitest';
import { AURAS, DEBRIS_COUNT, HOOF_CHIPS, HOOF_REACH_MUL, HOOF_TICKS, LURE_RING_COUNT, RAKE_TICKS, fxPos, auraPolys, hoofShockwave, lureRings, popLook, rakeSlashes, rockDebris } from './ability-aura';

const box = { x: 100, y: 100, w: 60, h: 80 };

describe('ability auras', () => {
  it('each buff has its own shape, so colour is never the only cue', () => {
    expect(new Set(AURAS.map((a) => a.shape)).size).toBe(AURAS.length);
  });
  it('draws polygons for every aura, with even coordinate counts', () => {
    const counts: number[] = [];
    for (const a of AURAS) {
      const polys = auraPolys(a, box, 7, false);
      counts.push(polys.length);
      for (const p of polys) expect(p.pts.length % 2).toBe(0);
    }
    expect(counts).toEqual([4, 6, 5]);
  });
  it('reduced motion holds still: the polygons do not change with age', () => {
    for (const a of AURAS) expect(auraPolys(a, box, 1, true)).toEqual(auraPolys(a, box, 40, true));
  });
  it('moves with age otherwise', () => {
    for (const a of AURAS) expect(auraPolys(a, box, 1, false)).not.toEqual(auraPolys(a, box, 40, false));
  });
  it('the pop rises and fades; reduced motion does not rise', () => {
    expect(popLook(0, false)).toMatchObject({ alpha: 1 });
    expect(popLook(60, false).alpha).toBe(0);
    expect(popLook(30, true).dy).toBe(0);
  });
});

describe('talon rake slashes and rock debris', () => {
  it('draws three even-length polygons that fade out and end', () => {
    const s = rakeSlashes(100, 100, 0, 60, 4, false);
    expect(s).toHaveLength(3);
    for (const k of s) expect(k.pts.length % 2).toBe(0);
    expect(rakeSlashes(100, 100, 0, 60, 11, false)[0]?.alpha ?? 0).toBeLessThan(s[0]?.alpha ?? 0);
    expect(rakeSlashes(100, 100, 0, 60, RAKE_TICKS + 1, false)).toEqual([]);
  });
  it('rake sweeps out over time, but is fully drawn at once under reduced motion', () => {
    expect(rakeSlashes(0, 0, 0, 60, 0, false)[0]?.pts.length).toBeLessThan(rakeSlashes(0, 0, 0, 60, 5, false)[0]?.pts.length ?? 0);
    expect(rakeSlashes(0, 0, 0, 60, 0, true)[0]?.pts.length).toBe(rakeSlashes(0, 0, 0, 60, 5, true)[0]?.pts.length);
  });
  it('debris trails behind a rock flying east and is deterministic', () => {
    const d = rockDebris(200, 100, 0, 10, 3, false);
    expect(d).toHaveLength(DEBRIS_COUNT);
    for (const b of d) expect(b.pts[0] ?? 0).toBeLessThan(200);
    expect(rockDebris(200, 100, 0, 10, 3, false)).toEqual(d);
  });
});

describe('lure orb rings and hoof crash shockwave', () => {
  it('lure rings contract over time and are static under reduced motion', () => {
    const a = lureRings(14, 0, 1, false);
    expect(a).toHaveLength(LURE_RING_COUNT);
    expect(lureRings(14, 4, 1, false)[0]?.r).not.toBe(a[0]?.r);
    expect(lureRings(14, 0, 1, true)).toEqual(lureRings(14, 9, 1, true));
    expect(lureRings(14, 3, 2, false)).toEqual(lureRings(14, 3, 2, false));
  });
  it('shockwave expands flat, has six chips, fades and ends', () => {
    const a = hoofShockwave(0, 0, 70, 2, 5, false);
    const b = hoofShockwave(0, 0, 70, 10, 5, false);
    expect(a?.chips).toHaveLength(HOOF_CHIPS);
    expect(b?.rx ?? 0).toBeGreaterThan(a?.rx ?? 0);
    expect(b?.alpha ?? 1).toBeLessThan(a?.alpha ?? 0);
    expect(a?.ry ?? 1).toBeLessThan((a?.rx ?? 0) / 2);
    expect(hoofShockwave(0, 0, 70, HOOF_TICKS + 1, 5, false)).toBeUndefined();
  });
  it('shockwave peaks about as wide as the hit box, not beyond it, and stays clearly drawn', () => {
    const half = 70 / 2;
    const peak = hoofShockwave(0, 0, half, HOOF_TICKS, 5, false)?.rx ?? 0;
    expect(peak).toBeCloseTo(half * HOOF_REACH_MUL, 5);
    expect(peak * 2).toBeGreaterThanOrEqual(70);
    expect(peak * 2).toBeLessThanOrEqual(70 * 1.25);
    expect(hoofShockwave(0, 0, half, 7, 5, false)?.alpha ?? 0).toBeGreaterThan(0.6);
    expect(hoofShockwave(0, 0, half, 7, 5, false)?.ry ?? 0).toBeGreaterThanOrEqual(12);
  });
});

describe('review fixes: directions, core, reduced debris', () => {
  const centroid = (pts: number[]): { x: number; y: number } => {
    let x = 0;
    let y = 0;
    for (let i = 0; i < pts.length; i += 2) {
      x += pts[i] ?? 0;
      y += pts[i + 1] ?? 0;
    }
    return { x: (x * 2) / pts.length, y: (y * 2) / pts.length };
  };
  it('rake core is narrower than the outline, along the same arc, in every direction', () => {
    for (let dir = 0; dir < 8; dir++) {
      const s = rakeSlashes(100, 100, dir, 60, 5, false)[1];
      expect(s?.core.length).toBe(s?.pts.length);
      const o = centroid(s?.pts ?? []);
      const c = centroid(s?.core ?? []);
      expect(Math.hypot(o.x - c.x, o.y - c.y)).toBeLessThan(1.5);
    }
  });
  it('rake points along the aim for non-east directions', () => {
    const spread = (dir: number): { w: number; h: number } => {
      const xs = rakeSlashes(0, 0, dir, 80, 6, true).flatMap((s) => s.pts.filter((_, i) => i % 2 === 0));
      const ys = rakeSlashes(0, 0, dir, 80, 6, true).flatMap((s) => s.pts.filter((_, i) => i % 2 === 1));
      return { w: Math.max(...xs) - Math.min(...xs), h: Math.max(...ys) - Math.min(...ys) };
    };
    expect(spread(0).w).toBeGreaterThan(spread(0).h);
    expect(spread(2).h).toBeGreaterThan(spread(2).w);
  });
  it('debris trails behind a rock flying west, north and south', () => {
    for (const b of rockDebris(200, 100, 4, 10, 3, false)) expect(b.pts[0] ?? 0).toBeGreaterThan(190);
    const north = rockDebris(200, 100, 2, 10, 3, false);
    expect(north.reduce((m, b) => m + (b.pts[1] ?? 0), 0) / north.length).toBeGreaterThan(100);
    const south = rockDebris(200, 100, 6, 10, 3, false);
    expect(south.reduce((m, b) => m + (b.pts[1] ?? 0), 0) / south.length).toBeLessThan(110);
  });
  it('debris is absent under reduced motion', () => {
    expect(rockDebris(200, 100, 0, 10, 3, true)).toEqual([]);
  });
});

describe('fx position', () => {
  it('melee boxes (px/py unset = 0) draw at x/y at any framePos; flying ones blend', () => {
    expect(fxPos(0, 300, true, 0.5)).toBe(300);
    expect(fxPos(0, 300, false, 0.5)).toBe(150);
    expect(fxPos(100, 300, false, 0.5)).toBe(200);
  });
});
