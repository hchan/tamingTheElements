// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest';
import type { CharacterId } from '@core/index';
import { DEFAULT_UI_FLAGS } from '../platform/flags';
import { arcadeRacesFor, DEFAULT_PICK } from './arcade-pick';
import { SURVIVAL_LINEUP, beginSurvival, survivalPick, type SurvivalCtx } from './arcade-survival';
import { survivalFoes } from './survival-run';
import { beginTourSurvival } from './tour-challenges';

const races = arcadeRacesFor('');
const hero = races[0] as CharacterId;
/** A run seed whose line-up of foes would end on the foe it starts with. */
const seed = ((): number => {
  const pool = races.map((_, i) => i);
  for (let s = 1; ; s++) {
    const foes = survivalFoes(s, pool, 0, SURVIVAL_LINEUP);
    if (foes[0] === foes[SURVIVAL_LINEUP - 1]) return s;
  }
})();

const foesOf = (ctx: SurvivalCtx, rounds: number): CharacterId[] =>
  Array.from({ length: rounds }, (_, i) => survivalPick({ ...ctx, run: { round: i + 1, wins: i, over: false } }).enemy);

describe('a Survival run longer than its line-up of foes', () => {
  const starts: [string, () => SurvivalCtx | undefined][] = [
    ['Versus', () => beginSurvival({ flags: { ...DEFAULT_UI_FLAGS, seed }, now: () => 0 }, { ...DEFAULT_PICK, player: hero })],
    ['World Tour', () => beginTourSurvival(hero, seed)],
  ];
  it.each(starts)('%s never meets the same foe two rounds running', (_, start) => {
    const ctx = start();
    if (!ctx) throw new Error('no run');
    const foes = foesOf(ctx, 2 * SURVIVAL_LINEUP + 2);
    expect(foes.filter((foe, i) => foe === foes[i - 1])).toEqual([]);
    expect(foes).not.toContain(hero);
  });
});
