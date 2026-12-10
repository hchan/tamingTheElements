import { TrapKind } from '../../data/arcade';
import { ASH_MAW_ENABLED, MAW_OWNER, TRAP_BOX_PX, TRAP_PLACE_PX, TRAP_TRIGGER_PX } from '../../data/arcade-traps';
import type { TrapView } from '../observation';

/** Dark (AI usage rule for the Ashen Maw, signature-slot3-sindarosa): Sindarosa's AI plants the maw where the foe will step. */
export const ARCADE_AI_MAW_ON = false;

/** Nearest foe centre distance (px, Chebyshev) that still plants: the maw lands TRAP_PLACE_PX ahead, so a foe closer than that is already past it. Estimate. */
export const ARCADE_AI_MAW_MIN_PX = TRAP_PLACE_PX;
/** Farthest foe centre distance (px, Chebyshev): the maw spot plus its box and trigger margin, about one step beyond it (72 + 56 + 24 = 152). Estimate. */
export const ARCADE_AI_MAW_MAX_PX = TRAP_PLACE_PX + TRAP_BOX_PX + TRAP_TRIGGER_PX;

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/**
 * True when Sindarosa (`selfHero === MAW_OWNER`) should plant slot 3 now: both flags on, the foe is not guarding (the bite would be wasted),
 * no own Spike (the maw's trap kind) is live, and the foe stands between ARCADE_AI_MAW_MIN_PX and ARCADE_AI_MAW_MAX_PX of self (where it
 * will step into the maw) or is rooted (a rooted foe cannot leave, any distance up to the max). The caller still checks canPlant (cooldown,
 * team cap, free spot). The flags default to the constants (test seam).
 */
export function mawPlantWanted(
  selfHero: string | undefined, self: Box, opp: Box, oppGuarding: boolean, oppRooted: number, traps: readonly TrapView[],
  mawFlag: boolean = ASH_MAW_ENABLED, aiFlag: boolean = ARCADE_AI_MAW_ON,
): boolean {
  if (!mawFlag || !aiFlag || selfHero !== MAW_OWNER || oppGuarding) return false;
  if (traps.some((t) => t.own && t.kind === TrapKind.spike)) return false;
  const d = Math.max(Math.abs(opp.x + opp.w / 2 - (self.x + self.w / 2)), Math.abs(opp.y + opp.h / 2 - (self.y + self.h / 2)));
  if (d > ARCADE_AI_MAW_MAX_PX) return false;
  return d >= ARCADE_AI_MAW_MIN_PX || oppRooted > 0;
}
