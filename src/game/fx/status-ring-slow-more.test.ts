import { describe, expect, it } from 'vitest';
import { hash01 } from './grim-fx';
import { SLOW_PLATE, SLOW_WATER, slowPlateExtras, type Add, type Arc, type Mote, type Px } from './status-ring-slow';

interface Seg {
  pts: readonly number[];
  ang: number;
  color: number;
  al: number;
  width: number;
  fill: boolean | undefined;
  closed: boolean | undefined;
}
interface Mt {
  x: number;
  y: number;
  r: number;
  al: number;
  ang: number;
  color: number | undefined;
}
interface ArcCall {
  a0: number;
  a1: number;
  n: number;
  k: number | undefined;
  wob: number | undefined;
  w: number | undefined;
}

const RX = 30;
const RY = 8;

function run(water: boolean, reduced: boolean, t = 0): { segs: Seg[]; motes: Mt[]; arcs: ArcCall[]; pxCalls: Array<[number, number | undefined]> } {
  const segs: Seg[] = [];
  const motes: Mt[] = [];
  const arcs: ArcCall[] = [];
  const pxCalls: Array<[number, number | undefined]> = [];
  const px: Px = (ang, k = 1) => {
    pxCalls.push([ang, k]);
    return [Math.cos(ang) * RX * k, Math.sin(ang) * RY * k];
  };
  const arc: Arc = (a0, a1, n, k, wob, w) => {
    arcs.push({ a0, a1, n, k, wob, w });
    return Array.from({ length: (n + 1) * 2 }, (_, i) => i);
  };
  const add: Add = (pts, ang, color, al, width, fill, closed) => {
    segs.push({ pts, ang, color, al, width, fill, closed });
  };
  const mote: Mote = (x, y, r, al, ang, color) => {
    motes.push({ x, y, r, al, ang, color });
  };
  slowPlateExtras({ px, arc, add, mote, t, reduced, rx: RX, ry: RY, cx: 100, cy: 50, water, id: 3 });
  return { segs, motes, arcs, pxCalls };
}

const PI = Math.PI;
const TAU = Math.PI * 2;

describe('status-ring-slow more', () => {
  it('palettes keep their exact colours', () => {
    expect(SLOW_PLATE).toEqual({ fill: 0x7f9fa8, rim: 0xa3bfc6, tick: 0xc4d6da, glyph: 0xd4e2e5 });
    expect(SLOW_WATER).toEqual({ edge: 0x2a2418, under: 0x14100a, hi: 0xd8c9a0, fill: 0x8a7444, ripple: 0xc2ad78, outline: 0x1c1a16, tick: 0xc8bc8a, wear: 0x3a3222 });
  });

  it('cold plate: fixed stroke order, alphas, widths and arc parameters', () => {
    const { segs, arcs } = run(false, true);
    expect(segs).toHaveLength(5 + 3 + 2);
    const head = segs.slice(0, 5).map((s) => [s.color, s.al, s.width, s.ang, s.fill ?? false, s.closed ?? false]);
    expect(head).toEqual([
      [SLOW_PLATE.fill, 0.28, 0, -1, true, true],
      [SLOW_WATER.outline, 0.6, 1.5, -1, false, false],
      [SLOW_WATER.outline, 0.7, 1.5, 1, false, false],
      [SLOW_PLATE.rim, 0.7, 2, -1, false, false],
      [SLOW_PLATE.rim, 0.85, 2.5, 1, false, false],
    ]);
    expect(arcs.slice(0, 5)).toEqual([
      { a0: 0, a1: TAU, n: 28, k: 0.95, wob: undefined, w: undefined },
      { a0: PI, a1: TAU, n: 24, k: 1.11, wob: undefined, w: undefined },
      { a0: 0, a1: PI, n: 24, k: 1.11, wob: undefined, w: undefined },
      { a0: PI, a1: TAU, n: 24, k: 1.06, wob: undefined, w: undefined },
      { a0: 0, a1: PI, n: 24, k: 1.06, wob: undefined, w: undefined },
    ]);
    expect(segs[0]?.pts).toHaveLength(58); // the fill arc is sliced to 58 values
    expect(segs[1]?.pts).toHaveLength(50);
  });

  it('cold plate ticks: alternate strokes and motes with the reduced-motion phase', () => {
    const { segs, motes } = run(false, true);
    const u = 0.4;
    const fade = Math.sin(u * PI);
    const ticks = segs.slice(5, 8);
    expect(ticks).toHaveLength(3);
    expect(segs).toHaveLength(10);
    expect(motes).toHaveLength(3);
    for (let n = 0; n < 3; n++) {
      const i = n * 2;
      const ang = 0.35 + i * 1.05;
      const x = Math.cos(ang) * RX * (1.12 - u * 0.1);
      const y = Math.sin(ang) * RY * (1.12 - u * 0.1);
      const s = segs[5 + n];
      expect(s?.color).toBe(SLOW_PLATE.tick);
      expect(s?.width).toBe(1.5);
      expect(s?.ang).toBeCloseTo(ang, 9);
      expect(s?.al).toBeCloseTo(0.8 * fade, 9);
      expect(s?.pts[0]).toBeCloseTo(x - 2, 9);
      expect(s?.pts[1]).toBeCloseTo(y - 1, 9);
      expect(s?.pts[2]).toBeCloseTo(x + 2, 9);
      expect(s?.pts[3]).toBeCloseTo(y + 1, 9);
      const ang2 = 0.35 + (i + 1) * 1.05;
      const m = motes[n];
      const x2 = Math.cos(ang2) * RX * (1.12 - u * 0.1);
      const y2 = Math.sin(ang2) * RY * (1.12 - u * 0.1);
      expect(m?.x).toBeCloseTo(x2, 9);
      expect(m?.y).toBeCloseTo(y2 + u * 3, 9);
      expect(m?.r).toBe(1.6);
      expect(m?.al).toBeCloseTo(0.9 * fade, 9);
      expect(m?.ang).toBeCloseTo(ang2, 9);
      expect(m?.color).toBe(SLOW_PLATE.tick);
    }
  });

  it('cold plate ticks drift with time when motion is not reduced', () => {
    const t = 100;
    const { segs, motes } = run(false, false, t);
    const u0 = (t * 0.006) % 1;
    const ang = 0.35;
    const s = segs[5];
    expect(s?.al).toBeCloseTo(0.8 * Math.sin(u0 * PI), 9);
    expect(s?.pts[0]).toBeCloseTo(Math.cos(ang) * RX * (1.12 - u0 * 0.1) - 2, 9);
    const u1 = (t * 0.006 + 1 / 6) % 1;
    expect(motes[0]?.al).toBeCloseTo(0.9 * Math.sin(u1 * PI), 9);
    const ang1 = 0.35 + 1.05;
    expect(motes[0]?.y).toBeCloseTo(Math.sin(ang1) * RY * (1.12 - u1 * 0.1) + u1 * 3, 9);
    // wraps modulo 1
    const wrapped = run(false, false, 1000 / 6);
    const uw = ((1000 / 6) * 0.006) % 1;
    expect(wrapped.segs[5]?.al).toBeCloseTo(0.8 * Math.sin(uw * PI), 9);
  });

  it('droplet glyph: teardrop polygon then chevron, centred on the front edge', () => {
    const { segs } = run(false, true);
    const gx = 100 + RX * 0.62;
    const gy = 50 + RY * 1.12 + 1;
    const drop = segs[8];
    expect(drop).toMatchObject({ color: SLOW_PLATE.glyph, al: 0.95, width: 1.5, ang: 1, fill: true, closed: true });
    expect(drop?.pts).toEqual([gx, gy - 6, gx + 3.5, gy - 1, gx + 3, gy + 2, gx, gy + 3.5, gx - 3, gy + 2, gx - 3.5, gy - 1]);
    const chev = segs[9];
    expect(chev).toMatchObject({ color: SLOW_PLATE.glyph, al: 0.95, width: 1.5, ang: 1 });
    expect(chev?.fill).toBeUndefined();
    expect(chev?.closed).toBeUndefined();
    expect(chev?.pts).toEqual([gx - 3, gy + 6, gx, gy + 9, gx + 3, gy + 6]);
  });

  it('water plate: arc layers with wobble 1.6/rx, widths and alphas', () => {
    const { segs, arcs } = run(true, true);
    const wb = 1.6 / RX;
    expect(arcs.slice(0, 8)).toEqual([
      { a0: 0, a1: TAU, n: 28, k: 0.95, wob: undefined, w: undefined },
      { a0: PI, a1: TAU, n: 24, k: 1.13, wob: wb, w: 1 },
      { a0: 0, a1: PI, n: 24, k: 1.13, wob: wb, w: 1 },
      { a0: PI, a1: TAU, n: 24, k: 1.06, wob: wb, w: 2 },
      { a0: 0, a1: PI, n: 24, k: 1.06, wob: wb, w: 2 },
      { a0: 0, a1: TAU, n: 28, k: 0.91, wob: wb, w: 3 },
      { a0: PI, a1: TAU, n: 24, k: 0.99, wob: wb, w: 4 },
      { a0: 0, a1: PI, n: 24, k: 0.99, wob: wb, w: 4 },
    ]);
    const head = segs.slice(0, 8).map((s) => [s.color, s.al, s.width, s.ang, s.fill ?? false, s.closed ?? false]);
    expect(head).toEqual([
      [SLOW_WATER.fill, 0.32, 0, -1, true, true],
      [SLOW_WATER.outline, 0.6, 1.5, -1, false, false],
      [SLOW_WATER.outline, 0.7, 1.5, 1, false, false],
      [SLOW_WATER.edge, 0.9, 3, -1, false, false],
      [SLOW_WATER.edge, 0.95, 3, 1, false, false],
      [SLOW_WATER.under, 0.3, 3, -1, false, true],
      [SLOW_WATER.hi, 0.3, 1.5, -1, false, false],
      [SLOW_WATER.hi, 0.38, 1.5, 1, false, false],
    ]);
    expect(segs[0]?.pts).toHaveLength(58);
    expect(segs[5]?.pts).toHaveLength(58);
    expect(segs[1]?.pts).toHaveLength(50);
  });

  it('water plate ticks: 12 equally lit outward strokes 30 degrees apart in reduced motion', () => {
    const { segs, pxCalls } = run(true, true);
    const ticks = segs.slice(8, 20);
    expect(ticks).toHaveLength(12);
    const tickLen = Math.max(6, RX * 0.16);
    expect(tickLen).toBeCloseTo(6, 9);
    ticks.forEach((s, i) => {
      const ang = (i * TAU) / 12 + 0.26;
      expect(s.ang).toBeCloseTo(ang, 9);
      expect(s.color).toBe(SLOW_WATER.tick);
      expect(s.al).toBe(0.95);
      expect(s.width).toBe(2.5);
      const x0 = Math.cos(ang) * RX;
      const y0 = Math.sin(ang) * RY;
      expect(s.pts[0]).toBeCloseTo(x0, 9);
      expect(s.pts[1]).toBeCloseTo(y0, 9);
      const nx = Math.cos(ang) / RX;
      const ny = Math.sin(ang) / RY;
      const nl = Math.sqrt(nx * nx + ny * ny);
      expect(s.pts[2]).toBeCloseTo(x0 + (nx / nl) * tickLen, 9);
      expect(s.pts[3]).toBeCloseTo(y0 + (ny / nl) * tickLen, 9);
    });
    expect(pxCalls[0]?.[1]).toBe(1);
  });

  it('water tick length scales with the ring above 6 px', () => {
    const segs: Seg[] = [];
    const px: Px = (ang, k = 1) => [Math.cos(ang) * 100 * k, Math.sin(ang) * 100 * k];
    const arc: Arc = (_a0, _a1, n) => Array.from({ length: (n + 1) * 2 }, () => 0);
    const add: Add = (pts, ang, color, al, width) => {
      segs.push({ pts, ang, color, al, width, fill: undefined, closed: undefined });
    };
    slowPlateExtras({ px, arc, add, mote: () => undefined, t: 0, reduced: true, rx: 100, ry: 100, cx: 0, cy: 0, water: true, id: 1 });
    const s = segs[8];
    expect(Math.hypot((s?.pts[2] ?? 0) - (s?.pts[0] ?? 0), (s?.pts[3] ?? 0) - (s?.pts[1] ?? 0))).toBeCloseTo(16, 9);
  });

  it('water ticks glint with time unless reduced', () => {
    const t = 50;
    const { segs } = run(true, false, t);
    for (let i = 0; i < 12; i++) {
      const lit = 0.55 + 0.4 * Math.sin(((t * 0.004 + i / 12) % 1) * PI);
      expect(segs[8 + i]?.al).toBeCloseTo(lit, 9);
    }
    // wrap: the modulo keeps the phase under 1
    const t2 = 1000;
    const r2 = run(true, false, t2);
    const lit = 0.55 + 0.4 * Math.sin(((t2 * 0.004 + 11 / 12) % 1) * PI);
    expect(r2.segs[19]?.al).toBeCloseTo(lit, 9);
  });

  it('water wear specks: 10 short dark hashed dashes, then 3 ripples', () => {
    const { segs } = run(true, true);
    const wear = segs.slice(20, 30);
    expect(wear).toHaveLength(10);
    for (const s of wear) {
      expect(s.color).toBe(SLOW_WATER.wear);
      expect(s.width).toBe(1);
      expect(s.al).toBeGreaterThanOrEqual(0.3);
      expect(s.al).toBeLessThanOrEqual(0.6);
      expect(s.pts[2]).toBeCloseTo((s.pts[0] ?? 0) + 3, 9);
      expect(s.pts[3]).toBeCloseTo((s.pts[1] ?? 0) + 0.5, 9);
      // placed on the 1.06 rim via px(ang, 1.06)
      expect(s.pts[0]).toBeCloseTo(Math.cos(s.ang) * RX * 1.06, 9);
      expect(s.pts[1]).toBeCloseTo(Math.sin(s.ang) * RY * 1.06, 9);
    }
    wear.forEach((s, i) => {
      expect(s.ang).toBeCloseTo(hash01(3, 40 + i) * TAU, 9);
      expect(s.al).toBeCloseTo(0.3 + 0.3 * hash01(3, 60 + i), 9);
    });
    expect(new Set(wear.map((s) => s.ang)).size).toBe(10); // different hash per speck
    expect(new Set(wear.map((s) => s.al)).size).toBeGreaterThan(1);
    expect(segs).toHaveLength(8 + 12 + 10 + 3);
  });

  it('ripples: reduced motion fixes their phase, otherwise they travel with t', () => {
    const { segs, arcs } = run(true, true);
    const ripples = segs.slice(30);
    expect(ripples).toHaveLength(3);
    const rarcs = arcs.slice(8);
    expect(rarcs).toHaveLength(3);
    for (let i = 0; i < 3; i++) {
      const u = i / 3;
      const a0 = i * 2.1 + 0.4;
      expect(rarcs[i]?.a0).toBeCloseTo(a0, 9);
      expect(rarcs[i]?.a1).toBeCloseTo(a0 + 1.6, 9);
      expect(rarcs[i]?.n).toBe(12);
      expect(rarcs[i]?.k).toBeCloseTo(0.92 - u * 0.4, 9);
      expect(ripples[i]).toMatchObject({ color: SLOW_WATER.ripple, width: 1.5 });
      expect(ripples[i]?.ang).toBeCloseTo(a0 + 0.8, 9);
      expect(ripples[i]?.al).toBeCloseTo(0.7 * Math.sin(u * PI), 9);
    }
    const t = 70;
    const moving = run(true, false, t);
    for (let i = 0; i < 3; i++) {
      const u = (t * 0.004 + i / 3) % 1;
      expect(moving.arcs[8 + i]?.k).toBeCloseTo(0.92 - u * 0.4, 9);
      expect(moving.segs[30 + i]?.al).toBeCloseTo(0.7 * Math.sin(u * PI), 9);
    }
    const wrapT = 200; // 0.8 + 2/3 wraps past 1
    const wrapped = run(true, false, wrapT);
    const uw = (wrapT * 0.004 + 2 / 3) % 1;
    expect(wrapped.arcs[10]?.k).toBeCloseTo(0.92 - uw * 0.4, 9);
  });

  it('the water branch returns before painting any cold-plate stroke', () => {
    const { segs, motes } = run(true, true);
    expect(segs.some((s) => s.color === SLOW_PLATE.fill || s.color === SLOW_PLATE.glyph || s.color === SLOW_PLATE.rim)).toBe(false);
    expect(motes).toHaveLength(0);
  });
});
