// Rig baker: sub-frame sampling and curve expansion (split from bake-rig.ts; pure move).
import type { Action } from './sheet-spec';
import type { Channel, LightChannel, RigAction } from './bake-rig-types';

/** Actions whose row loops at runtime (FRAME_TIMING in src/game/assets/sheet-frames.ts); the others hold their last key. */
export const LOOPING: ReadonlySet<Action> = new Set<Action>(['idle', 'walk', 'walkBack', 'victory']);

/** Where output frame f sits: between key j and key j1, r / k of the way (k sub-frames per key). */
export interface Samp {
  readonly f: number;
  readonly k: number;
  readonly j: number;
  readonly j1: number;
  readonly r: number;
}
export const sampOf = (f: number, k: number, keys: number, loop: boolean): Samp => {
  const j = Math.floor(f / k);
  const r = f - j * k;
  if (r === 0) return { f, k, j, j1: j, r };
  return { f, k, j, j1: loop ? (j + 1) % keys : Math.min(j + 1, keys - 1), r };
};

/** Catmull-Rom weights at t = r / k in Q14: always four integers summing to 16384 (exact for k = 2 and 4). */
export function subWeights(r: number, k: number): readonly [number, number, number, number] {
  const d = 2 * k * k * k;
  const num = [
    -r * r * r + 2 * r * r * k - r * k * k,
    3 * r * r * r - 5 * r * r * k + 2 * k * k * k,
    -3 * r * r * r + 4 * r * r * k + r * k * k,
    r * r * r - r * r * k,
  ];
  const w = num.map((n) => Math.round((16384 * n) / d));
  const i = (w[1] ?? 0) >= (w[2] ?? 0) ? 1 : 2; // the residual goes to the larger centre weight
  w[i] = (w[i] ?? 0) + 16384 - w.reduce((a, b) => a + b, 0);
  return w as [number, number, number, number];
}

/** One channel's `keys.length * k` values: key j at j * k, in between Catmull-Rom (rot, dx, dy) or clamped to the segment (the rest). */
function expandCurve(v: readonly number[], k: number, loop: boolean, clamp: boolean): number[] {
  const n = v.length;
  const at = (i: number): number => v[loop ? ((i % n) + n) % n : Math.min(Math.max(i, 0), n - 1)] ?? 0;
  const out: number[] = [];
  for (let f = 0; f < n * k; f++) {
    const j = Math.floor(f / k);
    const r = f - j * k;
    if (r === 0 || (!loop && j >= n - 1)) {
      out.push(at(j));
      continue;
    }
    const w = subWeights(r, k);
    const sum = w[0] * at(j - 1) + w[1] * at(j) + w[2] * at(j + 1) + w[3] * at(j + 2);
    const x = Math.floor((sum + 8192) / 16384);
    out.push(clamp ? Math.min(Math.max(x, Math.min(at(j), at(j + 1))), Math.max(at(j), at(j + 1))) : x);
  }
  return out;
}

/** The action with `sub` > 1 expanded to `frames * sub` curve values; sub 1 (or none) returns the action itself. */
export function expandAction(act: RigAction, loop: boolean): RigAction {
  const k = act.sub ?? 1;
  if (k === 1) return act;
  const curves: Record<string, Partial<Record<Channel | LightChannel, readonly number[]>>> = {};
  for (const [id, c] of Object.entries(act.curves ?? {}))
    curves[id] = Object.fromEntries(Object.entries(c).map(([ch, v]) => [ch, expandCurve(v, k, loop, ch !== 'rot' && ch !== 'dx' && ch !== 'dy')]));
  return { ...act, frames: act.frames * k, curves };
}
