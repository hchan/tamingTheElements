import { describe, expect, it } from 'vitest';
import { WATER_FLOES, WATER_PUDDLES, WATER_REEDS, waterProps } from './terrain-ambient';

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
