import { TrapKind } from '../../data/arcade';
import { DEVIL_OWNER, DUST_DEVIL_ENABLED, TRAP_BOX_PX, TRAP_PLACE_PX, TRAP_TRIGGER_PX } from '../../data/arcade-traps';
import type { TrapView } from '../observation';

/** Dark (AI usage rule for the Dust Devil, signature-slot3-cyclonius): Cyclonius's AI plants the devil on a foe at mid range. */
export const ARCADE_AI_DEVIL_ON = false;

/** Nearest foe centre distance (px, Chebyshev) that still plants: inside this the foe is in melee reach and a melee hit hurts the devil. Estimate (72 place distance + 8 margin). */
export const ARCADE_AI_DEVIL_MIN_PX = TRAP_PLACE_PX + 8;
/** Farthest foe centre distance (px, Chebyshev): the spot plus box and trigger margin (152) plus about 90 px of drift toward the foe (2 px per tick). Estimate. */
export const ARCADE_AI_DEVIL_MAX_PX = TRAP_PLACE_PX + TRAP_BOX_PX + TRAP_TRIGGER_PX + 90;

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/**
 * True when Cyclonius (`selfHero === DEVIL_OWNER`) should plant slot 3 now: both flags on, the foe is not guarding (the shove skips a guarding
 * foe), no own Gust (the devil's trap kind) is live, and the foe stands between ARCADE_AI_DEVIL_MIN_PX and ARCADE_AI_DEVIL_MAX_PX of self
 * (not adjacent in melee range, since melee hurts the devil). The caller still checks canPlant (cooldown, team cap, free spot). The flags
 * default to the constants (test seam).
 */
export function devilPlantWanted(
  selfHero: string | undefined, self: Box, opp: Box, oppGuarding: boolean, traps: readonly TrapView[],
  devilFlag: boolean = DUST_DEVIL_ENABLED, aiFlag: boolean = ARCADE_AI_DEVIL_ON,
): boolean {
  if (!devilFlag || !aiFlag || selfHero !== DEVIL_OWNER || oppGuarding) return false;
  if (traps.some((t) => t.own && t.kind === TrapKind.gust)) return false;
  const d = Math.max(Math.abs(opp.x + opp.w / 2 - (self.x + self.w / 2)), Math.abs(opp.y + opp.h / 2 - (self.y + self.h / 2)));
  return d >= ARCADE_AI_DEVIL_MIN_PX && d <= ARCADE_AI_DEVIL_MAX_PX;
}
