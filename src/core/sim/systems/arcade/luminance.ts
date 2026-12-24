import { LUMINANCE_CYCLE_TICKS, LUMINANCE_PHASE_TICKS, LUMINANCE_PHASES, luminancePm } from '../../../data/arcade-luminance';
import type { Element } from '../../../data/elements';
import { SimEventKind, type EventSink } from '../../events';
import { isArcade, now } from '../../clock';
import type { SimWorld } from '../../world';
import { capDamage } from './terrain';

/**
 * Luminance damage (slice 1 of archon-luminance-sim-slot, ideas/done/archon-luminance-dark-phase-1223.md), built DARK:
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

/** True on the first tick of each luminance phase (tick 0, then every LUMINANCE_PHASE_TICKS, the cycle wrap included); false below 0. */
export function luminancePhaseChangedAt(tick: number): boolean {
  if (tick < 0) return false;
  return Math.floor(tick) % LUMINANCE_PHASE_TICKS === 0;
}

/** Emits `luminancePhase` {phase} at a phase start; does nothing while the flag is off. Returns whether it emitted. */
export function emitLuminancePhase(sink: EventSink, tick: number, enabled: boolean = LUMINANCE_SIM_ON): boolean {
  if (!enabled || !luminancePhaseChangedAt(tick)) return false;
  sink.emit(0, SimEventKind.luminancePhase, { phase: luminancePhaseIndexAt(tick) });
  return true;
}

/**
 * The luminance step (slice 1 of archon-luminance-sim-slot, DARK): called once per game tick from `arcadeTrapSystem` (Arcade
 * only; the traps slot does not run while the clock is held, so each game tick is seen once). Emits the phase event on the
 * first game tick of a phase, derived from the tick alone: no state slot, so nothing is written and the world hash is
 * unchanged. Does nothing with the flag off.
 */
export function stepLuminance(world: SimWorld, sink: EventSink, enabled: boolean = LUMINANCE_SIM_ON): void {
  if (!enabled || !isArcade(world.state)) return;
  emitLuminancePhase(sink, now(world.state), enabled);
}
