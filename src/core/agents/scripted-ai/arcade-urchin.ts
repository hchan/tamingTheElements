import { TrapKind } from '../../data/arcade';
import { RIME_URCHIN_ENABLED, TRAP_BOX_PX, TRAP_PLACE_PX, TRAP_TRIGGER_PX, URCHIN_OWNER } from '../../data/arcade-traps';
import type { TrapView } from '../observation';

/** Live since SIM_VERSION 163 (AI usage rule for the Rime Urchin, signature-slot3-morblass): Morblass's AI plants the urchin where an approaching foe will step. */
export const ARCADE_AI_URCHIN_ON = true;

/** Nearest foe centre distance (px, Chebyshev) that still plants: the urchin lands TRAP_PLACE_PX ahead, so a closer foe is already past it. Estimate. */
export const ARCADE_AI_URCHIN_MIN_PX = TRAP_PLACE_PX;
/** Farthest foe centre distance (px, Chebyshev): the urchin spot plus its box and trigger margin (72 + 56 + 24 = 152). Estimate. */
export const ARCADE_AI_URCHIN_MAX_PX = TRAP_PLACE_PX + TRAP_BOX_PX + TRAP_TRIGGER_PX;

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/**
 * True when Morblass (`selfHero === URCHIN_OWNER`) should plant slot 3 now: both flags on, the foe is not guarding (the stun is guardable, so
 * the plant would be wasted), no own Spike (the urchin's trap kind) is live, and the foe stands between ARCADE_AI_URCHIN_MIN_PX and
 * ARCADE_AI_URCHIN_MAX_PX of self (closing in, where it will step onto the urchin). The caller still checks canPlant (cooldown, team cap,
 * free spot). The flags default to the constants (test seam).
 */
export function urchinPlantWanted(
  selfHero: string | undefined, self: Box, opp: Box, oppGuarding: boolean, traps: readonly TrapView[],
  urchinFlag: boolean = RIME_URCHIN_ENABLED, aiFlag: boolean = ARCADE_AI_URCHIN_ON,
): boolean {
  if (!urchinFlag || !aiFlag || selfHero !== URCHIN_OWNER || oppGuarding) return false;
  if (traps.some((t) => t.own && t.kind === TrapKind.spike)) return false;
  const d = Math.max(Math.abs(opp.x + opp.w / 2 - (self.x + self.w / 2)), Math.abs(opp.y + opp.h / 2 - (self.y + self.h / 2)));
  return d >= ARCADE_AI_URCHIN_MIN_PX && d <= ARCADE_AI_URCHIN_MAX_PX;
}
