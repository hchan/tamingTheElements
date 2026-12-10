/**
 * Ambient (stage-driven) weather schedule, sim-side slice 1 of ideas/brainstorm/dynamic-weather-during-match.md (design
 * note D3). A pure integer function `(stage, matchSeed, tick) -> { kind, prev, blend }`: stateless per call, no sim state,
 * no hashing, NOT yet wired into the tick, so no golden or SIM_VERSION moves. The view-side twin is
 * src/game/fx/ambient-weather.ts (same constants and rules; kinds there are strings, here ints). Later slices add the
 * state block (kind, until, gen) and the rule flag. No Date, no Math.random; the draw is an integer hash.
 */

/** Ambient kinds as ints (0 clear). Order matches the view's AmbientState names. */
export const AmbientKind = {
  clear: 0, heatHaze: 1, ashFall: 2, rain: 3, storm: 4, fog: 5, dust: 6, sandstorm: 7, wind: 8, lightning: 9,
} as const;

/** Non-clear kinds per stage element id (1 fire, 2 water, 3 earth, 4 air); index 0 and any other id have none. */
export const AMBIENT_POOL: readonly (readonly number[])[] = [
  [],
  [AmbientKind.heatHaze, AmbientKind.ashFall],
  [AmbientKind.rain, AmbientKind.storm, AmbientKind.fog],
  [AmbientKind.dust, AmbientKind.sandstorm],
  [AmbientKind.wind, AmbientKind.lightning],
];

/** Ticks at 50 Hz: a spell lasts 20 to 40 s; the first clear spell 15 to 30 s so openings stay readable. */
export const AMBIENT_MIN_TICKS = 1000;
export const AMBIENT_MAX_TICKS = 2000;
export const AMBIENT_FIRST_MIN_TICKS = 750;
export const AMBIENT_FIRST_MAX_TICKS = 1500;
/** Crossfade into a new kind: 3 s, linear, blend 0..AMBIENT_BLEND_FULL. */
export const AMBIENT_CROSSFADE_TICKS = 150;
export const AMBIENT_BLEND_FULL = 1000;
/** At most this many non-clear kinds in a row before a clear. */
export const AMBIENT_MAX_RUN = 2;

export interface AmbientSample {
  readonly kind: number;
  /** The kind being faded out of (equals `kind` once the crossfade is done or in the first spell). */
  readonly prev: number;
  /** Progress of `kind` over `prev`, 0..AMBIENT_BLEND_FULL. */
  readonly blend: number;
}

const SALT_LEN = 0x41;
const SALT_PICK = 0x77;

/** Murmur3-style finaliser over (seed, spell index, salt), uint32 out. */
function hash(seed: number, index: number, salt: number): number {
  let h = (seed ^ Math.imul(index + 1, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b)) | 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

function spellTicks(seed: number, index: number, salt: number): number {
  const min = index === 0 ? AMBIENT_FIRST_MIN_TICKS : AMBIENT_MIN_TICKS;
  const max = index === 0 ? AMBIENT_FIRST_MAX_TICKS : AMBIENT_MAX_TICKS;
  return min + (hash(seed, index, salt + SALT_LEN) % (max - min + 1));
}

/**
 * Allocation-free sampler: writes kind, prev and blend of stage element `stage` (1..4) at game tick `tick` for match `seed`
 * into `out[at]`, `out[at + 1]`, `out[at + 2]`. Same result as `ambientAt`.
 */
export function ambientInto(out: Int32Array, at: number, stage: number, seed: number, tick: number): void {
  const pool = AMBIENT_POOL[stage] ?? [];
  if (pool.length === 0 || tick < 0) {
    out[at] = AmbientKind.clear;
    out[at + 1] = AmbientKind.clear;
    out[at + 2] = AMBIENT_BLEND_FULL;
    return;
  }
  let index = 0;
  let start = 0;
  let prev: number = AmbientKind.clear;
  let kind: number = AmbientKind.clear;
  let run = 0;
  let end = spellTicks(seed, 0, stage);
  while (tick >= end) {
    start = end;
    index++;
    prev = kind;
    const draw = hash(seed, index, stage + SALT_PICK);
    if (kind !== AmbientKind.clear && (run >= AMBIENT_MAX_RUN || draw % 3 === 0)) {
      kind = AmbientKind.clear;
      run = 0;
    } else {
      // Never the same non-clear kind twice in a row: pick the n-th pool entry that differs from `kind`.
      let n = 0;
      for (const k of pool) if (k !== kind) n++;
      if (n === 0) kind = AmbientKind.clear;
      else {
        let pick = (draw >>> 8) % n;
        for (const k of pool) {
          if (k === kind) continue;
          if (pick-- === 0) {
            kind = k;
            break;
          }
        }
      }
      run = kind === AmbientKind.clear ? 0 : run + 1;
    }
    end = start + spellTicks(seed, index, stage);
  }
  const into = tick - start;
  const blend = index === 0 || into >= AMBIENT_CROSSFADE_TICKS ? AMBIENT_BLEND_FULL : Math.floor((into * AMBIENT_BLEND_FULL) / AMBIENT_CROSSFADE_TICKS);
  out[at] = kind;
  out[at + 1] = blend === AMBIENT_BLEND_FULL ? kind : prev;
  out[at + 2] = blend;
}

const SCRATCH = new Int32Array(3);

/** Samples the ambient weather of stage element `stage` (1..4) at game tick `tick` for match `seed`. */
export function ambientAt(stage: number, seed: number, tick: number): AmbientSample {
  ambientInto(SCRATCH, 0, stage, seed, tick);
  return { kind: SCRATCH[0] ?? 0, prev: SCRATCH[1] ?? 0, blend: SCRATCH[2] ?? AMBIENT_BLEND_FULL };
}
