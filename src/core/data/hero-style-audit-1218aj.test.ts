import { describe, expect, it } from 'vitest';
import { characterId } from './ids';
import { HERO_STYLE } from './hero-style';

const MELEE = ['curomo', 'pax', 'treenoc', 'echo', 'wispera', 'kindrel', 'nykra', 'brazgor', 'durrok', 'ouroth', 'abyssor', 'vortigal'];
const RANGED = ['quarrak', 'hyalia', 'glimmaw', 'zephra', 'umbrel', 'fiara', 'lavax', 'sindarosa', 'ishimi', 'morblass', 'rokcore', 'cyclonius'];

describe('hero-style exact table (audit 1218aj)', () => {
  it('has exactly 12 melee and 12 ranged heroes', () => {
    const rows = Object.entries(HERO_STYLE);
    expect(rows).toHaveLength(24);
    expect(rows.filter(([, s]) => s === 'melee').map(([i]) => i).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual([...MELEE].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
    expect(rows.filter(([, s]) => s === 'ranged').map(([i]) => i).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual([...RANGED].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });

  it('pins boundary rows by id', () => {
    expect(HERO_STYLE[characterId('quarrak')]).toBe('ranged');
    expect(HERO_STYLE[characterId('nykra')]).toBe('melee');
    expect(HERO_STYLE[characterId('umbrel')]).toBe('ranged');
  });
});
