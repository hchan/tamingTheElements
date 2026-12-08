import { AFTERIMAGE_ALPHA, AFTERIMAGE_GAP } from './defence-fx';

/** Projectile entity slots (MAX_ENTITIES); ids at or above this are not trailed. */
export const TRAIL_SLOTS = 64;
/** Positions kept per projectile, one per tick (the newest is under the sprite); dots are AFTERIMAGE_GAP ticks apart. */
export const TRAIL = AFTERIMAGE_ALPHA.length * AFTERIMAGE_GAP + 1;

export interface DefenceTrail {
  /** Record the centre of projectile `id` on `tick`; a skipped tick restarts its trail. */
  sample(id: number, x: number, y: number, tick: number): void;
  /** True when `id` was sampled on exactly `tick`. */
  live(id: number, tick: number): boolean;
  /** Calls `fn(x, y, j)` for dots j = 1.. spaced AFTERIMAGE_GAP ticks apart, newest first. */
  forEachDot(id: number, fn: (x: number, y: number, j: number) => void): void;
}

/** The projectile trail ring data of the Arcade defence view (no Phaser). */
export const createDefenceTrail = (): DefenceTrail => {
  const trail = new Float32Array(TRAIL_SLOTS * TRAIL * 2);
  const trailN = new Uint8Array(TRAIL_SLOTS);
  const trailTick = new Int32Array(TRAIL_SLOTS).fill(-2);
  return {
    sample(id, x, y, tick) {
      if (id >= TRAIL_SLOTS) return;
      const o = id * TRAIL * 2;
      let n = trailN[id] ?? 0;
      if (trailTick[id] !== tick - 1) n = 0;
      trail.copyWithin(o + 2, o, o + (TRAIL - 1) * 2);
      trail[o] = x;
      trail[o + 1] = y;
      trailN[id] = Math.min(TRAIL, n + 1);
      trailTick[id] = tick;
    },
    live: (id, tick) => id < TRAIL_SLOTS && trailTick[id] === tick,
    forEachDot(id, fn) {
      if (id >= TRAIL_SLOTS) return;
      const n = trailN[id] ?? 0, o = id * TRAIL * 2;
      for (let j = 1; j * AFTERIMAGE_GAP < n; j++) {
        const k = j * AFTERIMAGE_GAP;
        fn(trail[o + k * 2] ?? 0, trail[o + k * 2 + 1] ?? 0, j);
      }
    },
  };
};
