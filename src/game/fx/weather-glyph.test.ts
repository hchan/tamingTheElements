import type Phaser from 'phaser';
import { describe, expect, it } from 'vitest';
import { mute } from './grim-fx';
import { GLYPH, glyph, paintParticle } from './weather-glyph';
import type { Particle } from './weather-fx';

type Call = { op: string; args: number[] };

/** A chainable Graphics stand-in that records every call in order. */
function recorder(): { g: Phaser.GameObjects.Graphics; calls: Call[] } {
  const calls: Call[] = [];
  const proxy: unknown = new Proxy({}, {
    get: (_t, op: string) => (...args: number[]) => {
      calls.push({ op, args });
      return proxy;
    },
  });
  return { g: proxy as Phaser.GameObjects.Graphics, calls };
}

/** Element i of a recorded list; throws instead of returning undefined. */
function at<T>(list: T[], i: number): T {
  const v = list[i];
  if (v === undefined) throw new Error(`no entry ${String(i)}`);
  return v;
}

const ops = (calls: Call[], op: string): Call[] => calls.filter((c) => c.op === op);

describe('GLYPH', () => {
  it('is the 26 px glyph box edge', () => {
    expect(GLYPH).toBe(26);
  });
});

describe('paintParticle', () => {
  const grain: Particle = { x: 10, y: 20, dx: 0, dy: 0, r: 3, a: 0.5 };
  const streak: Particle = { x: 10, y: 20, dx: 4, dy: 9, r: 0, a: 1 };

  it('draws nothing for the sun (kind 1)', () => {
    const { g, calls } = recorder();
    paintParticle(g, 1, 0xffcc00, grain, 1);
    expect(calls).toEqual([]);
  });

  it('draws a dark rim circle then a muted grain for r > 0', () => {
    const { g, calls } = recorder();
    paintParticle(g, 2, 0x3366cc, grain, 0.5);
    expect(calls.map((c) => c.op)).toEqual(['fillStyle', 'fillCircle', 'fillStyle', 'fillCircle']);
    expect(at(calls, 0).args[0]).toBe(0x000000);
    expect(at(calls, 0).args[1]).toBeCloseTo(0.5 * 0.5 * 0.22, 12);
    expect(at(calls, 1).args).toEqual([10, 20, 5]);
    expect(at(calls, 2).args[0]).toBe(mute(0x3366cc));
    expect(at(calls, 2).args[1]).toBeCloseTo(0.5 * 0.5 * 0.8, 12);
    expect(at(calls, 3).args).toEqual([10, 20, 3]);
  });

  it('uses the fixed purple for kind 5 motes', () => {
    const { g, calls } = recorder();
    paintParticle(g, 5, 0x3366cc, grain, 1);
    expect(at(calls, 2).args[0]).toBe(0x3a1f66);
  });

  it('draws a dark-backed streak along (dx, dy) for r = 0', () => {
    const { g, calls } = recorder();
    paintParticle(g, 2, 0x3366cc, streak, 1);
    expect(calls.map((c) => c.op)).toEqual(['lineStyle', 'lineBetween', 'lineStyle', 'lineBetween']);
    expect(at(calls, 0).args.slice(0, 2)).toEqual([4, 0x000000]);
    expect(at(calls, 0).args[2]).toBeCloseTo(0.15, 12);
    expect(at(calls, 1).args).toEqual([10, 20, 14, 29]);
    expect(at(calls, 2).args.slice(0, 2)).toEqual([1.5, mute(0x3366cc)]);
    expect(at(calls, 2).args[2]).toBeCloseTo(0.8, 12);
    expect(at(calls, 3).args).toEqual([10, 20, 14, 29]);
  });
});

describe('glyph', () => {
  const R = GLYPH / 2;

  it('sun: a core disc and eight rays from 0.68r to r', () => {
    const { g, calls } = recorder();
    glyph(g, 1, 100, 50, 0xffaa00);
    expect(ops(calls, 'fillCircle')).toHaveLength(1);
    expect(at(ops(calls, 'fillCircle'), 0).args).toEqual([100, 50, R * 0.5]);
    const rays = ops(calls, 'lineBetween');
    expect(rays).toHaveLength(8);
    expect(at(rays, 0).args[0]).toBeCloseTo(100 + R * 0.68, 9);
    expect(at(rays, 0).args[1]).toBeCloseTo(50, 9);
    expect(at(rays, 0).args[2]).toBeCloseTo(100 + R, 9);
    expect(at(rays, 2).args[2]).toBeCloseTo(100, 9);
    expect(at(rays, 2).args[3]).toBeCloseTo(50 + R, 9);
  });

  it('rain: three drops, each a triangle plus a circle', () => {
    const { g, calls } = recorder();
    glyph(g, 2, 0, 0, 0x3366cc);
    expect(ops(calls, 'fillTriangle')).toHaveLength(3);
    expect(ops(calls, 'fillCircle')).toHaveLength(3);
    expect(at(ops(calls, 'fillCircle'), 0).args).toEqual([-0.55 * R, -0.2 * R, R * 0.25]);
  });

  it('sand: three lines of growing reach and two grains', () => {
    const { g, calls } = recorder();
    glyph(g, 3, 0, 0, 0xccaa66);
    const lines = ops(calls, 'lineBetween');
    expect(lines).toHaveLength(3);
    expect(lines.map((l) => l.args[3])).toEqual([-0.6 * R, 0, 0.6 * R]);
    expect(at(lines, 0).args[2]).toBeCloseTo(R * 0.7, 9);
    expect(at(lines, 2).args[2]).toBeCloseTo(R * 0.1, 9);
    expect(ops(calls, 'fillCircle').map((c) => c.args[2])).toEqual([2, 2]);
  });

  it('wind: three lines, each with a curl circle, middle line longest', () => {
    const { g, calls } = recorder();
    glyph(g, 4, 0, 0, 0x99ddee);
    const lines = ops(calls, 'lineBetween');
    expect(lines).toHaveLength(3);
    expect(ops(calls, 'strokeCircle')).toHaveLength(3);
    expect(at(lines, 1).args[2]).toBeCloseTo(R * 0.7, 9);
    expect(at(lines, 0).args[2]).toBeCloseTo(R * 0.45, 9);
    expect(at(lines, 2).args[2]).toBeCloseTo(R * 0.45, 9);
  });

  it('eclipse (default kind): a bright disc with an offset dark disc', () => {
    for (const kind of [0, 5, 99]) {
      const { g, calls } = recorder();
      glyph(g, kind, 10, 10, 0xeeeeee);
      expect(calls.map((c) => c.op)).toEqual(['fillStyle', 'fillCircle', 'fillStyle', 'fillCircle']);
      expect(at(calls, 1).args).toEqual([10, 10, R]);
      expect(at(calls, 2).args[0]).toBe(0x10061e);
      expect(at(calls, 3).args[0]).toBeCloseTo(10 + R * 0.15, 9);
      expect(at(calls, 3).args[2]).toBeCloseTo(R * 0.78, 9);
    }
  });
});
