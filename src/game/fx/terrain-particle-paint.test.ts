import { describe, expect, it } from 'vitest';
import type Phaser from 'phaser';
import { MAX_PARTICLES, MAX_SPARKS, PARTICLES_PER_PATCH, SPARK_TICKS, type Particle } from './terrain-fx';
import { paintParticles, paintSparks } from './terrain-particle-paint';

/** A recording stand-in for Phaser.GameObjects.Graphics: counts chained calls by kind. */
function fakeGfx() {
  const calls = { lines: 0, circles: 0 };
  const lineAlphas: number[] = [];
  const g: Record<string, unknown> = {
    lineStyle: (_w: number, _c: number, a: number) => { lineAlphas.push(a); return g; },
    lineBetween: () => { calls.lines++; return g; },
    fillStyle: () => g,
    fillCircle: () => { calls.circles++; return g; },
  };
  return { g: g as unknown as Phaser.GameObjects.Graphics, calls, lineAlphas };
}

const pt = (): Particle => ({ x: 0, y: 0, r: 0, a: 0, len: 0 });
const patches = [10, 20, 30, 40, 50, 60, 70, 80];

describe('terrain particle paint', () => {
  it('draws nothing when reduced motion is on or there is no stage', () => {
    const a = fakeGfx();
    expect(paintParticles(a.g, 1, 2, 5, patches, 1, true, false, pt())).toBe(0);
    expect(paintParticles(a.g, 0, 2, 5, patches, 1, false, false, pt())).toBe(0);
    expect(a.calls).toEqual({ lines: 0, circles: 0 });
  });

  it('draws count * PARTICLES_PER_PATCH particles, capped at MAX_PARTICLES', () => {
    expect(paintParticles(fakeGfx().g, 1, 1, 5, patches, 1, false, false, pt())).toBe(PARTICLES_PER_PATCH);
    expect(paintParticles(fakeGfx().g, 1, 10000, 5, patches, 1, false, false, pt())).toBe(MAX_PARTICLES);
  });

  it('paints each particle as either a streak (2 lines) or a dot (circle halo + core)', () => {
    const a = fakeGfx();
    const n = paintParticles(a.g, 2, 2, 7, patches, 1, false, false, pt());
    expect(n).toBeGreaterThan(0);
    // every particle is one streak (2 lines, 0 circles) or one dot (0 lines, 2 circles)
    expect(a.calls.lines / 2 + a.calls.circles / 2).toBe(n);
  });

  it('paints no sparks when none are live, and counts only those inside SPARK_TICKS', () => {
    const x = new Float64Array(MAX_SPARKS);
    const y = new Float64Array(MAX_SPARKS);
    const at = new Float64Array(MAX_SPARKS).fill(-1000);
    const a = fakeGfx();
    expect(paintSparks(a.g, x, y, at, 100, false)).toBe(0);
    expect(a.calls.lines).toBe(0);
    at[0] = 100;               // age 0: live
    at[1] = 100 - SPARK_TICKS; // age == SPARK_TICKS: expired
    at[2] = 101;               // future: not yet live
    const b = fakeGfx();
    expect(paintSparks(b.g, x, y, at, 100, false)).toBe(1);
    expect(b.calls.lines).toBe(16); // 8 rays, each a shadow + a core line
  });

  it('fades a spark with age, but holds full alpha under reduced motion', () => {
    const x = new Float64Array(MAX_SPARKS);
    const at = new Float64Array(MAX_SPARKS).fill(-1000);
    at[0] = 0;
    const young = fakeGfx();
    const old = fakeGfx();
    const still = fakeGfx();
    paintSparks(young.g, x, x, at, 1, false);
    paintSparks(old.g, x, x, at, SPARK_TICKS - 1, false);
    paintSparks(still.g, x, x, at, SPARK_TICKS - 1, true);
    expect(Math.max(...old.lineAlphas)).toBeLessThan(Math.max(...young.lineAlphas));
    expect(Math.max(...still.lineAlphas)).toBe(1);
  });
});
