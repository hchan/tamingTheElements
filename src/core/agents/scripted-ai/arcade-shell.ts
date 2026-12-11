import { SHELL_OWNER, STONE_SHELL_ENABLED } from '../../data/arcade-traps';
import { TrapKind } from '../../data/arcade';
import type { TrapView } from '../observation';
import { ARCADE_AI_GUARD_AT } from './arcade-ai-knobs';

/** Dark (AI usage rule for the Stone Shell, signature-slot3-rokcore): Rokcore's AI plants the shell on an incoming shot. */
export const ARCADE_AI_SHELL_ON = false;

/** A foe shot must land within this many ticks: ARCADE_AI_GUARD_AT (20), the window in which the AI already plans a guard. Estimate. */
export const ARCADE_AI_SHELL_WITHIN = ARCADE_AI_GUARD_AT;

/**
 * True when Rokcore (`selfHero === SHELL_OWNER`) should plant slot 3 now: both flags on, a foe shot lands in `shotIn`
 * ticks or fewer (`undefined` = none) and no own shell is live (own Spike, the shell's trap kind). The caller still checks canPlant.
 * The flags default to the constants (test seam).
 */
export function shellPlantWanted(
  selfHero: string | undefined, shotIn: number | undefined, traps: readonly TrapView[],
  shellFlag: boolean = STONE_SHELL_ENABLED, aiFlag: boolean = ARCADE_AI_SHELL_ON,
): boolean {
  if (!shellFlag || !aiFlag || selfHero !== SHELL_OWNER) return false;
  if (shotIn === undefined || shotIn > ARCADE_AI_SHELL_WITHIN) return false;
  return !traps.some((t) => t.own && t.kind === TrapKind.spike);
}
