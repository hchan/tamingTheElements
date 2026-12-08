import { describe, expect, it } from 'vitest';
import { PUDDLE_ALPHA, PUDDLE_SHEEN_ALPHA, WATER_FLOES, WATER_PUDDLES, WATER_REEDS, WIND_STREAK_ALPHA, WIND_STREAK_MIN, WIND_STREAK_SPAN, mote, waterProps, type Mote } from './terrain-ambient';

describe('arena-decor-nits-2 pins', () => {
  it('puddle ellipses are 20 % fainter than before (0.5 and 0.22)', () => {
    expect(PUDDLE_ALPHA).toBeCloseTo(0.4, 9);
    expect(PUDDLE_SHEEN_ALPHA).toBeCloseTo(0.176, 9);
  });

  it('air wind streaks are shorter and fainter than before (26 + 50 px, alpha 0.28)', () => {
    expect(WIND_STREAK_MIN + WIND_STREAK_SPAN).toBeLessThanOrEqual(46);
    expect(WIND_STREAK_ALPHA).toBeLessThan(0.28);
    const out: Mote = { x: 0, y: 0, r: 0, a: 0, len: 0, tone: 0 };
    let maxLen = 0;
    let maxA = 0;
    for (let i = 0; i < 200; i++) for (const t of [0, 7, 19, 41]) { mote(4, i, t, out); maxLen = Math.max(maxLen, out.len); maxA = Math.max(maxA, out.a); }
    expect(maxLen).toBeLessThanOrEqual(46);
    expect(maxA).toBeLessThanOrEqual(WIND_STREAK_ALPHA + 1e-9);
  });
});

describe('water stage props', () => {
  it('has floes, puddles and reeds, deterministic, inside the floor band', () => {
    const a = waterProps();
    expect(a).toEqual(waterProps());
    expect(a.filter((p) => p.kind === 'floe')).toHaveLength(WATER_FLOES);
    expect(a.filter((p) => p.kind === 'puddle')).toHaveLength(WATER_PUDDLES);
    expect(a.filter((p) => p.kind === 'reeds')).toHaveLength(WATER_REEDS);
    for (const p of a) {
      expect(p.x).toBeGreaterThan(0);
      expect(p.x).toBeLessThan(1920);
      expect(p.y).toBeGreaterThanOrEqual(260);
      expect(p.y).toBeLessThanOrEqual(720);
    }
  });
});
