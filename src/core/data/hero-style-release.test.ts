import { describe, expect, it } from 'vitest';
import { characterId } from './ids';
import { HERO_STYLE, heroStyleOf } from './hero-style';
import { RELEASED_ROSTER24, isReleased } from './release';

describe('heroStyleOf', () => {
  it('returns the table row for every hero', () => {
    for (const [id, style] of Object.entries(HERO_STYLE)) {
      expect(heroStyleOf(characterId(id)), id).toBe(style);
    }
  });

  it('knows a melee and a ranged example', () => {
    expect(heroStyleOf(characterId('curomo'))).toBe('melee');
    expect(heroStyleOf(characterId('fiara'))).toBe('ranged');
  });

  it('is undefined for void and dummy', () => {
    expect(heroStyleOf(characterId('void'))).toBeUndefined();
    expect(heroStyleOf(characterId('dummy'))).toBeUndefined();
  });

  it('only uses the two styles', () => {
    for (const style of Object.values(HERO_STYLE)) expect(['melee', 'ranged']).toContain(style);
  });
});

describe('isReleased', () => {
  it('is true for every member of RELEASED_ROSTER24', () => {
    expect(RELEASED_ROSTER24.size).toBeGreaterThan(0);
    for (const id of RELEASED_ROSTER24) expect(isReleased(id), id).toBe(true);
  });

  it('is false for legacy heroes (released by being legacy, not by the set)', () => {
    expect(isReleased(characterId('fiara'))).toBe(false);
    expect(isReleased(characterId('curomo'))).toBe(false);
  });

  it('is false for an unknown id', () => {
    expect(isReleased(characterId('nobody'))).toBe(false);
  });

  it('released heroes all have a style row', () => {
    for (const id of RELEASED_ROSTER24) expect(['melee', 'ranged'], id).toContain(heroStyleOf(id));
  });
});
