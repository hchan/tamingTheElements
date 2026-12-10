import { METER_BAR, METER_MAX } from './arcade';

/**
 * Snapback (FUN-DESIGN 2.32, idea `mvc-snapback`): a meter move that forces the opponent to swap to their next Tag hero.
 * Dark data slice: nothing in `src/core/sim` imports this file, so no SIM_VERSION bump and goldens are unchanged. The flag
 * stays false until the sim wiring lands behind a SIM_VERSION bump.
 */
export const SNAPBACK_ENABLED = false;

/** Meter spent by the attacker. ESTIMATE (one bar, like a super), not measured in play. */
export const SNAPBACK_COST = METER_BAR;

/** Attacker recovery after the move, in 50 Hz ticks. ESTIMATE (about 1.2 s), not measured in play. */
export const SNAPBACK_RECOVERY_TICKS = 60;

export interface SnapbackContext {
  /** The attacker's team hyper meter, 0..METER_MAX. */
  readonly meter: number;
  readonly victimInSuper: boolean;
  readonly victimInvuln: boolean;
  /** True when the victim's team has a bench hero with health above zero. */
  readonly victimHasLivingBench: boolean;
}

/**
 * Whether a Snapback may start. Refused while the victim is in a super or invulnerable, when the victim has no living bench
 * hero to swap to, or when the meter is short of the cost. The forced swap books no tag cooldown on the victim.
 */
export function snapbackAllowed(c: SnapbackContext): boolean {
  if (c.victimInSuper || c.victimInvuln || !c.victimHasLivingBench) return false;
  return c.meter >= SNAPBACK_COST && c.meter <= METER_MAX;
}
