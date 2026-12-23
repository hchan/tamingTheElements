import { LUMINANCE_CYCLE_TICKS, LUMINANCE_PHASE_TICKS, LUMINANCE_PHASES, luminancePm } from '../../../data/arcade-luminance';
import type { Element } from '../../../data/elements';
import { capDamage } from './terrain';

/**
 * Luminance damage (slice 1 of archon-luminance-sim-slot, ideas/brainstorm/archon-luminance-dark-phase-1223.md), built DARK:
 * `arcadeHitAmount` only calls it behind this flag, so with the flag false the code is never entered and damage, goldens
 * and SIM_VERSION stay as they are. Flip it only together with the phase-change event, an ArcadeW slot, a SIM_VERSION
 * bump and a re-record. Integers and the LUT in data/arcade-luminance.ts only: no trig, no Date, no Math.random.
 */
export const LUMINANCE_SIM_ON = false;

/** Index into LUMINANCE_PHASES at game tick `tick` (the cycle wraps; ticks below 0 count as 0). */
export function luminancePhaseIndexAt(tick: number): number {
  const t = tick > 0 ? Math.floor(tick) : 0;
  return Math.floor((t % LUMINANCE_CYCLE_TICKS) / LUMINANCE_PHASE_TICKS);
}

/** Damage per mille of an `el` attacker at `tick`, from the LUT. */
export function luminanceElementPm(tick: number, el: Element): number {
  return luminancePm(LUMINANCE_PHASES[luminancePhaseIndexAt(tick)] ?? 'dawn', el);
}

/**
 * `charted` scaled by the luminance pm, floored to an integer. A boost (pm above 1000) goes through the shared `capDamage`
 * (never below `charted`, at most the terrain cap of `plain`); a penalty (pm below 1000) scales down, since `capDamage` floors
 * at `charted` and would cancel it. `enabled` is a parameter so tests can exercise it while the flag is false.
 */
export function luminanceDamage(charted: number, tick: number, el: Element, plain: number, enabled: boolean = LUMINANCE_SIM_ON): number {
  if (!enabled) return charted;
  const pm = luminanceElementPm(tick, el);
  if (pm === 1000) return charted;
  return Math.floor(pm < 1000 ? (charted * pm) / 1000 : capDamage(charted, pm, plain));
}
