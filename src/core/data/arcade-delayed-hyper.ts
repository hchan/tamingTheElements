import { SUPER_COST } from './arcade';

/**
 * Delayed hyper (FUN-DESIGN 2.31 Tag rule 6, idea `mvc-delayed-hyper`; design in docs/design/delayed-hyper.md, decisions D2 and D4):
 * chain the next hero's super from the team while the current link runs. Dark data slice: nothing in the sim pipeline imports this
 * file, so no SIM_VERSION bump and goldens are unchanged. The flag stays false until the wiring lands behind a SIM_VERSION bump.
 */
export const DELAYED_HYPER_ENABLED = false;

/** Meter cost of every link in a chain (D2): one bar, the plain super cost. The chain length is bounded by the meter (3 bars). */
export const DELAYED_HYPER_COST = SUPER_COST;

/** Game ticks after the CURRENT link went active in which the next link may be called (D4; 50 Hz, about 1.0 s). ESTIMATE, not measured. */
export const DELAYED_HYPER_WINDOW_TICKS = 50;

export interface DelayedHyperContext {
  /** The caller's team meter. */
  readonly meter: number;
  readonly superActive: boolean;
  /** Unfrozen game ticks since the current link went active (negative while it is still in its freeze). */
  readonly ticksSinceLinkStart: number;
  /** True when the caller's team has a living hero that can be chained in. */
  readonly hasLivingBench: boolean;
  /** True while the bench hero is on screen as an assist (FUN-DESIGN 2.31 rule 6). */
  readonly duringAssist: boolean;
}

/**
 * Whether a delayed hyper link may start. Refused outside a running super or the window, with no living bench hero, during an
 * assist, or with the meter short of DELAYED_HYPER_COST.
 */
export function delayedHyperAllowed(c: DelayedHyperContext): boolean {
  if (!c.superActive || c.duringAssist || !c.hasLivingBench) return false;
  if (c.ticksSinceLinkStart < 0 || c.ticksSinceLinkStart > DELAYED_HYPER_WINDOW_TICKS) return false;
  return c.meter >= DELAYED_HYPER_COST;
}
