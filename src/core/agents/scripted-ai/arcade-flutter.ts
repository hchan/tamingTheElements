import { TrapKind } from '../../data/arcade';
import { EMBER_FLUTTER_ENABLED, FLUTTER_BLAST_PX, FLUTTER_OWNER, TRAP_PLACE_PX } from '../../data/arcade-traps';
import type { TrapView } from '../observation';

/** Live since SIM_VERSION 156 (AI usage rule for the Ember Flutter, signature-slot3-fiara): Fiara's AI plants the flutter when the foe is inside its chase reach. */
export const ARCADE_AI_FLUTTER_ON = true;

/** Nearest foe centre distance (px, Chebyshev) that still plants: the flutter lands TRAP_PLACE_PX ahead, so a closer foe is already inside its blast. Estimate. */
export const ARCADE_AI_FLUTTER_MIN_PX = TRAP_PLACE_PX - FLUTTER_BLAST_PX;
/** Farthest foe centre distance (px, Chebyshev): about 2 s of chase at FLUTTER_STEP_PX (3 px/tick per axis), well inside its 200-tick life. Estimate. */
export const ARCADE_AI_FLUTTER_MAX_PX = 300;

interface Box { readonly x: number; readonly y: number; readonly w: number; readonly h: number }

/**
 * True when Fiara (`selfHero === FLUTTER_OWNER`) should plant slot 3 now: both flags on, the foe is not guarding (a guard blocks the burst),
 * no own Fire Bomb (the flutter's trap kind) is live, and the foe stands between ARCADE_AI_FLUTTER_MIN_PX and ARCADE_AI_FLUTTER_MAX_PX of self
 * (Chebyshev). Not checked: a Water-shot line (the douse), no cheap data. The caller still checks canPlant (cooldown, team cap, free spot).
 * The flags default to the constants (test seam).
 */
export function flutterPlantWanted(
  selfHero: string | undefined, self: Box, opp: Box, oppGuarding: boolean, traps: readonly TrapView[],
  flutterFlag: boolean = EMBER_FLUTTER_ENABLED, aiFlag: boolean = ARCADE_AI_FLUTTER_ON,
): boolean {
  if (!flutterFlag || !aiFlag || selfHero !== FLUTTER_OWNER || oppGuarding) return false;
  if (traps.some((t) => t.own && t.kind === TrapKind.fireBomb)) return false;
  const d = Math.max(Math.abs(opp.x + opp.w / 2 - (self.x + self.w / 2)), Math.abs(opp.y + opp.h / 2 - (self.y + self.h / 2)));
  return d >= ARCADE_AI_FLUTTER_MIN_PX && d <= ARCADE_AI_FLUTTER_MAX_PX;
}
