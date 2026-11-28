import { describe, expect, it } from 'vitest';
import type { Element } from '@core/index';
import { BACKDROP_TINT, MOTE_COUNT, MOTE_DRIFT, seedMotes, stepMote, unit } from './backdrop';

const ELEMENTS = Object.keys(MOTE_DRIFT) as Element[];

describe('backdrop pure rules', () => {
  it('unit is deterministic and within [0, 1)', () => {
    for (let i = 0; i < 200; i++) {
      const u = unit(i);
      expect(u).toBe(unit(i));
      expect(u).toBeGreaterThanOrEqual(0);
      expect(u).toBeLessThan(1);
    }
    expect(unit(1)).not.toBe(unit(2));
  });

  it('seedMotes defaults to MOTE_COUNT and is reproducible', () => {
    expect(seedMotes()).toHaveLength(MOTE_COUNT);
    expect(seedMotes(5)).toEqual(seedMotes(5));
    expect(seedMotes(0)).toEqual([]);
  });

  it('seeded motes stay on screen with the documented speed and alpha ranges', () => {
    for (const m of seedMotes()) {
      expect(m.x).toBeGreaterThanOrEqual(0);
      expect(m.x).toBeLessThan(1280);
      expect(m.y).toBeGreaterThanOrEqual(0);
      expect(m.y).toBeLessThan(720);
      expect(m.speed).toBeGreaterThanOrEqual(0.5);
      expect(m.speed).toBeLessThan(1.5);
      expect(m.alpha).toBeGreaterThanOrEqual(0.12);
      expect(m.alpha).toBeLessThan(0.4);
    }
  });

  it('stepMote drifts by the element rate and advances the phase', () => {
    const m = { x: 100, y: 100, speed: 1, phase: 0, alpha: 0.2 };
    stepMote(m, 'fire', 1000);
    expect(m.x).toBeCloseTo(100 + MOTE_DRIFT.fire.vx);
    expect(m.y).toBeCloseTo(100 + MOTE_DRIFT.fire.vy);
    expect(m.phase).toBeCloseTo(1);
  });

  it('stepMote wraps at every screen edge', () => {
    const right = { x: 1290, y: 100, speed: 1, phase: 0, alpha: 0.2 };
    stepMote(right, 'air', 0);
    expect(right.x).toBeCloseTo(1290 - 1296);
    const left = { x: -10, y: 100, speed: 1, phase: 0, alpha: 0.2 };
    stepMote(left, 'air', 0);
    expect(left.x).toBeCloseTo(-10 + 1296);
    const top = { x: 100, y: -10, speed: 1, phase: 0, alpha: 0.2 };
    stepMote(top, 'fire', 0);
    expect(top.y).toBeCloseTo(-10 + 736);
    const bottom = { x: 100, y: 730, speed: 1, phase: 0, alpha: 0.2 };
    stepMote(bottom, 'earth', 0);
    expect(bottom.y).toBeCloseTo(730 - 736);
  });

  it('every element has a tint and a drift entry', () => {
    for (const e of ELEMENTS) expect(BACKDROP_TINT[e]).toBeTypeOf('number');
    expect(Object.keys(BACKDROP_TINT).sort()).toEqual([...ELEMENTS].sort());
  });
});
