import { TrapKind } from '../../data/arcade';
import { BLOAT_SLIME_ENABLED, SLIME_OWNER, SLIME_SPLASH_PX } from '../../data/arcade-traps';
import type { TrapView } from '../observation';
import { ARCADE_AI_SLIME_RANGED_ON, ARCADE_AI_SLIME_RANGED_PX } from './arcade-ai-knobs';

/** Live since SIM_VERSION 158 (AI usage rule for Bloat Slime, signature-slot3-ishimi): Ishimi's AI plants the slime when the foe stands close. */
export const ARCADE_AI_SLIME_ON = true;

/** The foe's centre must be within this many px of Ishimi's: the SLIME_SPLASH_PX (112) burst square, so a plant beside Ishimi splashes it. Estimate. */
export const ARCADE_AI_SLIME_RANGE_PX = SLIME_SPLASH_PX;

/**
 * True when Ishimi (`selfHero === SLIME_OWNER`) should plant slot 3 now: both flags on, the foe is within ARCADE_AI_SLIME_RANGE_PX
 * (`foeDist`, centre to centre), not guarding (a guard shrugs off the splash), and no own Puddle (the slime's trap kind) is live.
 * The caller still checks canPlant (cooldown, team cap, free spot). The flags default to the constants (test seam).
 */
export function slimePlantWanted(
  selfHero: string | undefined, foeDist: number, foeGuarding: boolean, traps: readonly TrapView[],
  slimeFlag: boolean = BLOAT_SLIME_ENABLED, aiFlag: boolean = ARCADE_AI_SLIME_ON,
  ranged: boolean = ARCADE_AI_SLIME_RANGED_ON,
): boolean {
  if (!slimeFlag || !aiFlag || selfHero !== SLIME_OWNER) return false;
  if (foeGuarding || foeDist > (ranged ? ARCADE_AI_SLIME_RANGED_PX : ARCADE_AI_SLIME_RANGE_PX)) return false;
  return !traps.some((t) => t.own && t.kind === TrapKind.puddle);
}
