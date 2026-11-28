import { ARCADE_SNAG_SLOT, getCharacter, type CharacterId } from '@core/index';
import { describe, expect, it } from 'vitest';
import { leadAbilityNames } from './lead-names';

describe('leadAbilityNames', () => {
  it('returns undefined for an unknown hero', () => {
    expect(leadAbilityNames('no-such-hero')).toBeUndefined();
  });

  it('names the Snag slot "Snag" for every hero that has one, and only that slot', () => {
    const heroes = Object.entries(ARCADE_SNAG_SLOT);
    expect(heroes.length).toBeGreaterThan(0);
    for (const [hero, slot] of heroes) {
      if (slot === undefined) continue;
      const names = leadAbilityNames(hero);
      if (names === undefined) continue;
      expect(names[slot]).toBe('Snag');
      expect(names[1 - slot]).not.toBe('Snag');
    }
  });

  it('gives every known hero two non-empty names', () => {
    for (const hero of Object.keys(ARCADE_SNAG_SLOT)) {
      const c = getCharacter(hero as CharacterId);
      expect(c.abilities.length).toBeGreaterThanOrEqual(2);
      const names = leadAbilityNames(hero);
      expect(names?.[0].length).toBeGreaterThan(0);
      expect(names?.[1].length).toBeGreaterThan(0);
    }
  });
});
