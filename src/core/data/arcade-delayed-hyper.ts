import { METER_BAR, METER_MAX } from './arcade';

/**
 * Delayed hyper (FUN-DESIGN 2.31 Tag rule 6, idea `mvc-delayed-hyper`; design in docs/design/delayed-hyper.md): chain a second
 * super from the benched hero while the first super runs. Dark data slice: nothing in `src/core/sim` imports this file, so no
 * SIM_VERSION bump and goldens are unchanged. The flag stays false until the sim wiring lands behind a SIM_VERSION bump.
 */
export const DELAYED_HYPER_ENABLED = false;

/** Meter cost by hyper level 1..3 (index level - 1), in METER_BAR multiples. ESTIMATE, not measured in play. */
export const DELAYED_HYPER_COST_BY_LEVEL: readonly number[] = [METER_BAR, METER_BAR * 2, METER_BAR * 3];

/** Ticks after the first super starts in which the chain may be called (50 Hz; about 1.0 s). ESTIMATE, not measured. */
export const DELAYED_HYPER_WINDOW_TICKS = 50;

export interface DelayedHyperContext {
  /** Hyper level 1..3 of the chained super. */
  readonly level: number;
  /** The caller's team hyper meter, 0..METER_MAX. */
  readonly meter: number;
  readonly superActive: boolean;
  /** Ticks since the first super started. */
  readonly ticksSinceSuperStart: number;
  /** True when the caller's team has a bench hero with health above zero. */
  readonly hasLivingBench: boolean;
  /** True while the bench hero is on screen as an assist (FUN-DESIGN 2.31 rule 6). */
  readonly duringAssist: boolean;
}

export function delayedHyperCost(level: number): number {
  return DELAYED_HYPER_COST_BY_LEVEL[level - 1] ?? Number.POSITIVE_INFINITY;
}

/**
 * Whether a delayed hyper may start. Refused outside a running super or past the chain window, with no living bench hero,
 * during an assist, for an unknown level, or with the meter short of the level's cost.
 */
export function delayedHyperAllowed(c: DelayedHyperContext): boolean {
  if (!c.superActive || c.duringAssist || !c.hasLivingBench) return false;
  if (c.ticksSinceSuperStart < 0 || c.ticksSinceSuperStart > DELAYED_HYPER_WINDOW_TICKS) return false;
  return c.meter >= delayedHyperCost(c.level) && c.meter <= METER_MAX;
}
