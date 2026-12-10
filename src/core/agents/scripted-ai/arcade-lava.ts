import { TrapKind } from '../../data/arcade';
import { LAVA_CRACK_ENABLED, LAVA_OWNER, TRAP_BLAST_PX } from '../../data/arcade-traps';
import type { TrapView } from '../observation';

/** Dark (AI usage rule for Lava Crack, signature-slot3-lavax): Lavax's AI plants the crack when the foe stands close. */
export const ARCADE_AI_LAVA_ON = false;

/** The foe's centre must be within this many px of Lavax's: the TRAP_BLAST_PX (112) eruption radius, so a plant beside Lavax reaches it. Estimate. */
export const ARCADE_AI_LAVA_RANGE_PX = TRAP_BLAST_PX;

/**
 * True when Lavax (`selfHero === LAVA_OWNER`) should plant slot 3 now: both flags on, the foe is within ARCADE_AI_LAVA_RANGE_PX
 * (`foeDist`, centre to centre), not guarding (a guard blocks the eruption), and no own Fire Bomb (the crack's trap kind) is live.
 * The caller still checks canPlant (cooldown, team cap, free spot). The flags default to the constants (test seam).
 */
export function lavaPlantWanted(
  selfHero: string | undefined, foeDist: number, foeGuarding: boolean, traps: readonly TrapView[],
  lavaFlag: boolean = LAVA_CRACK_ENABLED, aiFlag: boolean = ARCADE_AI_LAVA_ON,
): boolean {
  if (!lavaFlag || !aiFlag || selfHero !== LAVA_OWNER) return false;
  if (foeGuarding || foeDist > ARCADE_AI_LAVA_RANGE_PX) return false;
  return !traps.some((t) => t.own && t.kind === TrapKind.fireBomb);
}
