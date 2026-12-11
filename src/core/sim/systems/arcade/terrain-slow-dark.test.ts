import { describe, expect, it } from 'vitest';
import { TERRAIN_AIR_PM, TERRAIN_SLOW_ENABLED, TERRAIN_SLOW_PM } from '../../arcade-numbers';
import { terrainSpeedPm } from './terrain';
import { AIR, duel, EARTH, FIRE, terrain, WATER } from './terrain-testkit';

// duel() puts p1 (id 0) at (300, 300) and p2 (id 1) at (900, 300); the patch covers p1's centre only.
const covering = [[200, 200, 400, 400]] as const;

describe('terrain slow patches (dark)', () => {
  it('ships disabled', () => {
    expect(TERRAIN_SLOW_ENABLED).toBe(false);
  });

  it.each([
    [FIRE, 'curomo', 1000], [WATER, 'sindarosa', 1000], [EARTH, 'sindarosa', 1000], [AIR, 'cyclonius', TERRAIN_AIR_PM], [AIR, 'sindarosa', 1000],
  ])('flag off: stage %i, hero %s keeps today speed %i', (stage, hero, today) => {
    const w = duel(hero, 'ishimi');
    terrain(w, stage, covering);
    expect(terrainSpeedPm(w.state, 0)).toBe(today);
    expect(terrainSpeedPm(w.state, 0, false)).toBe(today);
    expect(terrainSpeedPm(w.state, 1)).toBe(1000);
  });

  it.each([[WATER], [AIR]])('flag on: stage %i slows another element on a patch, not off it', (stage) => {
    const w = duel('sindarosa', 'fiara');
    terrain(w, stage, covering);
    expect(terrainSpeedPm(w.state, 0, true)).toBe(TERRAIN_SLOW_PM);
    expect(terrainSpeedPm(w.state, 1, true)).toBe(1000);
  });

  it('flag on: matching heroes are unchanged', () => {
    const wet = duel('curomo', 'fiara');
    terrain(wet, WATER, covering);
    expect(terrainSpeedPm(wet.state, 0, true)).toBe(1000);
    const air = duel('cyclonius', 'fiara');
    terrain(air, AIR, covering);
    expect(terrainSpeedPm(air.state, 0, true)).toBe(TERRAIN_AIR_PM);
  });

  it('flag on: fire and earth stages are unaffected', () => {
    for (const stage of [FIRE, EARTH]) {
      const w = duel('curomo', 'fiara');
      terrain(w, stage, covering);
      expect(terrainSpeedPm(w.state, 0, true)).toBe(1000);
    }
  });
});
