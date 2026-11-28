import type Phaser from 'phaser';
import { WALL_Y } from './terrain-stage-layout';

/**
 * The Void's floor (ideas/done/tour-void-floor.md, view only): the Tour's last fight has no element floor, so instead of the
 * tile floor it draws a dark violet slab with a lit horizon edge and a pool of pale light where the fight is. Pure geometry
 * (`voidFloorBands`, `voidPoolRings`) and one Graphics painted once; a frame only sets alpha (the pool breathes unless reduced motion).
 */

export const VOID_FLOOR_BANDS = 12;
const VOID_EDGE = 0x8a6fd0;
const VOID_TOP = 0x120a22;
const VOID_BOTTOM = 0x05030a;
const VOID_POOL = 0x6c58a8;

export interface VoidBand { readonly y: number; readonly h: number; readonly color: number }

const mix = (a: number, b: number, k: number): number => {
  const ch = (s: number): number => Math.round(((a >> s) & 255) * (1 - k) + ((b >> s) & 255) * k);
  return (ch(16) << 16) | (ch(8) << 8) | ch(0);
};

/** Horizontal bands from the wall (`top`) to `bottom`, fading from violet-black to near black (depth falls away). Integer pixels, no gaps. */
export function voidFloorBands(top: number, bottom: number, n = VOID_FLOOR_BANDS): VoidBand[] {
  const out: VoidBand[] = [];
  for (let i = 0; i < n; i++) {
    const y0 = top + Math.floor(((bottom - top) * i) / n);
    const y1 = top + Math.floor(((bottom - top) * (i + 1)) / n);
    out.push({ y: y0, h: y1 - y0, color: mix(VOID_TOP, VOID_BOTTOM, i / Math.max(1, n - 1)) });
  }
  return out;
}

export interface VoidRing { readonly rx: number; readonly ry: number; readonly alpha: number }

/** Concentric ellipses of the light pool, widest and faintest first. */
export function voidPoolRings(w: number, n = 5): VoidRing[] {
  return Array.from({ length: n }, (_, i) => ({ rx: Math.round((w * 0.42 * (n - i)) / n), ry: Math.round((w * 0.06 * (n - i)) / n), alpha: 0.05 + 0.04 * i }));
}

/** Breathing alpha of the pool: constant 1 under reduced motion, else 0.8 to 1 over about 4 s. Integer-free, view only. */
export const voidPoolAlpha = (ms: number, reduced: boolean): number => (reduced ? 1 : 0.9 + 0.1 * Math.sin(ms / 640));

export interface VoidFloor {
  update(on: boolean, alpha: number, ms: number, reduced: boolean): void;
  /** Whether the floor is drawn (test probe). */
  readonly visible: boolean;
  destroy(): void;
}

export function mountVoidFloor(scene: Phaser.Scene, w: number, h: number, depth: number): VoidFloor {
  let slab: Phaser.GameObjects.Graphics | undefined;
  let pool: Phaser.GameObjects.Graphics | undefined;
  let shown = false;
  const build = (): void => {
    slab = scene.add.graphics().setDepth(depth);
    for (const b of voidFloorBands(WALL_Y, h)) slab.fillStyle(b.color, 1).fillRect(0, b.y, w, b.h);
    slab.fillStyle(VOID_EDGE, 0.55).fillRect(0, WALL_Y, w, 2);
    pool = scene.add.graphics().setDepth(depth + 0.01);
    const cy = WALL_Y + Math.round((h - WALL_Y) * 0.55);
    for (const r of voidPoolRings(w)) pool.fillStyle(VOID_POOL, r.alpha).fillEllipse(w / 2, cy, r.rx * 2, r.ry * 2);
  };
  return {
    update(on, alpha, ms, reduced): void {
      if (on && !slab) build();
      shown = on;
      slab?.setVisible(on).setAlpha(alpha);
      pool?.setVisible(on).setAlpha(alpha * voidPoolAlpha(ms, reduced));
    },
    get visible(): boolean {
      return shown;
    },
    destroy(): void {
      slab?.destroy();
      pool?.destroy();
      slab = undefined;
      pool = undefined;
    },
  };
}
