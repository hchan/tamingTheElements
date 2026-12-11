import { TrapKind } from '../../data/arcade';
import { BRINE_LEECH_ENABLED, LEECH_OWNER, LEECH_TITHE_HP, TRAP_BOX_PX, TRAP_PLACE_PX, TRAP_TRIGGER_PX } from '../../data/arcade-traps';
import type { TrapView } from '../observation';

/** Dark (AI usage rule for the Brine Leech, signature-slot3-curomo): Curomo's AI plants the leech on a foe close enough for it to latch. */
export const ARCADE_AI_LEECH_ON = false;

/** Farthest foe centre distance (px, Chebyshev) that still plants: the leech lands TRAP_PLACE_PX ahead and latches within its box plus trigger margin (72 + 56 + 24 = 152). Estimate. */
export const ARCADE_AI_LEECH_ATTACH_PX = TRAP_PLACE_PX + TRAP_BOX_PX + TRAP_TRIGGER_PX;
/** Own hp must exceed this to pay the tithe without ending near 1 hp (twice LEECH_TITHE_HP). Estimate. */
export const ARCADE_AI_LEECH_MIN_HP = LEECH_TITHE_HP * 2;

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/**
 * True when Curomo (`selfHero === LEECH_OWNER`) should plant slot 3 now: both flags on, the foe is not guarding (a guarding foe cannot be
 * latched), no own Puddle (the leech's trap kind) is live (so the foe is not already leeched and the team cap is respected), own hp is above
 * ARCADE_AI_LEECH_MIN_HP (the tithe) and the foe is within ARCADE_AI_LEECH_ATTACH_PX of self. The caller still checks canPlant (cooldown,
 * team cap, free spot). The flags default to the constants (test seam).
 */
export function leechPlantWanted(
  selfHero: string | undefined, self: Box, opp: Box, oppGuarding: boolean, selfHp: number, traps: readonly TrapView[],
  leechFlag: boolean = BRINE_LEECH_ENABLED, aiFlag: boolean = ARCADE_AI_LEECH_ON,
): boolean {
  if (!leechFlag || !aiFlag || selfHero !== LEECH_OWNER || oppGuarding || selfHp <= ARCADE_AI_LEECH_MIN_HP) return false;
  if (traps.some((t) => t.own && t.kind === TrapKind.puddle)) return false;
  const d = Math.max(Math.abs(opp.x + opp.w / 2 - (self.x + self.w / 2)), Math.abs(opp.y + opp.h / 2 - (self.y + self.h / 2)));
  return d <= ARCADE_AI_LEECH_ATTACH_PX;
}
