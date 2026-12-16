import { describe, expect, it } from 'vitest';
import { compareStrings } from '../math/compare';
import { ALL_ABILITIES } from './abilities-all';
import { CHARACTERS, LEGACY_CHARACTERS, getCharacter } from './characters';
import { ELEMENTS } from './elements';
import { abilityId, characterId } from './ids';
import { ABILITY_NAMES, CHARACTER_TEXT } from './text-ids';
import dataJson from '../../../tests/fixtures/legacy/data.json';
import textJson from '../../../tests/fixtures/legacy/text.json';

interface LegacyChar {
  defaults: {
    abilitiesInfo: Record<string, unknown>;
    alignment: string;
    characterSpeed: number | { n: number };
    elementalType: string;
    maxHealth: number;
    spriteName: string;
  };
}
const legacy = (dataJson as unknown as { characters: Record<string, LegacyChar> }).characters;
const text = textJson as unknown as {
  abilities: Record<string, null>;
  characters: Record<string, string>;
};
const slug = (s: string): string => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

describe('character defs vs legacy data.json', () => {
  // LEGACY_CHARACTERS, not CHARACTERS: the roster grows past the legacy 14 by appending (roster-24), the legacy set never does.
  it('LEGACY_CHARACTERS has all 14 legacy characters', () => {
    expect(LEGACY_CHARACTERS).toHaveLength(14);
    expect(LEGACY_CHARACTERS.map((c) => c.id).sort(compareStrings)).toEqual(Object.keys(legacy).map(slug).sort(compareStrings));
  });

  it.each(Object.entries(legacy))('%s maps field by field', (name, { defaults: d }) => {
    const c = getCharacter(characterId(slug(name)));
    expect(c.element).toBe(d.elementalType);
    expect(c.alignment).toBe(d.alignment);
    expect(c.maxHealth).toBe(d.maxHealth);
    expect(c.speed).toBe(typeof d.characterSpeed === 'number' ? d.characterSpeed : d.characterSpeed.n);
    expect(c.sprite).toBe(d.spriteName);
    expect(c.abilities).toEqual(Object.keys(d.abilitiesInfo).map((a) => abilityId(slug(a))));
    expect(ELEMENTS).toContain(c.element);
  });

  it('throws on unknown id', () => {
    expect(() => getCharacter(characterId('nobody'))).toThrow();
  });
});

describe('text ids', () => {
  it('covers every legacy name and description', () => {
    expect(Object.keys(text.characters).length).toBeGreaterThan(0);
    expect(Object.keys(text.abilities).length).toBeGreaterThan(0);
    for (const [k, v] of Object.entries(text.characters)) {
      expect(CHARACTER_TEXT.get(characterId(slug(k)))).toEqual({ name: k, description: v });
    }
    for (const k of Object.keys(text.abilities)) {
      expect(ABILITY_NAMES.get(abilityId(slug(k)))).toBe(k);
    }
    expect(CHARACTER_TEXT.size).toBe(26);
    expect(ABILITY_NAMES.size).toBe(53);
  });
});

/**
 * dead-ability-cleanup (2026-11-17): only Capture (the Classic catch, from chapter 2) and the reserved Elemental
 * Advantage Fire Cone have no hero. A new unowned ability fails here: give it a hero or add it with a reason.
 */
describe('ability ownership', () => {
  it('every ability has a hero except Capture and the reserved Elemental Advantage Fire Cone', () => {
    const owned = new Set(CHARACTERS.flatMap((c) => c.abilities));
    expect(ALL_ABILITIES.map((d) => d.id).filter((id) => !owned.has(id))).toEqual([
      abilityId('capture'),
      abilityId('elemental-advantage-fire-cone'),
    ]);
  });

  it('Stick belongs to the Dummy and Hurl Rock to Quarrak', () => {
    const owners = (ability: string): readonly string[] =>
      CHARACTERS.filter((c) => c.abilities.includes(abilityId(ability))).map((c) => c.id);
    expect(owners('stick')).toEqual([characterId('dummy')]);
    expect(owners('hurl-rock')).toEqual([characterId('quarrak')]);
  });
});
