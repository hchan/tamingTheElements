import { describe, expect, it } from 'vitest';
import { LIGHT_CYCLE_ENABLED, LIGHT_FAVOUR_PM, lightCycleDamage, lightDamagePm, lightPhaseAt } from './light-cycle';

describe('light cycle (dark)', () => {
  it('ships off', () => {
    expect(LIGHT_CYCLE_ENABLED).toBe(false);
  });
  it('opens at day and flips at tick 1500, then back at 3000', () => {
    expect(lightPhaseAt(0)).toBe('day');
    expect(lightPhaseAt(1499)).toBe('day');
    expect(lightPhaseAt(1500)).toBe('night');
    expect(lightPhaseAt(3000)).toBe('day');
  });
  it('is deterministic', () => {
    for (const t of [0, 1, 1499, 1500, 4321]) expect(lightPhaseAt(t)).toBe(lightPhaseAt(t));
  });
  it('favours fire and air by day, water and void by night, earth never', () => {
    expect(lightDamagePm(0, 'fire')).toBe(LIGHT_FAVOUR_PM);
    expect(lightDamagePm(0, 'air')).toBe(LIGHT_FAVOUR_PM);
    expect(lightDamagePm(0, 'water')).toBe(1000);
    expect(lightDamagePm(1500, 'water')).toBe(LIGHT_FAVOUR_PM);
    expect(lightDamagePm(1500, 'void')).toBe(LIGHT_FAVOUR_PM);
    expect(lightDamagePm(1500, 'fire')).toBe(1000);
    expect(lightDamagePm(0, 'earth')).toBe(1000);
  });
  it('flag off leaves damage exactly as is; on scales it', () => {
    expect(lightCycleDamage(37, 0, 'fire')).toBe(37);
    expect(lightCycleDamage(100, 0, 'fire', true)).toBe(110);
  });
});
