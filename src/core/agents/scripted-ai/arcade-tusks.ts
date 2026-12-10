import { TrapKind } from '../../data/arcade';
import { GRAVE_TUSKS_ENABLED, TRAP_BOX_PX, TRAP_PLACE_PX, TRAP_TRIGGER_PX, TUSK_OWNER } from '../../data/arcade-traps';
import type { TrapView } from '../observation';

/** Dark (AI usage rule for Grave Tusks, signature-slot3-pax): Pax's AI plants the tusks where an approaching foe will step. */
export const ARCADE_AI_TUSKS_ON = false;

/** Nearest foe centre distance (px, Chebyshev) that still plants: the tusks land TRAP_PLACE_PX ahead, so a closer foe is already past them. Estimate. */
export const ARCADE_AI_TUSKS_MIN_PX = TRAP_PLACE_PX;
/** Farthest foe centre distance (px, Chebyshev): the tusk spot plus its box and trigger margin (72 + 56 + 24 = 152). The trap arms after TRAP_ARM_TICKS (30), so a foe at the far edge is still closing in when it arms. Estimate. */
export const ARCADE_AI_TUSKS_MAX_PX = TRAP_PLACE_PX + TRAP_BOX_PX + TRAP_TRIGGER_PX;

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/**
 * True when Pax (`selfHero === TUSK_OWNER`) should plant slot 3 now: both flags on, the foe is not guarding (the stun is guardable, so
 * the plant would be wasted), no own Spike (the tusks' trap kind) is live, and the foe stands between ARCADE_AI_TUSKS_MIN_PX and
 * ARCADE_AI_TUSKS_MAX_PX of self (closing in, where it will step onto the tusks). The caller still checks canPlant (cooldown, team cap,
 * free spot). The flags default to the constants (test seam).
 */
export function tusksPlantWanted(
  selfHero: string | undefined, self: Box, opp: Box, oppGuarding: boolean, traps: readonly TrapView[],
  tusksFlag: boolean = GRAVE_TUSKS_ENABLED, aiFlag: boolean = ARCADE_AI_TUSKS_ON,
): boolean {
  if (!tusksFlag || !aiFlag || selfHero !== TUSK_OWNER || oppGuarding) return false;
  if (traps.some((t) => t.own && t.kind === TrapKind.spike)) return false;
  const d = Math.max(Math.abs(opp.x + opp.w / 2 - (self.x + self.w / 2)), Math.abs(opp.y + opp.h / 2 - (self.y + self.h / 2)));
  return d >= ARCADE_AI_TUSKS_MIN_PX && d <= ARCADE_AI_TUSKS_MAX_PX;
}
