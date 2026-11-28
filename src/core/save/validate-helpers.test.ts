import { describe, expect, it } from 'vitest';
import { LEGACY_CHARACTERS } from '../data/characters';
import { GARRISON_MAX_SIZE } from '../data/chapters';
import { SAVE_LIMITS, isKnownCharacterId, isKnownCharacterName, nameToSlug } from './validate';

describe('nameToSlug', () => {
  it('lower-cases and dashes spaces', () => {
    expect(nameToSlug('Fiara')).toBe('fiara');
    expect(nameToSlug('A Big Name')).toBe('a-big-name');
  });
  it('maps every legacy character id to itself', () => {
    for (const c of LEGACY_CHARACTERS) expect(nameToSlug(c.id as string)).toBe(c.id);
  });
});

describe('isKnownCharacterId', () => {
  it('accepts slugs of legacy characters and rejects unknown or display names', () => {
    const first = LEGACY_CHARACTERS[0]?.id as string;
    expect(isKnownCharacterId(first)).toBe(true);
    expect(isKnownCharacterId('definitely-not-a-hero')).toBe(false);
    expect(isKnownCharacterId('')).toBe(false);
  });
  it('agrees with isKnownCharacterName on the slug of each id', () => {
    for (const c of LEGACY_CHARACTERS) {
      expect(isKnownCharacterName(c.id as string)).toBe(isKnownCharacterId(c.id as string));
    }
  });
});

describe('SAVE_LIMITS', () => {
  it('has ordered ranges and a garrison ceiling above the normal size', () => {
    expect(SAVE_LIMITS.difficultyMin).toBeLessThan(SAVE_LIMITS.difficultyMax);
    expect(SAVE_LIMITS.displayMin).toBeLessThan(SAVE_LIMITS.displayMax);
    expect(SAVE_LIMITS.garrisonMax).toBeGreaterThan(GARRISON_MAX_SIZE);
    expect(SAVE_LIMITS.chapterMax).toBeGreaterThan(0);
  });
});
