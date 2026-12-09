import { describe, expect, it } from 'vitest';
import { ALL_ABILITIES } from '../../src/core/data/abilities-all';
import { CHARACTERS } from '../../src/core/data/characters';
import { ABILITY_NAMES, CHARACTER_TEXT } from '../../src/core/data/text-ids';

/** Every roster character has display text, and every ability it lists exists and has a display name. */
describe('roster per-hero tables', () => {
  const abilityIds = new Set(ALL_ABILITIES.map((a) => a.id));
  it('has unique character ids', () => {
    expect(new Set(CHARACTERS.map((c) => c.id)).size).toBe(CHARACTERS.length);
  });
  it.each(CHARACTERS.map((c) => [c.id, c] as const))('%s has text and known, named abilities', (_id, c) => {
    expect(CHARACTER_TEXT.get(c.id)?.name, 'name').toMatch(/\S/);
    expect(CHARACTER_TEXT.get(c.id)?.description, 'description').toMatch(/\S/);
    expect(c.abilities.length, 'abilities').toBeGreaterThan(0);
    for (const a of c.abilities) {
      expect(abilityIds.has(a), `${a} defined`).toBe(true);
      expect(ABILITY_NAMES.get(a), `${a} named`).toMatch(/\S/);
    }
  });
});
