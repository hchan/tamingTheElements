import { MAGIC_SPELLS, MAGIC_START, type MagicSpell } from '../../../data/arcade-magic';
import { flagBit } from '../../../flags';
import { clockHeld, inFight, isArcade } from '../../clock';
import { ARCADE_T, ARCADE_TEAM_BASE, ArcadeT, World as W, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { canAfford, regenStep, spend } from './magic-math';

/** `trySpell` result when the spell cannot be cast (magic off, or too little in the pool). Never a valid lock. */
export const MAGIC_REFUSED = -1;

const MAGIC_BIT = flagBit('withMagic');
const idx = (team: number): number => ARCADE_TEAM_BASE + team * ARCADE_T + ArcadeT.magic;

/** True when the match is Arcade and runs the `withMagic` flag (read from the hashed world flag bits). */
export function magicOn(s: SimState): boolean {
  return isArcade(s) && ((s.world[W.flags] ?? 0) & MAGIC_BIT) !== 0;
}

/** The team's magic pool (0 when magic is off or in Classic). */
export function magicOf(s: SimState, team: number): number {
  return magicOn(s) ? (s.arcade[idx(team)] ?? 0) : 0;
}

/**
 * The `input` slot's magic pass for `team` (design M2b): one regen step per unfrozen fight game tick, capped at
 * MAGIC_MAX. Holds on hit-stop and super freezes, KO slow-motion holds, and outside the `fight` phase. No-op with the flag off.
 */
export function regenMagic(world: SimWorld, team: number): void {
  const s = world.state;
  if (!magicOn(s) || !inFight(s) || clockHeld(s)) return;
  s.arcade[idx(team)] = regenStep(s.arcade[idx(team)] ?? 0);
}

/** Sets both teams' pools to MAGIC_START (round start). No-op with the flag off. */
export function resetMagic(world: SimWorld): void {
  const s = world.state;
  if (!magicOn(s)) return;
  s.arcade[idx(0)] = MAGIC_START;
  s.arcade[idx(1)] = MAGIC_START;
}

/**
 * Pays for `spell` from `team`'s pool and returns the replacement lock in ticks (0: the support pool paces it), or
 * MAGIC_REFUSED with the pool untouched when magic is off or the pool is short. The caller applies the lock.
 */
export function trySpell(world: SimWorld, team: number, spell: MagicSpell): number {
  const s = world.state;
  if (!magicOn(s)) return MAGIC_REFUSED;
  const have = s.arcade[idx(team)] ?? 0;
  if (!canAfford(have, spell)) return MAGIC_REFUSED;
  s.arcade[idx(team)] = spend(have, spell);
  return MAGIC_SPELLS[spell].lockTicks;
}
