import { describe, expect, it } from 'vitest';
import { ASSIST_COOLDOWN_TICKS, ASSIST_DAMAGE_TAKEN_PM, ASSIST_ENABLED, ASSIST_TABLE } from './arcade-assist';
import { CHARACTERS } from './characters';

describe('assist table (dark data)', () => {
  it('is off by default', () => {
    expect(ASSIST_ENABLED).toBe(false);
  });

  it('has exactly one row for each of the 24 playable heroes', () => {
    const playable = CHARACTERS.filter((c) => c.element !== 'void').map((c) => c.id as string);
    expect(playable).toHaveLength(24);
    expect(ASSIST_TABLE.map((r) => r.hero)).toEqual(playable);
  });

  it('keeps sane integer values', () => {
    expect(Number.isInteger(ASSIST_COOLDOWN_TICKS)).toBe(true);
    expect(ASSIST_DAMAGE_TAKEN_PM).toBeGreaterThan(1000);
    for (const r of ASSIST_TABLE) {
      expect(Number.isInteger(r.stayTicks) && r.stayTicks > 0).toBe(true);
      const hero = CHARACTERS.find((c) => (c.id as string) === r.hero);
      expect(hero?.abilities.length).toBeGreaterThan(r.ability);
    }
  });
});
