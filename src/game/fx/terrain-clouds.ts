import type Phaser from 'phaser';
import { FLOOR_OVERHANG_H } from './arena-camera';
import { hash01 } from './grim-fx';

/**
 * Air stage cloud shadows (view only, no sim state): a few large soft shadows drift across the floor, wrapping, under a faint
 * pale sky wash, so the violet-blue floor reads as wind-swept rather than still (qa-r49). Positions are a pure function of
 * (cloud, time); reduced motion draws the same shadows held still. One pooled Graphics, cleared per frame.
 */
type Gfx = Phaser.GameObjects.Graphics;

export const CLOUDS = 5;
const WORLD_W = 1920;
/** Floor band the shadows cross (under the wall, to the bottom of the arena). */
const Y0 = 230;
const Y1 = 700;
/** Over the lift wash (-0.78) and the water props (-0.76), under the patches (-0.7) and the heroes. */
const CLOUD_DEPTH = -0.75;
const SHADOW = 0x121a3c;
const SKY = 0x9db8ee;
const SKY_ALPHA = 0.045;
/** Soft edge: stacked ellipses shrinking from the full size. */
const LAYERS = 3;

const frac = (v: number): number => v - Math.floor(v);

/** Cloud shadow `k` at view time `t` (seconds): centre x wraps across the world, y holds, size and alpha fixed per cloud. Pure. */
export function cloudShadow(k: number, t: number, still: boolean): { x: number; y: number; w: number; h: number; a: number } {
  const w = 460 + hash01(k, 801) * 360;
  const speed = 0.012 + hash01(k, 802) * 0.01;
  return {
    x: frac(hash01(k, 803) + (still ? 0 : t * speed)) * (WORLD_W + w) - w / 2,
    y: Y0 + hash01(k, 804) * (Y1 - Y0),
    w,
    h: w * (0.34 + hash01(k, 805) * 0.12),
    a: 0.26 + hash01(k, 806) * 0.08,
  };
}

export interface CloudShadows {
  /** Draws the shadows on the air stage (4), clears and hides on any other. `alpha` is the layer fade. */
  update(stage: number, t: number, still: boolean, alpha: number): void;
  /** Cloud shadows currently drawn (0 off the air stage; test probe). */
  readonly count: number;
  destroy(): void;
}

export function mountCloudShadows(arena: Phaser.Scene): CloudShadows {
  const g: Gfx = arena.add.graphics().setDepth(CLOUD_DEPTH);
  let drawn = 0;
  return {
    update(stage, t, still, alpha): void {
      g.clear();
      drawn = 0;
      g.setVisible(stage === 4 && alpha > 0);
      if (stage !== 4 || alpha <= 0) return;
      g.setAlpha(alpha);
      g.fillStyle(SKY, SKY_ALPHA).fillRect(0, 0, WORLD_W, 720 + FLOOR_OVERHANG_H);
      for (let k = 0; k < CLOUDS; k++) {
        const c = cloudShadow(k, t, still);
        for (let i = 0; i < LAYERS; i++) g.fillStyle(SHADOW, c.a / LAYERS * 1.4).fillEllipse(c.x, c.y, c.w * (1 - i * 0.22), c.h * (1 - i * 0.22));
        drawn++;
      }
    },
    get count(): number {
      return drawn;
    },
    destroy(): void {
      g.destroy();
    },
  };
}
