import { describe, expect, it } from 'vitest';
import { CHARACTER_TEXT, getCharacter, type CharacterId } from '@core/index';
import { heroLife, raceLabel, shortName } from './roster-view';

const ids = [...CHARACTER_TEXT.keys()] as CharacterId[];
const hero = ids[0] as CharacterId;

describe('roster-view helpers', () => {
  it('shortName returns the visible name and falls back to the raw id', () => {
    expect(shortName(hero)).toBe(CHARACTER_TEXT.get(hero)?.name);
    expect(shortName('no-such-hero')).toBe('no-such-hero');
  });

  it('raceLabel appends the element word', () => {
    for (const id of ids) {
      expect(raceLabel(id)).toBe(`${shortName(id)} (${getCharacter(id).element})`);
    }
  });

  it('heroLife is a positive integer for every hero', () => {
    for (const id of ids) {
      const hp = heroLife(id, 1);
      expect(Number.isInteger(hp)).toBe(true);
      expect(hp).toBeGreaterThan(0);
    }
    expect(heroLife(hero, 1)).toBe(717);
  });

  it('heroLife clamps team size to 1..3 and is stable across calls', () => {
    expect(heroLife(hero, 0)).toBe(heroLife(hero, 1));
    expect(heroLife(hero, -5)).toBe(heroLife(hero, 1));
    expect(heroLife(hero, 9)).toBe(heroLife(hero, 3));
    expect(heroLife(hero, 2)).toBe(heroLife(hero, 2));
  });
});
