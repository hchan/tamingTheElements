import { describe, expect, it } from 'vitest';
import { characterId } from './ids';
import { RELEASED_ROSTER24, isReleased } from './release';

const IDS = ['zephra', 'vortigal', 'durrok', 'glimmaw', 'hyalia', 'brazgor', 'ouroth', 'kindrel', 'nykra', 'abyssor', 'quarrak', 'umbrel'];

describe('release exact set (audit 1218aj)', () => {
  it('holds exactly the 12 appended heroes', () => {
    expect(RELEASED_ROSTER24.size).toBe(12);
    expect([...RELEASED_ROSTER24].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual([...IDS].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it('isReleased is true per id and false for void, dummy and legacy', () => {
    for (const id of IDS) expect(isReleased(characterId(id)), id).toBe(true);
    for (const id of ['void', 'dummy', 'lavax', 'cyclonius']) expect(isReleased(characterId(id)), id).toBe(false);
  });
});
