/** Ladder climb model: 20 rungs per season, fixed opponents per season, tiered difficulty. Pure, integer math only. */
import { CLIMB_RUNGS } from '../platform/climb-record';
import { fnv1a } from './daily-challenge';
import { seasonId } from './rating-elo';
import { survivalFoes } from './survival-run';

export { CLIMB_RUNGS };
export type ClimbTier = 'easy' | 'normal' | 'hard';

/** Easy rungs 1-6, normal 7-14, hard 15-20. */
export function climbTier(rung: number): ClimbTier {
  return rung <= 6 ? 'easy' : rung <= 14 ? 'normal' : 'hard';
}

/**
 * Rungs where the player gets the Versus "You up" handicap: the first two Normal ones, as World Tour does on its first Normal
 * stage. Without it the step from rung 6 was far the biggest on the Ladder (idea ladder-rung7-step-1227).
 */
export function climbYouUp(rung: number): boolean {
  return rung === 7 || rung === 8;
}

/** Lowest rung a loss can drop to, per tier: easy 1, normal 7, hard 15 (the first rung of each tier). */
export function climbFloor(rung: number): number {
  return rung <= 6 ? 1 : rung <= 14 ? 7 : 15;
}

/** Rung after a result: a win goes up one (capped at the top), a loss down one but never below the tier floor. */
export function climbMove(rung: number, won: boolean): number {
  const r = Math.min(CLIMB_RUNGS, Math.max(1, Math.floor(rung)));
  return won ? Math.min(CLIMB_RUNGS, r + 1) : Math.max(climbFloor(r), r - 1);
}

/** Season id for an ISO date ("2026-S4"), or undefined for text that is not a date. */
export function climbSeason(isoDate: string): string | undefined {
  return seasonId(isoDate) ?? undefined;
}

/** Opponent indices (into `pool`) for rungs 1..20, fixed by the season id; never the player's own pick, never twice in a row. */
export function climbFoes(season: string, pool: readonly number[], playerId: number): number[] {
  return survivalFoes(fnv1a(season), pool, playerId, CLIMB_RUNGS);
}

/** "Ladder 2026-S4: rung 12 of 20". */
export function climbShareLine(season: string, rung: number): string {
  return `Ladder ${season}: rung ${String(rung)} of ${String(CLIMB_RUNGS)}`;
}
