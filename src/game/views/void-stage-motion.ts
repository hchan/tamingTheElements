import { voidHash } from './void-stage-paint';

/** Per-frame maths of the Eternal Void dressing (pure, Phaser-free; callers pass `out` so nothing is allocated per frame). */

/** World y of the wall the band sits on. */
export const VOID_WALL_Y = 184;

/** Triangle wave 0..1..0 with period 1. */
export function tri(t: number): number {
  const f = t - Math.floor(t);
  return f < 0.5 ? f * 2 : 2 - f * 2;
}

export interface VoidMoteOut {
  x: number;
  y: number;
  alpha: number;
}

export interface VoidRingOut {
  size: number;
  rotation: number;
  alpha: number;
}

/** Mote `i` at time `t` over a playfield `w` px wide: slow rising motes, each on its own phase. */
export function voidMote(i: number, t: number, w: number, out: VoidMoteOut): VoidMoteOut {
  const phase = t / (300 + (i % 5) * 70) + voidHash(i, 51);
  const life = tri(phase);
  const f = phase % 1;
  out.x = voidHash(i, 52) * w + Math.sin(t / 90 + i) * 8;
  out.y = VOID_WALL_Y - 12 - f * 96;
  out.alpha = 0.55 * Math.sin(f * Math.PI) * (0.5 + life * 0.5);
  return out;
}

/** Ring `i` at time `t` behind a boss `bossH` px tall; `still` (reduced motion) holds it at rest. */
export function voidRing(i: number, t: number, bossH: number, still: boolean, out: VoidRingOut): VoidRingOut {
  const breathe = still ? 1 : 1 + 0.035 * Math.sin(t / 38 + i * 1.7);
  out.size = bossH * (i === 0 ? 1.75 : 1.2) * breathe;
  out.rotation = still ? i * 0.9 : (i === 0 ? 1 : -1.6) * t * 0.0045 + i * 0.9;
  out.alpha = i === 0 ? 0.55 : 0.4;
  return out;
}
