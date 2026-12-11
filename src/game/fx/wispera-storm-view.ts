import type Phaser from 'phaser';
import { WISPERA_STORM, WISPERA_STORM_ENABLED, stormBolts, stormFlash, type Pt, type StormLook } from './wispera-storm';

/** What to draw for one Wispera frame. `null` = draw nothing (storm off, or not Wispera). Pure, so a still frame is testable. */
export interface StormPlan {
  readonly bolts: Pt[][];
  /** 0..1 brightness of the bolts this tick. */
  readonly flash: number;
  /** Alpha of the darker menacing glow under the bolts (always some, so the burst reads stormy between strikes). */
  readonly darkAlpha: number;
}

const DARK_BASE = 0.22;
const DARK_FLASH = 0.18;

/**
 * Plan for Wispera's burst at (cx, cy) with `radius`. Reduced motion freezes the bolts on one still strike (index 0, steady half flash).
 * Presentation only: reads no sim state beyond the tick it is given.
 */
export function stormPlan(sprite: string, cx: number, cy: number, radius: number, tick: number, reduceMotion: boolean, enabled: boolean = WISPERA_STORM_ENABLED, look: StormLook = WISPERA_STORM): StormPlan | null {
  if (!enabled || sprite !== 'wispera') return null;
  if (reduceMotion) return { bolts: stormBolts(cx, cy, radius, 0, look), flash: 0.5, darkAlpha: DARK_BASE };
  const flash = stormFlash(tick, look, true);
  return { bolts: stormBolts(cx, cy, radius, Math.floor(tick / look.strikeEvery), look), flash, darkAlpha: DARK_BASE + DARK_FLASH * flash };
}

/** Draws a StormPlan with one Graphics object: dark pool, halo-blue wide stroke, pale core stroke. Created lazily, so off = no object. */
export class WisperaStormView {
  private g: Phaser.GameObjects.Graphics | undefined;
  constructor(private readonly scene: Phaser.Scene) {}

  apply(plan: StormPlan | null, cx: number, cy: number, radius: number, depth: number, look: StormLook = WISPERA_STORM): void {
    if (!plan) {
      this.g?.setVisible(false);
      return;
    }
    this.g ??= this.scene.add.graphics();
    const g = this.g;
    g.setVisible(true).setDepth(depth).clear();
    g.fillStyle(look.dark, plan.darkAlpha).fillCircle(cx, cy, radius * 0.9);
    const a = 0.35 + 0.65 * plan.flash;
    for (const bolt of plan.bolts) {
      for (const [w, color, alpha] of [[3, look.halo, a * 0.6], [1, look.core, a]] as const) {
        g.lineStyle(w, color, alpha).beginPath().moveTo((bolt[0] as Pt).x, (bolt[0] as Pt).y);
        for (let i = 1; i < bolt.length; i++) g.lineTo((bolt[i] as Pt).x, (bolt[i] as Pt).y);
        g.strokePath();
      }
    }
  }

  destroy(): void {
    this.g?.destroy();
  }
}
