import { describe, expect, it } from 'vitest';
import { WISPERA_STORM, WISPERA_STORM_ENABLED, stormBolts, stormFlash } from './wispera-storm';

describe('wispera storm', () => {
  it('ships off', () => {
    expect(WISPERA_STORM_ENABLED).toBe(false);
    expect(stormFlash(0)).toBe(0);
  });

  it('is deterministic and every bolt starts at the core', () => {
    const a = stormBolts(100, 80, 60, 3);
    expect(stormBolts(100, 80, 60, 3)).toEqual(a);
    expect(a).toHaveLength(WISPERA_STORM.bolts);
    for (const bolt of a) {
      expect(bolt).toHaveLength(WISPERA_STORM.segments + 1);
      expect(bolt[0]).toEqual({ x: 100, y: 80 });
    }
  });

  it('re-strikes with a fresh shape and reaches the stormy edge', () => {
    expect(stormBolts(0, 0, 60, 1)).not.toEqual(stormBolts(0, 0, 60, 2));
    for (const bolt of stormBolts(0, 0, 60, 1)) {
      const end = bolt.at(-1) as { x: number; y: number };
      const dist2 = end.x * end.x + end.y * end.y;
      expect(dist2).toBeGreaterThan(40 * 40);
      expect(dist2).toBeLessThan(80 * 80);
    }
  });

  it('kinks sideways (not a straight ray)', () => {
    const bolt = stormBolts(0, 0, 60, 1)[0] as { x: number; y: number }[];
    const xs = new Set(bolt.map((p) => Math.round(p.x * 100)));
    const ys = new Set(bolt.map((p) => Math.round(p.y * 100)));
    expect(xs.size + ys.size).toBeGreaterThan(bolt.length + 2);
  });

  it('flash peaks at the strike and fades when enabled', () => {
    expect(stormFlash(0, WISPERA_STORM, true)).toBe(1);
    expect(stormFlash(3, WISPERA_STORM, true)).toBeCloseTo(0.5);
    expect(stormFlash(WISPERA_STORM.flashTicks, WISPERA_STORM, true)).toBe(0);
    expect(stormFlash(WISPERA_STORM.strikeEvery, WISPERA_STORM, true)).toBe(1);
  });
});
