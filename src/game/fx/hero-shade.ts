import type Phaser from 'phaser';

/**
 * Hero depth shade (view only, WP p3d-hero-depth-shade): a little extra light while a hero steps toward the camera (depth z 0..1) and a
 * darkening while the turn-around card flip is edge-on. One internal ColorMatrix per hero image, added the first time a brightness other
 * than 1 is needed and switched off whenever it is exactly 1, so a hero at rest never pays for a filter pass. Never touches the tint
 * (CharacterView owns it). WebGL only: with another renderer nothing happens.
 */
export const SHADE_MAX_BOOST = 0.08;
/** Brightness lost at the narrowest flip scale (TURN_FLIP_MIN). */
export const SHADE_MAX_DIM = 0.25;
const FLIP_MIN = 0.2;

/** Brightness multiplier: 1 at rest, up to 1 + SHADE_MAX_BOOST at depth 1, down to 1 - SHADE_MAX_DIM at flip scale 0.2; exactly 1 when reduced. */
export function shadeFor(z: number, flipScale: number, reduced: boolean): number {
  if (reduced) return 1;
  const zc = Number.isFinite(z) ? Math.min(Math.max(z, 0), 1) : 0;
  const fs = Number.isFinite(flipScale) ? Math.min(Math.max(flipScale, FLIP_MIN), 1) : 1;
  const edge = (1 - fs) / (1 - FLIP_MIN);
  const b = (1 + SHADE_MAX_BOOST * zc) * (1 - SHADE_MAX_DIM * edge);
  return Math.abs(b - 1) < 1e-4 ? 1 : b;
}

interface ColorMatrixFilter {
  active: boolean;
  colorMatrix: { reset(): unknown; brightness(v: number, multiply?: boolean): unknown };
}
interface FilterImage {
  enableFilters?: () => unknown;
  filters?: { internal?: { addColorMatrix?: () => unknown } };
}

export class HeroShade {
  private readonly filters = new Map<number, ColorMatrixFilter>();
  private readonly lit = new Map<number, number>();
  private broken = false;
  private readonly webgl: boolean;

  constructor(scene: Phaser.Scene) {
    const s = scene as unknown as { sys?: { game?: { renderer?: { type?: number } } } };
    this.webgl = s.sys?.game?.renderer?.type === 2; // Phaser.WEBGL
  }

  /** Shades the hero image of `slot` for this frame; turns the filter off when the brightness is 1. */
  apply(img: Phaser.GameObjects.Image, slot: number, z: number, flipScale: number, reduced: boolean): void {
    if (!this.webgl || this.broken) return;
    const b = shadeFor(z, flipScale, reduced);
    let f = this.filters.get(slot);
    if (b === 1) {
      if (f?.active) f.active = false;
      this.lit.delete(slot);
      return;
    }
    try {
      if (!f) {
        const o = img as unknown as FilterImage;
        if (typeof o.enableFilters !== 'function') { this.broken = true; return; }
        o.enableFilters();
        f = o.filters?.internal?.addColorMatrix?.() as ColorMatrixFilter | undefined;
        if (!f) { this.broken = true; return; }
        this.filters.set(slot, f);
      }
      if (this.lit.get(slot) !== b) {
        f.colorMatrix.reset();
        f.colorMatrix.brightness(b, false);
        this.lit.set(slot, b);
      }
      f.active = true;
    } catch (err) {
      console.debug('hero shade unavailable', err);
      this.broken = true;
    }
  }

  /** Whether the shade filter of `slot` is currently active (test probe). */
  isOn(slot: number): boolean {
    return this.filters.get(slot)?.active === true;
  }

  /** Switches the shade of `slot` off (hidden, reset). */
  off(slot: number): void {
    const f = this.filters.get(slot);
    if (f?.active) f.active = false;
    this.lit.delete(slot);
  }

  destroy(): void {
    for (const f of this.filters.values()) f.active = false;
    this.filters.clear();
    this.lit.clear();
  }
}
