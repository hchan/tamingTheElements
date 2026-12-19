import { describe, expect, it } from 'vitest';
import { HERO_STYLE, heroStyleOf } from './hero-style';
import { characterId } from './ids';

const MELEE = [
  'curomo', 'pax', 'treenoc', 'echo', 'wispera', 'kindrel', 'nykra', 'brazgor', 'durrok', 'ouroth', 'abyssor', 'vortigal',
];
const RANGED = [
  'quarrak', 'hyalia', 'glimmaw', 'zephra', 'umbrel', 'fiara', 'lavax', 'sindarosa', 'ishimi', 'morblass', 'rokcore', 'cyclonius',
];

describe('hero style mutation kills (1218bu)', () => {
  it('every melee hero is melee', () => {
    for (const id of MELEE) expect(heroStyleOf(characterId(id)), id).toBe('melee');
  });
  it('every ranged hero is ranged', () => {
    for (const id of RANGED) expect(heroStyleOf(characterId(id)), id).toBe('ranged');
  });
  it('totals are 12 melee and 12 ranged, 24 rows', () => {
    const rows = Object.values(HERO_STYLE);
    expect(rows).toHaveLength(24);
    expect(rows.filter((s) => s === 'melee')).toHaveLength(12);
    expect(rows.filter((s) => s === 'ranged')).toHaveLength(12);
    expect(Object.keys(HERO_STYLE).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))).toEqual([...MELEE, ...RANGED].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)));
  });
  it('void and dummy have no style', () => {
    expect(heroStyleOf(characterId('void'))).toBeUndefined();
    expect(heroStyleOf(characterId('dummy'))).toBeUndefined();
  });
});
