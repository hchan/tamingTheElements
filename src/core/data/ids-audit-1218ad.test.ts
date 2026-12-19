import { describe, expect, it } from 'vitest';
import { abilityId, characterId } from './ids';

describe('ids audit', () => {
  it('accepts kebab slugs and returns them unchanged', () => {
    expect(characterId('a')).toBe('a');
    expect(characterId('x9')).toBe('x9');
    expect(abilityId('fire-ball-2')).toBe('fire-ball-2');
    expect(abilityId('0')).toBe('0');
  });
  it('rejects uppercase, spaces, underscores, empty and edge or double hyphens', () => {
    for (const bad of ['', 'Ab', 'aB', 'a b', 'a_b', '-a', 'a-', 'a--b', ' a', 'a ', 'a\n', 'é']) {
      expect(() => characterId(bad)).toThrow();
      expect(() => abilityId(bad)).toThrow();
    }
  });
  it('error message names the kind and the offending value', () => {
    expect(() => characterId('Bad')).toThrow('CharacterId must be a kebab-case slug, got "Bad"');
    expect(() => abilityId('Bad')).toThrow('AbilityId must be a kebab-case slug, got "Bad"');
  });
});
