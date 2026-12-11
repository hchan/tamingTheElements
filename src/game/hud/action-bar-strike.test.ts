import { describe, expect, it } from 'vitest';
import { strikeCues } from './action-bar-strike';
import { SNAG_SPRITE } from './action-bar-types';
import { abilityNameOfSprite, abilityShortOfSprite } from './kit-names';

describe('strikeCues', () => {
  it('maps the first two ability sprites to [short, full] names', () => {
    const cues = strikeCues([{ sprite: 'adrenaline' }, { sprite: 'iceBlast' }, { sprite: 'groundShock' }]);
    expect(cues).toHaveLength(2);
    expect(cues[0]).toEqual([abilityShortOfSprite('adrenaline'), abilityNameOfSprite('adrenaline')]);
    expect(cues[1]).toEqual([abilityShortOfSprite('iceBlast'), abilityNameOfSprite('iceBlast')]);
    expect(cues[0]?.[0]).toMatch(/^\S/);
    expect(cues[0]?.[0]).not.toBe(cues[1]?.[0]);
  });

  it('names the rope-throw sprite Snag in either circle', () => {
    expect(strikeCues([{ sprite: SNAG_SPRITE }, { sprite: 'adrenaline' }])[0]).toEqual(['Snag', 'Snag']);
    expect(strikeCues([{ sprite: 'adrenaline' }, { sprite: SNAG_SPRITE }])[1]).toEqual(['Snag', 'Snag']);
  });

  it('returns two empty cues for an empty list or unknown sprites', () => {
    expect(strikeCues([])).toEqual([['', ''], ['', '']]);
    expect(strikeCues([{ sprite: 'noSuchSprite' }])).toEqual([['', ''], ['', '']]);
  });

  it('pads a one-ability bar with an empty second cue', () => {
    expect(strikeCues([{ sprite: SNAG_SPRITE }])[1]).toEqual(['', '']);
  });
});
