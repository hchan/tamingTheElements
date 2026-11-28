import { CHARACTER_TEXT, getCharacter, type CharacterId } from '@core/index';
import { describe, expect, it } from 'vitest';
import { heroLife, raceLabel, shortName } from './roster-view';

const ID = [...CHARACTER_TEXT.keys()][0] as CharacterId;

describe('roster-view helpers', () => {
  it('shortName returns the visible name and falls back to the raw id', () => {
    expect(shortName(ID)).toBe(CHARACTER_TEXT.get(ID)?.name);
    expect(shortName('no-such-hero')).toBe('no-such-hero');
  });

  it('raceLabel appends the element word in parentheses', () => {
    expect(raceLabel(ID)).toBe(`${shortName(ID)} (${getCharacter(ID).element})`);
  });

  it('heroLife is a positive integer and stable across cached calls', () => {
    const a = heroLife(ID, 1);
    expect(Number.isInteger(a)).toBe(true);
    expect(a).toBeGreaterThan(0);
    expect(heroLife(ID, 1)).toBe(a);
  });

  it('heroLife clamps team size to 1..3', () => {
    expect(heroLife(ID, 0)).toBe(heroLife(ID, 1));
    expect(heroLife(ID, 9)).toBe(heroLife(ID, 3));
  });
});
