/** The painted super areas: the paint stays in its box, loops without a seam, and can be cut into slices. */
import { beforeAll, describe, expect, it } from 'vitest';
import {
  QUAKE_PX, STRIP_LONG, STRIP_WIDE, VORTEX_FRAMES, VORTEX_PX, beamPainter, grainOf, quakePainter, scatter, stamp, tidePainter, vortexPainter,
  type Grain, type Painter, type Pixels,
} from './super-area-paint';

const flat = (w: number, h: number, rgba: (x: number, y: number) => readonly number[]): Pixels => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.set(rgba(x, y), (y * w + x) * 4);
  return { data, w, h };
};
const floor = flat(64, 64, (x, y) => { const v = (x * 37 + y * 91 + x * y) % 256; return [v, v, v, 255]; });
const alpha = (p: Pixels, x: number, y: number): number => p.data[(y * p.w + x) * 4 + 3] ?? 0;
const whole = (p: Painter): Pixels => { p.rows(0, p.out.h); return p.out; };
const most = (n: number, a: (i: number) => number): number => {
  let top = -Infinity;
  for (let i = 0; i < n; i++) top = Math.max(top, a(i));
  return top;
};
const mean = (n: number, a: (i: number) => number): number => {
  let sum = 0;
  for (let i = 0; i < n; i++) sum += a(i);
  return sum / n;
};
const same = (a: Uint8ClampedArray, b: Uint8ClampedArray): boolean => a.length === b.length && a.every((v, i) => v === b[i]);

let grain: Grain;
beforeAll(() => { grain = grainOf(floor); });

describe('grainOf', () => {
  it('stretches the source between its darkest and lightest parts', () => {
    const g = grainOf(flat(10, 10, (x) => (x < 5 ? [100, 100, 100, 255] : [140, 140, 140, 255])));
    expect([g.v[0], g.v[9]]).toEqual([0, 1]);
  });

  it('gives a plain floor an even grain, not NaN', () => {
    for (const shade of [0, 128, 255]) {
      const g = grainOf(flat(4, 4, () => [shade, shade, shade, 255]));
      expect(new Set(g.v).size).toBe(1);
      expect(Number.isFinite(g.v[0])).toBe(true);
    }
  });
});

const PAINTERS: readonly [string, () => Painter, number, number][] = [
  ['beam', () => beamPainter(grain, 'fire', false), STRIP_LONG, STRIP_WIDE],
  ['wisps', () => beamPainter(grain, 'air', true), STRIP_LONG, STRIP_WIDE],
  ['tide', () => tidePainter(grain, 'water'), STRIP_WIDE, STRIP_LONG],
  ['vortex', () => vortexPainter(grain, 'air', 2), VORTEX_PX, VORTEX_PX],
  ['quake', () => quakePainter(grain, 'earth'), QUAKE_PX, QUAKE_PX],
];

describe.each(PAINTERS)('the %s painting', (_name, make, w, h) => {
  it('is the same painted in slices as in one go, and is not blank', () => {
    const one = whole(make());
    const cut = make();
    for (let y = 0; y < h; y += 24) cut.rows(y, Math.min(h, y + 24));
    expect([one.w, one.h]).toEqual([w, h]);
    expect(same(cut.out.data, one.data)).toBe(true);
    expect(most(w * h, (i) => one.data[i * 4 + 3] ?? 0)).toBeGreaterThan(100);
  });
});

describe('the paint stays in the box it hurts in', () => {
  it('fades out along both sides of a beam', () => {
    const p = whole(beamPainter(grain, 'fire', false));
    for (const y of [0, STRIP_WIDE - 1]) expect(most(STRIP_LONG, (x) => alpha(p, x, y))).toBeLessThan(16);
  });

  it('fades out behind and ahead of a tide', () => {
    const p = whole(tidePainter(grain, 'water'));
    for (const x of [0, STRIP_WIDE - 1]) expect(most(STRIP_LONG, (y) => alpha(p, x, y))).toBeLessThan(16);
  });

  it.each([['vortex', VORTEX_PX, () => vortexPainter(grain, 'air', 0)], ['quake', QUAKE_PX, () => quakePainter(grain, 'earth')]] as const)('leaves every edge of the %s clear', (_n, side, make) => {
    const p = whole(make());
    const edge = most(side, (i) => Math.max(alpha(p, i, 0), alpha(p, i, side - 1), alpha(p, 0, i), alpha(p, side - 1, i)));
    expect(edge).toBeLessThan(16);
  });
});

/** The step across the join is no bigger than the steps inside the picture. */
describe('a looping strip shows no seam', () => {
  it('along a beam and its wisps', () => {
    for (const wisps of [false, true]) {
      const p = whole(beamPainter(grain, 'fire', wisps));
      const step = (a: number, b: number): number => mean(STRIP_WIDE, (y) => Math.abs(alpha(p, a, y) - alpha(p, b, y)));
      expect(step(STRIP_LONG - 1, 0)).toBeLessThanOrEqual(most(STRIP_LONG - 1, (x) => step(x, x + 1)));
    }
  });

  it('along a tide wall', () => {
    const p = whole(tidePainter(grain, 'water'));
    const step = (a: number, b: number): number => mean(STRIP_WIDE, (x) => Math.abs(alpha(p, x, a) - alpha(p, x, b)));
    expect(step(STRIP_LONG - 1, 0)).toBeLessThanOrEqual(most(STRIP_LONG - 1, (y) => step(y, y + 1)));
  });
});

it('turns the vortex from one frame to the next, the last leading back to the first', () => {
  const frame = (f: number): Uint8ClampedArray => whole(vortexPainter(grain, 'air', f)).data;
  const first = frame(0);
  expect(same(frame(1), first)).toBe(false);
  const again = frame(VORTEX_FRAMES);
  expect(most(first.length, (i) => Math.abs((first[i] ?? 0) - (again[i] ?? 0)))).toBeLessThanOrEqual(1);
});

describe('debris stamps', () => {
  const debris = flat(8, 8, () => [255, 255, 255, 255]);
  const half = (): Pixels => flat(32, 32, (x) => (x < 16 ? [0, 0, 0, 200] : [0, 0, 0, 0]));

  it('thicken what is painted and add nothing outside its outline', () => {
    const p = half();
    stamp(p, debris, 'earth', [{ x: 16, y: 16, size: 8, alpha: 1 }], 'none');
    expect(alpha(p, 13, 16)).toBeGreaterThan(200);
    expect(p.data[(16 * 32 + 13) * 4]).toBeGreaterThan(100);
    expect(alpha(p, 18, 16)).toBe(0);
  });

  it.each([['x', 0, 8, 31, 8], ['y', 8, 0, 8, 31]] as const)('wrap across a strip looping in %s, and only there', (loop, x, y, farX, farY) => {
    const at = { x, y, size: 8, alpha: 1 };
    const painted = (): Pixels => flat(32, 32, () => [0, 0, 0, 200]);
    const looped = painted();
    stamp(looped, debris, 'fire', [at], loop);
    expect(alpha(looped, farX, farY)).toBeGreaterThan(200);
    const cut = painted();
    stamp(cut, debris, 'fire', [at], 'none');
    expect(alpha(cut, farX, farY)).toBe(200);
  });

  it('leaves the picture alone for a see-through sprite', () => {
    const p = half();
    stamp(p, flat(8, 8, () => [255, 255, 255, 0]), 'fire', [{ x: 8, y: 8, size: 8, alpha: 1 }], 'none');
    expect(same(p.data, half().data)).toBe(true);
  });
});

it('places stamps the same way every time, spread over 0..1', () => {
  const all = Array.from({ length: 200 }, (_, i) => scatter(i, 11));
  expect(all).toEqual(Array.from({ length: 200 }, (_, i) => scatter(i, 11)));
  expect(Math.min(...all)).toBeGreaterThanOrEqual(0);
  expect(Math.max(...all)).toBeLessThanOrEqual(1);
  expect(new Set(all).size).toBeGreaterThan(190);
});
