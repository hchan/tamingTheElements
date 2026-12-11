import { MINIONS_DEFAULT, MINION_ROWS, type MinionRow } from '../../data/arcade-minions';
import { TrapKind } from '../../data/arcade-traps';
import type { TrapView } from '../observation';

/** Nearest foe centre distance (px, Chebyshev) that still summons a minion: closer, the foe is in melee reach already. Estimate. */
export const ARCADE_AI_MINION_MIN_PX = 80;
/** Farthest foe centre distance (px, Chebyshev) that still summons: beyond it the chaser would expire (life 300 ticks at 3 px) before arriving. Estimate. */
export const ARCADE_AI_MINION_MAX_PX = 400;
/** The caster must keep more than this many tithes of hp (the cast costs one tithe and never takes it below 1). Estimate. */
export const ARCADE_AI_MINION_HP_TITHES = 2;

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/** The minion row of `hero` in `minions` (same lookup as trap-minion-row.ts), or undefined when it has none. */
export function minionRowFor(hero: string | undefined, minions: Readonly<Record<string, number>> = MINIONS_DEFAULT): MinionRow | undefined {
  const idx = hero === undefined ? 0 : (minions[hero] ?? 0);
  return idx > 0 ? MINION_ROWS[idx] : undefined;
}

/** True when a hero with a minion row is at or below the hp floor, so castTrap's minion plant would cost too much: no trap plant at all then. */
export function minionHpAtFloor(hero: string | undefined, hp: number, minions: Readonly<Record<string, number>> = MINIONS_DEFAULT): boolean {
  const row = minionRowFor(hero, minions);
  return row !== undefined && hp <= ARCADE_AI_MINION_HP_TITHES * row.tithe;
}

/**
 * True when the hero should plant its minion now: it has a row in `minions`, no own minion is live, its hp is above the floor and the
 * foe stands between ARCADE_AI_MINION_MIN_PX and ARCADE_AI_MINION_MAX_PX away (Chebyshev, centres). The caller still checks canPlant.
 * Pure integer maths, never draws a random number.
 */
export function minionPlantWanted(
  selfHero: string | undefined, self: Box & { readonly hp: number }, opp: Box, traps: readonly TrapView[],
  minions: Readonly<Record<string, number>> = MINIONS_DEFAULT,
): boolean {
  if (minionRowFor(selfHero, minions) === undefined || minionHpAtFloor(selfHero, self.hp, minions)) return false;
  if (traps.some((t) => t.own && t.kind === TrapKind.minion)) return false;
  const d = Math.max(Math.abs(opp.x + opp.w / 2 - (self.x + self.w / 2)), Math.abs(opp.y + opp.h / 2 - (self.y + self.h / 2)));
  return d >= ARCADE_AI_MINION_MIN_PX && d <= ARCADE_AI_MINION_MAX_PX;
}
