import { MagicSpell } from '../data/arcade-magic';
import { magicOf, magicOn } from './systems/arcade/magic';
import { ticksToAfford } from './systems/arcade/magic-math';
import type { SimState } from './state';

/**
 * Read-only magic facades for views and agents (docs/design/archon-magic.md, M7). Nothing in the sim step reads this
 * file, so it cannot move the hash. Every helper is 0 with the `withMagic` flag off (and in Classic).
 */

/** The team's magic pool, 0 when magic is off. */
export function magicPool(s: SimState, team: number): number {
  return magicOf(s, team);
}

/** Game ticks until `team` can afford `spell` from regen alone; 0 when it already can or magic is off. */
export function magicWaitTicks(s: SimState, team: number, spell: MagicSpell): number {
  return magicOn(s) ? ticksToAfford(magicOf(s, team), spell) : 0;
}

/** `readyIn` ticks folded with the magic wait: the later of the two. Unchanged with the flag off. */
export function withMagicWait(s: SimState, team: number, spell: MagicSpell, readyIn: number): number {
  return readyIn < 0 ? readyIn : Math.max(readyIn, magicWaitTicks(s, team, spell));
}

/**
 * The spell an elemental press costs for a weather kind (1 fire, 2 water, 3 earth, 4 air, 5 void), mirroring
 * `castElemental` in systems/arcade/elemental.ts: fire Ember, water Freeze (M4), air Gale, void Remove (M5), anything else Stoneskin.
 */
export function elementalSpell(kind: number): MagicSpell {
  return kind === 1 ? MagicSpell.Ember : kind === 2 ? MagicSpell.Freeze : kind === 4 ? MagicSpell.Gale : kind === 5 ? MagicSpell.Remove : MagicSpell.Stoneskin;
}
