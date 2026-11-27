// Shared helpers for the stun-*.test.ts files (split out of stun.test.ts; not a test file).
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { now } from '../../clock';
import { SimEventKind, type SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_WORLD_BASE, ArcadeE, ArcadeW } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { ABILITY_DEFS } from '../projectile';
import { HIT_STUN } from './hit';
import { skipIntro } from './round-testkit';

export const GAME_TICK = ARCADE_WORLD_BASE + ArcadeW.gameTick;
export const E = (id: number, f: number): number => id * ARCADE_E + f;
export const EAST = 0;
export const NORTH = 2;
export const WEST = 4;

/** Two fighters 80 px apart on one row, the attacker (id 0) facing east at the victim (id 1). */
export function duel(attacker: string, victim: string, arcade = true): SimWorld {
  const setup: MatchSetup = {
    simVersion: 5, seed: 7, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(attacker), xp: 1 }],
    p2: [{ character: characterId(victim), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.x[0] = 500; s.y[0] = 300; s.x[1] = 580; s.y[1] = 300; s.dir[0] = EAST;
  s.hp[1] = 10_000;
  return world;
}

/** Holds `cmd` for team 0 until its first `hitConfirmed`; returns [game tick of the hit, its events]. */
export function firstHit(world: SimWorld, cmd: number): [number, readonly SimEvent[]] {
  for (let t = 0; t < 120; t++) {
    const game = now(world.state);
    const evs = step(world, [cmd, 0]);
    if (evs.some((e) => e.kind === SimEventKind.hitConfirmed)) return [game, evs];
  }
  throw new Error('no hit in 120 ticks');
}

/** Steps with idle commands until the victim's knockback is spent; returns how far it travelled in x and y. */
export function slide(world: SimWorld, id = 1): [number, number] {
  const s = world.state;
  const [x0, y0] = [s.x[id] ?? 0, s.y[id] ?? 0];
  for (let t = 0; t < 100 && ((s.arcade[E(id, ArcadeE.kbVx)] ?? 0) !== 0 || (s.arcade[E(id, ArcadeE.kbVy)] ?? 0) !== 0); t++) {
    step(world, [0, 0]);
  }
  return [(s.x[id] ?? 0) - x0, (s.y[id] ?? 0) - y0];
}

export const slug = (i: number): string => ABILITY_DEFS[i]?.id ?? '';
export const stunOf = (id: string): number => HIT_STUN[ABILITY_DEFS.findIndex((d) => d.id === id)] ?? -1;
