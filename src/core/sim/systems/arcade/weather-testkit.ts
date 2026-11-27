import type { Element } from '../../../data/elements';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { isFrozen, now } from '../../clock';
import { Cmd, type Command } from '../../commands';
import type { SimEvent } from '../../events';
import { arcadeRaceNumbers } from '../../arcade-numbers';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, ARCADE_WORLD_BASE, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { chargedWeather, skipIntro } from './round-testkit';

export const W = Cmd.weather;
/** The attacker race's Arcade damage pm (FUN-DESIGN 2.13), applied after the weather exactly as `applyArcadeHit` does. */
export const racePm = (race: string, dmg: number): number => {
  const pm = arcadeRaceNumbers(race)[1];
  return pm === 1000 ? dmg : (dmg * pm) / 1000;
};
export const E = (id: number, f: number): number => id * ARCADE_E + f;
export const T = (team: number, f: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + f;
export const AW = (f: number): number => ARCADE_WORLD_BASE + f;
export const of = (ev: readonly SimEvent[], kind: number): SimEvent[] => ev.filter((e) => e.kind === kind);
/** The weather slot as [kind, until, team]. */
export const slot = (w: SimWorld): number[] => [ArcadeW.weather, ArcadeW.weatherUntil, ArcadeW.weatherTeam].map((f) => w.state.arcade[AW(f)] ?? 0);
/** One race per element. */
export const RACE: Readonly<Record<Element, string>> = { fire: 'sindarosa', water: 'curomo', earth: 'rokcore', air: 'echo', void: 'dummy' };
export const ELS = Object.keys(RACE) as Element[];

/** Fills both teams' weather charge (the cast spent it). */
export const refill = chargedWeather;

/** `p1` (id 0) at (300, 300) facing east against `p2` (id 1) at (900, 300) facing west, straight into the fight. */
export function duel(p1 = 'sindarosa', p2 = 'curomo', arcade = true, intro = false): SimWorld {
  const setup: MatchSetup = {
    simVersion: 15, seed: 3, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 1 }],
    p2: [{ character: characterId(p2), xp: 1 }],
  };
  const created = createMatch(setup);
  const world = intro ? created : skipIntro(created);
  const s = world.state;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 900; s.y[1] = 300; s.dir[1] = 4;
  if (!intro) refill(world);
  return world;
}

/** Steps (team 0 sends `c0`, team 1 `c1`) until the game clock reaches `g`, frozen ticks included; returns the events. */
export function until(world: SimWorld, g: number, c0: Command = 0, c1: Command = 0): SimEvent[] {
  const out: SimEvent[] = [];
  while (now(world.state) < g || isFrozen(world.state)) out.push(...step(world, [c0, c1]));
  return out;
}
