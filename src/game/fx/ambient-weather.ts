import type { Element } from '@core/index';
import { fmix32 } from './int-hash';

/**
 * Pure schedule of the ambient (stage-driven) sky weather, phase 1 of dynamic-weather-during-match (design note D1). View
 * only: `(stage, matchSeed, tick) -> { state, prev, blend }`, stateless per call, so replays, rewind and spectators look
 * identical. Integer maths and an integer hash only (no Math.random, no Date); nothing here is sim state. Phase 2 moves
 * the same schedule into src/core and deletes this one. No Phaser, no DOM.
 */

export type AmbientState =
  | 'clear' | 'heatHaze' | 'ashFall' | 'rain' | 'storm' | 'fog' | 'dust' | 'sandstorm' | 'wind' | 'lightning';

/** Non-clear states per stage element; every stage also has `clear`. Void has no ambient weather. */
export const AMBIENT_STATES: Readonly<Record<Element, readonly AmbientState[]>> = {
  fire: ['heatHaze', 'ashFall'],
  water: ['rain', 'storm', 'fog'],
  earth: ['dust', 'sandstorm'],
  air: ['wind', 'lightning'],
  void: [],
};

/** A state lasts 20 to 40 s; the first clear spell lasts 15 to 30 s so openings stay readable (ticks at 50 Hz). */
export const STATE_MIN_TICKS = 1000;
export const STATE_MAX_TICKS = 2000;
export const FIRST_CLEAR_MIN_TICKS = 750;
export const FIRST_CLEAR_MAX_TICKS = 1500;
/** Crossfade into a new state: 3 s, linear, blend 0..BLEND_FULL. */
export const CROSSFADE_TICKS = 150;
export const BLEND_FULL = 1000;
/** At most this many non-clear states in a row before a clear. */
export const MAX_NON_CLEAR_RUN = 2;

/** The states the sim acts on (src/core/data/ambient-effects.ts): rain shortens burning, wind pushes shots. */
export const actsOnTheFight = (state: AmbientState): boolean => state === 'rain' || state === 'wind';

export interface AmbientSample {
  readonly state: AmbientState;
  /** The state being faded out of (equals `state` once the crossfade is done or on the first segment). */
  readonly prev: AmbientState;
  /** Progress of `state` over `prev`, 0..BLEND_FULL. */
  readonly blend: number;
}

/**
 * The state the sky is named by: the new one from the crossfade's midpoint, the old one before it. A change to or from a
 * state that acts on the fight is named at once, as the sim starts and stops the effect when the crossfade starts.
 */
export function namedState(s: AmbientSample): AmbientState {
  if (actsOnTheFight(s.state) || actsOnTheFight(s.prev)) return s.state;
  return s.blend * 2 >= BLEND_FULL ? s.state : s.prev;
}

/** Integer hash of (seed, segment index, salt): murmur3-style finaliser, uint32 out. */
function hash(seed: number, index: number, salt: number): number {
  const h = (seed ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b)) | 0;
  return fmix32(h);
}

const SALT_LEN = 0x41;
const SALT_PICK = 0x77;
/** Fixed stream salt so ambient draws never correlate with other seed uses. */
const STAGE_SALT: Readonly<Record<Element, number>> = { fire: 1, water: 2, earth: 3, air: 4, void: 5 };

function length(seed: number, index: number, salt: number): number {
  const [min, max] = index === 0 ? [FIRST_CLEAR_MIN_TICKS, FIRST_CLEAR_MAX_TICKS] : [STATE_MIN_TICKS, STATE_MAX_TICKS];
  return min + (hash(seed, index, salt + SALT_LEN) % (max - min + 1));
}

/** Samples the ambient weather of `stage` at `tick` for match `seed`. */
export function ambientAt(stage: Element, seed: number, tick: number): AmbientSample {
  const pool = AMBIENT_STATES[stage];
  if (pool.length === 0 || tick < 0) return { state: 'clear', prev: 'clear', blend: BLEND_FULL };
  const salt = STAGE_SALT[stage];
  let index = 0;
  let start = 0;
  let prev: AmbientState = 'clear';
  let state: AmbientState = 'clear';
  let run = 0;
  let end = length(seed, 0, salt);
  while (tick >= end) {
    start = end;
    index++;
    prev = state;
    const draw = hash(seed, index, salt + SALT_PICK);
    if (state !== 'clear' && (run >= MAX_NON_CLEAR_RUN || draw % 3 === 0)) {
      state = 'clear';
      run = 0;
    } else {
      // Never the same non-clear state twice in a row (pool of one repeats only through a clear in between).
      const options = pool.filter((s) => s !== state);
      state = options.length === 0 ? 'clear' : (options[(draw >>> 8) % options.length] as AmbientState);
      run = state === 'clear' ? 0 : run + 1;
    }
    end = start + length(seed, index, salt);
  }
  const into = tick - start;
  const blend = index === 0 || into >= CROSSFADE_TICKS ? BLEND_FULL : Math.floor((into * BLEND_FULL) / CROSSFADE_TICKS);
  return { state, prev: blend === BLEND_FULL ? state : prev, blend };
}

/** The sim's ambient weather block as the view reads it (`ambientWeatherOf` in src/core): kind ints 0 clear, 1..9 in `SIM_KIND_NAMES` order, blend 0..BLEND_FULL. */
export interface AmbientSim {
  readonly kind: number;
  readonly prev: number;
  readonly blend: number;
}

/** Sim kind int -> view state, the order of the sim's `AmbientKind`. */
const SIM_KIND_NAMES: readonly AmbientState[] = ['clear', 'heatHaze', 'ashFall', 'rain', 'storm', 'fog', 'dust', 'sandstorm', 'wind', 'lightning'];

/** Converts the sim block to a sample; an unknown kind int reads as clear. */
export function ambientFromSim(sim: AmbientSim): AmbientSample {
  return { state: SIM_KIND_NAMES[sim.kind] ?? 'clear', prev: SIM_KIND_NAMES[sim.prev] ?? 'clear', blend: Math.max(0, Math.min(BLEND_FULL, sim.blend)) };
}

/** The ambient sample for this frame: the sim value when the sim carries one (flag `withWeather` on), else the view's own schedule. */
export function sampleAmbient(stage: Element, seed: number, tick: number, sim?: AmbientSim): AmbientSample {
  return sim ? ambientFromSim(sim) : ambientAt(stage, seed, tick);
}
