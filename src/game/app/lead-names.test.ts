import { ARCADE_SNAG_SLOT, getCharacter, type CharacterId } from '@core/index';
import { describe, expect, it } from 'vitest';
import { leadAbilityNames } from './lead-names';

describe('leadAbilityNames', () => {
  it('returns undefined for an unknown hero', () => {
    expect(leadAbilityNames('no-such-hero')).toBeUndefined();
  });

  it('names the Snag slot "Snag" for every hero that has one, and only that slot', () => {
    const heroes = Object.entries(ARCADE_SNAG_SLOT);
    expect(heroes.map(([h]) => h).sort()).toEqual(['curomo', 'echo', 'treenoc', 'wispera']);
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
      expect(names?.[0]).toMatch(/^\S.*\S$|^\S$/);
      expect(names?.[1]).toMatch(/^\S.*\S$|^\S$/);
      expect(names?.[0]).not.toBe(names?.[1]);
    }
  });

  it('names a hero without a Snag slot from its ability sprites (no "Snag" anywhere)', () => {
    expect(leadAbilityNames('fiara')).toEqual(['Fire Heal', 'Fireball']);
    expect(leadAbilityNames('sindarosa')).toEqual(['Blast', 'Flame']);
  });

  it('puts the Snag label on slot 1 for curomo and slot 0 for echo, keeping the other slot named', () => {
    expect(leadAbilityNames('curomo')).toEqual(['Ice Shock', 'Snag']);
    expect(leadAbilityNames('echo')).toEqual(['Snag', 'Hurricane']);
  });

  it('falls back to "Second attack" when the second slot has no ability definition', () => {
    const names = leadAbilityNames('dummy');
    expect(names?.[1]).toBe('Second attack');
    expect(names?.[0]).not.toBe('Second attack');
  });

  it('returns undefined for an empty hero id', () => {
    expect(leadAbilityNames('')).toBeUndefined();
  });
});
