import { PARRY_TICKS } from '../../../data/arcade';
import { characterId } from '../../../data/ids';
import { DEFAULT_SIM_FLAGS } from '../../../flags';
import { isFrozen, now } from '../../clock';
import { Cmd, type Command } from '../../commands';
import type { SimEvent } from '../../events';
import { createMatch, type MatchSetup } from '../../match';
import { ARCADE_E, ARCADE_T, ARCADE_TEAM_BASE, cooldownIdx, EntityFlag, EntityKind, MAX_ENTITIES } from '../../state';
import { step } from '../../step';
import type { SimWorld } from '../../world';
import { skipIntro } from './round-testkit';

export const G = Cmd.guard;
export const E = (id: number, f: number): number => id * ARCADE_E + f;
export const T = (team: number, f: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + f;
export const edges = (w: number): number[] => [w - 1, w, w + 1];
export const of = (ev: readonly SimEvent[], kind: number): SimEvent[] => ev.filter((e) => e.kind === kind);
/** A guard held from now lands its first hit after the parry window: `now + LATE` is a guarded (not parried) hit. */
export const LATE = PARRY_TICKS + 4;

/** `p1` (id 0) at (300, 300) facing east against `p2` (id 1) at (900, 300) facing west, straight into the fight. */
export function duel(p1 = 'pax', p2 = 'sindarosa', arcade = true): SimWorld {
  const setup: MatchSetup = {
    simVersion: 14, seed: 9, flags: { ...DEFAULT_SIM_FLAGS, rulesetArcade: arcade }, chapter: 1, difficulty: 1,
    p1: [{ character: characterId(p1), xp: 1 }],
    p2: [{ character: characterId(p2), xp: 1 }],
  };
  const world = skipIntro(createMatch(setup));
  const s = world.state;
  s.x[0] = 300; s.y[0] = 300; s.dir[0] = 0;
  s.x[1] = 900; s.y[1] = 300; s.dir[1] = 4;
  return world;
}

/** Steps idle (team 0 sends `c0`) until the game clock reaches `g`, frozen ticks included. */
export function until(world: SimWorld, g: number, c0: Command = 0): void {
  while (now(world.state) < g || isFrozen(world.state)) step(world, [c0, 0]);
}

/**
 * Team 1 (Sindarosa) fires a Fire Blast (40, heavy) while team 0 sends `c0`, and the bullet is moved so that it
 * overlaps team 0 after its next move: the next step lands the hit. Returns the bullet's id.
 */
export function shoot(world: SimWorld, c0: Command = 0): number {
  const s = world.state;
  s.abil[cooldownIdx(1, 0)] = 0; // a test may shoot again before the cooldown ran out
  const g = now(s);
  step(world, [c0, Cmd.primary]);
  for (let id = 0; id < MAX_ENTITIES; id++) {
    if (s.kind[id] !== EntityKind.projectile || ((s.flags[id] ?? 0) & EntityFlag.alive) === 0) continue;
    if (s.team[id] !== 1 || s.spawnTick[id] !== g) continue;
    s.x[id] = (s.x[0] ?? 0) + 40 - (s.vx[id] ?? 0);
    s.y[id] = (s.y[0] ?? 0) + 30;
    return id;
  }
  throw new Error('no projectile');
}

/** Lands a Fire Blast on team 0 at game tick `g` (team 0 sends `c0` throughout); returns the landing tick's events. */
export function landAt(world: SimWorld, g: number, c0: Command = 0): readonly SimEvent[] {
  until(world, g - 1, c0);
  shoot(world, c0);
  if (now(world.state) !== g) throw new Error(`landAt: expected tick ${String(g)}, at ${String(now(world.state))}`);
  return step(world, [c0, 0]);
}
