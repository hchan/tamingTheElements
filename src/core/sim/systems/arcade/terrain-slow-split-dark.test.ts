import { describe, expect, it } from 'vitest';
import { TERRAIN_AIR_PM, TERRAIN_AIR_SLOW_ENABLED, TERRAIN_SLOW_PM, TERRAIN_WATER_SLOW_ENABLED } from '../../arcade-numbers';
import { slowOn, terrainSpeedPm } from './terrain';
import { AIR, duel, EARTH, FIRE, terrain, WATER } from './terrain-testkit';

const covering = [[200, 200, 400, 400]] as const;

describe('terrain slow per element (dark)', () => {
  it('both ship disabled', () => {
    expect(TERRAIN_WATER_SLOW_ENABLED).toBe(false);
    expect(TERRAIN_AIR_SLOW_ENABLED).toBe(false);
  });

  it.each([[WATER], [AIR]])('default param: stage %i keeps 1000 for a non-matching hero', (stage) => {
    const w = duel('sindarosa', 'fiara');
    terrain(w, stage, covering);
    expect(terrainSpeedPm(w.state, 0)).toBe(1000);
  });

  it('default param: a matching air hero keeps the air bonus', () => {
    const w = duel('cyclonius', 'fiara');
    terrain(w, AIR, covering);
    expect(terrainSpeedPm(w.state, 0)).toBe(TERRAIN_AIR_PM);
  });

  it('slowOn picks the flag of its stage only', () => {
    expect(slowOn(WATER, true, false)).toBe(true);
    expect(slowOn(WATER, false, true)).toBe(false);
    expect(slowOn(AIR, false, true)).toBe(true);
    expect(slowOn(AIR, true, false)).toBe(false);
    expect(slowOn(FIRE, true, true)).toBe(false);
    expect(slowOn(EARTH, true, true)).toBe(false);
  });

  it('an explicit flag overrides both; fire and earth stay 1000', () => {
    const w = duel('sindarosa', 'fiara');
    terrain(w, WATER, covering);
    expect(terrainSpeedPm(w.state, 0, true)).toBe(TERRAIN_SLOW_PM);
    expect(terrainSpeedPm(w.state, 0, false)).toBe(1000);
    for (const stage of [FIRE, EARTH]) {
      const f = duel('curomo', 'fiara');
      terrain(f, stage, covering);
      expect(terrainSpeedPm(f.state, 0, true)).toBe(1000);
    }
  });
});
