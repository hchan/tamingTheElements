/**
 * Variable counter tuning (dark slice of ideas/brainstorm/mvc-variable-counter.md). Data only: nothing in the sim imports
 * this module, `COUNTER_SWAP_ENABLED` is false and no command bit, SimState field or event uses it yet, so no hash moves and
 * SIM_VERSION is unchanged.
 *
 * Rules: a counter-swap is the only tag that ignores `isFree` for block-stun (a blocking, stunned hero may tag out); it
 * still respects TAG_COOLDOWN_TICKS (a tag on cooldown is refused, no exception); the entrance attack of the partner
 * runs as a hit (it can connect and be blocked like any hit).
 *
 * ESTIMATE: the cost is a design estimate, not a measurement. Balance and go-live are later slices.
 */
import { METER_BAR } from './arcade';

export const COUNTER_SWAP_ENABLED = false;

/** Team meter spent on a counter-swap: two bars of three (METER_MAX is 3000). ESTIMATE. */
export const COUNTER_SWAP_COST = METER_BAR * 2;

export interface CounterSwapState {
  /** The active hero is in block-stun. */
  readonly blockStunned: boolean;
  /** Team hyper meter, 0..METER_MAX. */
  readonly meter: number;
  readonly hasLivingBench: boolean;
  /** The tag cooldown (TAG_COOLDOWN_TICKS) has run out. */
  readonly tagCooldownReady: boolean;
}

export function counterSwapAllowed(s: CounterSwapState): boolean {
  return s.blockStunned && s.meter >= COUNTER_SWAP_COST && s.hasLivingBench && s.tagCooldownReady;
}
