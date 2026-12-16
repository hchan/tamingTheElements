import { describe, expect, it } from 'vitest';
import { BEATS, ELEMENTS, elementRelation } from './elements';
import { abilityId, characterId } from './ids';

describe('elementRelation', () => {
  it('reports adv/dis for each BEATS pair', () => {
    expect(Object.keys(BEATS)).toHaveLength(4);
    for (const [att, def] of Object.entries(BEATS)) {
      expect(elementRelation(att as (typeof ELEMENTS)[number], def)).toBe('adv');
      expect(elementRelation(def, att as (typeof ELEMENTS)[number])).toBe('dis');
    }
  });
  it('is neutral for same element, opposite pairs and void', () => {
    for (const e of ELEMENTS) expect(elementRelation(e, e)).toBe('neutral');
    expect(elementRelation('fire', 'water')).toBe('dis');
    expect(elementRelation('fire', 'earth')).toBe('neutral');
    expect(elementRelation('water', 'air')).toBe('neutral');
    expect(elementRelation('void', 'fire')).toBe('neutral');
    expect(elementRelation('fire', 'void')).toBe('neutral');
  });
});

describe('id constructors', () => {
  it('accept kebab-case slugs and return them unchanged', () => {
    expect(characterId('fiara')).toBe('fiara');
    expect(abilityId('fire-ball-2')).toBe('fire-ball-2');
  });
  it('reject non-slug input', () => {
    for (const bad of ['', 'Fiara', 'a_b', '-a', 'a-', 'a--b', 'a b']) {
      expect(() => characterId(bad)).toThrow(/CharacterId/);
      expect(() => abilityId(bad)).toThrow(/AbilityId/);
    }
  });
});
