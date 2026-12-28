import { describe, expect, it } from 'vitest';
import { CHARACTERS, DEFAULT_SIM_FLAGS, SIM_VERSION, characterId, createMatch } from '@core/index';
import { heroFacts } from './hero-facts';
import { stackRows, type RenderView } from './roster-render';

/** The "Spd" a hero tile shows is the walk speed the fight gives that hero (giants are slower, small heroes faster). */
function tileSpeed(hero: string): number {
  const view = {
    o: { sides: [['lead'], []] },
    teams: [{ slots: [{ hero, mine: true }], ready: false }, { slots: [], ready: false }],
    aim: 0,
  } as unknown as RenderView;
  const row = stackRows(view, 0)[0];
  if (row?.state === 'empty' || row === undefined) throw new Error(`no tile for ${hero}`);
  return Number(/Spd ([\d.]+)$/.exec(row.hero.stats)?.[1]);
}

function matchSpeed(hero: string): number {
  const member = { character: characterId(hero), xp: 0 };
  const w = createMatch({
    simVersion: SIM_VERSION, seed: 1, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: true }, chapter: 1, difficulty: 1, p1: [member], p2: [member],
  });
  return w.state.speed[0] ?? Number.NaN;
}

describe('hero tile speed', () => {
  const heroes = CHARACTERS.filter((c) => c.element !== 'void').map((c) => c.id);

  it('is the speed the hero walks at in a match, to one decimal', () => {
    const shown = heroes.map((id) => [id, tileSpeed(id)]);
    expect(shown).toEqual(heroes.map((id) => [id, Math.round(matchSpeed(id) * 10) / 10]));
  });

  it('agrees with the Speed in the hero panel beside it', () => {
    for (const id of heroes) expect(tileSpeed(id), id).toBe(heroFacts(id).speed);
  });
});
