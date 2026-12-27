import { LUMINANCE_PHASE_TICKS, LUMINANCE_PHASES, luminancePm } from '../../../data/arcade-luminance';
import type { Element } from '../../../data/elements';
import { seedSfc32 } from '../../../rng/seed';
import { isArcade, now } from '../../clock';
import { SimEventKind, type EventSink } from '../../events';
import { World as W, type SimState } from '../../state';
import type { SimWorld } from '../../world';
import { capDamage } from './terrain';

/**
 * Luminance damage (archon-luminance-sim-slot), built DARK: `arcadeHitAmount` only calls it behind this flag, so with the
 * flag false the code is never entered and damage, goldens and SIM_VERSION stay as they are. The phase has no state slot:
 * it is a pure function of the game tick and the match seed. Flip the flag only with a balance measurement, a SIM_VERSION
 * bump and a re-record. Integers and the LUT in data/arcade-luminance.ts only: no trig, no Date, no Math.random.
 */
export const LUMINANCE_SIM_ON = false;

/**
 * The phase index at game tick 0 of a match, from its own stream of the match seed (as terrain's `terrain.<n>`), so no
 * `SimState.rng` word moves and no other draw shifts.
 */
export function luminanceStartPhase(seed: number): number {
  return seedSfc32(seed, 'luminance.start').int(LUMINANCE_PHASES.length);
}

/** Index into LUMINANCE_PHASES at integer game tick `tick` of the match with `seed` (the cycle wraps; ticks below 0 count as 0). */
export function luminancePhaseIndexAt(tick: number, seed: number): number {
  const t = tick > 0 ? tick : 0;
  const elapsed = (t - (t % LUMINANCE_PHASE_TICKS)) / LUMINANCE_PHASE_TICKS; // exact: the dividend is a multiple of the divisor
  return (luminanceStartPhase(seed) + elapsed) % LUMINANCE_PHASES.length;
}

/** Damage per mille of an `el` attacker at `tick` of the match with `seed`, from the LUT. */
export function luminanceElementPm(tick: number, seed: number, el: Element): number {
  return luminancePm(LUMINANCE_PHASES[luminancePhaseIndexAt(tick, seed)] ?? 'dawn', el);
}

/**
 * `charted` scaled by the luminance pm at the state's game tick and match seed, not rounded (HP is a Float64: an 8 damage
 * hit becomes 8.8 or 7.6). A boost (pm above 1000) goes through the shared `capDamage` (never below `charted`, at most the
 * terrain cap of `plain`); a penalty (pm below 1000) scales down, since `capDamage` floors at `charted` and would cancel
 * it. `enabled` is a parameter so tests can exercise it while the flag is false.
 */
export function luminanceDamage(s: SimState, charted: number, el: Element, plain: number, enabled: boolean = LUMINANCE_SIM_ON): number {
  if (!enabled) return charted;
  const pm = luminanceElementPm(now(s), s.world[W.matchSeed] ?? 0, el);
  if (pm === 1000) return charted;
  return pm < 1000 ? (charted * pm) / 1000 : capDamage(charted, pm, plain);
}

/** True on the first tick of each luminance phase (tick 0, then every LUMINANCE_PHASE_TICKS, the cycle wrap included); false below 0. */
export function luminancePhaseChangedAt(tick: number): boolean {
  if (tick < 0) return false;
  return Math.floor(tick) % LUMINANCE_PHASE_TICKS === 0;
}

/** Emits `luminancePhase` {phase} at a phase start; does nothing while the flag is off. Returns whether it emitted. */
export function emitLuminancePhase(sink: EventSink, tick: number, seed: number, enabled: boolean = LUMINANCE_SIM_ON): boolean {
  if (!enabled || !luminancePhaseChangedAt(tick)) return false;
  sink.emit(0, SimEventKind.luminancePhase, { phase: luminancePhaseIndexAt(tick, seed) });
  return true;
}

/**
 * The luminance step (archon-luminance-sim-slot, DARK): called once per game tick from `arcadeTrapSystem` (Arcade
 * only; the traps slot does not run while the clock is held, so each game tick is seen once). Emits the phase event on the
 * first game tick of a phase, derived from the tick and match seed: no state slot, so nothing is written and the world hash is
 * unchanged. Does nothing with the flag off.
 */
export function stepLuminance(world: SimWorld, sink: EventSink, enabled: boolean = LUMINANCE_SIM_ON): void {
  if (!enabled || !isArcade(world.state)) return;
  emitLuminancePhase(sink, now(world.state), world.state.world[W.matchSeed] ?? 0, enabled);
}
