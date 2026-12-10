import {
  DELAYED_HYPER_ENABLED, delayedHyperAllowed, type DelayedHyperContext,
} from '../../../data/arcade-delayed-hyper';
import { now } from '../../clock';
import { EntityFlag } from '../../state';
import type { SimWorld } from '../../world';
import { tagTargets, teamMembers } from '../swap';
import { meterOf } from './meter';
import { inSuper } from './stun';

/** The team's active hero: alive, not dead, not benched; -1 once wiped. */
function activeOf(world: SimWorld, team: number): number {
  const s = world.state;
  for (const id of teamMembers(world, team)) {
    if (((s.flags[id] ?? 0) & (EntityFlag.dead | EntityFlag.benched)) === 0) return id;
  }
  return -1;
}

/**
 * Builds the delayed-hyper context (data/arcade-delayed-hyper.ts, idea `mvc-team-meter-and-dhc`) for `team` from world state.
 * `superStartTick` is the tick the first super began (the caller tracks it; no SimState field holds it yet). Dark: nothing
 * calls this yet.
 */
export function delayedHyperContextOf(
  world: SimWorld,
  team: number,
  level: number,
  superStartTick: number,
): DelayedHyperContext {
  const s = world.state;
  const active = activeOf(world, team);
  return {
    level,
    meter: meterOf(s, team),
    superActive: active >= 0 && inSuper(s, active),
    ticksSinceSuperStart: now(s) - superStartTick,
    hasLivingBench: active >= 0 && tagTargets(world, team, active).length > 0,
    // No assist state exists yet (FUN-DESIGN 2.31 rule 6); wiring adds it behind a SIM_VERSION bump.
    duringAssist: false,
  };
}

/** True when `team` may chain a delayed hyper of `level` now. Dark: `enabled` defaults to the flag, so false while it is off. */
export function delayedHyperReady(
  world: SimWorld,
  team: number,
  level: number,
  superStartTick: number,
  enabled: boolean = DELAYED_HYPER_ENABLED,
): boolean {
  if (!enabled) return false;
  return delayedHyperAllowed(delayedHyperContextOf(world, team, level, superStartTick));
}
